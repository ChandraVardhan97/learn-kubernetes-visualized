import {test,expect,type Locator} from '@playwright/test';
import { labPages, labPagesOf } from '../../src/data/lab-guides';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import {parse} from 'yaml';

const toFix = labPages.filter(page => page.exercise.kind === 'challenge').length;

// Hydration recovery can hide errors while later clicks still appear to work.
const browserErrors=new WeakMap<object,string[]>();
test.beforeEach(async({context})=>{
 const errors:string[]=[];browserErrors.set(context,errors);
 const observe=(page:import('@playwright/test').Page)=>page.on('pageerror',error=>errors.push(error.message));
 context.pages().forEach(observe);context.on('page',observe);
});
test.afterEach(async({context})=>{expect(browserErrors.get(context)??[],'No uncaught browser or hydration errors').toEqual([]);});

test('deleting a Pod on the homepage brings back a new one',async({page})=>{
 await page.goto('/');
 const model=page.locator('.live-cluster');
 const pods=model.getByRole('button',{name:/^Delete Pod/});
 await expect(pods).toHaveCount(3);
 const old=model.getByRole('button',{name:'Delete Pod web-g6p',exact:true});
 await expect(old).toBeEnabled();
 await old.press('Enter');
 await expect(model.getByRole('status')).toContainText('wants three Pods and counts two');
 await expect(model.locator('.live-service')).toContainText('Sending traffic to 2 of 3 Pods');
 // A second delete waits until the first replacement is ready.
 await model.locator('[data-state=Ready] button').first().dispatchEvent('click');
 await expect(model.locator('[data-state=Deleted]')).toHaveCount(1);
 const replacement=model.getByRole('button',{name:'Delete Pod web-k2m',exact:true});
 await expect(replacement).toBeFocused();
 await expect(old).toHaveCount(0);
 await expect(pods).toHaveCount(3);
 await expect(model.locator('.live-service')).toContainText('Sending traffic to 3 of 3 Pods');
 await page.getByRole('link',{name:'Watch the demo',exact:true}).click();
 await expect(page.locator('#demo video')).toBeInViewport();
});

