// Сборка временной копии сайта для просмотра на GitHub Pages.
// Отличия от боевой сборки: без цен ЗРА, закрыта от индексации, ссылки под подкаталог.
// Запуск: BASE_PATH=/имя-репозитория node scripts/preview-build.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const base = (process.env.BASE_PATH ?? '').replace(/\/+$/, '');
const pricePage = 'src/pages/zra/prais-list.astro';

const stub = `---
import PageLayout from '../../layouts/PageLayout.astro';
---
<PageLayout
  title="Прайс-лист — Технопром"
  description="Прайс-лист на запорно-регулирующую арматуру."
  h1="Прайс-лист на запорно-регулирующую арматуру"
  crumbs={[{ name: 'Запорная арматура', href: '/zra/' }, { name: 'Прайс-лист', href: '/zra/prais-list/' }]}
  noindex
>
  <p>Цены в этой тестовой версии не показаны. Уточните их по телефону или почте.</p>
</PageLayout>
`;

// Подменяем страницу с ценами только на время сборки
const original = readFileSync(pricePage, 'utf8');
try {
  writeFileSync(pricePage, stub);
  rmSync('dist', { recursive: true, force: true });
  execFileSync('npx', ['astro', 'build', '--base', base || '/'], { stdio: 'inherit' });
} finally {
  writeFileSync(pricePage, original);
}

const files = readdirSync('dist', { recursive: true }).map((f) => join('dist', f));
const withBase = (url) =>
  !url.startsWith('/') || url.startsWith('//') || (base && url.startsWith(`${base}/`)) ? url : base + url;

for (const file of files.filter((f) => /\.(html|css)$/.test(f))) {
  let text = readFileSync(file, 'utf8');
  text = text.replace(/url\((['"]?)(\/[^)'"]*)\1\)/g, (_, q, url) => `url(${q}${withBase(url)}${q})`);
  if (file.endsWith('.html')) {
    text = text
      .replace(/(\s(?:href|src|poster|action|data-[\w-]+))="(\/[^"]*)"/g, (_, attr, url) => `${attr}="${withBase(url)}"`)
      .replace(/(\ssrcset)="([^"]*)"/g, (_, attr, set) => `${attr}="${set.split(',').map((s) => withBase(s.trim())).join(', ')}"`)
      .replace(/<link rel="canonical"[^>]*>/g, '')
      .replace(/<meta name="robots"[^>]*>/g, '')
      .replace('<head>', '<head><meta name="robots" content="noindex, nofollow">');
  }
  writeFileSync(file, text);
}

// Карта сайта копии не нужна; .nojekyll — чтобы GitHub не выбросил папку _astro
for (const f of files.filter((f) => /sitemap[^/]*\.xml$/.test(f))) rmSync(f);
rmSync('dist/robots.txt', { force: true });
writeFileSync('dist/.nojekyll', '');

// Проверка: каждая внутренняя ссылка и картинка должна вести на существующий файл
const broken = new Set();
for (const file of files.filter((f) => /\.(html|css)$/.test(f))) {
  const text = readFileSync(file, 'utf8');
  const refs = [
    ...[...text.matchAll(/\s(?:href|src|poster)="(\/[^"]*)"/g)].map((m) => m[1]),
    ...[...text.matchAll(/\ssrcset="([^"]*)"/g)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(' ')[0])),
    ...[...text.matchAll(/url\(['"]?(\/[^)'"]*)/g)].map((m) => m[1]),
  ];
  for (const ref of refs) {
    let path = ref.split(/[?#]/)[0];
    if (base && !path.startsWith(`${base}/`)) { broken.add(`${file}: ${ref} (мимо подкаталога)`); continue; }
    path = join('dist', path.slice(base.length));
    if (path.endsWith('/')) path = join(path, 'index.html');
    if (!existsSync(path)) broken.add(`${file}: ${ref}`);
  }
}
if (broken.size) {
  console.error([...broken].join('\n'));
  process.exit(1);
}
console.log(`Копия для просмотра собрана в dist/ (подкаталог: ${base || 'нет'}), битых ссылок нет.`);
