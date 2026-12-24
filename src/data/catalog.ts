// Каталог «Продукция» для телефона: порядок плиток, фильтры и картинки.
// Названия, описания, пункты и ссылки берутся из scene.ts по номеру позиции —
// тексты правятся в одном месте и для сцены, и для каталога.
import type { ImageMetadata } from 'astro';
import { positions } from './scene';

export const filters = [
  { key: 'all', label: 'Все' },
  { key: 'ust', label: 'Установка' },
  { key: 'gaz', label: 'Газ' },
  { key: 'naliv', label: 'Налив' },
  { key: 'arm', label: 'Арматура' },
] as const;

type Cat = Exclude<(typeof filters)[number]['key'], 'all'>;

/** pos — номер позиции в scene.ts (с 1), img — имя файла в src/assets/catalog, wide — плитка на всю ширину */
const order: { pos: number; cat: Cat; img: string; wide?: boolean }[] = [
  { pos: 15, cat: 'ust', img: 'kat-mbsnu', wide: true },
  { pos: 6, cat: 'ust', img: 'kat-separator' },
  { pos: 7, cat: 'ust', img: 'kat-otstojnik' },
  { pos: 8, cat: 'ust', img: 'kat-emkosti-nefti' },
  { pos: 10, cat: 'gaz', img: 'kat-gazoseparatory' },
  { pos: 11, cat: 'gaz', img: 'kat-uzel-uchyota-gaza' },
  { pos: 18, cat: 'naliv', img: 'kat-naliv-avtocistern' },
  { pos: 3, cat: 'ust', img: 'kat-blok-reguliruyushchij' },
  { pos: 12, cat: 'gaz', img: 'kat-fakel' },
  { pos: 5, cat: 'ust', img: 'kat-podogrevatel' },
  { pos: 14, cat: 'naliv', img: 'kat-sikn' },
  { pos: 17, cat: 'naliv', img: 'kat-emkosti-naliva' },
  { pos: 9, cat: 'ust', img: 'kat-drenazhnaya-emkost' },
  { pos: 13, cat: 'ust', img: 'kat-sikv' },
  { pos: 4, cat: 'ust', img: 'kat-operatornaya-des' },
  { pos: 2, cat: 'arm', img: 'kat-zra' },
  { pos: 16, cat: 'arm', img: 'kat-brs' },
  { pos: 1, cat: 'arm', img: 'kat-stoyaki' },
];

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/catalog/*.webp', { eager: true });

export const catalog = order.map((item) => {
  const file = files[`../assets/catalog/${item.img}.webp`];
  const card = positions[item.pos - 1];
  // Опечатка в номере или имени файла должна ронять сборку, а не давать пустую плитку
  if (!file || !card) throw new Error(`catalog.ts: нет картинки «${item.img}» или позиции ${item.pos}`);
  return { ...item, ...card, image: file.default };
});
