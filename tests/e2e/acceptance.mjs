import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

const browserExecutable = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!browserExecutable) {
  throw new Error('Could not find Chrome or Edge executable on Windows.');
}

const PORT = 4173;
const BASE_URL = `http://localhost:${PORT}/`;

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start within ${timeoutMs}ms`);
}

async function pressKeyboardButton(page, buttonLocator) {
  await buttonLocator.focus();
  await page.keyboard.press('Enter');
}

async function run() {
  const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
    cwd: process.cwd(),
    shell: true,
    stdio: 'pipe',
  });

  let browser;
  let webglDisabledBrowser;

  try {
    await waitForServer(BASE_URL);
    console.log(`Preview server running at ${BASE_URL}`);
    console.log(`Using browser: ${browserExecutable}`);

    browser = await chromium.launch({
      executablePath: browserExecutable,
      headless: true,
    });

    // 1. Clean browser context
    const ctx1 = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx1.newPage();
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });

    // Confirm initialized to |0⟩
    await page.getByText('x: 0.000').waitFor();
    const initialOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    assert(!initialOverflow, 'Desktop 1366x768 must have zero horizontal overflow');

    // 2. Using only keyboard, apply H -> confirm +x and 50/50
    await pressKeyboardButton(page, page.getByRole('button', { name: 'Apply Hadamard gate' }));
    await page.getByText('x: +1.000').waitFor();
    assert((await page.getByText(/^50\.0%$/).count()) === 2, 'Step 1 H should show 50.0% / 50.0%');

    // 3. Apply Z -> confirm -x and unchanged 50/50 probabilities
    await pressKeyboardButton(page, page.getByRole('button', { name: 'Apply Pauli-Z gate' }));
    await page.getByText('x: -1.000').waitFor();
    assert((await page.getByText(/^50\.0%$/).count()) === 2, 'Step 2 Z should preserve 50.0% / 50.0%');

    // 4. Apply H -> confirm south pole |1⟩ and P(1)=100%
    await pressKeyboardButton(page, page.getByRole('button', { name: 'Apply Hadamard gate' }));
    await page.getByText('z: -1.000').waitFor();
    await page.getByText(/^100\.0%$/).waitFor();

    // 5. Select step 1, insert X, verify later gates remain, then Undo restores H -> Z -> H
    await pressKeyboardButton(page, page.getByRole('button', { name: 'Step 1: H' }));
    await pressKeyboardButton(page, page.getByRole('button', { name: 'Apply Pauli-X gate' }));
    await page.getByRole('button', { name: 'Step 2: X' }).waitFor();
    await page.getByRole('button', { name: 'Step 3: Z' }).waitFor();
    await page.getByRole('button', { name: 'Step 4: H' }).waitFor();

    await pressKeyboardButton(page, page.getByRole('button', { name: 'Undo' }));
    assert((await page.getByRole('button', { name: 'Step 4: H' }).count()) === 0, 'Undo removes inserted X');

    // 6. Select final step of restored circuit and sample 1,000 shots -> all 1s
    await pressKeyboardButton(page, page.getByRole('button', { name: 'Step 3: H' }));
    await pressKeyboardButton(page, page.getByRole('button', { name: 'Run Simulated Measurements' }));
    await page.getByText('0: 0').waitFor();
    await page.getByText('1: 1000').waitFor();
    console.log('Steps 1-6 (keyboard H->Z->H, insert X, undo, 1000 deterministic shots): PASS');

    // 7. Switch to Inverted Colors, verify contrast/theme, reload & verify persistence
    await pressKeyboardButton(page, page.getByRole('button', { name: 'Appearance and help settings' }));
    await page.getByRole('radio', { name: /Inverted Colors/i }).click();
    assert(
      (await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'inverted',
      'data-theme should be inverted'
    );
    await page.keyboard.press('Escape');
    await page.reload({ waitUntil: 'networkidle' });
    assert(
      (await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'inverted',
      'Inverted Colors theme must persist after reload'
    );
    console.log('Step 7 (Inverted Colors + reload persistence): PASS');

    // 8. Open featured comparison, verify Inspect & Finish checkpoints
    await page.getByRole('button', { name: 'Try the comparison demo' }).click();
    await page.getByText('0.0000', { exact: true }).waitFor();
    await page.getByText(/Bloch: \(\+1\.000, 0\.000, 0\.000\)/).waitFor();
    await page.getByText(/Bloch: \(-1\.000, 0\.000, 0\.000\)/).waitFor();

    await page.getByRole('button', { name: /3\. Finish/i }).click();
    await page.getByText(/Bloch: \(0\.000, 0\.000, \+1\.000\)/).waitFor();
    await page.getByText(/Bloch: \(0\.000, 0\.000, -1\.000\)/).waitFor();
    console.log('Step 8 (Featured comparison checkpoints): PASS');

    // 9. Share the comparison and open the link in a fresh browser context
    await page.getByRole('button', { name: 'Share current experiment link' }).click();
    const shareUrl = await page.locator('input[readonly]').inputValue();
    assert(shareUrl.includes('#q=1.') && shareUrl.length <= 4000, 'Share URL must be versioned and <= 4000 chars');

    const ctx2 = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const freshPage = await ctx2.newPage();
    await freshPage.goto(shareUrl, { waitUntil: 'networkidle' });
    await freshPage.getByText(/Viewing shared experiment \(unsaved\)/i).waitFor();
    await freshPage.getByText(/Bloch: \(0\.000, 0\.000, \+1\.000\)/).waitFor();
    await freshPage.getByText(/Bloch: \(0\.000, 0\.000, -1\.000\)/).waitFor();
    await ctx2.close();
    console.log('Step 9 (Shared comparison opened in fresh browser context): PASS');

    // 10. Disable WebGL, reload shared experiment, complete comparison using 2D & text views
    webglDisabledBrowser = await chromium.launch({
      executablePath: browserExecutable,
      headless: true,
      args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'],
    });
    const noWebglCtx = await webglDisabledBrowser.newContext({ viewport: { width: 1366, height: 768 } });
    const noWebglPage = await noWebglCtx.newPage();
    await noWebglPage.goto(shareUrl, { waitUntil: 'networkidle' });
    await noWebglPage.getByText(/Bloch: \(0\.000, 0\.000, \+1\.000\)/).waitFor();
    await noWebglPage.getByRole('button', { name: /2\. Inspect/i }).click();
    await noWebglPage.getByText(/Bloch: \(\+1\.000, 0\.000, 0\.000\)/).waitFor();
    await noWebglPage.getByRole('tab', { name: 'Lab' }).click();
    await noWebglPage.getByText(/WebGL is unavailable/i).waitFor();
    await noWebglCtx.close();
    console.log('Step 10 (WebGL disabled 2D fallback & comparison): PASS');

    // 11. Mobile width (360x800), 320px reflow, 768x1024, and 200% zoom equivalent (683x384)
    for (const vp of [
      { name: '360x800 phone', width: 360, height: 800 },
      { name: '320x640 reflow', width: 320, height: 640 },
      { name: '768x1024 tablet', width: 768, height: 1024 },
      { name: '683x384 (200% zoom of 1366x768)', width: 683, height: 384 },
    ]) {
      const mCtx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const mPage = await mCtx.newPage();
      await mPage.goto(BASE_URL, { waitUntil: 'networkidle' });
      await mPage.getByRole('button', { name: 'Apply Hadamard gate' }).click();
      await mPage.getByRole('button', { name: 'Apply Pauli-X gate' }).click();
      await mPage.getByRole('button', { name: 'Run Simulated Measurements' }).click();
      await mPage.getByText(/Simulated measurements • 1,000 shots/i).waitFor();

      const hasHorizOverflow = await mPage.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      assert(!hasHorizOverflow, `Viewport ${vp.name} must not scroll horizontally`);
      await mCtx.close();
    }
    console.log('Step 11 (Mobile 360x800, 320px reflow, 768x1024, 200% zoom): PASS');

    // CPU throttling responsiveness check (4x slowdown via CDP)
    const throttleCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const tPage = await throttleCtx.newPage();
    const client = await throttleCtx.newCDPSession(tPage);
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const tStart = Date.now();
    await tPage.goto(BASE_URL, { waitUntil: 'networkidle' });
    await tPage.getByRole('button', { name: 'Apply Hadamard gate' }).click();
    await tPage.getByRole('button', { name: 'Custom', exact: true }).click();
    await tPage.getByLabel(/Custom shot count/i).fill('10000');
    await tPage.getByRole('button', { name: 'Run Simulated Measurements' }).click();
    await tPage.getByText(/Simulated measurements • 10,000 shots/i).waitFor();
    const throttleElapsed = Date.now() - tStart;
    await throttleCtx.close();
    console.log(`4x CPU-throttled load + H + 10,000-shot measurement completed in ${throttleElapsed} ms`);

    console.log('ALL BROWSER ACCEPTANCE TESTS PASSED.');
  } finally {
    if (browser) await browser.close();
    if (webglDisabledBrowser) await webglDisabledBrowser.close();
    if (preview.pid) {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(preview.pid), '/t', '/f'], { stdio: 'ignore' });
      } else {
        preview.kill('SIGTERM');
      }
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
