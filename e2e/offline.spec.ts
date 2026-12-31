import { expect, test, chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import path from 'node:path';

test('works offline and makes no network requests', async () => {
  const extensionPath = path.resolve('output/chrome-mv3');
  const fixture = readFileSync(path.resolve('fixtures/review.html'));
  const hits: string[] = [];
  const server = createServer((request, response) => {
    hits.push(request.url ?? '');
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'access-control-allow-origin': '*' });
    response.end(fixture);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('fixture server has no port');
  const url = `http://127.0.0.1:${address.port}/`;
  const context = await chromium.launchPersistentContext('', {
    headless: false,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });

  try {
    const requests: string[] = [];
    context.on('request', (request) => requests.push(request.url()));
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(url);
    await expect(page.locator('[data-editui-root]')).toBeAttached();
    await context.setOffline(true);

    await page.locator('#hero-heading').hover();
    await page.keyboard.press('ControlOrMeta+Shift+E');
    await page.locator('[data-editui="prompt-input"]').fill('Offline note');
    await page.locator('[data-editui="prompt-add"]').click();
    await page.locator('[data-editui="copy-all"]').click();
    await expect(page.locator('[data-editui="copied-note"]')).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('Offline note');

    const external = requests.filter((item) => !item.startsWith('chrome-extension://') && new URL(item).origin !== new URL(url).origin);
    expect(external).toEqual([]);

    // The manifest policy must stop the background worker even when a server is reachable.
    await context.setOffline(false);
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker', { timeout: 10_000 }));
    const reached = await worker.evaluate(
      (target) => fetch(target).then(() => true, () => false),
      `${url}from-worker`,
    );
    expect(reached).toBe(false);
    expect(hits).not.toContain('/from-worker');
  } finally {
    await context.close();
    await new Promise((resolve) => server.close(resolve));
  }
});
