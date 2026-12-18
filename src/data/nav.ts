// Список изделий для меню, подвала и маршрутов.
// На шаге 2 переедет в коллекцию products.
export interface NavProduct {
  slug: string;
  name: string;
  fullName: string;
  direction: 'ust' | 'zra';
}

export const products: NavProduct[] = [
  { slug: 'mbsnu', name: 'МБСНУ', fullName: 'Мобильная блочная сепарационно-наливная установка', direction: 'ust' },
  { slug: 'pkios', name: 'ПКИОС', fullName: 'Передвижной комплекс исследования и освоения скважин', direction: 'ust' },
  { slug: 'mupn', name: 'МУПН', fullName: 'Мобильная установка подготовки нефти', direction: 'ust' },
  { slug: 'mupsv', name: 'МУПСВ', fullName: 'Мобильная установка предварительного сброса воды', direction: 'ust' },
  { slug: 'mdns', name: 'МДНС', fullName: 'Мобильная дожимная насосная станция', direction: 'ust' },
  { slug: 'sikn', name: 'СИКН', fullName: 'Система измерения количества и показателей качества нефти', direction: 'ust' },
  { slug: 'kran-sharovoj', name: 'Кран шаровой', fullName: 'Фланцевый, для нефти, газа и воды', direction: 'zra' },
  { slug: 'klapan-zaporno-reguliruyushchij', name: 'Клапан запорно-регулирующий', fullName: 'Для трубопроводов и блочных установок', direction: 'zra' },
  { slug: 'zadvizhka-klinovaya', name: 'Задвижка клиновая', fullName: 'Для нефти, газа и воды', direction: 'zra' },
  { slug: 'klapan-obratnyj', name: 'Клапан обратный', fullName: 'Защита от обратного потока среды', direction: 'zra' },
  { slug: 'sppk', name: 'Клапан предохранительный (СППК)', fullName: 'Защита оборудования от превышения давления', direction: 'zra' },
  { slug: 'bpk', name: 'Блок переключающих устройств (БПК)', fullName: 'Переключение рабочего и резервного предохранительных клапанов', direction: 'zra' },
  { slug: 'kran-sharovoj-trekhkhodovoj', name: 'Краны шаровые трёхходовые под манометр', fullName: 'Подключение и отключение манометров', direction: 'zra' },
];

export const productUrl = (p: NavProduct) =>
  `/${p.direction === 'zra' ? 'zra' : 'oborudovanie'}/${p.slug}/`;

export const mainNav = [
  { href: '/proizvodstvo/', label: 'Производство' },
  { href: '/#pole', label: 'Завод в поле' },
  { href: '/proekty/', label: 'Проекты' },
  { href: '/dokumenty/', label: 'Документы' },
  { href: '/kontakty/', label: 'Контакты' },
];
