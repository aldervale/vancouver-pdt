import { test, expect } from '@playwright/test';

for (const width of [320, 390, 1280]) {
  test(`chart details and date markers at ${width}px`, async ({ page, request }) => {
    const favicon = await request.get('/favicon.png');
    expect(favicon.ok()).toBe(true);
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await expect(page.getByLabel('Chart key dates')).toContainText('Nov 1 · No fall back');
    await expect(page.getByLabel('Chart key dates')).toContainText('Dec 21 · Winter solstice');

    const details = page.locator('#chart-date-details');
    // Clickable key date button jumps straight to winter solstice
    await page.getByRole('button', { name: 'Dec 21 · Winter solstice' }).click();
    await expect(details).toContainText('December 21, 2026: sunrise');

    const slider = page.getByLabel('Explore a date');
    await slider.focus();
    await slider.press('Home');
    await expect(details).toContainText('January 1, 2026: sunrise');
    await slider.press('ArrowRight');
    await expect(details).toContainText('January 2, 2026: sunrise');
    await expect(slider).toHaveAttribute('aria-valuetext', /January 2.*sunrise.*sunset/);
    await slider.press('End');
    await expect(details).toContainText('December 31');

    const canvas = page.locator('.overlay-canvas');
    const box = await canvas.boundingBox();
    const padLeft = box!.width < 420 ? 80 : 94;
    const padRight = box!.width < 420 ? 12 : 20;
    const midX = padLeft + (box!.width - padLeft - padRight) / 2;
    await canvas.dispatchEvent('pointerdown', { clientX: box!.x + midX, clientY: box!.y + 100, pointerType: 'touch' });
    await expect(details).toContainText('July 2');

    for (const selector of ['.key-dates', '.date-inspector', '.stats-strip']) {
      const region = page.locator(selector);
      const rect = await region.boundingBox();
      expect(rect!.x).toBeGreaterThanOrEqual(0);
      expect(rect!.x + rect!.width).toBeLessThanOrEqual(width);
      expect(await region.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }

    const pctDetails = await details.textContent();
    await page.getByRole('button', { name: 'Old system (clock changes)', exact: true }).click();
    await expect(page.getByLabel('Chart key dates')).toContainText('Mar 8 · Spring forward');
    await expect(page.getByLabel('Chart key dates')).toContainText('Nov 1 · Fall back');
    await page.getByRole('button', { name: 'Permanent PST', exact: true }).click();
    await expect(page.getByLabel('Chart key dates')).toContainText('Dec 21 · Winter solstice');
    await expect(details).not.toHaveText(pctDetails!);
    await slider.focus();
    await slider.press('Home');
    await expect(details).toContainText('January 1');
    await canvas.hover({ position: { x: midX, y: 100 } });
    await expect(details).toContainText('July 2');
    await page.locator('.chart-wrapper').screenshot({ path: `test-results/chart-${width}.png` });
    await page.getByRole('button', { name: 'Pacific Time (PCT)', exact: true }).click();
    await page.locator('.chart-wrapper').screenshot({ path: `test-results/chart-pct-${width}.png` });
    await page.locator('.scenario-comparison').screenshot({ path: `test-results/comparison-${width}.png` });
    if (width < 520) {
      await expect(page.locator('#comparison-scroll-hint')).toBeVisible();
      const tableRegion = page.getByRole('region', { name: 'Scenario comparison table' });
      await expect(tableRegion).toHaveAccessibleDescription(/Swipe to compare all three systems/);
      await tableRegion.focus();
      for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
      await expect.poll(() => tableRegion.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
      await expect.poll(() => tableRegion.evaluate(el => {
        const col = el.querySelector('thead th:last-child')!.getBoundingClientRect();
        const region = el.getBoundingClientRect();
        return col.right <= region.right && col.left >= region.left;
      })).toBe(true);
    }
  });
}

 test('Sources and FAQ remain usable without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4173/');
  const sources = page.locator('details.references-section');
  await expect(sources.locator('a')).toHaveCount(28);
  await sources.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(sources.getByRole('link').first()).toBeVisible();
  const question = page.locator('.faq-section details').first();
  await question.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(question.locator('p')).toBeVisible();
  await context.close();
});
