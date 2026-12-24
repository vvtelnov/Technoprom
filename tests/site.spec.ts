import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const paths = [...readFileSync('dist/sitemap-0.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);

test('все адреса из sitemap открываются, есть h1 и title, внутренние ссылки живые', async ({ page, request }) => {
  const links = new Set<string>();
  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('h1'), path).toHaveCount(1);
    expect(await page.title(), path).not.toBe('');
    for (const href of await page.locator('a[href^="/"]').evaluateAll((els) => els.map((a) => a.getAttribute('href')!))) {
      links.add(href.split('#')[0]!);
    }
  }
  for (const link of links) expect((await request.get(link)).status(), link).toBe(200);
});

test('несуществующий адрес отдаёт страницу 404', async ({ page }) => {
  const response = await page.goto('/net-takoj-stranicy/');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Страница не найдена');
});

test.describe('без JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('на главной виден контент', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.sc-cd h3').first()).toBeVisible();
    await expect(page.locator('.drow a').first()).toBeVisible();
    await expect(page.locator('.pcase').last()).toBeVisible();
    await expect(page.locator('.dirs a')).toHaveCount(4);
  });

  test('на странице изделия видны характеристики и документы', async ({ page }) => {
    await page.goto('/oborudovanie/mbsnu/');
    await expect(page.locator('table.spec')).toBeVisible();
    await expect(page.locator('.pdoclist a').first()).toBeVisible();
  });
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1366, height: 768 }]) {
  test(`нет горизонтальной прокрутки, ширина ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const path of ['/', '/oborudovanie/', '/oborudovanie/mbsnu/', '/zra/klapan-zaporno-reguliruyushchij/', '/zra/prais-list/', '/dokumenty/', '/kontakty/', '/egs/']) {
      await page.goto(path);
      const wide = await page.evaluate(() => {
        const max = document.documentElement.clientWidth;
        // элементы внутри блоков со своей прокруткой или обрезкой не считаются
        const clipped = (el: Element) => {
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            if (getComputedStyle(p).overflowX !== 'visible') return true;
          }
          return false;
        };
        return [...document.querySelectorAll('body *')]
          .filter((el) => (el as HTMLElement).offsetParent && el.getBoundingClientRect().right > max + 1 && !clipped(el))
          .map((el) => `${el.tagName}.${el.className}`)
          .slice(0, 5);
      });
      expect(wide, path).toEqual([]);
    }
  });
}

test('нет запросов к сторонним серверам', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith('http') && url.hostname !== 'localhost') external.push(r.url());
  });
  await page.goto('/');
  await page.locator('#proekty').scrollIntoViewIfNeeded();
  await page.waitForLoadState('networkidle');
  expect(external).toEqual([]);
});

test('карта вращается мышью', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await page.locator('#map').scrollIntoViewIfNeeded();
  await expect(page.locator('#map')).toHaveClass(/ready/);
  const pin = page.locator('.pin.base');
  await expect(pin).not.toHaveClass(/hid/);
  const before = await pin.boundingBox();
  const box = (await page.locator('#map').boundingBox())!;
  await page.mouse.move(box.x + 500, box.y + 400);
  await page.mouse.down();
  await page.mouse.move(box.x + 650, box.y + 400, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await pin.boundingBox())!.x).toBeGreaterThan(before!.x + 60);
});

test('меню оборудования, карточка позиции и галерея', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await page.locator('#eqbtn').click();
  await expect(page.locator('#eqpop')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#eqpop')).toBeHidden();

  await page.locator('.sc-pt').first().click();
  await expect(page.locator('.sc-cd.on')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.sc-cd.on')).toHaveCount(0);

  await page.locator('#galbtn').click();
  await page.locator('[data-g="0"]').click();
  await expect(page.locator('#igp')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('#m-ig')).toBeHidden();
});

test('рамка выделения новости не обрезается лентой', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  for (const i of [0, 2]) {
    const card = page.locator('#novosti .post').nth(i);
    await card.hover();
    await expect
      .poll(() => card.evaluate((c) => {
        const grip = c.querySelector('.grip')!.getBoundingClientRect();
        const track = c.parentElement!.getBoundingClientRect();
        return Math.min(grip.left - track.left, track.right - grip.right, grip.top - track.top);
      }))
      .toBeGreaterThanOrEqual(0);
  }
});

test.describe('прайс-лист ЗРА', () => {
  test('открывается по прямому адресу и есть в sitemap', async ({ page }) => {
    expect(paths).toContain('/zra/prais-list/');
    const response = await page.goto('/zra/prais-list/');
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.locator('script[type="application/ld+json"]').allTextContents()).toEqual(
      expect.arrayContaining([expect.stringContaining('BreadcrumbList')]),
    );
  });

  test('на главной и на /zra/ есть ссылки на прайс-лист', async ({ page }) => {
    for (const path of ['/', '/zra/']) {
      await page.goto(path);
      await expect(page.locator('a[href="/zra/prais-list/"]').first()).toBeVisible();
    }
  });

  test.describe('без JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('цены лежат в HTML', async ({ page }) => {
      await page.goto('/zra/prais-list/');
      const sheet = page.locator('#list-kshf');
      // третье исполнение (12Х18Н10Т) лежит в HTML рядом с остальными; показ переключает CSS
      const steel = sheet.locator('.pl-scroll[data-m="2"]');
      await expect(steel.locator('tr[data-dn="100"] th')).toHaveText('DN 100');
      await expect(steel.locator('tr[data-dn="100"] button .o').nth(1)).toHaveText(/^840\s300$/);
    });
  });

  test('поиск «кшф 100 16 нерж» выделяет ячейку и показывает панель позиции', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/zra/prais-list/');
    await page.keyboard.press('/');
    await expect(page.locator('#pl-q')).toBeFocused();
    await page.locator('#pl-q').fill('кшф 100 16 нерж');
    await page.keyboard.press('Enter');
    const cell = page.locator('#list-kshf .pl-scroll[data-m="2"] button[data-cell="2|100|1"]');
    await expect(cell).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.pl-selbar')).toBeVisible();
    await expect(page.locator('.pl-selbar')).toContainText('КШФ DN 100 PN 16,0');
    await expect(page.locator('.pl-selbar')).toContainText(/840\s300/);
  });

  test('запрос: добавить позицию, панель считает итог', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/zra/prais-list/');
    await page.locator('#pl-q').fill('кшф 100 16 нерж');
    await page.keyboard.press('Enter');
    await page.locator('.pl-selbar button', { hasText: /запрос/i }).first().click();
    await expect(page.locator('[data-pl-n]')).toHaveText('1');
    await page.locator('[data-pl-cart]').click();
    await expect(page.locator('.pl-dr')).toHaveClass(/open/);
    await expect(page.locator('.pl-dr-ls')).toContainText('КШФ DN 100');
    await page.keyboard.press('Escape');
    await expect(page.locator('.pl-dr')).not.toHaveClass(/open/);
  });

  test('ссылка #list-kshf открывает лист КШФ', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/zra/prais-list/#list-kshf');
    await expect.poll(async () => (await page.locator('#list-kshf').boundingBox())!.y).toBeLessThan(300);
    await expect(page.locator('#list-kshf')).toBeInViewport();
  });

  for (const viewport of [{ width: 390, height: 844 }, { width: 1366, height: 768 }]) {
    test(`строка поиска прилипает под шапкой, ширина ${viewport.width}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/zra/prais-list/');
      await page.mouse.wheel(0, 1800);
      await page.waitForTimeout(400);
      const { header, bar, covered } = await page.evaluate(() => {
        const hdr = document.getElementById('hdr')!.getBoundingClientRect();
        const tb = document.querySelector('.pl-tb')!.getBoundingClientRect();
        const el = document.elementFromPoint(tb.left + 40, tb.top + tb.height / 2);
        return { header: hdr.bottom, bar: tb.top, covered: !el?.closest('.pl-tb') };
      });
      expect(Math.abs(bar - header)).toBeLessThanOrEqual(1);
      expect(covered).toBe(false);
    });
  }
});

