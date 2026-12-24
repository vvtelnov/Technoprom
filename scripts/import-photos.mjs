// Импорт фотографий для сайта: берёт выбранные снимки из папки с фотоархивом,
// поворачивает по EXIF, уменьшает (длинная сторона до 2000 px), СТИРАЕТ метаданные (в том числе GPS)
// и кладёт в src/assets/photos/<ключ>.jpg. Рядом пишет index.json: размеры и цвет краёв снимка.
//
// Запуск:  npm run photos            (архив ищется в D:\Фото\ФОТО)
//          npm run photos -- "E:\ФОТО"   (другая папка)
// Чтобы добавить или заменить фото, правьте список PHOTOS ниже (ключ → путь внутри архива) и запустите снова.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.argv[2] ?? 'D:/Фото/ФОТО';
const OUT = path.resolve('src/assets/photos');

const PHOTOS = {
  'hero-mbsnu': '_Инста/УСТАНОВКИ М/IMG_20240618_125339_029 (1).jpg',
  'raskroj-metalla': '_Инста/IMG_2313.jpg',
  'svarka-apparatov': '_Инста/IMG_1258.jpg',
  'kontrol-shvov': 'Металлоконструкции/Мачты/photo_2026-02-17_14-52-54.jpg',
  'mehanicheskij-ceh': 'Фотограф Тасжан Аккелбеков (9).jpg',
  'sborka-otgruzka': 'САЙТ ФОТО/20190814_155237.jpg',
  'ploshchadka-zavoda': '_Инста/FIMI0056 (2).jpg',
  'neftservis': '_Инста/IMG_20240716_133436_973.jpg',
  'egs-remont': 'УСЛУГИ РЕМОНТ_МОДЕРНИЗАЦИЯ/Замена внутренних устройств сепараторов СМТ/PHOTO-2023-08-31-12-44-50 (1).jpg',
  'egs-stranica': 'УСЛУГИ РЕМОНТ_МОДЕРНИЗАЦИЯ/Замена внутренних устройств сепараторов СМТ/PHOTO-2023-08-29-17-00-37.jpg',
  'zra-glavnoe': '_Инста/30.05.2024/IMG_5855.jpg',
  'kran-sharovoj': '_Инста/30.05.2024/IMG_5935.jpg',
  'klapan-zaporno-reguliruyushchij': 'САЙТ ФОТО/запорно0регулирующий клапан.jpg',
  'zadvizhka-klinovaya': 'САЙТ ФОТО/zap-arm.jpg',
  'kran-trekhkhodovoj': '_Инста/IMG_5932.jpg',
  'mbsnu': '_Инста/УСТАНОВКИ М/Выборгское МБСНУ/IMG_6711.JPG',
  'pkios': '_Инста/УСТАНОВКИ М/НедраСервис ПКИОС/IMG_3304.JPG',
  'mupn': 'САЙТ ФОТО/УПН.jpg',
  'mupsv': '_Инста/МУПСВ Источный/photo_2025-01-29_08-17-12.jpg',
  'mdns': 'от Тимура/МДНС Вишневская/image-07-11-24-12-38-6.jpeg',
  'ispytaniya-gfu': 'ФАКЕЛЬНОЕ/ГФУ.JPG',
  'otgruzka-samarainvest': 'Отгрузка СамараИнвест/20190814_155228.jpg',
  'brigada-naliv': 'УСЛУГИ НАЛИВА/drive-download-20230405T054629Z-001/P3072016.JPG',
  'obechajka': '_Инста/photo_2025-08-12_16-06-13.jpg',
  'uzel-uchyota': '_Инста/18.02.2025/IMG_1673.jpg',
  'svarka-obechajki': '_Инста/IMG_1229.jpg',
  'blok-naliva': '_Инста/12122024/IMG_1606.jpg',
  'ustanovka-na-kuste': 'Мобильные установки/IMG_9826.JPG',
  'konstruktorskoe-byuro': 'Фотограф Тасжан Аккелбеков (3).jpg',
  'otgruzka-novyj-region': '_Инста/11.09.2025 отгрузка РН БГПП ЕМкость/IMG_20250911_095027_507.jpg',
};

// На диске буква «й» бывает записана как «и» + значок (NFD), в тексте — одним знаком (NFC): сравниваем в NFC.
const nfc = (s) => s.normalize('NFC');
function resolve(rel) {
  let cur = ROOT;
  for (const part of rel.split('/')) {
    const hit = fs.readdirSync(cur).find((n) => nfc(n).toLowerCase() === nfc(part).toLowerCase());
    if (!hit) return null;
    cur = path.join(cur, hit);
  }
  return cur;
}

fs.mkdirSync(OUT, { recursive: true });
const index = {};
const missing = [];
for (const [key, rel] of Object.entries(PHOTOS)) {
  const src = resolve(rel);
  if (!src) { missing.push(`${key}: ${rel}`); continue; }
  const img = sharp(src).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true });
  const info = await img.clone().jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OUT, `${key}.jpg`)); // метаданные не копируются
  // цвет краёв: среднее по левой и правой колонкам уменьшенной копии (для полос вокруг снимка в режиме «целиком»)
  const { data } = await sharp(path.join(OUT, `${key}.jpg`)).resize(24, 24, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = 0; y < 24; y++) for (const x of [0, 1, 22, 23]) { const i = (y * 24 + x) * 3; r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; }
  const hex = '#' + [r, g, b].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('');
  index[key] = { w: info.width, h: info.height, bg: hex };
  console.log(key.padEnd(34), `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} КБ`, hex);
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1) + '\n');
if (missing.length) { console.error('\nНе найдены:\n' + missing.join('\n')); process.exitCode = 1; }
