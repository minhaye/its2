import {test, expect, type Page} from '@playwright/test';

// Regression (2026-12-22, Tasks 08, 10): the search boxes were bound to the URL. React Router
// applies URL updates as transitions, so fast typing lost characters ("React Python" became "n")
// and Japanese IME composition was garbled. Filters must still survive opening a detail page.

async function typeWithIme(page: Page, steps: string[], committed: string) {
  const cdp = await page.context().newCDPSession(page);
  for (const text of steps) {
    await cdp.send('Input.imeSetComposition', {text, selectionStart: text.length, selectionEnd: text.length});
  }
  await cdp.send('Input.insertText', {text: committed});
  await cdp.detach();
}

test('search boxes keep fast typing and Japanese IME input; filters survive the detail page', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/login');
  await page.getByLabel('メールアドレス / ユーザー名').fill('gakusei');
  await page.getByLabel('パスワード').fill('4444');
  await page.getByRole('button', {name: 'ログイン', exact: true}).click();
  await expect(page.getByRole('heading', {name: '学生ホーム'})).toBeVisible();

  await page.goto('/internships');
  const keyword = page.getByLabel('キーワード検索（企業名・職種・スキル）');
  await keyword.pressSequentially('React Python TypeScript', {delay: 0});
  await expect(keyword).toHaveValue('React Python TypeScript');
  await keyword.fill('');
  await keyword.click();
  await typeWithIme(page, ['う', 'うぇ', 'うぇb', 'ウェブ'], 'ウェブ');
  await expect(keyword).toHaveValue('ウェブ');

  // The filters are mirrored to the URL and restored after the detail page.
  await keyword.fill('');
  await keyword.pressSequentially('Web開発', {delay: 0});
  await page.locator('#filter-salary').selectOption('paid');
  await expect(page).toHaveURL(/query=Web%E9%96%8B%E7%99%BA/);
  await expect(page).toHaveURL(/salary=paid/);
  await page.getByRole('link', {name: 'Web開発インターン'}).first().click();
  await expect(page.getByRole('heading', {name: 'Web開発インターン'})).toBeVisible();
  await page.goBack();
  await expect(keyword).toHaveValue('Web開発');
  await expect(page.locator('#filter-salary')).toHaveValue('paid');

  await page.goto('/companies');
  const companyKeyword = page.getByLabel('キーワード検索（企業名・事業内容）');
  await companyKeyword.pressSequentially('Sakura Tech Mirai', {delay: 0});
  await expect(companyKeyword).toHaveValue('Sakura Tech Mirai');
  await companyKeyword.fill('');
  await companyKeyword.click();
  await typeWithIme(page, ['さ', 'さく', 'さくら'], 'さくら');
  await expect(companyKeyword).toHaveValue('さくら');
  await expect(page.locator('article.card-item')).toHaveCount(1);

  expect(errors).toEqual([]);
});
