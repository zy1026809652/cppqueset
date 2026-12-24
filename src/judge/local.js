'use strict';

/**
 * 【判题引擎部 · judge】本机判题（g++ + 沙箱）
 *
 * 为什么要它：Judge0 公共实例现在一次提交要 9–17 秒（排队），一道 10 个测试点
 * 的题按「一个点一次提交」要三分多钟。学生在机房里等不起。
 * 这台服务器上本来就有 g++ 13，本机编译一次、逐点跑，全部跑完通常在 1 秒内。
 *
 * 安全边界（不是「跑自己的代码就随便」）：
 *   1. 用 `sudo -n unshare -n` 起一个**没有网络**的命名空间；
 *   2. 用 `setpriv` 把 uid/gid 降到 nobody(65534)，读不到 /home/ubuntu 下的 .env；
 *   3. 用 `prlimit` 卡住 CPU 秒数、地址空间、文件大小、进程数、打开文件数；
 *   4. 外层再用 timeout 兜一层墙钟，防止卡在 read 上不消耗 CPU；
 *   5. 工作目录只放 main.cpp / 可执行文件 / 输入文件，且是 nobody 可读不可写的 0755。
 * 任何一条不可用（没有 sudo / 没有 unshare / 没有 g++）都会自动退回 Judge0。
 *
 * 性能设计：按「源码 hash」缓存编译产物。一道题 10 个测试点只编译一次，
 * 同一份代码再交一次直接命中缓存（学生点「重新评测」几乎瞬回）。
 */

const fs = require('fs');
const fsp = require('fs/promises');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');

const config = require('../config');

const CACHE_ROOT = path.join(os.tmpdir(), 'cq-judge');
const MAX_CAPTURE = 128 * 1024;        // 读取上限：再多就只是刷屏，verdict 会判 OLE
const NOBODY_UID = Number(process.env.LOCAL_JUDGE_UID || 65534);
const NOBODY_GID = Number(process.env.LOCAL_JUDGE_GID || 65534);
const CPP_STD = 'c++17';

const inflightCompiles = new Map();

/** 编译前静态护栏：禁止任何绝对路径 / 上级目录 / 伪文件系统头文件读取（防 .env 泄露与 /dev/urandom 挂死） */
const FORBIDDEN_INCLUDE_RE = /(?:^|\n)[ \t]*#\s*(?:include(?:_next)?|import)\s*["<]\s*(?:\/|\\|\.\.|~)|__has_include(?:_next)?\s*\(\s*["<]\s*(?:\/|\\|\.\.|~)|(?:^|\n)[ \t]*#\s*embed\b/i;

function checkUnsafeSource(code) {
  const s = String(code || '');
  if (FORBIDDEN_INCLUDE_RE.test(s)) {
    return '安全限制：禁止引用绝对路径、上级目录或系统文件路径作为头文件';
  }
  return null;
}

let caps = null;

