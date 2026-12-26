'use strict';

/**
 * pack-extension.js —— 生成真实 PNG 图标并打包小铁匠课堂守护扩展（零外部依赖）
 *
 * 产出：
 *   1. extension/icons/icon-16.png, icon-48.png, icon-128.png（严格校验 IHDR 像素尺寸）
 *   2. deliverables/xiaotiejiang-guard-store.zip（纯净商店提审包，排除 .md 文档）
 *   3. deliverables/xiaotiejiang-guard-installer.zip（学生/老师 Windows 一键配置引导包）
 */

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'extension');
const ICONS_DIR = path.join(EXT_DIR, 'icons');
const DELIV_DIR = path.join(ROOT, 'deliverables');

// CRC32 查表（PNG chunk 与 ZIP 文件头共用）
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderIconPng(size) {
  // 生成 Apple 蓝圆角底 + 居中白色盾牌矢量栅格图（4x 超采样抗锯齿）
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const r = size * 0.24;

  function insideRoundedRect(x, y) {
    const pad = size * 0.04;
    const x0 = pad; const y0 = pad;
    const x1 = size - pad; const y1 = size - pad;
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    const cx = x < x0 + r ? x0 + r : (x > x1 - r ? x1 - r : x);
    const cy = y < y0 + r ? y0 + r : (y > y1 - r ? y1 - r : y);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  }

  function insideShield(x, y) {
    const nx = (x / size - 0.5) * 2; // -1..1
    const ny = (y / size - 0.5) * 2; // -1..1
    if (ny < -0.58 || ny > 0.62) return false;
    if (ny < 0.0) {
      const halfW = 0.48;
      if (ny < -0.44) {
        // 顶部拱形
        const t = (ny - (-0.58)) / 0.14;
        return Math.abs(nx) <= halfW * Math.sqrt(Math.max(0, t));
      }
      return Math.abs(nx) <= halfW;
    }
    // 下半盾尖
    const t = ny / 0.62;
    const halfW = 0.48 * Math.pow(Math.max(0, 1 - t), 0.72);
    return Math.abs(nx) <= halfW;
  }

  function insideCheck(x, y) {
    const nx = (x / size - 0.5) * 2;
    const ny = (y / size - 0.5) * 2;
    // 线段 (-0.20, 0.02) -> (-0.04, 0.18) -> (0.24, -0.14)
    const distSeg = (ax, ay, bx, by) => {
      const dx = bx - ax; const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = Math.max(0, Math.min(1, ((nx - ax) * dx + (ny - ay) * dy) / len2));
      return Math.hypot(nx - (ax + t * dx), ny - (ay + t * dy));
    };
    const w = size <= 16 ? 0.13 : 0.085;
    return distSeg(-0.20, 0.02, -0.03, 0.19) <= w || distSeg(-0.03, 0.19, 0.24, -0.13) <= w;
  }

  const ss = size <= 16 ? 4 : 3;
  for (let y = 0; y < size; y += 1) {
    const rowOff = y * (size * 4 + 1);
    raw[rowOff] = 0; // PNG filter: None
    for (let x = 0; x < size; x += 1) {
      let ra = 0; let ga = 0; let ba = 0; let aa = 0;
      for (let sy = 0; sy < ss; sy += 1) {
        for (let sx = 0; sx < ss; sx += 1) {
          const px = x + (sx + 0.5) / ss;
          const py = y + (sy + 0.5) / ss;
          if (!insideRoundedRect(px, py)) continue;
          const t = py / size;
          // Apple 蓝渐变 #0a84ff -> #0058d0
          let cr = 10 * (1 - t) + 0 * t;
          let cg = 132 * (1 - t) + 88 * t;
          let cb = 255 * (1 - t) + 208 * t;
          if (insideShield(px, py)) {
            if (insideCheck(px, py)) {
              cr = 10; cg = 132; cb = 255;
            } else {
              cr = 255; cg = 255; cb = 255;
            }
          }
          ra += cr; ga += cg; ba += cb; aa += 255;
        }
      }
      const n = ss * ss;
      const off = rowOff + 1 + x * 4;
      if (aa > 0) {
        const samples = aa / 255;
        raw[off] = Math.round(ra / samples);
        raw[off + 1] = Math.round(ga / samples);
        raw[off + 2] = Math.round(ba / samples);
        raw[off + 3] = Math.round(aa / n);
      }
    }
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

// 极简标准 ZIP 打包器（UTF-8 文件名 + Deflate，兼容 Windows 资源管理器 / Expand-Archive / Chrome 商店）
function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const data = entry.data;
    const crc = crc32(data);
    const comp = zlib.deflateRawSync(data, { level: 9 });
    const useStore = comp.length >= data.length;
    const method = useStore ? 0 : 8;
    const payload = useStore ? data : comp;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4); // version needed
    lfh.writeUInt16LE(0x0800, 6); // UTF-8 flag
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(0, 10); // mod time
    lfh.writeUInt16LE(0x599a, 12); // mod date
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(payload.length, 18);
    lfh.writeUInt32LE(data.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localParts.push(lfh, nameBuf, payload);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4); // version made by
    cdh.writeUInt16LE(20, 6); // version needed
    cdh.writeUInt16LE(0x0800, 8); // UTF-8 flag
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt16LE(0, 12);
    cdh.writeUInt16LE(0x599a, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(payload.length, 20);
    cdh.writeUInt32LE(data.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);

    centralParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + payload.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function collectExtFiles(dir, prefix = '') {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    const rel = prefix ? `${prefix}/${name}` : name;
    if (stat.isDirectory()) {
      out.push(...collectExtFiles(full, rel));
    } else if (!/\.md$/i.test(name)) {
      out.push({ name: rel, data: fs.readFileSync(full) });
    }
  }
  return out;
}

function main() {
  fs.mkdirSync(ICONS_DIR, { recursive: true });
  fs.mkdirSync(DELIV_DIR, { recursive: true });

  // 1. 生成 16 / 48 / 128 真实 PNG 图标并校验 IHDR 像素尺寸
  for (const size of [16, 48, 128]) {
    const buf = renderIconPng(size);
    const outPath = path.join(ICONS_DIR, `icon-${size}.png`);
    fs.writeFileSync(outPath, buf);
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    if (w !== size || h !== size) throw new Error(`Icon size mismatch: ${outPath} is ${w}x${h}`);
    console.log(`ICON_OK: icons/icon-${size}.png (${w}x${h}, ${buf.length} bytes)`);
  }

  const extEntries = collectExtFiles(EXT_DIR);

  // 2. 纯净商店提审包（不含 .md）
  const storeZip = buildZip(extEntries);
  const storePath = path.join(DELIV_DIR, 'xiaotiejiang-guard-store.zip');
  fs.writeFileSync(storePath, storeZip);
  console.log(`STORE_ZIP_OK: ${storePath} (${storeZip.length} bytes, ${extEntries.length} files)`);

  // 3. Windows 一键配置引导包（扩展目录 + 双击脚本 + 3 步指引页）
  const batLines = [
    '@echo off',
    'chcp 65001 >nul',
    'title 小铁匠课堂守护 · 一键配置扩展',
    'set "SRC=%~dp0extension"',
    'set "DEST=%LOCALAPPDATA%\\SmallBlacksmithGuard\\ext"',
    '',
    'if not exist "%SRC%\\manifest.json" (',
    '  echo [错误] 未找到 extension\\manifest.json，请先完整解压 ZIP 后再双击运行！',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'if exist "%DEST%" rmdir /s /q "%DEST%"',
    'mkdir "%DEST%" >nul 2>&1',
    'xcopy /e /i /y /q "%SRC%\\*" "%DEST%\\" >nul',
    '',
    'powershell -NoProfile -Command "Set-Clipboard -Value $env:DEST" >nul 2>&1',
    'echo.',
    'echo ========================================================',
    'echo   已自动部署扩展到固定目录，路径已复制到剪贴板：',
    'echo   %DEST%',
    'echo ========================================================',
    'echo.',
    'echo 接下来只需 3 步（仅需 10 秒，后续白名单云端自动更新）：',
    'echo   1. 打开浏览器扩展页右上角「开发人员模式」',
    'echo   2. 点击「加载解压缩的扩展」',
    'echo   3. 按 Ctrl+V 粘贴路径并回车确认',
    'echo.',
    '',
    'if exist "%~dp0安装指引.html" start "" "%~dp0安装指引.html"',
    '',
    'set "EDGE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not exist "%EDGE%" set "EDGE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'set "CHROME=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not exist "%CHROME%" set "CHROME=%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe"',
    '',
    'if exist "%EDGE%" (',
    '  start "" "%EDGE%" "edge://extensions"',
    ') else if exist "%CHROME%" (',
    '  start "" "%CHROME%" "chrome://extensions"',
    ')',
    'pause',
    '',
  ].join('\r\n');

  const guideHtml = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>小铁匠课堂守护 · 3 步安装指引</title>
<style>
  body { margin: 0; padding: 32px 16px; background: #f5f5f7; color: #1d1d1f; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
  main { max-width: 640px; margin: 0 auto; background: #fff; border-radius: 20px; padding: 28px; box-shadow: 0 18px 48px rgba(0,0,0,.08); }
  h1 { margin: 0 0 6px; font-size: 22px; }
  p.sub { margin: 0 0 20px; color: #6e6e73; font-size: 14px; }
  ol { padding-left: 22px; line-height: 1.9; font-size: 15px; }
  code { background: #f0f2f5; padding: 2px 7px; border-radius: 6px; font-family: ui-monospace, Consolas, monospace; font-size: 13px; }
  .tip { margin-top: 18px; padding: 12px 14px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; font-size: 13.5px; color: #1e3a8a; }
</style>
</head>
<body>
<main>
  <h1>🛡 小铁匠课堂守护 · 3 步完成安装</h1>
  <p class="sub">由于 Chrome / Edge 安全策略，网页不能静默安装未上架扩展。脚本已为你复制好固定安装路径。</p>
  <ol>
    <li>在刚打开的 <code>edge://extensions</code>（或 <code>chrome://extensions</code>）页面，打开<strong>「开发人员模式」</strong>开关。</li>
    <li>点击左上角<strong>「加载解压缩的扩展」</strong>。</li>
    <li>在路径栏直接按 <code>Ctrl + V</code> 粘贴（路径为 <code>%LOCALAPPDATA%\\SmallBlacksmithGuard\\ext</code>），回车选择文件夹即可。</li>
  </ol>
  <div class="tip">
    <strong>装好之后永久免重装：</strong>初始白名单包含 <strong>本站（129.204.5.3）</strong>、<strong>洛谷</strong>、<strong>文叔叔</strong>；后续老师在后台新增/删除白名单都会自动实时同步。<br>
    <strong>临时放行 10 分钟：</strong>需要临时访问其他网站时，输入老师给的今日 5 位随机权限码即可。
  </div>
</main>
</body>
</html>`;

  const installerEntries = [
    ...extEntries.map((e) => ({ name: `extension/${e.name}`, data: e.data })),
    { name: '双击自动配置并打开扩展页.bat', data: Buffer.from(batLines, 'utf8') },
    { name: '安装指引.html', data: Buffer.from(guideHtml, 'utf8') },
  ];
  const installerZip = buildZip(installerEntries);
  const installerPath = path.join(DELIV_DIR, 'xiaotiejiang-guard-installer.zip');
  fs.writeFileSync(installerPath, installerZip);
  console.log(`INSTALLER_ZIP_OK: ${installerPath} (${installerZip.length} bytes, ${installerEntries.length} files)`);
}

main();
