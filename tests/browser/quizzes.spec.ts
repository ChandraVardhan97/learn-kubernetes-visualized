import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('a missed question comes back on the Review page and a known one waits', async ({ page }) => {
  await page.goto('/learn/foundations/m06-l01/#quiz');
  const quiz = page.locator('.lesson-quiz');
  await quiz.scrollIntoViewIfNeeded();
  await quiz.getByRole('button', { name: 'The port clients call' }).click();
  await expect(quiz.locator('[data-state=wrong]')).toContainText('That is port');
  await expect(quiz.locator('[data-state=right]').first()).toContainText('The port on the Pod');
  await quiz.getByRole('button', { name: 'To the ready Pod', exact: true }).click();
  await quiz.getByRole('button', { name: 'In its EndpointSlices' }).click();
  await expect(quiz.locator('.quiz-result')).toContainText('2 of 3 right');
  expect((await new AxeBuilder({ page }).include('.lesson-quiz').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([]);

  await page.goto('/curriculum/');
  await page.getByRole('link', { name: 'Review 1 question' }).click();
  await expect(page.getByRole('heading', { name: 'Question 1 of 1' })).toBeVisible();
  await page.getByRole('button', { name: 'The port on the Pod' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { name: '1 of 1 right' })).toBeFocused();
  await expect(page.locator('.review-empty')).toContainText('in 2 days');
});