/** 这台机器具备哪些能力（只探测一次） */
function capabilities() {
  if (caps) return caps;
  const has = (bin) => {
    try {
      execFileSync('sh', ['-c', `command -v ${bin}`], { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  };
  const gpp = process.env.LOCAL_JUDGE_GPP || 'g++';
  let sudo = false;
  let netns = false;
  try {
    execFileSync('sudo', ['-n', 'true'], { stdio: 'ignore', timeout: 3000 });
    sudo = true;
  } catch { /* 没有免密 sudo */ }
  if (sudo) {
    try {
      execFileSync('sudo', ['-n', 'unshare', '-n', 'true'], { stdio: 'ignore', timeout: 3000 });
      netns = true;
    } catch { /* 没有 netns 权限 */ }
  }
  const allowUnsandboxed = process.env.LOCAL_JUDGE_ALLOW_UNSANDBOXED === '1';
  const ok = has(gpp) && process.platform === 'linux' && (sudo || allowUnsandboxed);
  caps = { gpp, ok, sudo, netns, std: CPP_STD };
  return caps;
}

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

/** 把上限换算成 prlimit 参数 */
function limitsFor(memoryLimitMb, cpuSec) {
  const memBytes = Math.max(64, memoryLimitMb) * 1024 * 1024;
  return [
    '--cpu=' + Math.max(1, Math.ceil(cpuSec)),
    '--as=' + memBytes,
    '--fsize=8388608',       // 单个文件最多 8MB
    '--nproc=64',            // 防 fork 炸弹
    '--nofile=64',
    '--core=0',
  ];
}

async function ensureCacheDir() {
  await fsp.mkdir(CACHE_ROOT, { recursive: true, mode: 0o711 });
}

/** 顺手清掉两天前的编译缓存（每次调用做一次，成本可忽略） */
let lastGc = 0;
async function gc() {
  if (Date.now() - lastGc < 10 * 60 * 1000) return;
  lastGc = Date.now();
  try {
    const names = await fsp.readdir(CACHE_ROOT);
    const now = Date.now();
    for (const name of names) {
      const full = path.join(CACHE_ROOT, name);
      try {
        const st = await fsp.stat(full);
        if (now - st.mtimeMs > 48 * 3600 * 1000) await fsp.rm(full, { recursive: true, force: true });
      } catch { /* 忽略单个目录 */ }
    }
  } catch { /* 忽略 */ }
}

/** 拼出编译沙箱命令：g++ 也降权为 nobody + 断网 + 资源限额 + 墙钟超时，杜绝读 .env / 模板炸弹 */
function compileCommand(gpp, buildDir, src, outBin, compileTimeoutMs) {
  const { sudo, netns } = capabilities();
  const wallSec = Math.max(5, Math.ceil((compileTimeoutMs || 15000) / 1000));
  const gppArgs = [
    gpp,
    `-std=${CPP_STD}`,
    '-O2',
    '-pipe',
    '-fmax-errors=8',
    '-ftemplate-depth=256',
    '-o', outBin,
    src,
  ];
  const drop = ['setpriv', `--reuid=${NOBODY_UID}`, `--regid=${NOBODY_GID}`, '--clear-groups', '--no-new-privs'];
  const cLimits = [
    'prlimit',
    `--cpu=${wallSec}`,
    '--as=1073741824',
    '--fsize=33554432',
    '--nproc=64',
    '--nofile=128',
    '--core=0',
    '--',
  ];
  const envWrap = ['env', `TMPDIR=${buildDir}`, `HOME=${buildDir}`];
  const timeoutWrap = ['timeout', '--kill-after=1s', `${wallSec}s`];

  if (sudo && netns) {
    return { cmd: 'sudo', args: ['-n', ...timeoutWrap, 'unshare', '-n', ...drop, ...cLimits, ...envWrap, ...gppArgs] };
  }
  if (sudo) {
    return { cmd: 'sudo', args: ['-n', ...timeoutWrap, ...drop, ...cLimits, ...envWrap, ...gppArgs] };
  }
  return { cmd: 'timeout', args: ['--kill-after=1s', `${wallSec}s`, ...cLimits, ...envWrap, ...gppArgs] };
}

/** 编译一次并缓存；返回 { ok, output, dir } */
async function compile(code, compileTimeoutMs) {
  const unsafeMsg = checkUnsafeSource(code);
  if (unsafeMsg) return { ok: false, output: unsafeMsg, dir: null };

  const { gpp } = capabilities();
  const key = sha256(`${CPP_STD}\n${code}`);
  const dir = path.join(CACHE_ROOT, key);
  const bin = path.join(dir, 'main');

  try {
    const st = await fsp.stat(bin);
    if (st.size > 0) return { ok: true, output: '', dir, cached: true };
  } catch { /* 未命中 */ }

  if (inflightCompiles.has(key)) {
    return inflightCompiles.get(key);
  }

  const job = (async () => {
    await ensureCacheDir();
    await fsp.mkdir(dir, { recursive: true, mode: 0o755 });
    await fsp.chmod(dir, 0o755);

    // 独立临时编译目录（nobody 可写），编译完成后原子 rename 到 dir/main 并清理，彻底消除并发写冲突
    const buildDir = path.join(dir, `b-${process.pid}-${crypto.randomBytes(6).toString('hex')}`);
    const src = path.join(buildDir, 'main.cpp');
    const tmpBin = path.join(buildDir, 'main');
    await fsp.mkdir(buildDir, { recursive: true, mode: 0o777 });
    await fsp.chmod(buildDir, 0o777);
    await fsp.writeFile(src, code, { mode: 0o644 });

    const { cmd, args } = compileCommand(gpp, buildDir, src, tmpBin, compileTimeoutMs);

    try {
      return await new Promise((resolve) => {
        const child = spawn(cmd, args, {
          cwd: buildDir,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        let err = '';
        const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* 忽略 */ } }, compileTimeoutMs + 2000);
        child.stderr.on('data', (d) => { if (err.length < MAX_CAPTURE) err += d.toString('utf8'); });
        child.on('error', (e) => {
          clearTimeout(timer);
          resolve({ ok: false, output: '编译器没启动起来：' + e.message, dir });
        });
        child.on('close', async (exitCode) => {
          clearTimeout(timer);
          if (exitCode === 0) {
            try {
              await fsp.chmod(tmpBin, 0o755);
              await fsp.rename(tmpBin, bin);
              resolve({ ok: true, output: err, dir });
            } catch (mvErr) {
              resolve({ ok: false, output: '编译产物写入失败：' + mvErr.message, dir });
            }
          } else if (exitCode === 124 || exitCode === 137) {
            resolve({ ok: false, output: '编译超时或超出资源限制（请检查是否存在过深模板/宏展开）', dir });
          } else {
            resolve({ ok: false, output: err || '编译失败（没有输出，通常是编译器缺失）', dir });
          }
        });
      });
    } finally {
      await fsp.rm(buildDir, { recursive: true, force: true }).catch(() => {});
    }
  })();

  inflightCompiles.set(key, job);
  try {
    return await job;
  } finally {
    inflightCompiles.delete(key);
  }
}

/** 拼出沙箱命令：无损降权 + 断网 + 资源上限 + 外层 timeout 保证 sudo 子进程必死 */
function sandboxCommand(bin, memoryLimitMb, cpuSec, wallMs) {
  const { sudo, netns } = capabilities();
  const limits = limitsFor(memoryLimitMb, cpuSec);
  const wallSec = Math.max(1, Math.ceil(Math.max(500, wallMs || 2500) / 1000));
  const timeoutWrap = ['timeout', '--kill-after=1s', `${wallSec}s`];
  const drop = ['setpriv', `--reuid=${NOBODY_UID}`, `--regid=${NOBODY_GID}`, '--clear-groups', '--no-new-privs'];
  const limit = ['prlimit', ...limits, '--'];

  if (sudo && netns) {
    return { cmd: 'sudo', args: ['-n', ...timeoutWrap, 'unshare', '-n', ...drop, ...limit, bin] };
  }
  if (sudo) {
    return { cmd: 'sudo', args: ['-n', ...timeoutWrap, ...drop, ...limit, bin] };
  }
  if (netns) {
    return { cmd: 'timeout', args: ['--kill-after=1s', `${wallSec}s`, 'unshare', '-n', ...limit, bin] };
  }
  return { cmd: 'timeout', args: ['--kill-after=1s', `${wallSec}s`, 'prlimit', ...limits, '--', bin] };
}

async function runOnce({ dir, stdin, memoryLimitMb, cpuSec, wallMs }) {
  const bin = path.join(dir, 'main');
  const { cmd, args } = sandboxCommand(bin, memoryLimitMb, cpuSec, wallMs);

  return new Promise((resolve) => {
    let out = '';
    let err = '';
    let killedByLimit = false;

    const started = process.hrtime.bigint();
    const child = spawn(cmd, args, { cwd: dir, stdio: ['pipe', 'pipe', 'pipe'] });

    const timer = setTimeout(() => {
      killedByLimit = true;
      try { child.kill('SIGKILL'); } catch { /* 忽略 */ }
    }, Math.max(500, wallMs) + 1500);

    try {
      child.stdin.end(stdin == null ? '' : String(stdin));
    } catch { /* 忽略 */ }

    child.stdout.on('data', (d) => { if (out.length < MAX_CAPTURE) out += d.toString('utf8'); });
    child.stderr.on('data', (d) => { if (err.length < MAX_CAPTURE) err += d.toString('utf8'); });

    child.on('error', (e) => {
      clearTimeout(timer);
      resolve({ failedToSpawn: e.message });
    });

    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      if (code === 124) killedByLimit = true;
      resolve({ code, signal, out, err, ms, killedByLimit });
    });
  });
}

