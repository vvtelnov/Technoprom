// Какие листы прайс-листа относятся к изделию на странице ЗРА (коды семейств из catalog.ts).
// Изделия, которых нет в прайс-листе (запорно-регулирующий клапан, СППК, БПК), блока цен не получают.
export const PRODUCT_FAMILIES: Record<string, string[]> = {
  'kran-sharovoj': ['КШ', 'КШП', 'КШФ', 'КШН'],
  'kran-sharovoj-trekhkhodovoj': ['КШТХ'],
  'zadvizhka-klinovaya': ['ЗК', 'ЗКП', 'ЗКФ'],
  'klapan-obratnyj': ['ОК'],
};