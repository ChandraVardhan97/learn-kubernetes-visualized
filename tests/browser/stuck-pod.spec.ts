import { readdirSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const tags = ['wcag2a', 'wcag2aa', 'wcag21aa'];

test('pasted output is explained on the page and sent nowhere', async ({ page }) => {
  await page.goto('/stuck-pod/');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url()));
  const box = page.getByRole('textbox', { name: 'What kubectl describe pod printed' });
  await box.fill(readFileSync('src/data/describe-samples/taint.txt', 'utf8'));
  await expect(page.getByRole('heading', { name: 'The nodes are reserved, and this Pod has no permission' })).toBeVisible();
  await expect(page.locator('.stuck-found .cluster-picture-svg').first()).toBeVisible();
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain('kv-stuck');
  await page.reload();
  await expect(box).toHaveValue('');
});

test('examples, unknown text and healthy Pods each get an answer', async ({ page }) => {
  await page.goto('/stuck-pod/');
  for (const name of ['Stuck in Pending', 'ImagePullBackOff', 'CrashLoopBackOff', 'Running, not ready']) {
    await page.getByRole('button', { name }).click();
    await expect(page.locator('.stuck-found')).toBeVisible();
    for (const link of await page.locator('.stuck-answer a').all()) expect((await page.request.get((await link.getAttribute('href'))!)).ok()).toBe(true);
  }
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  }
  const box = page.getByRole('textbox', { name: 'What kubectl describe pod printed' });
  await box.fill('NAME   READY   STATUS\nweb   0/1   Pending');
  await expect(page.getByText('kubectl describe pod web', { exact: true })).toBeVisible();
  await box.fill(readFileSync('src/data/describe-samples/healthy.txt', 'utf8'));
  await expect(page.getByRole('heading', { name: 'This Pod is not stuck' })).toBeVisible();
});

test('every cause has an answer that fits a phone, with links that work', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/stuck-pod/');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const box = page.getByRole('textbox', { name: 'What kubectl describe pod printed' });
  const links = new Set<string>();
  for (const file of readdirSync('src/data/describe-samples')) {
    await box.fill(readFileSync(`src/data/describe-samples/${file}`, 'utf8'));
    await expect(page.locator('.stuck-answer h2')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), file).toBeLessThanOrEqual(360);
    for (const link of await page.locator('.stuck-answer a').all()) links.add((await link.getAttribute('href'))!);
  }
  for (const href of links) expect((await page.request.get(href)).ok(), href).toBe(true);
});
