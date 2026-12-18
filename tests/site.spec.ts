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
    for (const path of ['/', '/oborudovanie/', '/oborudovanie/mbsnu/', '/zra/klapan-zaporno-reguliruyushchij/', '/dokumenty/', '/kontakty/', '/egs/']) {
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
