// Реестр фотографий сайта. Файлы лежат в src/assets/photos/<ключ>.jpg (их кладёт `npm run photos`),
// здесь — подпись для читателей (alt) и особенности показа.
// Чтобы заменить фото: поправьте путь в scripts/import-photos.mjs и запустите `npm run photos`.
import type { ImageMetadata } from 'astro';
import index from '../assets/photos/index.json';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*.jpg', { eager: true });

export interface Photo {
  src: ImageMetadata;
  alt: string;
  /** cover — заполнить кадр (по умолчанию), contain — показать снимок целиком, поля цветом краёв снимка */
  fit: 'cover' | 'contain';
  /** цвет полей для fit = contain */
  bg: string;
  /** какая часть снимка остаётся в кадре при обрезке, например «center 40%» */
  pos?: string;
}

const info: Record<string, { alt: string; fit?: 'contain'; pos?: string }> = {
  'hero-mbsnu': { alt: 'Площадка с мобильной блочной установкой и факелом, вид сверху' },
  'raskroj-metalla': { alt: 'Раскрой металлического листа: искры и пламя резака', pos: 'center 45%' },
  'svarka-apparatov': { alt: 'Сварщик в спецодежде Технопрома сваривает узел аппарата' },
  'kontrol-shvov': { alt: 'Ультразвуковой контроль сварного шва на трубе', pos: 'center 40%' },
  'mehanicheskij-ceh': { alt: 'Фрезерный станок обрабатывает фланец в механическом цехе', pos: 'center 62%' },
  'sborka-otgruzka': { alt: 'Погрузка готового блока на трал автокраном у цеха' },
  'ploshchadka-zavoda': { alt: 'Площадка завода Технопром, вид с воздуха' },
  'neftservis': { alt: 'Операторы у установки на объекте' },
  'egs-remont': { alt: 'Сварщик в защитной одежде сваривает внутри аппарата', pos: 'center 30%' },
  'egs-stranica': { alt: 'Ремонт внутренних устройств сепаратора: сварщик работает внутри аппарата', pos: 'center 35%' },
  'zra-glavnoe': { alt: 'Детали шаровых кранов из нержавеющей стали крупным планом' },
  'kran-sharovoj': { alt: 'Шаровой кран с красной ручкой на трубопроводе', pos: 'center 55%' },
  'klapan-zaporno-reguliruyushchij': { alt: 'Запорно-регулирующий клапан с фланцами', pos: 'center 55%' },
  'zadvizhka-klinovaya': { alt: 'Клиновая задвижка с маховиком' },
  'kran-trekhkhodovoj': { alt: 'Кран шаровой трёхходовой с ручкой, вид целиком', fit: 'contain' },
  'mbsnu': { alt: 'Мобильная блочная сепарационно-наливная установка на площадке' },
  'pkios': { alt: 'Установка ПКИОС: блок-контейнер на колёсном шасси' },
  'mupn': { alt: 'Мобильная установка подготовки нефти на площадке' },
  'mupsv': { alt: 'Установка МУПСВ: горизонтальные ёмкости на площадке зимой' },
  'mdns': { alt: 'Установка МДНС: ёмкости и обвязка на площадке зимой' },
  'ispytaniya-gfu': { alt: 'Специалисты наблюдают за испытанием, горит факел' },
  'otgruzka-samarainvest': { alt: 'Отгрузка блока: автокран и тягач у цеха' },
  'brigada-naliv': { alt: 'Рабочий в каске у оборудования на объекте', pos: 'center 40%' },
  'obechajka': { alt: 'Сварщик сваривает обечайку сепаратора', pos: 'center 55%' },
  'uzel-uchyota': { alt: 'Узел учёта: жёлтый трубопровод с фланцевым соединением' },
  'svarka-obechajki': { alt: 'Рабочий зачищает обечайку сепаратора, летят искры', pos: 'center 40%' },
  'blok-naliva': { alt: 'Узел налива: поворотные колена на красной раме', pos: 'center 40%' },
  'ustanovka-na-kuste': { alt: 'Установка на кусте скважин, вид сверху' },
  'konstruktorskoe-byuro': { alt: 'Инженер измеряет деталь штангенциркулем' },
  'otgruzka-novyj-region': { alt: 'Отгрузка ёмкости: два автокрана поднимают её на площадке' },
};

/** Фото по ключу; нет ключа или файла — undefined, и на месте фото остаётся заглушка. */
export function photo(key?: string): Photo | undefined {
  if (!key) return undefined;
  const mod = files[`../assets/photos/${key}.jpg`];
  const meta = info[key];
  if (!mod || !meta) return undefined;
  const ix = (index as Record<string, { bg: string }>)[key];
  return { src: mod.default, alt: meta.alt, fit: meta.fit ?? 'cover', bg: ix?.bg ?? '#EDEBE6', pos: meta.pos };
}