test.describe('замечания по сайту', () => {
  test('оглавление слева убрано, колонка остаётся, ширина блоков прежняя', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.locator('[aria-label="Разделы страницы"]')).toHaveCount(0);
    const w = await page.locator('#proizvodstvo').evaluate((e) => Math.round(e.getBoundingClientRect().width));
    expect(w).toBe(1110); // как до удаления оглавления
  });

  test('цены изделия лежат в HTML страницы арматуры, у клапана без прайса блока нет', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/zra/kran-sharovoj/');
    await expect(page.locator('#ceny h2')).toHaveText('Цены по прайс-листу');
    await expect(page.locator('#ceny .pp-tbl')).toHaveCount(12);
    await expect(page.locator('#ceny .pp-fam').nth(2).locator('.pp-sc[data-m="2"] tr', { hasText: 'DN 100' }).first()).toContainText('840 300');
    await page.goto('/zra/sppk/');
    await expect(page.locator('#ceny')).toHaveCount(0);
    await ctx.close();
  });

  test('бегущая строка по цифрам: пока бежит, наведение не выделяет, потом выделяет', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.getElementById('facts')!.scrollIntoView({ block: 'center' }));
    await expect(page.locator('#facts.running')).toHaveCount(1);
    await expect(page.locator('#facts.running')).toHaveCount(0, { timeout: 6000 });
    const box = (await page.locator('.fq').nth(5).boundingBox())!;
    await page.mouse.move(box.x + 24, box.y + 24);
    await expect(page.locator('.fq').nth(5)).toHaveCSS('border-top-color', 'rgb(239, 129, 41)');
  });

  test('в шапке эмблема слева от названия, у названия нет рамки', async ({ page }) => {
    await page.goto('/');
    const logo = page.locator('.hdr .logo');
    await expect(logo.locator('svg.logo-mark')).toHaveCount(1);
    await expect(logo.locator('span')).toHaveText('ТЕХНОПРОМ');
    await expect(logo).toHaveCSS('border-top-width', '0px');
  });
});

