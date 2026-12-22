// Справочник прайс-листа ЗРА. Цены — в prices.json (генерируется: npm run prices -- файл.xlsx).
// prices.json: [исполнение 0..2][тип 0..8] → строки [DN, PN1.6, PN16, PN20, PN25], где PN = [опт, розница] | null
import pricesJson from './prices.json';

export type Pair = [number, number];
export type Row = [number, Pair | null, Pair | null, Pair | null, Pair | null];
export const PRICES = pricesJson as unknown as Row[][][];

export const PN = [1.6, 16, 20, 25] as const;
export const PNL = ['1,6', '16,0', '20,0', '25,0'] as const;

export interface Material { k: string; n: string; nl: string; s: string }
export const MATERIALS: Material[] = [
  { k: 'Ст 20 / 09Г2С', n: 'Сталь 20, сталь 09Г2С', nl: 'сталь 20, сталь 09Г2С', s: 'Общепромышленное исполнение' },
  { k: 'H₂S и CO₂ ≤ 6 %', n: 'Сталь 20, сталь 09Г2С, для сред с H₂S и CO₂ до 6 %', nl: 'сталь 20, сталь 09Г2С, для сред с H₂S и CO₂ до 6 %', s: 'Сероводородостойкое исполнение' },
  { k: '12Х18Н10Т', n: 'Сталь 12Х18Н10Т', nl: 'сталь 12Х18Н10Т', s: 'Коррозионностойкая сталь' },
];

export type Kind = 'kr' | 'zd' | 'ok';
export type Conn = 'muf' | 'pri' | 'fl' | 'sn';
export const KINDS: Record<Kind, string> = { kr: 'Краны шаровые', zd: 'Задвижки клиновые', ok: 'Клапаны обратные' };
export const CONNS: Record<Conn, string> = { muf: 'Муфтовое', pri: 'Приварное', fl: 'Фланцевое', sn: 'Штуцерно-ниппельное' };

export interface Family { c: string; t: Kind; cn: Conn | null; three?: boolean; n: string; d: string }
// Порядок совпадает с порядком групп в prices.json (и в Excel).
export const FAMILIES: Family[] = [
  { c: 'КШ', t: 'kr', cn: 'muf', n: 'Кран шаровой муфтовый', d: 'Резьбовое присоединение к трубопроводам малых диаметров.' },
  { c: 'КШП', t: 'kr', cn: 'pri', n: 'Кран шаровой приварной', d: 'Вваривается в трубопровод, без фланцевых разъёмов.' },
  { c: 'КШФ', t: 'kr', cn: 'fl', n: 'Кран шаровой фланцевый', d: 'Фланцевое присоединение, демонтаж без резки трубы.' },
  { c: 'КШН', t: 'kr', cn: 'sn', n: 'Кран шаровой штуцерно-ниппельный', d: 'Для импульсных и дренажных линий, обвязки приборов.' },
  { c: 'КШТХ', t: 'kr', cn: null, three: true, n: 'Кран шаровой трёхходовой', d: 'Переключение потока между линиями, подключение манометров.' },
  { c: 'ЗК', t: 'zd', cn: 'muf', n: 'Задвижка клиновая муфтовая', d: 'Полное перекрытие потока, резьбовое присоединение.' },
  { c: 'ЗКП', t: 'zd', cn: 'pri', n: 'Задвижка клиновая приварная', d: 'Полное перекрытие потока, вварка в трубопровод.' },
  { c: 'ЗКФ', t: 'zd', cn: 'fl', n: 'Задвижка клиновая фланцевая', d: 'Полное перекрытие потока, фланцевое присоединение.' },
  { c: 'ОК', t: 'ok', cn: null, n: 'Клапан обратный', d: 'Пропускает среду в одном направлении, защищает от обратного потока.' },
];

// Цена в строке по индексу PN 0..3 (или null, если такого исполнения нет)
export const cell = (r: Row, j: number) => r[j + 1] as Pair | null;
export const rowsOf = (m: number, f: number) => PRICES[m][f];
export const rowOf = (m: number, f: number, dn: number) => PRICES[m][f].find(r => r[0] === dn);
export const price = (m: number, f: number, dn: number, p: number): Pair | null => { const r = rowOf(m, f, dn); return r ? cell(r, p) : null; };
export const ALL_DN = [...new Set(PRICES.flat(2).map(r => r[0]))].sort((a, b) => a - b);
export const nf = (n: number) => Math.round(n).toLocaleString('ru-RU');
export const rub = (n: number) => `${nf(n)} ₽`;
export const dnRange = (m: number, f: number) => { const r = rowsOf(m, f); return r.length > 1 ? `${r[0][0]}–${r[r.length - 1][0]}` : String(r[0][0]); };
export const desig = (f: number, dn: number, p: number | null) => `${FAMILIES[f].c} DN ${dn}${p != null ? ` PN ${PNL[p]}` : ''}`;
// Адрес листа на странице: #list-ksh, #list-kshf …
const TR: Record<string, string> = { К: 'k', Ш: 'sh', П: 'p', Ф: 'f', Н: 'n', Т: 't', Х: 'h', З: 'z', О: 'o' };
export const slug = (c: string) => 'list-' + [...c].map(ch => TR[ch] ?? ch).join('');
