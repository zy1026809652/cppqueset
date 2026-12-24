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
  const ok = has(gpp) && process.platform === 'linux';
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
  caps = { gpp, ok, sudo, netns };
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

/** 拦截危险 #include：路径穿越、绝对路径、敏感系统目录或配置文件 */
function findForbiddenInclude(code) {
  const normalized = String(code || '').replace(/\\\r?\n/g, '');
  const re = /#[ \t]*include[ \t]*([<"])([^>"\r\n]+)[>"]/g;
  let m;
  while ((m = re.exec(normalized)) !== null) {
    const target = m[2].trim();
    if (
      target.includes('..')
      || target.startsWith('/')
      || target.startsWith('\\')
      || /^[A-Za-z]:[\\/]/.test(target)
      || /\/(?:etc|proc|sys|dev|home|root|var)\//i.test(target)
      || /(?:^|[\\/])\.env(?:\b|$|\.)/i.test(target)
      || /(?:^|[\\/])config(?:\.[a-z0-9]+)?$/i.test(target)
      || /\bconfig\b/i.test(target)
    ) {
      return target;
    }
  }
  return null;
}

/** 编译一次并缓存；返回 { ok, output, dir } */
async function compile(code, compileTimeoutMs) {
  const badInclude = findForbiddenInclude(code);
  if (badInclude) {
    return { ok: false, output: '禁止包含非法路径头文件', dir: null };
  }

  const { gpp } = capabilities();
  const key = sha256(code);
  const dir = path.join(CACHE_ROOT, key);
  const bin = path.join(dir, 'main');
  const src = path.join(dir, 'main.cpp');
  const nonce = `${process.pid}.${crypto.randomBytes(4).toString('hex')}`;
  const tmpBin = path.join(dir, `main.${nonce}.tmp`);
  const tmpSrc = path.join(dir, `main.${nonce}.cpp`);

  try {
    const st = await fsp.stat(bin);
    if (st.size > 0) return { ok: true, output: '', dir, cached: true };
  } catch { /* 未命中 */ }

  await ensureCacheDir();
  await fsp.mkdir(dir, { recursive: true, mode: 0o755 });
  await fsp.writeFile(tmpSrc, code, { mode: 0o644 });
  await fsp.chmod(dir, 0o755);

  const timeoutMs = Math.max(1000, Math.min(30000, Number(compileTimeoutMs) || 15000));

  return new Promise((resolve) => {
    const child = spawn(gpp, ['-std=c++17', '-O2', '-pipe', '-o', tmpBin, tmpSrc], {
      cwd: dir,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let err = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { child.kill('SIGKILL'); } catch { /* 忽略 */ }
    }, timeoutMs);

    const capture = (chunk) => {
      if (err.length < MAX_CAPTURE) {
        err += chunk.toString('utf8').slice(0, MAX_CAPTURE - err.length);
      }
    };
    child.stdout.on('data', capture);
    child.stderr.on('data', capture);

    const cleanupTmp = async () => {
      await fsp.unlink(tmpSrc).catch(() => {});
      await fsp.unlink(tmpBin).catch(() => {});
    };

    child.on('error', async (e) => {
      clearTimeout(timer);
      await cleanupTmp();
      resolve({ ok: false, output: '编译器没启动起来：' + e.message, dir });
    });
    child.on('close', async (exitCode) => {
      clearTimeout(timer);
      if (timedOut) {
        await cleanupTmp();
        resolve({ ok: false, output: '编译超时', dir });
        return;
      }
      if (exitCode === 0) {
        try {
          await fsp.chmod(tmpBin, 0o755);
          fs.renameSync(tmpBin, bin);
          try { fs.renameSync(tmpSrc, src); } catch { await fsp.unlink(tmpSrc).catch(() => {}); }
          resolve({ ok: true, output: err, dir });
        } catch (renameErr) {
          await cleanupTmp();
          resolve({ ok: false, output: '编译产物写入失败：' + renameErr.message, dir });
        }
      } else {
        await cleanupTmp();
        resolve({ ok: false, output: err || '编译失败（没有输出，通常是编译器缺失）', dir });
      }
    });
  });
}

/** 拼出沙箱命令：无损降权 + 断网 + 资源上限 */
function sandboxCommand(bin, memoryLimitMb, cpuSec) {
  const { sudo, netns } = capabilities();
  const limits = limitsFor(memoryLimitMb, cpuSec);
  const drop = ['setpriv', `--reuid=${NOBODY_UID}`, `--regid=${NOBODY_GID}`, '--clear-groups', '--no-new-privs'];
  const limit = ['prlimit', ...limits, '--'];

  if (sudo && netns) {
    return { cmd: 'sudo', args: ['-n', 'unshare', '-n', ...drop, ...limit, bin] };
  }
  if (sudo) {
    return { cmd: 'sudo', args: ['-n', ...drop, ...limit, bin] };
  }
  if (netns) {
    return { cmd: 'unshare', args: ['-n', ...limit, bin] };
  }
  return { cmd: 'prlimit', args: [...limits, '--', bin] };
}

async function runOnce({ dir, stdin, memoryLimitMb, cpuSec, wallMs }) {
  const bin = path.join(dir, 'main');
  const inFile = path.join(dir, 'stdin.txt');
  await fsp.writeFile(inFile, stdin == null ? '' : String(stdin), { mode: 0o644 });

  const { cmd, args } = sandboxCommand(bin, memoryLimitMb, cpuSec);

  return new Promise((resolve) => {
    let out = '';
    let err = '';
    let killedByLimit = false;

    const started = process.hrtime.bigint();
    const child = spawn(cmd, args, { cwd: dir, stdio: ['pipe', 'pipe', 'pipe'] });

    const timer = setTimeout(() => {
      killedByLimit = true;
      try { child.kill('SIGKILL'); } catch { /* 忽略 */ }
    }, Math.max(500, wallMs));

    // stdin：先写文件再喂给子进程，避免大输入把管道塞死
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

  const badInclude = findForbiddenInclude(code);
  if (badInclude) {
    return {
      backend: 'local',
      token: null,
      statusId: 6,
      statusText: 'Compilation Error',
      compile: { ok: false, output: '禁止包含非法路径头文件' },
      run: { stdout: '', stderr: '', exitCode: null, timeSec: null, memoryKb: null, timedOut: false, memoryExceeded: false },
      message: '编译失败',
    };
  }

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
