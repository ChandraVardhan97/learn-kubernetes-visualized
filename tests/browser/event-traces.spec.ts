import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const service = '/learn/foundations/m06-l01/';
const serviceId = 'm06-l01-dataplane';
const pod = '/learn/foundations/m02-l03/';
const podId = 'm02-l03-request';

test('curriculum traces expose each decision and open the right practice exercise', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const examples = [
    {
      lesson: '/learn/foundations/m05-l02/', scene: 'm05-l02-rollout', label: 'Follow the update, Pod by Pod',
      event: 'count-replacement', title: 'Now it counts',
      field: 'Available Pods (old / new)', before: '3 / 0', after: '3 / 1', practice: '/labs/m05/',
    },
    {
      lesson: '/learn/intermediate/m07-l02/', scene: 'm07-l02-affinity', label: 'Follow the scheduler’s choice',
      event: 'filter-workers', title: 'Cross out who does not fit',
      field: 'Workers that are still possible', before: 'worker-a, worker-b, worker-c', after: 'worker-a, worker-c', practice: '/labs/m07/',
    },
    {
      lesson: '/learn/advanced/m14-l02/', scene: 'm14-l02-watch-cursor', label: 'Follow a reader that watches for changes',
      event: 'history-expired', title: 'The bookmark is too old',
      field: 'Answer to the watch', before: 'Please continue from B', after: '410 Gone', practice: '/labs/m15/',
    },
    {
      lesson: '/learn/intermediate/m08-l02/', scene: 'm08-l02-directions', label: 'Follow a request through the rules',
      event: 'test-blocked-request', title: 'Try it again',
      field: 'Request from m08-client', before: 'HTTP_OK', after: 'HTTP_FAILED', practice: '/labs/m08/',
    },
    {
      lesson: '/learn/intermediate/m10-l01/', scene: 'm10-l01-claims', label: 'Follow the data to the new Pod',
      event: 'reuse-bound-claim', title: 'It gets the old storage',
      field: 'Who uses data-ledger-1', before: 'The old Pod', after: 'The new Pod',
      practice: '#practice-replace-one-member-and-inspect-continuity',
    },
    {
      lesson: '/learn/advanced/m16-l03/', scene: 'm16-l03-operator-repair-gc', label: 'Follow the repair of a lost child',
      event: 'restore-owned-configmap', title: 'Make a new one',
      field: 'ConfigMap m16', before: 'Gone', after: 'New UID, same parent', practice: '/labs/m16/',
    },
    {
      lesson: '/learn/foundations/m05-l03/', scene: 'm05-l03-probes', label: 'See what each probe does',
      event: 'restart-container', title: 'It hangs, so start it again',
      field: 'Pod UID / restarts', before: 'Same Pod UID / 0', after: 'Same Pod UID / 1', practice: '/labs/m05/',
    },
    {
      lesson: '/learn/foundations/m06-l02/', scene: 'm06-l02-dns', label: 'Follow the lookup of a name',
      event: 'resolve-without-backends', title: 'DNS is fine, the request is not',
      field: 'Answer of DNS / Pods behind it', before: '10.96.0.42 / 2', after: '10.96.0.42 / 0', practice: '/labs/m06/',
    },
    {
      lesson: '/learn/intermediate/m10-l03/', scene: 'm10-l03-termination', label: 'Follow a Pod while it shuts down',
      event: 'mark-terminating-endpoint', title: 'The Service forgets it',
      field: 'Entry in the EndpointSlice', before: 'ready=true, terminating=false', after: 'ready=false, terminating=true',
      practice: '#practice-watch-the-endpoint-while-the-pod-exits',
    },
    {
      lesson: '/learn/intermediate/m11-l01/', scene: 'm11-l01-authorization', label: 'Follow a yes and a no',
      event: 'reject-delete', title: 'The answer is no',
      field: 'Answer to the same app', before: 'List Pods → 200 OK', after: 'Delete Pod → 403 Forbidden', practice: '/labs/m11/',
    },
    {
      lesson: '/learn/intermediate/m13-l02/', scene: 'm13-l02-hpa-loop', label: 'See why the HPA waits before it shrinks',
      event: 'retain-higher-recommendation', title: 'But not yet',
      field: 'Results of the last five minutes', before: '6 Pods, 2 Pods', after: '6 Pods wins',
      practice: '#practice-watch-all-checkpoints-not-just-the-desired-count',
    },
    {
      lesson: '/learn/advanced/m14-l03/', scene: 'm14-l03-finalizer-hold', label: 'Follow a deletion that has to wait',
      event: 'read-pending-deletion', title: 'It is still there',
      field: 'ConfigMap', before: 'No date, with a finalizer', after: 'With a date and a finalizer', practice: '/labs/m14/',
    },
    {
      lesson: '/learn/foundations/m06-l03/', scene: 'm06-l03-startup', label: 'Follow an app that crashes',
      event: 'read-previous-logs', title: 'Read its last words',
      field: 'What you know', before: 'CrashLoopBackOff, exit code 1', after: 'APP_CONFIG is required',
      practice: '#practice-reproduce-a-crash-loop',
    },
    {
      lesson: '/learn/intermediate/m09-l02/', scene: 'm09-l02-binding', label: 'Find out why a claim is Pending',
      event: 'compare-missing-class', title: 'This one waits for ever',
      field: 'Two claims that are Pending', before: 'standard: waits for a Pod', after: 'p03-missing: this class does not exist',
      practice: '/labs/p03/',
    },
    {
      lesson: '/learn/advanced/m14-l02/', scene: 'm14-l02-apply-owners', label: 'Follow two people who change the same field',
      event: 'reject-conflicting-value', title: 'The API server says no',
      field: 'Answer / value now', before: 'Not answered / git-declared', after: '409 Conflict / git-declared',
      practice: '#practice-capture-a-conflict-instead-of-suppressing-it',
    },
    {
      lesson: '/learn/foundations/m04-l03/', scene: 'm04-l03-config', label: 'Follow a changed ConfigMap',
      event: 'refresh-projection', title: 'The file is new, the variable is not',
      field: 'What the container sees', before: 'MODE=training / color=blue', after: 'MODE=training / color=green',
      practice: '#practice-predict-configuration-refresh',
    },
    {
      lesson: '/learn/intermediate/m12-l03/', scene: 'm12-l03-metrics-pipeline', label: 'Follow one number',
      event: 'record-scrape-failure', title: 'The way is cut',
      field: 'up for this app', before: '1', after: '0', practice: '#practice-follow-one-metric',
    },
    {
      lesson: '/learn/advanced/m18-l01/', scene: 'm18-l01-etcd-quorum', label: 'See when etcd stops saving',
      event: 'lose-majority', title: 'Two are gone',
      field: 'Members / saving', before: '2 of 3 / works', after: '1 of 3 / fails',
      practice: '#practice-test-quorum-in-disposable-kind',
    },
    {
      lesson: '/learn/foundations/m01-l03/', scene: 'm01-l03-port-path', label: 'Follow a request into a container',
      event: 'forward-to-container', title: 'Docker passes it on',
      field: 'Where the connection goes', before: '127.0.0.1:8080', after: 'Port 80 in the container',
      practice: '#walkthrough-publish-a-local-training-port',
    },
    {
      lesson: '/learn/foundations/m03-l03/', scene: 'm03-l03-context', label: 'See where a command goes',
      event: 'override-namespace', title: 'Ask for another one, once',
      field: 'Namespace / value', before: 'kv-context-a / blue', after: 'kv-context-b / green',
      practice: '#practice-compare-two-namespaces',
    },
    {
      lesson: '/learn/advanced/m15-l03/', scene: 'm15-l03-lease-election', label: 'Follow the change of the boss',
      event: 'transfer-scheduler-lease', title: 'B takes over',
      field: 'Name on the sheet', before: 'Controller A', after: 'Controller B',
      practice: '#practice-observe-a-live-lease-handoff',
    },
    {
      lesson: '/learn/advanced/m17-l01/', scene: 'm17-l01-cpu-memory-boundary', label: 'Compare the two limits',
      event: 'compare-limit-results', title: 'Slow or dead',
      field: 'What you see at the limit', before: 'CPU: Running, and nr_throttled goes up', after: 'Memory: OOMKilled, and the Pod is Failed',
      practice: '#practice-explain-the-observed-termination',
    },
    {
      lesson: '/learn/advanced/m19-l01/', scene: 'm19-l01-gitops-loop', label: 'Follow the repair of a change by hand',
      event: 'detect-live-drift', title: 'Compare the two',
      field: 'File / cluster', before: 'git-declared / git-declared', after: 'git-declared / manual-drift',
      practice: '/labs/m19/',
    },
    {
      lesson: '/learn/advanced/m20-l01/', scene: 'm20-l01-stateless-recovery', label: 'Follow the repair from start to end',
      event: 'verify-client-recovery', title: 'Ask as the guest again',
      field: 'Request from the same client', before: 'Fails', after: '200 OK from m20-web',
      practice: '/labs/m20-stateless/',
    },
  ];
  for (const example of examples) {
    await page.goto(example.lesson + '#scene-' + example.scene);
    const trace = page.locator('#trace-' + example.scene);
    await expect(trace.getByText(example.label, { exact: true })).toBeVisible();
    await trace.getByText(example.label, { exact: true }).click();
    const sequence = trace.getByRole('button', { name: 'List', exact: true });
    await sequence.click();
    await expect(sequence).toHaveAttribute('aria-pressed', 'true');
    await expect(trace.getByRole('list', { name: 'All steps in order' }).getByRole('link').first())
      .toHaveAttribute('aria-current', 'step');
    await trace.getByRole('link', { name: new RegExp(example.title) }).click();
    const evidence = trace.getByRole('region', { name: 'This step' });
    await expect(evidence).toContainText(example.field);
    await expect(evidence.getByRole('definition')).toHaveText([example.before, example.after]);
    const url = new URL(page.url());
    expect(url.searchParams.get('event')).toBe(example.event);
    await page.reload();
    await expect(evidence.getByRole('heading', { name: example.title, exact: true })).toBeVisible();
    await expect(trace.locator('.trace-lab a')).toHaveAttribute('href', example.practice);
    if (example.practice.startsWith('#')) {
      await expect(page.locator(example.practice)).toHaveCount(1);
    }
  }
});

