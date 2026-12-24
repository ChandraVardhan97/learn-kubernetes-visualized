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
  { name: 'labs', url: '/labs/m02/', title: 'Kubernetes labs for your own laptop' },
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
  for (const { name, url, title } of pages.filter(item => !only.size || only.has(item.name))) {
    await page.goto(origin + url);
    const drawing = page.locator('.cluster-picture-svg').first();
    await drawing.waitFor({ state: 'attached' });
    await page.evaluate(async heading => {
      const pictures = [...document.querySelectorAll('.cluster-picture-svg')];
      const picture = pictures.find(item => item.dataset.direction === 'across') ?? pictures[0];
      const side = picture.dataset.direction === 'down';
      document.body.innerHTML = `<div class="share"><h1></h1><div class="cluster-picture"></div><p><img src="/favicon.svg" alt="">learn-k8s.chandubodduluri.com</p></div><style>
        body{margin:0;overflow:hidden}.share{box-sizing:border-box;position:fixed;inset:0;padding:50px 60px 44px;background:#1c3fb5;color:#fff;display:grid;gap:22px 50px;
          grid-template:${side ? '"title picture" 1fr "brand picture" auto / 1fr 470px' : '"title" auto "picture" minmax(0,1fr) "brand" auto / 1fr'}}
        .share h1{grid-area:title;margin:0;color:#fff;font:800 ${heading.length > 34 ? 56 : 68}px/1.04 var(--heading);font-stretch:112%;letter-spacing:-.025em;max-width:none}
        .share .cluster-picture{grid-area:picture;min-height:0;min-width:0;display:grid;container:none}
        .share svg{display:block!important;width:100%!important;height:100%!important;max-width:none!important;min-height:0}
        .share p{grid-area:brand;margin:0;display:flex;align-items:center;gap:16px;font:600 28px var(--body);color:#fff}.share img{width:48px;height:48px}</style>`;
      document.querySelector('.share h1').textContent = heading;
      document.querySelector('.share .cluster-picture').append(picture);
      const box = picture.getBBox();
      picture.setAttribute('viewBox', `${box.x - 14} ${box.y - 14} ${box.width + 28} ${box.height + 28}`);
      await document.fonts.ready;
      await document.querySelector('.share img').decode();
    }, title ?? await page.locator('h1').innerText());
    await page.screenshot({ path: `public/share/${name}.jpg`, type: 'jpeg', quality: 86 });
    console.log(name);
  }
} finally {
  await browser.close();
}
