import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('a hand repair comes undone, and the lasting one is remembered', async ({ page }) => {
  await page.goto('/puzzles/no-endpoints/');
  const puzzle = page.locator('.puzzle');
  await puzzle.getByRole('button', { name: 'Service', exact: true }).click();
  await expect(puzzle.locator('.puzzle-output')).toContainText('app=shop-web');

  await puzzle.getByRole('button', { name: /Give a Pod the label/ }).click();
  await expect(puzzle.locator('.puzzle-now')).toContainText('You');
  await puzzle.getByRole('button', { name: 'Pause' }).click();
  await puzzle.getByRole('button', { name: 'Next step' }).click();
  await expect(puzzle.locator('.puzzle-story > li')).not.toHaveCount(0);
  await puzzle.getByRole('button', { name: 'Skip to the end' }).click();
  await expect(puzzle.getByRole('heading', { name: 'It worked, until a Pod went away' })).toBeFocused();
  await expect(puzzle.locator('.puzzle-client')).toHaveAttribute('data-works', 'false');

  await puzzle.getByRole('button', { name: 'Undo and try again' }).click();
  await expect(puzzle.getByRole('heading', { name: 'Make one change' })).toBeFocused();
  await puzzle.getByRole('button', { name: /Correct the Service/ }).click();
  await puzzle.getByRole('button', { name: 'Skip to the end' }).click();
  await expect(puzzle.getByRole('heading', { name: 'Fixed, and it lasts' })).toBeVisible();
  await expect(puzzle.getByRole('link', { name: 'Next: The right door' })).toHaveAttribute('href', '/puzzles/wrong-port/');
  await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished)));
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([]);

  await page.goto('/puzzles/');
  await expect(page.locator('[data-puzzle=no-endpoints]')).toHaveAttribute('data-done', '');
  await expect(page.locator('[data-puzzle][data-done]')).toHaveCount(1);
});

test('with reduced motion the whole story appears at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/puzzles/blocked-drain/');
  await page.getByRole('button', { name: /Add a third Pod/ }).click();
  await expect(page.getByRole('heading', { name: 'Fixed, and it lasts' })).toBeVisible();
  await page.getByText('See what happened, step by step').click();
  await expect(page.locator('.puzzle-story > li').first()).toContainText('You scale the Deployment to three');
});
