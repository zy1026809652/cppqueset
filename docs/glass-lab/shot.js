/* 截图：node docs/glass-lab/shot.js */
const path = require('path');
const { chromium } = require('C:/Users/10268/node_modules/playwright');

const EXE = 'C:/Users/10268/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const FILE = 'file:///' + path.resolve(__dirname, 'prototype.html').replace(/\\/g, '/');

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--allow-file-access-from-files'] });

  async function shot(name, width, height, dsf) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') console.log('[page error]', m.text()); });
    page.on('pageerror', (e) => console.log('[pageerror]', e.message));
    await page.goto(FILE, { waitUntil: 'load' });
    await page.waitForFunction('window.__perfDone === true', null, { timeout: 90000 });
    await page.waitForTimeout(400);
    const info = await page.evaluate(() => ({
      ua: navigator.userAgent,
      perf: window.__perfResults,
      tint: document.querySelector('.glass[data-sample]')?.dataset.tint,
      cornerShape: CSS.supports('corner-shape', 'superellipse(4)'),
      badges: document.getElementById('badges').innerText.replace(/\n/g, ' | '),
    }));
    console.log('---', name, '---');
    console.log(info.badges);
    console.log('corner-shape supported:', info.cornerShape, '| tint:', info.tint);
    console.log(JSON.stringify(info.perf));
    await page.screenshot({ path: path.resolve(__dirname, name), fullPage: true });
    await ctx.close();
  }

  await shot('prototype-desktop.png', 1440, 1000, 1);
  await shot('prototype-mobile.png', 390, 844, 2);

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
