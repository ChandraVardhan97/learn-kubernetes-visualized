import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { labPages } from '../../src/data/lab-guides';

test('the link from check.sh marks a lab done and lands on its last step', async ({ page }) => {
  await page.goto('/labs/p05/#checked');
  await expect(page.locator('.lab-checked')).toBeVisible();
  await expect(page).toHaveURL(/\/labs\/p05\/#(?!checked)/);
  await page.reload();
  await expect(page.locator('.lab-checked')).toBeHidden();
  await page.goto('/labs/');
  await expect(page.getByText(`1 of ${labPages.length} done`)).toBeVisible();
});

test('a broken lab keeps its findings and its answer closed until asked for', async ({ page }) => {
  await page.goto('/labs/p05/#logs');
  const finding = page.locator('.lab-finding').first();
  await expect(finding).not.toHaveAttribute('open');
  await finding.locator('summary').click();
  await expect(finding).toHaveAttribute('open');
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(result.violations.map(violation => violation.id)).toEqual([]);
});

test('labs show their check command, except the ones that end with nothing left', async ({ page }) => {
  await page.goto('/labs/p05/');
  await expect(page.locator('.lab-check code')).toHaveText('bash check.sh');
  await page.goto('/labs/m20-stateless/');
  await expect(page.locator('.lab-check code')).toHaveText('bash check.sh m20-stateless');
  await page.goto('/labs/m14/');
  await expect(page.locator('.lab-check')).toHaveCount(0);
});
