// Обновление цен прайс-листа ЗРА из Excel.
// Запуск: npm run prices -- путь/к/Прайс-лист_ЗРА.xlsx
// Результат: src/data/zra/prices.json — только опт и розница.
// Колонки «себестоимость» в JSON не попадают и на сайт не уходят.
//
// Ожидаемая структура файла (как в «Прайс-лист_ЗРА_Технопром-2026.xlsx»):
//   листы по порядку: Сталь 20 / 09Г2С · H₂S и CO₂ до 6 % · 12Х18Н10Т
//   строка 4 и ниже: A — наименование с кодом в скобках (только в первой строке группы),
//   B — «DN 15», дальше по PN 1,6 / 16 / 20 / 25 колонки с заголовками «(опт)» и «(розница)».
import ExcelJS from 'exceljs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ORDER = ['КШ', 'КШП', 'КШФ', 'КШН', 'КШТХ', 'ЗК', 'ЗКП', 'ЗКФ', 'ОК'];
const file = process.argv[2];
if (!file) { console.error('Укажите путь к xlsx: npm run prices -- Прайс-лист.xlsx'); process.exit(1); }

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
if (wb.worksheets.length < 3) throw new Error('В файле должно быть 3 листа (по исполнениям)');

const num = v => (typeof v === 'number' ? v : (v && typeof v === 'object' && 'result' in v ? v.result : null));
const txt = v => (v && typeof v === 'object' ? (v.richText ? v.richText.map(x => x.text).join('') : v.result ?? v.text ?? '') : String(v ?? ''));
const out = wb.worksheets.slice(0, 3).map(ws => {
  const fam = {}; let cur = null;
  // колонки опт и розница ищем по заголовку в строке 3, в порядке PN 1,6 / 16 / 20 / 25
  const head = ws.getRow(3); const opt = [], ret = [];
  head.eachCell((c, i) => { const h = txt(c.value).toLowerCase(); if (h.includes('(опт)')) opt.push(i); if (h.includes('розн')) ret.push(i); });
  if (opt.length !== 4 || ret.length !== 4) throw new Error(`Лист «${ws.name}»: в строке 3 ожидалось 4 колонки «опт» и 4 «розница»`);
  ws.eachRow((row, r) => {
    if (r < 4) return;
    const a = txt(row.getCell(1).value), b = txt(row.getCell(2).value);
    if (a) { const m = String(a).match(/\(([^)]+)\)/); cur = m ? m[1].trim() : null; }
    const dn = b.match(/^DN\s*(\d+)/i);
    if (!cur || !dn) return;
    const pn = [0, 1, 2, 3].map(i => {
      const o = num(row.getCell(opt[i]).value), rt = num(row.getCell(ret[i]).value);
      return o && rt ? [o, rt] : null;
    });
    (fam[cur] ??= []).push([+dn[1], ...pn]);
  });
  const miss = ORDER.filter(c => !fam[c]);
  if (miss.length) throw new Error(`Лист «${ws.name}»: нет групп ${miss.join(', ')}`);
  return ORDER.map(c => fam[c]);
});

const dest = fileURLToPath(new URL('../src/data/zra/prices.json', import.meta.url));
writeFileSync(dest, JSON.stringify(out));
console.log(`Готово: ${dest}\n` + out.map((m, i) => `  лист ${i + 1}: ${m.reduce((s, f) => s + f.length, 0)} строк DN`).join('\n'));
