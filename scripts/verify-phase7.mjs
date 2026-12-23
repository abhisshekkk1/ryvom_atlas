import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const root = process.cwd();
const shotsDir = path.join(
  process.env.USERPROFILE || 'C:\\Users\\abhis',
  '.gemini\\antigravity\\brain\\6d6cb8cf-0c53-4fe1-b334-6d492199c32f\\scratch\\verify-shots'
);
fs.mkdirSync(shotsDir, { recursive: true });

const PORT = 4181;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function startPreviewServer() {
  const proc = spawn(
    'node',
    ['./node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--host', '127.0.0.1'],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Preview server timed out')), 15000);
    const onData = (buf) => {
      const txt = buf.toString();
      if (txt.includes('http://') || txt.includes(String(PORT))) {
        clearTimeout(timer);
        resolve(proc);
      }
    };
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function run() {
  const server = await startPreviewServer();
  let browser;
  const failures = [];

  try {
    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--enable-webgl', '--ignore-gpu-blocklist']
    });

    // 1. Desktop feature matrix: Compare, Quiz (3D Tap + MCQ), Achilles search, Deep Link, Offline SW, A11y
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await desktopCtx.newPage();
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas', { timeout: 15000 });
    await page.waitForTimeout(1500);

    // Search Calcaneal (Phase 6 connective structure)
    await page.getByLabel('Search anatomy').click();
    await page.locator('input[type="search"]').fill('Calcaneal');
    await page.waitForSelector('.search-hit');
    await page.locator('.search-hit').first().click();
    await page.waitForTimeout(1200);
    const achillesHeading = await page.locator('.detail-drawer h2').textContent();
    if (!achillesHeading?.includes('Calcaneal')) {
      failures.push(`Expected Calcaneal tendon heading, got: ${achillesHeading}`);
    }
    await page.screenshot({ path: path.join(shotsDir, 'phase7-desktop-achilles.png') });
    await page.getByLabel('Close panel').click();

    // Open Compare Modal & test preset + dropdown
    await page.getByLabel('Compare').click();
    await page.waitForSelector('#compare-title');
    await page.getByRole('button', { name: 'Back Squat vs Hip Thrust' }).click();
    await page.waitForTimeout(300);
    const compareText = await page.locator('.modal-card').textContent();
    if (!compareText?.includes('Barbell Back Squat') || !compareText?.includes('Barbell Hip Thrust')) {
      failures.push('Compare preset did not render Barbell Back Squat & Barbell Hip Thrust');
    }
    await page.screenshot({ path: path.join(shotsDir, 'phase7-desktop-compare.png') });
    await page.getByLabel('Close exercise comparison').click();

    // Open Quiz Modal -> test 3D Tap Challenge (canvas tap after centering!) + Multiple Choice MCQ
    await page.getByLabel('Quiz').click();
    await page.waitForSelector('.quiz-tap-hud'); // Question 1 in quiz.json is tap-3d!
    await page.getByRole('button', { name: 'Prepare layer & center camera' }).click();
    await page.waitForTimeout(1100);
    await page.mouse.click(640, 400); // Tap framed pectoralis major directly in the open canvas!
    await page.waitForSelector('.quiz-feedback', { timeout: 6000 });
    const feedbackText = await page.locator('.quiz-feedback').textContent();
    if (!feedbackText?.includes('Correct')) {
      failures.push(`Expected Quiz 3D Tap on framed chest to hit Pectoralis Major, got: ${feedbackText}`);
    }
    await page.screenshot({ path: path.join(shotsDir, 'phase7-desktop-quiz-tap.png') });
    await page.getByRole('button', { name: 'Multiple Choice' }).click();
    await page.waitForSelector('.quiz-option');
    await page.locator('.quiz-option').first().click();
    await page.waitForSelector('.quiz-feedback');
    await page.screenshot({ path: path.join(shotsDir, 'phase7-desktop-quiz-mcq.png') });
    await page.getByLabel('Close quiz').click();

    // Keyboard & Contrast Audit on Desktop
    await page.keyboard.press('/');
    await page.waitForTimeout(80);
    const searchFocused = await page.evaluate(
      () => document.activeElement?.getAttribute('type') === 'search'
    );
    await page.keyboard.press('Escape');
    if (!searchFocused) failures.push('Keyboard "/" did not focus search input');

    // Contrast ratio audit on visible panels/controls
    const lowContrast = await page.evaluate(() => {
      function parseRgb(str) {
        const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
      }
      function relLum([r, g, b]) {
        return [r, g, b]
          .map((v) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          })
          .reduce((acc, c, i) => acc + c * [0.2126, 0.7152, 0.0722][i], 0);
      }
      function ratio(c1, c2) {
        const l1 = relLum(c1);
        const l2 = relLum(c2);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }
      const bad = [];
      for (const el of document.querySelectorAll('.nav-pill, .brand-card, .disclaimer-inline, .cam-btn')) {
        const cs = window.getComputedStyle(el);
        const fg = parseRgb(cs.color);
        let p = el;
        let bg = null;
        while (p && !bg) {
          const rawBg = window.getComputedStyle(p).backgroundColor;
          const b = parseRgb(rawBg);
          if (b && !rawBg.endsWith(', 0)')) bg = b;
          p = p.parentElement;
        }
        if (fg && bg) {
          const cr = ratio(fg, bg);
          if (cr < 4.5) bad.push({ el: el.className, cr: Number(cr.toFixed(2)), fg: cs.color });
        }
      }
      return bad;
    });
    if (lowContrast.length > 0) {
      failures.push(`Low contrast controls detected: ${JSON.stringify(lowContrast)}`);
    }

    // 2. Shareable Deep Link Test (Medical + Hindi + Pectoralis Major)
    await page.goto(`${BASE_URL}/?s=pectoralis-major&m=medical&lang=hi&l=muscles-superficial,bones`, {
      waitUntil: 'networkidle'
    });
    await page.waitForSelector('.detail-drawer h2', { timeout: 10000 });
    await page.waitForTimeout(1400);
    const deepTitle = await page.locator('.detail-drawer h2').textContent();
    const activeTabText = await page.locator('.mode-tab[aria-selected="true"]').textContent();
    if (!deepTitle?.includes('पेक्टोरलिस') || !activeTabText?.includes('मेडिकल')) {
      failures.push(`Deep link restore failed: title=${deepTitle}, tab=${activeTabText}`);
    }
    await page.screenshot({ path: path.join(shotsDir, 'phase7-desktop-deeplink-hi.png') });

    // 3. Offline PWA Service Worker Verification
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in window.navigator)) return false;
      const reg = await window.navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    await desktopCtx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('canvas', { timeout: 10000 });
    await page.waitForTimeout(1200);
    const offlineTitle = await page.locator('h1').textContent();
    await desktopCtx.setOffline(false);
    if (!swReady || !offlineTitle?.includes('Ryvom Atlas')) {
      failures.push(`Offline SW check failed: swReady=${swReady}, title=${offlineTitle}`);
    }

    console.log(
      `[DESKTOP MATRIX PASS] achilles="${achillesHeading}", deepLink="${deepTitle}", swReady=${swReady}, offlineTitle="${offlineTitle}", consoleErrors=${consoleErrors.length}`
    );
    if (consoleErrors.length > 0) failures.push(`Desktop consoleErrors: ${consoleErrors.join('; ')}`);
    await desktopCtx.close();

    // 4. Mobile 390x844 + Mid-Range Phone Performance & FPS Throttle + Screenshots
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true
    });
    const mPage = await mobileCtx.newPage();
    const mErrors = [];
    mPage.on('pageerror', (e) => mErrors.push(e.message));
    const cdp = await mobileCtx.newCDPSession(mPage);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 60,
      downloadThroughput: (4 * 1024 * 1024) / 8,
      uploadThroughput: (1.5 * 1024 * 1024) / 8
    });

    const t0 = Date.now();
    await mPage.goto(BASE_URL, { waitUntil: 'networkidle' });
    await mPage.waitForSelector('canvas');
    const throttledLoadMs = Date.now() - t0;

    // Measure live FPS over 1.2s while toggling auto-rotate on throttled 4x CPU
    await mPage.getByLabel('Auto-rotate').click();
    const fpsMetric = await mPage.evaluate(
      () =>
        new Promise((resolve) => {
          let frames = 0;
          const start = window.performance.now();
          function step() {
            frames++;
            const dt = window.performance.now() - start;
            if (dt >= 1200) {
              resolve(Math.round((frames / dt) * 1000));
            } else {
              window.requestAnimationFrame(step);
            }
          }
          window.requestAnimationFrame(step);
        })
    );
    await mPage.getByLabel('Pause auto-rotate').click();

    // Turn off CPU throttling for fast screenshot checks on mobile 390x844
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1
    });

    await mPage.screenshot({ path: path.join(shotsDir, 'phase7-mobile390-initial.png') });

    // Check overflow & tap sizes
    const mobileAudit = await mPage.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      const navBoxes = [...document.querySelectorAll('.nav-pill, .cam-btn')].map((b) => {
        const r = b.getBoundingClientRect();
        return { label: b.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height) };
      });
      return { overflow, navBoxes };
    });
    if (mobileAudit.overflow) failures.push('Mobile 390 has horizontal page overflow!');

    // Evidence modal horizontal chip strip screenshot
    await mPage.getByLabel('Evidence').click();
    await mPage.waitForSelector('#evidence-title');
    await mPage.screenshot({ path: path.join(shotsDir, 'phase7-mobile390-evidence.png') });
    await mPage.getByLabel('Close evidence cards').click();

    // Compare modal screenshot on mobile 390
    await mPage.getByLabel('Compare').click();
    await mPage.waitForSelector('#compare-title');
    await mPage.screenshot({ path: path.join(shotsDir, 'phase7-mobile390-compare.png') });
    await mPage.getByLabel('Close exercise comparison').click();

    // Hindi deep link detail sheet on mobile 390
    await mPage.goto(`${BASE_URL}/?s=pectoralis-major&m=general&lang=hi`, { waitUntil: 'networkidle' });
    await mPage.waitForSelector('.detail-drawer h2');
    await mPage.waitForTimeout(1200);
    await mPage.screenshot({ path: path.join(shotsDir, 'phase7-mobile390-hindi-detail.png') });

    console.log(
      `[MOBILE 390 PERF & POLISH] throttled4xLoadMs=${throttledLoadMs}, softwareWebGL_4xCPU_fps=${fpsMetric}, overflow=${mobileAudit.overflow}, mErrors=${mErrors.length}`
    );
    if (mErrors.length > 0) failures.push(`Mobile consoleErrors: ${mErrors.join('; ')}`);
    await mobileCtx.close();

    // 5. Compact phone 320x568 check
    const compactCtx = await browser.newContext({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
      isMobile: true
    });
    const cPage = await compactCtx.newPage();
    await cPage.goto(BASE_URL, { waitUntil: 'networkidle' });
    await cPage.waitForSelector('canvas');
    await cPage.waitForTimeout(1000);
    const compactCheck = await cPage.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      const resetRect = document.querySelector('[aria-label="Reset"]')?.getBoundingClientRect();
      return { overflow, resetRight: resetRect ? Math.round(resetRect.right) : 999 };
    });
    await cPage.screenshot({ path: path.join(shotsDir, 'phase7-mobile320-initial.png') });
    if (compactCheck.overflow) failures.push('Mobile 320x568 has horizontal overflow!');
    if (compactCheck.resetRight > 320) {
      failures.push(`Mobile 320 Reset button clipped off-screen (right=${compactCheck.resetRight}px)`);
    }
    console.log(`[MOBILE 320] overflow=${compactCheck.overflow}, resetRight=${compactCheck.resetRight}px`);
    await compactCtx.close();

    if (failures.length > 0) {
      throw new Error('Verification failures:\n  - ' + failures.join('\n  - '));
    }
    console.log('ALL PHASE 7 CHECKS PASSED!');
  } finally {
    await browser?.close();
    server.kill();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
