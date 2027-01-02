import { modules } from '../../src/data/modules';
import { expect, test } from '@playwright/test';
import { labPagesOf } from '../../src/data/lab-guides';

const kubernetesLabs = labPagesOf('kubernetes').length;

const served = modules.filter(module => module.course === 'inference');

test('the two courses share one site, and each keeps its own path', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /See all \d+ inference lessons/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Serve a model, from first token to a full fleet');
  await expect(page.locator('.shell-nav, nav').getByRole('link', { name: 'Inference', exact: true }).first()).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#m32')).toBeVisible();
  await expect(page.locator('#m23')).toHaveCount(0);
  await page.getByRole('link', { name: 'Start the first lesson' }).click();
  await expect(page).toHaveURL(/\/inference\/foundations\/m32-l01\/$/);
  await expect(page.getByLabel('You may be asked')).toBeVisible();
  await page.goto('/curriculum/');
  await expect(page.locator('#m32')).toHaveCount(0);
  await page.goto('/learn/advanced/m20-l03/');
  await expect(page.locator('main a[href*="m32"]')).toHaveCount(0);
});

test('Continue remembers the last lesson of each course', async ({ page }) => {
  await page.goto('/learn/foundations/m02-l02/');
  await page.goto('/inference/foundations/m32-l02/');
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Continue: Desired state and reconciliation' })).toBeVisible();
  await page.goto('/inference/');
  await expect(page.getByRole('link', { name: 'Continue: Run your first model server' }).first()).toBeVisible();
});

test('progress of both courses survives an import on either page', async ({ page }) => {
  const seed = { version: 1, completed: ['m01-l01', 'm32-l01'], bookmarks: ['m02-l01', 'm32-l02'], lastLesson: 'm32-l01' };
  await page.goto('/inference/');
  await page.evaluate(value => {
    localStorage.setItem('kubernetes-visualized:progress:v1', JSON.stringify(value));
  }, seed);
  await page.goto('/labs/m32/#verify');
  await page.locator('[data-lab-done]').evaluate((button: HTMLElement) => button.click());
  await page.goto('/inference/');
  const panel = page.locator('.progress-panel');
  await expect(panel).toContainText(`1 of ${served.length * 3} lessons and 1 of ${labPagesOf('inference').length} labs done`);
  await expect(page.locator('.bookmark-list li')).toHaveCount(1);
  const exported = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export progress' }).click();
  const file = await (await exported).path();
  for (const path of ['/inference/', '/curriculum/']) {
    await page.goto(path);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('input[type=file]').setInputFiles(file!);
    await expect(page.getByRole('status')).toContainText('Progress imported and merged');
    await page.goto('/inference/');
    await expect(panel).toContainText(`1 of ${served.length * 3} lessons and 1 of ${labPagesOf('inference').length} labs done`);
    await page.goto('/curriculum/');
    await expect(panel).toContainText('1 of 90 lessons');
    await expect(panel).toContainText(`0 of ${kubernetesLabs} labs`);
  }
});

test('inference labs can be found, and the first one asks for Docker only', async ({ page }) => {
  await page.goto('/labs/');
  await page.getByRole('button', { name: /^Inference/ }).click();
  await expect(page.locator('.lab-row:visible')).toHaveCount(labPagesOf('inference').length);
  await page.getByRole('link', { name: 'Ask a model on your own laptop' }).click();
  await expect(page.locator('.lab-before')).toContainText('no cluster');
  await expect(page.locator('.lab-before')).not.toContainText('practice cluster');
});