test('parallel lesson tabs preserve completion and bookmarks',async({page,context})=>{
 await page.goto('/learn/foundations/m01-l01/');
 const second=await context.newPage();await second.goto('/learn/intermediate/m07-l01/');
 await second.getByRole('button',{name:'Bookmark lesson',exact:true}).scrollIntoViewIfNeeded();
 await expect(second.getByRole('button',{name:'Bookmark lesson',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Mark complete',exact:true}).scrollIntoViewIfNeeded();
 await page.getByRole('button',{name:'Mark complete',exact:true}).click();
 await second.getByRole('button',{name:'Bookmark lesson',exact:true}).click();
 await page.goto('/curriculum/');
 await expect(page.locator('.progress-panel')).toContainText('1 of 90 lessons');
 await expect(page.locator('[data-lesson][data-done]')).toHaveCount(1);
 await expect(page.locator('[data-lesson=m01-l01]')).toContainText('(completed)');
 await expect(page.locator('.bookmark-list li')).toHaveCount(1);
 await second.close();
});

test('learning path, scene branches, completion and bookmarks work',async({page})=>{
 await page.goto('/curriculum/');
 for(const level of ['foundations','intermediate','advanced']){
  const link=page.locator(`#${level} .module-lessons a`).first();
  const href=await link.getAttribute('href');expect(href).toBeTruthy();
  await page.goto(href!);
  const scene=page.locator('.scene').first();await scene.scrollIntoViewIfNeeded();
  await scene.getByText('See another case',{exact:true}).click();
  const caseLink=scene.locator('.lesson-visual-extras a').first();
  const caseLabel=await caseLink.innerText();
  await caseLink.click();
  const caseHeading=scene.getByRole('heading',{name:caseLabel,exact:true});
  await expect(caseHeading).toBeVisible();
  await expect(scene.getByRole('list',{name:'Steps',exact:true})).toBeVisible();
  await scene.getByRole('link',{name:'Back to the main visual',exact:true}).click();
  await expect(caseHeading).toHaveCount(0);
  const complete=page.getByRole('button',{name:'Mark complete',exact:true});
  await complete.scrollIntoViewIfNeeded();
  await complete.click();
  await page.getByRole('button',{name:'Bookmark lesson',exact:true}).click();
  await page.goto('/curriculum/');
 }
 // A teaching control must update the supported manifest and observed placement together.
 await page.goto('/learn/intermediate/m07-l01/');
 const experiment=page.locator('.mechanism-experiment');
 await experiment.locator('summary').click();
 await experiment.getByRole('checkbox',{name:'It must run on a node with the GPU label'}).check();
 const manifest=parse(await experiment.locator('pre code').innerText());
 expect(manifest.spec.nodeSelector.accelerator).toBe('gpu');
 expect(manifest.spec.containers[0].resources.requests.cpu).toBe('1');
 await expect(experiment.locator('.scene-narration')).toContainText('The Pod goes to worker-b');
 await experiment.getByRole('slider',{name:'CPU request',exact:true}).fill('2');
 expect(parse(await experiment.locator('pre code').innerText()).spec.containers[0].resources.requests.cpu).toBe('2');
 await expect(experiment.locator('.scene-narration')).toContainText('The Pod stays Pending');
 await page.goto('/curriculum/');
 await expect(page.locator('.progress-panel')).toContainText('3 of 90 lessons');
 await expect(page.locator('.bookmark-list li')).toHaveCount(3);
 await page.reload();await expect(page.locator('.progress-panel')).toContainText('3 of 90 lessons');
 const exported=page.waitForEvent('download');await page.getByRole('button',{name:'Export progress'}).click();
 const download=await exported;const exportPath=await download.path();expect(exportPath).toBeTruthy();
 await page.locator('input[type=file]').setInputFiles(exportPath!);
 await expect(page.getByRole('status')).toContainText('Progress imported and merged');
 await expect(page.locator('.progress-panel')).toContainText('3 of 90 lessons');
 const before=await page.evaluate(()=>localStorage.getItem('kubernetes-visualized:progress:v1'));
 await page.locator('input[type=file]').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{not valid')});
 await expect(page.getByRole('status')).toContainText(/JSON|valid|Unexpected|property/i);
 expect(await page.evaluate(()=>localStorage.getItem('kubernetes-visualized:progress:v1'))).toBe(before);
});

test('an opened lesson is remembered, continues, and exports with finished labs',async({page})=>{
 await page.goto('/learn/foundations/m02-l02/');
 await expect(page.locator('.lesson-setup a')).toHaveAttribute('href','/labs/#setup');
 await page.goto('/');
 await expect(page.getByRole('link',{name:'Continue: Desired state and reconciliation'})).toHaveAttribute('href','/learn/foundations/m02-l02/');
 await page.goto('/learn/foundations/m02-l02/');
 const complete=page.getByRole('button',{name:'Mark complete',exact:true});await complete.scrollIntoViewIfNeeded();await complete.click();
 await page.goto('/labs/m06/#verify');await page.locator('[data-lab-done]').evaluate((button:HTMLElement)=>button.click());
 await page.goto('/curriculum/');
 await expect(page.getByRole('link',{name:'Continue: From kubectl to a running Pod'})).toBeVisible();
 await expect(page.locator('.progress-panel')).toContainText(`1 of ${labPagesOf('kubernetes').length} labs`);
 const exported=page.waitForEvent('download');await page.getByRole('button',{name:'Export progress'}).click();const file=await (await exported).path();
 await page.evaluate(()=>localStorage.clear());await page.reload();
 await expect(page.locator('.progress-panel')).toContainText(`0 of ${labPagesOf('kubernetes').length} labs`);
 await page.locator('input[type=file]').setInputFiles(file!);
 await expect(page.locator('.progress-panel')).toContainText(`1 of ${labPagesOf('kubernetes').length} labs`);
 await expect(page.locator('.progress-panel')).toContainText('1 of 90 lessons');
});

test('search finds rendered lesson text and direct anchors resolve',async({page})=>{
 await page.goto('/');await page.keyboard.press('ControlOrMeta+k');
 const search=page.locator('#search-dialog').getByRole('textbox',{name:'Search',exact:true});await search.fill('readiness');
 await expect(page.locator('.pagefind-ui__result').first()).toBeVisible();
 await page.getByRole('button',{name:'Close search'}).click();await page.goto('/concepts/');
 await page.getByRole('searchbox',{name:'Filter concepts'}).fill('readiness');
 const link=page.locator('.concept-row:not([hidden]) a').first();await link.click();
 await expect(page).toHaveURL(/#scene-/);
 const hash=new URL(page.url()).hash;expect(hash).toMatch(/^#scene-/);await expect(page.locator(hash)).toBeVisible();
 await page.goto('/labs/');
 await expect(page.locator('.lab-row:visible')).toHaveCount(labPages.length);
 await page.getByRole('button',{name:`Something to fix ${toFix}`,exact:true}).click();
 await expect(page.locator('.lab-row:visible')).toHaveCount(toFix);
 await page.getByRole('button',{name:`All labs ${labPages.length}`,exact:true}).click();
 await page.getByRole('searchbox',{name:'Find a lab'}).fill('snapshot');
 await expect(page.locator('.lab-row:visible')).toHaveCount(2);
 await expect(page.locator('#m18')).toBeVisible();
 await page.getByRole('searchbox',{name:'Find a lab'}).fill('unmatched-fixture-query');
 await expect(page.locator('#lab-empty')).toBeVisible();
 await page.getByRole('link',{name:'Read the full setup for macOS and Windows',exact:true}).click();
 await expect(page.locator('#setup')).toHaveAttribute('open','');
});

test('old lab links open the right page and the bundle still downloads', async ({page}) => {
 await page.setViewportSize({width: 390, height: 900});
 for (const [old, current, title] of [
  ['m06', 'm06', 'Find out why every request fails'],
  ['m18-offline-restore', 'm18-offline-restore', 'Bring the snapshot back to life in a second cluster'],
  ['m20', 'm20-stateless', 'Bring a web app back from an outage'],
  ['m20-stateful', 'm20-stateful', 'Restore a deleted file and replace its Pod'],
  ['p04', 'p04', 'Grant a ServiceAccount one cross-namespace read'],
 ]) {
  await page.goto('/labs/#' + old);
  await expect(page).toHaveURL(new RegExp('/labs/' + current + '/$'));
  await expect(page.getByRole('heading', {name: title, level: 1})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 }
 await page.goto('/labs/');
 const download = page.waitForEvent('download');
 await page.getByRole('link', {name:'Download the labs', exact:true}).click();
 expect((await download).suggestedFilename()).toBe('kv-labs.zip');
});

test('copy preserves static commands and current interactive YAML', async ({page, context}) => {
 await context.grantPermissions(['clipboard-read', 'clipboard-write']);

 async function copyBlock(pre: Locator) {
  const text = await pre.locator('code').textContent();
  expect(text).toBeTruthy();
  const snippet = pre.locator('..');
  await snippet.getByRole('button', {name: 'Copy code', exact: true}).press('Enter');
  await expect(snippet.getByRole('status')).toHaveText('Copied');
  // Windows clipboard APIs can return CRLF for the same copied lines.
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard.replaceAll('\r\n', '\n')).toBe(text?.replaceAll('\r\n', '\n'));
 }

 await page.goto('/labs/#setup');
 await copyBlock(page.locator('#setup pre').filter({hasText: 'bash setup.sh && source ./lab-env.sh'}));

 await page.goto('/learn/intermediate/m07-l01/');
 await copyBlock(page.locator('pre.astro-code').first());

 const experiment = page.locator('.mechanism-experiment');
 await experiment.locator('summary').click();
 const yaml = experiment.locator('pre');
 await copyBlock(yaml);
 await experiment.getByRole('slider', {name: 'CPU request', exact: true}).fill('2');
 await expect(yaml).toContainText('cpu: "2"');
 await copyBlock(yaml);
});

test('production layout, reduced motion and accessibility',async({page})=>{
 fs.mkdirSync('output/playwright',{recursive:true});
 for(const width of [1440,768,390]){
  await page.setViewportSize({width,height:1000});await page.goto('/');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`output/playwright/home-${width}.png`,fullPage:true});
 }
 await page.reload();await page.keyboard.press('Tab');
 await expect(page.getByRole('link',{name:'Skip to content'})).toBeFocused();
 const menu=page.getByRole('button',{name:'Open learning navigation'});
 await menu.focus();await page.keyboard.press('Enter');
 await expect(page.getByRole('navigation',{name:'Main'}).getByRole('link',{name:'Lessons',exact:true})).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(page.getByRole('button',{name:'Open learning navigation'})).toBeFocused();
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/learn/foundations/m02-l03/#scene-m02-l03-request');
 const scene=page.locator('#scene-m02-l03-request');
 const last=scene.getByRole('button',{name:/^Step 3:/});
 await expect(last).toBeEnabled();await last.press('Enter');
 await expect(scene.getByRole('button',{name:'Start again',exact:true})).toBeVisible();
 const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(results.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);
 const dark=page.getByRole('switch',{name:'Dark mode'});
 await expect(dark).not.toBeChecked();
 await dark.press('Space');
 await expect(dark).toBeChecked();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.reload();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await page.screenshot({path:'output/playwright/lesson-mobile-dark.png',fullPage:false});
});
