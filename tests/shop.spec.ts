import { expect, test } from '@playwright/test';

/** The shop (/shop), its filters in the URL, the product pages, and the old /product URLs. */
test.describe('shop', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try {
        if (!sessionStorage.getItem('pw:shop')) {
          localStorage.clear();
          sessionStorage.setItem('pw:shop', '1');
        }
      } catch {}
    });
  });

  test('/shop loads: six cards, jars then pouches, three to a row', async ({ page }) => {
    await page.goto('/shop');
    await expect(page.getByRole('heading', { level: 1, name: 'The Salts.' })).toBeVisible();
    const cards = page.locator('[data-card]:visible');
    await expect(cards).toHaveCount(6);
    expect(await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-card')))).toEqual([
      'black-jar',
      'lake-jar',
      'pink-jar',
      'black-pouch',
      'lake-pouch',
      'pink-pouch',
    ]);
    // one variant per card: no Jar · Pouch switch; its format label and price
    await expect(page.locator('[data-card] [role="radio"]')).toHaveCount(0);
    await expect(page.locator('[data-card="lake-jar"]')).toContainText('1 kg jar');
    await expect(page.locator('[data-card="lake-jar"]')).toContainText('₹199');
    await expect(page.locator('[data-card="lake-pouch"]')).toContainText('1 kg pouch');
    await expect(page.locator('[data-card="lake-pouch"]')).toContainText('₹149');
    // desktop: the jars on one row, the pouches on the next; phones: one column, same order
    const tops = await cards.evaluateAll((els) =>
      els.map((e) => Math.round(e.getBoundingClientRect().top)),
    );
    if ((page.viewportSize()?.width ?? 0) >= 1024) {
      expect(new Set(tops.slice(0, 3)).size).toBe(1);
      expect(new Set(tops.slice(3)).size).toBe(1);
      expect(tops[3]!).toBeGreaterThan(tops[0]!);
    } else expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    await expect(page.getByRole('link', { name: /Cook with them/ })).toHaveAttribute(
      'href',
      '/recipes',
    );
    expect(await page.locator('canvas').count()).toBe(0); // no WebGL on this page
  });

  test('filters: from the URL, and chips update it without a reload', async ({ page }) => {
    const chip = (name: string) => page.locator('nav').getByRole('button', { name, exact: true });
    const shown = () =>
      page
        .locator('[data-card]:visible')
        .evaluateAll((els) => els.map((e) => e.getAttribute('data-card')));
    await page.goto('/shop?salt=pink');
    await expect.poll(shown).toEqual(['pink-jar', 'pink-pouch']);
    await expect(chip('Pink Rock Salt')).toHaveAttribute('aria-pressed', 'true');

    await page.evaluate(() => ((window as unknown as { __mark: number }).__mark = 1));
    await chip('Herbal Black Salt').click();
    await expect(page).toHaveURL(/\?salt=black$/);
    await expect.poll(shown).toEqual(['black-jar', 'black-pouch']);
    await chip('Pouches').click();
    await expect(page).toHaveURL(/salt=black&format=pouch/);
    await expect.poll(shown).toEqual(['black-pouch']);
    await chip('Herbal Black Salt').click(); // off again: every pouch
    await expect.poll(shown).toEqual(['black-pouch', 'lake-pouch', 'pink-pouch']);
    await chip('Jars').click();
    await expect(page).toHaveURL(/\?format=jar$/);
    await expect.poll(shown).toEqual(['black-jar', 'lake-jar', 'pink-jar']);
    await chip('All').click();
    await expect(page).toHaveURL(/\/shop$/);
    await expect(page.locator('[data-card]:visible')).toHaveCount(6);
    // no reload happened
    expect(await page.evaluate(() => (window as unknown as { __mark?: number }).__mark)).toBe(1);
    await page.goBack();
    await expect(page).toHaveURL(/format=jar/);
  });

  test('Add to bag from a card adds that variant; the card opens its format', async ({ page }) => {
    await page.goto('/shop');
    const card = page.locator('[data-card="lake-pouch"]');
    await card.getByRole('button', { name: /Add to bag/ }).click();
    await expect(page.locator('[data-bag-target]')).toContainText('1');
    const lines = await page.evaluate(() => JSON.stringify(Object.values(localStorage)));
    expect(lines).toContain('natural-lake-salt-pouch-1kg');
    await expect(page.locator('[data-card="lake-jar"] a')).toHaveAttribute(
      'href',
      '/shop/natural-lake-salt',
    );
    await card.getByRole('link').click();
    await expect(page).toHaveURL(/\/shop\/natural-lake-salt\?format=pouch$/);
    await expect(page.getByRole('radio', { name: /Pouch/ }).first()).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.locator('[data-price]')).toContainText('₹149');
    await expect(page.locator('[data-price]')).toContainText('1 kg pouch');
  });

  test('product page: details, Jar/Pouch, add, JSON-LD and breadcrumbs', async ({ page }) => {
    await page.goto('/shop/herbal-black-salt');
    await expect(page.getByRole('heading', { level: 1, name: 'Herbal Black Salt' })).toBeVisible();
    const price = page.locator('[data-price]');
    await expect(price).toContainText('₹199');
    await page
      .getByRole('radiogroup', { name: 'Format, Herbal Black Salt' })
      .getByRole('radio', { name: /Pouch/ })
      .click();
    await expect(price).toContainText('₹149');
    await expect(price).toContainText('1 kg pouch');
    await page.getByRole('button', { name: 'Increase quantity' }).click();
    await page
      .locator('main')
      .getByRole('button', { name: /^Add to bag/ })
      .first()
      .click();
    await expect(page.locator('[data-bag-target]')).toContainText('2');
    for (const h of [
      'About this salt',
      'How to use it',
      'Ingredients & label',
      'Recipes with this salt',
      'The other salts',
    ])
      await expect(page.getByRole('heading', { level: 2, name: h })).toBeVisible();
    await expect(page.getByText('Batch and dates printed on the pack')).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/shop\/herbal-black-salt$/,
    );
    const ld = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((els) => els.map((e) => JSON.parse(e.textContent ?? '{}')));
    const prod = ld.find((d) => d['@type'] === 'Product');
    expect(prod.offers).toHaveLength(2);
    expect(prod.url).toMatch(/\/shop\/herbal-black-salt$/);
    const crumbs = ld.find((d) => d['@type'] === 'BreadcrumbList');
    expect(crumbs.itemListElement.map((i: { name: string }) => i.name)).toEqual([
      'Home',
      'Shop',
      'Herbal Black Salt',
    ]);
    // the label reader opens (flat) and closes
    await page.getByRole('button', { name: /Read the label/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('old /product URLs redirect permanently to /shop', async ({ page, request }) => {
    for (const h of ['herbal-black-salt', 'natural-lake-salt', 'pink-rock-salt']) {
      const res = await request.get(`/product/${h}`, { maxRedirects: 0 });
      expect(res.status()).toBe(301);
      expect(res.headers().location).toMatch(new RegExp(`/shop/${h}$`));
    }
    await page.goto('/product/pink-rock-salt');
    await expect(page).toHaveURL(/\/shop\/pink-rock-salt$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Pink Rock Salt' })).toBeVisible();
  });

  test('every Shop link points at /shop', async ({ page }) => {
    await page.goto('/our-roots');
    await expect(page.locator('footer a[href="/shop/herbal-black-salt"]')).toHaveCount(1);
    await expect(page.locator('[data-shop-strip] a[href="/shop/natural-lake-salt"]')).toHaveCount(
      1,
    );
    const res = await page.goto('/no-such-page');
    expect(res?.status()).toBe(404);
    await expect(page.locator('main a[href="/shop"]')).toHaveCount(1);
  });
});
