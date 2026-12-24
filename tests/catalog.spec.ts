// Блок «Продукция»: на телефоне — каталог плитками, на планшете и десктопе — сцена, как раньше.
import { expect, test, type Page } from '@playwright/test';

const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

/** Листает страницу сверху вниз, чтобы сработала отложенная загрузка картинок. */
async function scrollThrough(page: Page) {
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 500) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(40);
  }
  await page.waitForLoadState('networkidle');
}

test.describe('телефон', () => {
  test.use(phone);

  test('вместо сцены показан каталог из 18 плиток, картинки загружаются', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.goto('/');
    await expect(page.locator('#produkciya')).toBeHidden();
    await expect(page.locator('#katalog')).toBeVisible();
    await expect(page.locator('#katalog [data-tile]:visible')).toHaveCount(18);
    await scrollThrough(page);
    const broken = await page.locator('#katalog .cat-grid img').evaluateAll((l) => (l as HTMLImageElement[]).filter((i) => !i.complete || !i.naturalWidth).map((i) => i.alt));
    expect(broken).toEqual([]);
    expect(requests.filter((u) => u.includes('/img/scene/')), 'сцена на телефоне не скачивается').toEqual([]);
  });

  test('плитка открывает карточку, Escape закрывает и возвращает фокус', async ({ page }) => {
    await page.goto('/');
    const tile = page.locator('#katalog [data-tile="6"]');
    await tile.click();
    const sheet = page.locator('.cat-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('article:not([hidden])')).toHaveCount(1);
    await expect(sheet.locator('article:not([hidden]) h3')).toHaveText('Нефтегазосепаратор');
    await expect.poll(() => sheet.locator('article:not([hidden]) img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(300);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(tile).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  });

  test('карточка закрывается крестиком и тапом по затемнению', async ({ page }) => {
    await page.goto('/');
    const sheet = page.locator('.cat-sheet');
    await page.locator('#katalog [data-tile="15"]').click();
    await sheet.locator('[data-close]').click();
    await expect(sheet).toBeHidden();
    await page.locator('#katalog [data-tile="15"]').click();
    await page.mouse.click(195, 20);
    await expect(sheet).toBeHidden();
  });

  test('«Отправить ТЗ» из карточки ведёт к форме и подставляет тему письма', async ({ page }) => {
    await page.goto('/');
    await page.locator('#katalog [data-tile="14"]').click();
    await page.locator('.cat-sheet article:not([hidden]) [data-topic]').click();
    await expect(page.locator('.cat-sheet')).toBeHidden();
    await expect(page.locator('#zapros h2')).toBeInViewport();
    await expect(page.locator('#tz-mail')).toHaveAttribute('href', /subject=.*%D0%A1%D0%98%D0%9A%D0%9D/);
  });

  test('фильтры показывают свой раздел', async ({ page }) => {
    await page.goto('/');
    for (const [key, count] of [['gaz', 3], ['naliv', 3], ['arm', 3], ['ust', 9], ['all', 18]] as const) {
      const chip = page.locator(`#katalog [data-f="${key}"]`);
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#katalog [data-tile]:visible')).toHaveCount(count);
    }
  });

  test('после фильтра в прокрученном списке видно начало раздела', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.querySelector('#katalog [data-tile="4"]')!.scrollIntoView({ behavior: 'instant' }));
    await page.evaluate(() => document.querySelector<HTMLElement>('#katalog [data-f="gaz"]')!.click());
    const first = page.locator('#katalog [data-tile="10"]');
    await expect(first).toBeInViewport();
  });

  test('зоны нажатия не меньше 44×44', async ({ page }) => {
    await page.goto('/');
    await page.locator('#katalog [data-tile="6"]').click();
    const small = await page.locator('#katalog button:visible, #katalog a:visible').evaluateAll((l) =>
      l.filter((e) => Math.round(e.getBoundingClientRect().width) < 44 || Math.round(e.getBoundingClientRect().height) < 44).map((e) => e.outerHTML.slice(0, 80)));
    expect(small).toEqual([]);
  });
});

test.describe('ширины', () => {
  for (const width of [320, 360, 390, 430, 600, 700, 701, 768, 1024, 1440, 1920]) {
    test(`${width}: виден один из двух блоков, нет горизонтальной прокрутки каталога`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const isPhone = width <= 700;
      await expect(page.locator('#katalog')).toBeVisible({ visible: isPhone });
      await expect(page.locator('#produkciya')).toBeVisible({ visible: !isPhone });
      if (isPhone) {
        const out = await page.locator('#katalog').evaluate((root) =>
          [...root.querySelectorAll('*')].filter((e) => (e as HTMLElement).offsetParent && e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5).map((e) => e.tagName));
        expect(out).toEqual([]);
        const rows = await page.locator('#katalog .cat-filters button').evaluateAll((l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().top))).size);
        expect(rows, 'фильтры в одну строку').toBe(1);
      }
    });
  }

  test('на десктопе картинки каталога не скачиваются', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/');
    await scrollThrough(page);
    expect(requests.filter((u) => u.includes('/_astro/kat-'))).toEqual([]);
  });

  test.describe('телефон боком', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    test('тоже каталог', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('#katalog')).toBeVisible();
      await expect(page.locator('#produkciya')).toBeHidden();
    });
  });
});

test.describe('телефон без JavaScript', () => {
  test.use({ ...phone, javaScriptEnabled: false });

  test('плитки — обычные ссылки на разделы', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#katalog a[data-tile]:visible')).toHaveCount(18);
    await expect(page.locator('#katalog a[data-tile="15"]')).toHaveAttribute('href', '/oborudovanie/mbsnu/');
  });
});
