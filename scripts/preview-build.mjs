// Сборка временной копии сайта для просмотра на GitHub Pages.
// Отличия от боевой сборки: закрыта от индексации, ссылки под подкаталог.
// Прайс ЗРА показываем как в main (решение заказчика от 23.12.2026).
// Запуск: BASE_PATH=/имя-репозитория node scripts/preview-build.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const base = (process.env.BASE_PATH ?? '').replace(/\/+$/, '');
rmSync('dist', { recursive: true, force: true });
execFileSync('npx', ['astro', 'build', '--base', base || '/'], { stdio: 'inherit' });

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
