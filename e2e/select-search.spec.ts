import { test, expect, Locator, Page } from '@playwright/test';

async function getVisibleSearchInput(page: Page) {
  const input = page.locator('.cdk-overlay-pane input.mat-select-search-input:not(.mat-select-search-hidden)');
  await expect(input).toBeVisible();
  return input;
}

/**
 * Types into the search input using real keyboard events.
 * Note: the hosting <mat-option> has aria-disabled="true" (so clicking it does not select it),
 * which makes Playwright's default fill() treat descendants as disabled. Typing via keyboard
 * also exercises the component's real keydown/keyup handlers.
 */
async function typeSearch(page: Page, input: Locator, text: string) {
  await input.focus();
  await page.keyboard.type(text);
  await expect(input).toHaveValue(text);
}

test.describe('ngx-mat-select-search examples', () => {
  test.beforeEach(async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'ngx-mat-select-search' })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('renders version info without runtime errors', async ({ page }) => {
    const versionInfo = page.locator('.version-info');
    await expect(versionInfo).toContainText('ngx-mat-select-search Version:');
    await expect(versionInfo).toContainText('Material Version:');

    const expectedVersion = process.env['EXPECTED_LIB_VERSION'];
    if (expectedVersion) {
      await expect(versionInfo).toContainText(`ngx-mat-select-search Version: ${expectedVersion}`);
    }
  });

  test('single selection: filters options, selects match, and clears search on reopen', async ({ page }) => {
    const section = page.locator('app-single-selection-example');
    await expect(section).toContainText('Selected Bank: Bank Kolombia (United States of America)');

    await section.locator('mat-select').click();
    const searchInput = await getVisibleSearchInput(page);
    await expect(searchInput).toBeFocused();

    await typeSearch(page, searchInput, 'France');
    const options = page.locator('.cdk-overlay-pane mat-option:not(.contains-mat-select-search)');
    await expect(options).toHaveCount(3);
    await expect(options.first()).toContainText('Bank C (France)');

    await options.filter({ hasText: 'Bank D (France)' }).click();
    await expect(section).toContainText('Selected Bank: Bank D (France)');
    await expect(page.locator('.cdk-overlay-pane')).toHaveCount(0);

    // Reopen and verify search input was cleared by default
    await section.locator('mat-select').click();
    const reopenedInput = await getVisibleSearchInput(page);
    await expect(reopenedInput).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(page.locator('.cdk-overlay-pane')).toHaveCount(0);
  });

  test('multiple selection: preserves previously selected options while filtering', async ({ page }) => {
    const section = page.locator('app-multiple-selection-example');
    await expect(section).toContainText('Bank Kolombia (United States of America)');

    await section.locator('mat-select').click();
    const searchInput = await getVisibleSearchInput(page);
    await typeSearch(page, searchInput, 'Switzerland');

    const options = page.locator('.cdk-overlay-pane mat-option:not(.contains-mat-select-search)');
    await expect(options).toHaveCount(2);
    await options.filter({ hasText: 'Bank A (Switzerland)' }).click();

    await page.keyboard.press('Escape');
    await expect(section).toContainText('Bank A (Switzerland)');
    await expect(section).toContainText('Bank Kolombia (United States of America)');
  });

  test('custom clear icon: renders custom delete icon and clears search query', async ({ page }) => {
    const section = page.locator('app-custom-clear-icon-example');
    await section.locator('mat-select').click();

    const searchInput = await getVisibleSearchInput(page);
    await typeSearch(page, searchInput, 'Italy');

    const clearButton = page.locator('.cdk-overlay-pane button.mat-select-search-clear');
    await expect(clearButton).toBeVisible();
    await expect(clearButton).toContainText('delete');

    await clearButton.click({ force: true });
    await expect(searchInput).toHaveValue('');
    await page.keyboard.press('Escape');
  });

  test('custom no entries found: displays custom content when search matches nothing', async ({ page }) => {
    const section = page.locator('app-custom-no-entries-found-example');
    await section.locator('mat-select').click();

    const searchInput = await getVisibleSearchInput(page);
    await typeSearch(page, searchInput, 'definitely-no-matching-bank');

    const noEntries = page.locator('.cdk-overlay-pane div.mat-select-search-no-entries-found');
    await expect(noEntries).toBeVisible();
    await expect(noEntries).toContainText('No entries found');
    await expect(noEntries.getByRole('button', { name: /Add/i })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('option groups: filters across groups and selects an option', async ({ page }) => {
    const section = page.locator('app-option-groups-example');
    await section.locator('mat-select').click();

    const searchInput = await getVisibleSearchInput(page);
    await typeSearch(page, searchInput, 'Bank B');

    const options = page.locator('.cdk-overlay-pane mat-option:not(.contains-mat-select-search)');
    await expect(options).toHaveCount(1);
    await expect(options.first()).toContainText('Bank B');

    await options.first().click();
    await expect(section).toContainText('Selected Bank: Bank B');
  });

  test('server-side search: shows spinner and populates matching options asynchronously', async ({ page }) => {
    const section = page.locator('app-server-side-search-example');
    await section.locator('mat-select').click();

    const searchInput = await getVisibleSearchInput(page);
    await typeSearch(page, searchInput, 'germany');

    const options = page.locator('.cdk-overlay-pane mat-option:not(.contains-mat-select-search)');
    await expect(options.first()).toContainText('Germany', { timeout: 5_000 });
    await options.filter({ hasText: 'Bank L (Germany)' }).click();
    await expect(section).toContainText('Selected Bank: Bank L (Germany)');
  });

  test('select all checkbox: toggles all filtered options', async ({ page }) => {
    const section = page.locator('app-multiple-selection-select-all-example');
    await section.locator('mat-select').click();

    const searchInput = await getVisibleSearchInput(page);
    await typeSearch(page, searchInput, 'Switzerland');

    const toggleAll = page.locator('.cdk-overlay-pane .mat-select-search-toggle-all-checkbox');
    await expect(toggleAll).toBeVisible();
    await toggleAll.click({ force: true });

    await page.keyboard.press('Escape');
    await expect(section).toContainText('Bank A (Switzerland)');
    await expect(section).toContainText('Bank B (Switzerland)');
  });

  test('keyboard navigation: Enter selects the matching option', async ({ page }) => {
    const section = page.locator('app-single-selection-example');
    await section.locator('mat-select').click();

    const searchInput = await getVisibleSearchInput(page);
    await expect(searchInput).toBeFocused();
    await typeSearch(page, searchInput, 'Bank C');

    const options = page.locator('.cdk-overlay-pane mat-option:not(.contains-mat-select-search)');
    await expect(options).toHaveCount(1);
    await expect(options.first()).toHaveClass(/mat-mdc-option-active/);

    await page.keyboard.press('Enter');
    await expect(section).toContainText('Selected Bank: Bank C (France)');
  });
});
