import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR =
  process.argv[2] ??
  'C:\\Users\\abhis\\.gemini\\antigravity\\brain\\6d6cb8cf-0c53-4fe1-b334-6d492199c32f\\scratch\\verify-shots';
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

const PORT = 4179;
const URL = `http://127.0.0.1:${PORT}`;

console.log('Starting vite preview...');
const server = spawn('node', ['./node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT)], {
  stdio: ['ignore', 'pipe', 'pipe']
});

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Preview server timeout')), 15000);
  server.stdout.on('data', (d) => {
    const s = d.toString();
    if (s.includes(String(PORT))) {
      clearTimeout(timer);
      resolve();
    }
  });
  server.stderr.on('data', (d) => {
    const s = d.toString();
    if (s.toLowerCase().includes('error')) console.error('[vite]', s);
  });
});
console.log('Preview server listening on', URL);

let browser;
let exitCode = 0;
try {
  browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist']
  });

  const runViewport = async (name, viewport, hasTouch = false) => {
    console.log(`Running viewport ${name}...`);
    const context = await browser.newContext({ viewport, hasTouch });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];
    const fetchedModels = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('requestfailed', (req) =>
      failedRequests.push(`${req.url()} (${req.failure()?.errorText})`)
    );
    page.on('response', (res) => {
      if (res.url().includes('/models/') && res.url().endsWith('.glb')) {
        fetchedModels.push(path.basename(res.url()));
      }
    });

    const t0 = Date.now();
    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('canvas');
    // Wait until initial GLBs finish loading
    await page.waitForFunction(
      () => !document.querySelector('.loading-toast'),
      null,
      { timeout: 15000 }
    );
    await page.waitForTimeout(800);
    const loadMs = Date.now() - t0;

    const initialModels = [...new Set(fetchedModels)];
    if (initialModels.includes('muscles-deep.glb') || initialModels.includes('attachments.glb')) {
      throw new Error(`${name}: Deep/attachments loaded eagerly on startup: ${initialModels.join(', ')}`);
    }

    const canvasBox = await page.locator('canvas').boundingBox();
    if (!canvasBox || canvasBox.width < 200 || canvasBox.height < 200) {
      throw new Error(`${name}: Canvas size invalid`);
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, `${name}-initial.png`) });
    console.log(`Saved ${name}-initial.png`);

    if (viewport.width <= 767) {
      const smallTargets = await page.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll('button, [role="tab"]')) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.width < 36 || r.height < 36) {
            bad.push(`${el.getAttribute('aria-label') || el.textContent?.trim()}: ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
        }
        return bad;
      });
      if (smallTargets.length > 0) {
        console.warn(`${name} small interactive buttons:`, smallTargets);
      }
    }

    await page.getByRole('button', { name: 'Search anatomy' }).click();
    await page.waitForTimeout(200);
    await page.getByRole('searchbox').fill('pectoralis');
    await page.waitForTimeout(200);
    await page.locator('.search-hit').filter({ hasText: 'Pectoralis major' }).first().click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, `${name}-chest-general.png`) });

    await page.getByRole('tab', { name: /Trainer/i }).click();
    await page.waitForTimeout(200);
    await page.getByRole('tab', { name: /Medical/i }).click();
    await page.waitForTimeout(200);

    const attachBtn = page.getByRole('button', { name: /3D Origin & Insertion/i });
    if (await attachBtn.isVisible()) {
      await attachBtn.click();
      await page.waitForFunction(() => !document.querySelector('.loading-toast'), null, { timeout: 15000 });
      await page.waitForTimeout(400);
    }
    await page.getByRole('button', { name: /Isolate/i }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, `${name}-chest-medical-isolated.png`) });
    await page.getByRole('button', { name: /Close panel/i }).click();
    await page.waitForTimeout(200);

    await page.getByRole('button', { name: /Evidence/i }).click();
    await page.waitForTimeout(200);
    const evVisible = await page.locator('#evidence-title').isVisible();
    if (!evVisible) throw new Error(`${name}: Evidence modal failed to open`);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, `${name}-evidence.png`) });
    await page.getByRole('button', { name: 'Close evidence cards' }).click();

    if (viewport.width <= 767) {
      await page.getByRole('button', { name: 'Layers' }).click();
      await page.waitForTimeout(200);
    }
    const deepCheckbox = page.getByRole('checkbox', { name: 'Toggle Muscles (Deep)' });
    await deepCheckbox.click();
    await page.waitForFunction(
      () => !document.querySelector('.loading-toast'),
      null,
      { timeout: 15000 }
    );
    await page.waitForTimeout(400);
    if (!fetchedModels.includes('muscles-deep.glb')) {
      throw new Error(`${name}: Toggling Muscles (Deep) did not fetch muscles-deep.glb on demand!`);
    }
    await page.screenshot({ path: path.join(ARTIFACT_DIR, `${name}-deep-layer.png`) });

    // Phase 4: verify Ligaments on-demand load and Knee Joint detail panel
    const ligCheckbox = page.getByRole('checkbox', { name: 'Toggle Ligaments' });
    await ligCheckbox.click();
    await page.waitForFunction(
      () => !document.querySelector('.loading-toast'),
      null,
      { timeout: 15000 }
    );
    await page.waitForTimeout(400);
    if (!fetchedModels.includes('joints-ligaments.glb')) {
      throw new Error(`${name}: Toggling Ligaments did not fetch joints-ligaments.glb on demand!`);
    }
    if (viewport.width <= 767) {
      await page.getByRole('button', { name: 'Close layers' }).click().catch(async () => {
        await page.getByRole('button', { name: 'Layers' }).click();
      });
      await page.waitForTimeout(150);
    }

    await page.getByRole('button', { name: 'Search anatomy' }).click();
    await page.waitForTimeout(200);
    await page.getByRole('searchbox').fill('Knee Joint');
    await page.waitForTimeout(200);
    await page.locator('.search-hit').filter({ hasText: 'Knee Joint' }).first().click();
    await page.waitForTimeout(550);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, `${name}-joint-knee.png`) });
    await page.getByRole('button', { name: /Close panel/i }).click();
    await page.waitForTimeout(150);

    await page.getByRole('button', { name: 'Credits & Licences' }).click();
    await page.waitForTimeout(250);
    const creditsVisible = await page.locator('#credits-title').isVisible();
    if (!creditsVisible) throw new Error(`${name}: Credits modal failed to open`);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, `${name}-credits.png`) });
    await page.getByRole('button', { name: 'Close credits' }).click();

    await page.getByRole('button', { name: 'Switch language between English and Hindi' }).click();
    await page.waitForTimeout(150);
    const hiBrand = await page.locator('.disclaimer-inline, .nav-pill').first().textContent();
    await page.getByRole('button', { name: 'Switch language between English and Hindi' }).click();

    if (consoleErrors.length > 0 || pageErrors.length > 0 || failedRequests.length > 0) {
      throw new Error(
        `${name} runtime errors:\nconsole=${JSON.stringify(consoleErrors)}\npage=${JSON.stringify(pageErrors)}\nnet=${JSON.stringify(failedRequests)}`
      );
    }

    console.log(
      `[PASS] ${name} (${viewport.width}x${viewport.height}): load=${loadMs}ms, initialGLBs=[${initialModels.join(', ')}], onDemand=[${[...new Set(fetchedModels)].join(', ')}], hiSample="${hiBrand?.trim()}"`
    );
    await context.close();
  };

  await runViewport('desktop', { width: 1280, height: 800 }, false);
  await runViewport('mobile-390', { width: 390, height: 844 }, true);
  await runViewport('mobile-320', { width: 320, height: 568 }, true);
} catch (err) {
  console.error(err);
  exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
  process.exit(exitCode);
}
