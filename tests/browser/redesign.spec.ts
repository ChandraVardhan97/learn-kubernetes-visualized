import { expect, test } from '@playwright/test';
import { labPages } from '../../src/data/lab-guides';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import AxeBuilder from '@axe-core/playwright';

const lessons = 'src/content/lessons';
const concepts = readdirSync(lessons, { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.mdx'))
  .reduce((sum, file) => sum + parse(readFileSync(join(lessons, file), 'utf8').split('---\n')[1]).concepts.length, 0);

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
  await expect(fix.getByText('What would you change?')).toBeHidden();
  await fix.getByText('Show the problem again', { exact: true }).click();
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
  for (const [path, content] of [['/', '.live-service'], ['/curriculum/', '.progress-panel'], ['/labs/m06/', '.lab-page-header h1'], ['/labs/', '.labs-top h1'], ['/learn/foundations/m02-l01/', '.lesson-side-inner > :first-child']]) {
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
  await expect(scene.getByRole('heading', { name: 'First, cross out' })).toBeVisible();
  await scene.getByRole('button', { name: 'Next step' }).click();
  await expect(scene.getByRole('heading', { name: 'Then, look at the wishes' })).toBeVisible();
  await scene.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(scene.getByRole('heading', { name: 'First, cross out' })).toBeVisible();
  await scene.getByRole('button', { name: /^Step 4:/ }).press('Enter');
  await expect(scene.getByRole('button', { name: 'Start again' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(scene.getByRole('button', { name: /^Step 3:/ })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(scene.getByRole('heading', { name: 'First, cross out' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(scene.getByRole('button', { name: /^Step 1:/ })).toHaveAttribute('aria-current', 'step');

  await page.goto(`/learn/intermediate/m07-l02/?scene=${id}&variant=failure&step=1#scene-${id}`);
  await expect(scene.getByRole('heading', { name: 'The second copy waits' })).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) test(`the new pages fit every width and pass accessibility checks in the ${colorScheme} theme`, async ({ page }) => {
  test.setTimeout(240000);
  const pages = ['/', '/curriculum/', '/concepts/', '/resources/', '/about/', '/no-such-page/', '/labs/', '/labs/m06/', '/labs/m20-stateful/', '/learn/foundations/m05-l01/', '/learn/advanced/m18-l01/', '/learn/foundations/m02-l01/', '/learn/intermediate/m07-l02/', '/learn/intermediate/m10-l03/', '/inference/', '/inference/foundations/m32-l01/', '/inference/foundations/m32-l02/', '/inference/foundations/m32-l03/', '/inference/foundations/m33-l01/', '/inference/foundations/m33-l02/', '/inference/foundations/m33-l03/', '/inference/foundations/m34-l01/', '/inference/foundations/m34-l02/', '/inference/foundations/m34-l03/', '/inference/foundations/m35-l01/', '/inference/foundations/m35-l02/', '/inference/foundations/m35-l03/', '/inference/foundations/m36-l01/', '/inference/foundations/m36-l02/', '/inference/foundations/m36-l03/', '/inference/foundations/m37-l01/', '/inference/foundations/m37-l02/', '/inference/foundations/m37-l03/', '/inference/intermediate/m38-l01/', '/inference/intermediate/m38-l02/', '/inference/intermediate/m38-l03/', '/inference/intermediate/m39-l01/', '/inference/intermediate/m39-l02/', '/inference/intermediate/m39-l03/', '/inference/intermediate/m40-l01/', '/inference/intermediate/m40-l02/', '/inference/intermediate/m40-l03/', '/inference/intermediate/m41-l01/', '/inference/intermediate/m41-l02/', '/inference/intermediate/m41-l03/', '/inference/intermediate/m42-l01/', '/inference/intermediate/m42-l02/', '/inference/intermediate/m42-l03/', '/inference/intermediate/m21-l01/', '/inference/intermediate/m21-l02/', '/inference/intermediate/m21-l03/', '/inference/kubernetes/', '/inference/intermediate/m43-l01/', '/inference/intermediate/m43-l02/', '/inference/intermediate/m43-l03/', '/labs/m32/', '/labs/m33/', '/labs/m34/', '/labs/m35/', '/labs/m36/', '/labs/m37/', '/labs/m38/', '/labs/m39/', '/labs/m40/', '/labs/m41/', '/labs/m42/', '/labs/m43/'];
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
  for (const path of pages) for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(path);
    await page.locator('.cluster-picture, .pilot-graphic, .lab-row, .live-cluster, .page-header').first().scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} at ${width}`).toBeLessThanOrEqual(width);
    if (width === 768) continue;
    // A visual's buttons are dimmed until it loads, so wait for the one in view.
    const next = page.locator('.scene-next').first();
    if (await next.count()) {
      await next.scrollIntoViewIfNeeded();
      await expect(next).toBeEnabled();
    }
    const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(violations.map(item => ({ path, width, colorScheme, id: item.id, nodes: item.nodes.map(node => node.target) }))).toEqual([]);
  }
});

test('a missing page offers ways back and concepts can be filtered', async ({ page }) => {
  expect((await page.goto('/no-such-page/'))!.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'This path has no endpoint.' })).toBeVisible();
  await page.getByRole('link', { name: 'Find a concept', exact: true }).click();
  await expect(page.locator('.concept-row:visible')).toHaveCount(concepts);
  const filter = page.getByRole('searchbox', { name: 'Filter concepts' });
  await filter.fill('quorum');
  const shown = await page.locator('.concept-row:visible').count();
  expect(shown).toBeGreaterThan(0);
  await expect(page.locator('#concept-results')).toHaveText(`${shown} of ${concepts} shown`);
  await expect(page.locator('.concept-group:visible').first()).toBeVisible();
  await filter.fill('unmatched-fixture-query');
  await expect(page.locator('.concept-group:visible')).toHaveCount(0);
  await expect(page.locator('#concept-empty')).toBeVisible();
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

test('finished labs are remembered on the list', async ({ page }) => {
  await page.goto('/labs/p02/#verify');
  await page.getByRole('button', { name: 'Mark this lab as done' }).click();
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Choose another lab' }).click();
  await expect(page.getByRole('checkbox', { name: 'Done: Get a waiting Pod onto its reserved worker' })).toBeChecked();
  await expect(page.locator('#lab-results')).toHaveText(`1 of ${labPages.length} done`);
});

test('every lab page works at phone width and has no broken steps', async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/labs/');
  const paths = await page.locator('.lab-row h3 a').evaluateAll(links => links.map(link => link.getAttribute('href')!));
  expect(paths).toHaveLength(labPages.length);
  for (const path of paths) {
    await page.goto(path);
    const names = await page.locator('.lab-steps-nav a').allTextContents();
    expect(names.length, path).toBeGreaterThan(2);
    for (const name of names) {
      await page.getByRole('navigation', { name: 'Lab steps' }).getByRole('link', { name, exact: true }).click();
      await expect(page.locator('.lab-step:visible')).toHaveCount(1);
      const finding = page.locator('.lab-step:visible .lab-finding > summary');
      if (await finding.count()) await finding.click();
      await expect(page.locator('.lab-step:visible svg.cluster-picture-svg:visible')).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} ${name}`).toBeLessThanOrEqual(390);
    }
  }
});

test('the header fits from the smallest phone to a tablet held sideways', async ({ page }) => {
  await page.goto('/puzzles/');
  for (const width of [320, 360, 601, 768, 1000, 1001, 1024, 1040, 1100, 1101, 1200, 1201]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `at ${width}`).toBeLessThanOrEqual(0);
  }
});

test('a resource opens from its link and can be found by what it does', async ({ page }) => {
  await page.goto('/resources/#kind-gateway');
  const gateway = page.locator('#kind-gateway');
  await expect(gateway.getByText('kind: Gateway', { exact: false }).first()).toBeVisible();
  await page.getByRole('searchbox', { name: 'Filter resources' }).fill('passwords');
  await expect(page.locator('#kind-secret')).toBeVisible();
  await expect(gateway).toBeHidden();
});