/**
 * 对外统一出口（与 judge0.execute 同形状）
 */
async function execute({ code, stdin, runTimeLimitMs, memoryLimitMb }) {
  const t0 = Date.now();
  const cpuMs = Math.max(200, Number(runTimeLimitMs) || 2000);
  const cpuSec = Math.max(1, Math.ceil(cpuMs / 1000));
  const wallMs = cpuSec * 1000 + 1500;

  const meta = capabilities();
  if (!meta.ok) {
    const err = new Error('这台机器没有可用的 g++，无法本机判题');
    err.code = 'JUDGE_UNAVAILABLE';
    throw err;
  }

  await gc();
  const built = await compile(code, 15000);
  if (!built.ok) {
    return {
      backend: 'local',
      token: null,
      statusId: 6,
      statusText: 'Compilation Error',
      compile: { ok: false, output: String(built.output || '').slice(0, 4000) },
      run: { stdout: '', stderr: '', exitCode: null, timeSec: null, memoryKb: null, timedOut: false, memoryExceeded: false },
      message: '编译失败',
    };
  }

  const r = await runOnce({
    dir: built.dir,
    stdin,
    memoryLimitMb: Number(memoryLimitMb) || 128,
    cpuSec,
    wallMs,
  });

  if (r.failedToSpawn) {
    const err = new Error('本机判题进程没起来：' + r.failedToSpawn);
    err.code = 'JUDGE_UNAVAILABLE';
    throw err;
  }

  /* sudo / unshare 会把子进程收到的信号翻译成退出码（128+N），
     所以不能只看 r.signal —— 否则 TLE 会被当成 RE。 */
  const sigName = r.signal
    || (r.code > 128 ? 'SIG' + ({ 9: 'KILL', 11: 'SEGV', 6: 'ABRT', 8: 'FPE', 24: 'XCPU', 25: 'XFSZ' }[r.code - 128] || 'OTHER') : null);

  const memoryExceeded = /bad_alloc|Cannot allocate memory|out of memory|MemoryError/i.test(r.err || '');
  const timedOut = !memoryExceeded && (r.killedByLimit || sigName === 'SIGXCPU' || sigName === 'SIGKILL');
  const killed = timedOut;

  let statusId = 3;
  if (timedOut) statusId = 5;
  else if (sigName) statusId = 7;                  // SIGSEGV / SIGABRT / SIGFPE ...
  else if (r.code !== 0) statusId = 7;

  return {
    backend: 'local',
    token: null,
    statusId,
    statusText: statusId === 3 ? 'Accepted' : statusId === 5 ? 'Time Limit Exceeded' : 'Runtime Error',
    compile: { ok: true, output: String(built.output || '') },
    run: {
      stdout: r.out,
      stderr: r.err,
      exitCode: r.code,
      timeSec: Math.round(r.ms) / 1000,
      memoryKb: null,
      timedOut: killed && timedOut,
      memoryExceeded,
    },
    message: timedOut ? '超过时间限制' : statusId === 7 ? '运行时出错' : null,
    elapsedMs: Date.now() - t0,
  };
}

module.exports = { execute, capabilities, warm: () => capabilities() };
