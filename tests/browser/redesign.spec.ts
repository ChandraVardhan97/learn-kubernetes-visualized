import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const tags = ['wcag2a', 'wcag2aa', 'wcag21aa'];

test('a lab page walks through each step and keeps the fix closed until asked', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/labs/m06/');
  const steps = page.getByRole('navigation', { name: 'Lab steps' });
  await expect(page.getByRole('heading', { name: 'Break it on purpose' })).toBeVisible();
  await page.getByRole('link', { name: 'Next: Check the Pods first' }).click();
  await expect(page).toHaveURL(/#pods$/);
  await expect(page.getByRole('heading', { name: 'Check the Pods first' })).toBeFocused();
  await expect(steps.locator('[aria-current=step]')).toHaveText('Pods');

  await steps.getByRole('link', { name: 'Fix', exact: true }).click();
  const fix = page.locator('#fix');
  const command = fix.locator('pre code');
  await expect(command).toBeHidden();
  await expect(fix.getByText('What would you change?')).toBeVisible();
  await fix.getByText('Show me the fix', { exact: true }).click();
  await expect(command).toBeVisible();
  await expect(fix.getByText('What would you change?')).toBeHidden();
  await expect(fix.getByText('so the Service has its two Pods back')).toBeVisible();
  await fix.getByRole('button', { name: 'Copy code' }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replaceAll('\r\n', '\n')).toBe(await command.textContent());

  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Check the Pods first' })).toBeVisible();
  await page.goto('/labs/m06/#verify');
  await expect(page.getByRole('heading', { name: 'Check that it worked' })).toBeVisible();
});

test('the lab introduction lines up with the picture below it', async ({ page }) => {
  for (const width of [1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/labs/m06/');
    const intro = await page.locator('.lab-page-header > div').boundingBox();
    const picture = await page.locator('.lab-step:not([hidden]) .lab-picture').boundingBox();
    expect(Math.abs(intro!.x - picture!.x), `at ${width}`).toBeLessThan(1);
  }
});

test('the logo and page content share a left edge', async ({ page }) => {
  for (const [path, content] of [['/labs/m06/', '.lab-page-header h1'], ['/labs/', '.lab-hero h1'], ['/learn/foundations/m02-l01/', '.lesson-side-inner > :first-child']]) {
    for (const width of [390, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path);
      const logo = await page.locator('.brand').boundingBox();
      const box = await page.locator(content).first().boundingBox();
      expect(Math.abs(logo!.x - box!.x), `${path} at ${width}`).toBeLessThanOrEqual(3);
    }
  }
});

test('a drawn lesson visual steps forward, back, and opens at a shared step', async ({ page }) => {
  const id = 'm07-l02-affinity';
  await page.goto(`/learn/intermediate/m07-l02/#scene-${id}`);
  const scene = page.locator(`#scene-${id}`);
  await expect(scene.getByRole('heading', { name: 'Read node labels' })).toBeVisible();
  await scene.getByRole('button', { name: 'Next step' }).click();
  await expect(scene.getByRole('heading', { name: 'Resolve Pod affinity' })).toBeVisible();
  await scene.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(scene.getByRole('heading', { name: 'Read node labels' })).toBeVisible();
  await scene.getByRole('button', { name: /^Step 4:/ }).press('Enter');
  await expect(scene.getByRole('button', { name: 'Start again' })).toBeVisible();

  await page.goto(`/learn/intermediate/m07-l02/?scene=${id}&variant=failure&step=1#scene-${id}`);
  await expect(scene.getByRole('heading', { name: 'Second replica waits' })).toBeVisible();
});

test('the new pages fit every width and pass accessibility checks in both themes', async ({ page }) => {
  const pages = ['/labs/m06/', '/learn/foundations/m02-l01/', '/learn/intermediate/m07-l02/', '/learn/intermediate/m10-l03/'];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const path of pages) for (const width of [1440, 768, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path);
      await page.locator('.cluster-picture').first().scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} at ${width}`).toBeLessThanOrEqual(width);
      if (width === 768) continue;
      const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
      expect(violations.map(item => ({ path, width, colorScheme, id: item.id, nodes: item.nodes.map(node => node.target) }))).toEqual([]);
    }
  }
});

test('the theme starts from the device and then remembers the switch', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const dark = page.getByRole('switch', { name: 'Dark mode' });
  await expect(dark).toBeChecked();
  await dark.click();
  await expect(dark).not.toBeChecked();
  await page.goto('/labs/m06/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // People who picked the old System option go back to their device's setting.
  await page.evaluate(() => localStorage.setItem('kv-theme', 'system'));
  await page.reload();
  await expect(dark).toBeChecked();
});