test.describe('фотографии', () => {
  test('фото стоят в HTML главной без JavaScript, у каждого есть alt', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('.hero img.poster')).toHaveCount(1);
    await expect(page.locator('#proizvodstvo .op img')).toHaveCount(5);
    await expect(page.locator('#proizvodstvo .visit img')).toHaveCount(1);
    await expect(page.locator('#pole img.bg-img')).toHaveCount(2);
    await expect(page.locator('#zra-main img')).toHaveCount(1);
    await expect(page.locator('#novosti .post img')).toHaveCount(5);
    const noAlt = await page.locator('main img:not([alt]), main img[alt=""]:not(.igimg)').evaluateAll((l) => l.filter((i) => !i.closest('[data-g], .mos')).length);
    expect(noAlt).toBe(0);
    await ctx.close();
  });

  test('кран трёхходовой показан целиком, остальные страницы изделий с фото', async ({ page }) => {
    await page.goto('/zra/kran-sharovoj-trekhkhodovoj/');
    await expect(page.locator('.pv-in .ph-img.contain img')).toHaveCount(1);
    await page.goto('/oborudovanie/mbsnu/');
    await expect(page.locator('.pv-in .ph-img img')).toHaveCount(1);
    await page.goto('/egs/');
    await expect(page.locator('.svc .ph-img img')).toHaveCount(1);
    await page.goto('/neftservis/');
    await expect(page.locator('.svc .ph-img img')).toHaveCount(1);
  });

  test('в галерее у публикации с фото открывается большой снимок', async ({ page }) => {
    await page.goto('/');
    await page.locator('#galbtn').first().click();
    await page.locator('#m-ig [data-g]').first().click();
    const img = page.locator('#igp [data-ig="img"]');
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(300);
    // у публикации без фото остаётся заглушка
    await page.locator('#m-ig [data-g]').nth(12).click();
    await expect(img).toBeHidden();
    await expect(page.locator('#igp [data-ig="ph"]')).toBeVisible();
  });

  test('главная и страница крана на 390 px без горизонтальной прокрутки с фото', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const u of ['/', '/zra/', '/oborudovanie/', '/zra/kran-sharovoj-trekhkhodovoj/']) {
      await page.goto(u);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), u).toBeLessThanOrEqual(390);
    }
  });
});