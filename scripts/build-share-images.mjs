// Draws the picture that LinkedIn, X or Slack shows next to a shared link: the page's title and its own first drawing.
// Run `npm run build` and `npm run preview -- --port 4322`, then `npm run build:share`.
// Add page names to redo only those: `npm run build:share -- m01-l01 lab-m06`.
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const origin = process.env.KV_BASE_URL ?? 'http://127.0.0.1:4322';
const only = new Set(process.argv.slice(2));
const pages = [
  { name: 'home', url: '/learn/foundations/m06-l01/', title: 'Kubernetes, Visualized' },
  { name: 'lessons', url: '/learn/foundations/m05-l01/', title: 'Learn Kubernetes one idea at a time' },
  { name: 'inference', url: '/inference/foundations/m32-l02/', title: 'Serve a model, from first token to a full fleet' },
  { name: 'labs', url: '/labs/m02/', title: 'Kubernetes labs for your own laptop' },
  { name: 'puzzles', url: '/puzzles/no-endpoints/', title: 'Can you fix this cluster?' },
  { name: 'stuck-pod', url: '/stuck-pod/', title: 'Why is my Pod stuck?', press: 'Stuck in Pending' },
];
for (const path of readdirSync('dist', { recursive: true })) {
  if (!path.endsWith('index.html')) continue;
  const name = readFileSync(`dist/${path}`, 'utf8').match(/property="og:image" content="[^"]*\/share\/([\w-]+)\.jpg"/)?.[1];
  if (name && !pages.some(page => page.name === name)) pages.push({ name, url: `/${path.replace('index.html', '')}` });
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  mkdirSync('public/share', { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce', colorScheme: 'light' });
  for (const { name, url, title, press } of pages.filter(item => !only.size || only.has(item.name))) {
    await page.goto(origin + url);
    if (press) await page.getByRole('button', { name: press }).click();
    const drawing = page.locator('.cluster-picture-svg, .puzzle-cluster').first();
    await drawing.waitFor({ state: 'attached' });
    await page.evaluate(async heading => {
      const pictures = [...document.querySelectorAll('.cluster-picture-svg, .puzzle-cluster')];
      const picture = pictures.find(item => item.dataset.direction === 'across') ?? pictures[0];
      const board = picture.matches('.puzzle-cluster');
      const side = board || picture.dataset.direction === 'down';
      document.body.innerHTML = `<div class="share"><h1></h1><div class="cluster-picture"></div><p><img src="/favicon.svg" alt="">learn-k8s.chandubodduluri.com</p></div><style>
        body{margin:0;overflow:hidden}.share{box-sizing:border-box;position:fixed;inset:0;padding:50px 60px 44px;background:#1c3fb5;color:#fff;display:grid;gap:22px 50px;
          grid-template:${side ? `"title picture" 1fr "brand picture" auto / 1fr ${board ? 600 : 470}px` : '"title" auto "picture" minmax(0,1fr) "brand" auto / 1fr'}}
        .share h1{grid-area:title;margin:0;color:#fff;font:800 ${heading.length > 34 ? 56 : 68}px/1.04 var(--heading);font-stretch:112%;letter-spacing:-.025em;max-width:none}
        .share .cluster-picture{grid-area:picture;min-height:0;min-width:0;display:grid;container:none}
        .share svg{display:block!important;width:100%!important;height:100%!important;max-width:none!important;min-height:0}
        .share .cluster-picture:has(.puzzle-cluster){align-content:center}.share .puzzle-cluster :is(p,ul){margin:0;padding-left:0}.share .puzzle-service{padding:13px 26px!important}.share ul{list-style:none}
        .share > p{grid-area:brand;margin:0;display:flex;align-items:center;gap:16px;font:600 ${board ? 24 : 28}px var(--body);white-space:nowrap;color:#fff}.share img{width:48px;height:48px}</style>`;
      document.querySelector('.share h1').textContent = heading;
      document.querySelector('.share .cluster-picture').append(picture);
      const box = board || picture.getBBox();
      if (!board) picture.setAttribute('viewBox', `${box.x - 14} ${box.y - 14} ${box.width + 28} ${box.height + 28}`);
      await document.fonts.ready;
      await document.querySelector('.share img').decode();
    }, title ?? await page.locator('h1').innerText());
    await page.screenshot({ path: `public/share/${name}.jpg`, type: 'jpeg', quality: 86 });
    console.log(name);
  }
} finally {
  await browser.close();
}