test('the Service diagram and sequence inspect the same shareable event', async ({ page }) => {
  await page.goto(service + '#scene-' + serviceId);
  const trace = page.locator('#trace-' + serviceId);
  await trace.getByText('Follow one request', { exact: true }).click();
  await expect(trace.getByRole('button', { name: 'Diagram', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const evidence = trace.getByRole('region', { name: 'This step' });
  await expect(evidence).toContainText('Write down who is ready');
  await trace.getByRole('button', { name: 'List', exact: true }).click();
  const match = trace.getByRole('link', { name: /Change the address on the way/ });
  await match.click();
  await expect(match).toHaveAttribute('aria-current', 'step');
  await expect(evidence).toContainText('10.96.0.42:8080');
  await expect(evidence).toContainText('10.244.1.7:80');
  const eventUrl = page.url();
  expect(eventUrl).toContain('event=rewrite-destination');
  await trace.getByRole('button', { name: 'Diagram', exact: true }).click();
  await expect(evidence).toContainText('Change the address on the way');
  await page.goBack();
  await expect(evidence).toContainText('Write down who is ready');
  await page.goto(eventUrl);
  await expect(evidence).toBeVisible();
  await expect(evidence).toContainText('Change the address on the way');
  const timeline = trace.getByRole('slider', { name: 'Move through the steps' });
  const start = Number(await timeline.inputValue());
  await trace.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(async () => Number(await timeline.inputValue())).toBeGreaterThan(start + 100);
  await trace.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(trace.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  expect(page.url()).toBe(eventUrl);
  await trace.getByText('Show the answer', { exact: true }).click();
  await expect(trace.getByText('DNS still gives you the address of the Service.', { exact: false })).toBeVisible();
  await trace.getByRole('link', { name: 'Check this in the Service lab' }).click();
  await expect(page.getByRole('heading', { name: 'Find out why every request fails' })).toBeVisible();
});

test('the Pod trace distinguishes API acceptance, binding, and readiness', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pod + '?scene=' + podId + '&event=bind-pod#trace-' + podId);
  const trace = page.locator('#trace-' + podId);
  const evidence = trace.getByRole('region', { name: 'This step' });
  await expect(evidence).toContainText('spec.nodeName');
  await expect(evidence).toContainText('worker-a');
  const timeline = trace.getByRole('slider', { name: 'Move through the steps' });
  await timeline.press('Home');
  await expect(evidence).toContainText('Send the Pod');
  await timeline.press('ArrowRight');
  await expect(evidence).toContainText('Save the Pod');
  await trace.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(evidence).toContainText('Report that it is Ready');
  await expect(trace.locator('.trace-pulse')).toHaveCount(0);
  await trace.getByRole('button', { name: 'List', exact: true }).click();
  const endPosition = await timeline.inputValue();
  const currentUrl = page.url();
  const copy = evidence.getByRole('button', { name: 'Copy link to this step', exact: true });
  await expect(copy).toBeVisible();
  await copy.press('Enter');
  await expect(evidence.getByRole('status')).toHaveText('Link copied');
  const copiedUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(copiedUrl).toBe(new URL('?scene=' + podId + '&event=report-ready#trace-' + podId, currentUrl).href);
  await expect(timeline).toHaveValue(endPosition);
  expect(page.url()).toBe(currentUrl);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const accessibility = await new AxeBuilder({ page }).include('#trace-' + podId)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(accessibility.violations.map(violation => violation.id)).toEqual([]);
  await page.goto(copiedUrl);
  await expect(evidence.getByRole('heading', { name: 'Report that it is Ready', exact: true })).toBeVisible();
});

test('site shortcuts have focus-safe help and GitHub links reach their destinations', async ({ page }) => {
  await page.goto('/');
  const source = page.getByRole('link', { name: 'View repository on GitHub' });
  await expect(source).toHaveAttribute('href', 'https://github.com/ChandraVardhan97/learn-kubernetes-visualized');
  const guide = page.getByRole('button', { name: 'Keyboard shortcuts', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await guide.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('go to the previous or next step');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(guide).toBeFocused();
  await page.keyboard.press('?');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  const search = page.getByRole('textbox', { name: 'Search', exact: true });
  await search.fill('what');
  await search.press('?');
  await expect(search).toHaveValue('what?');
  await expect(dialog).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Contribute on GitHub' })).toHaveAttribute('href', /\/blob\/main\/CONTRIBUTING\.md$/);
  await expect(page.getByRole('link', { name: 'Chandu B', exact: true })).toHaveAttribute('href', 'https://www.linkedin.com/in/chandubodduluri/');
});
