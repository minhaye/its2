import {test, expect, type Page, type TestInfo} from '@playwright/test';

const SCREENSHOT_DIR = process.env.DEMO_SCREENSHOT_DIR;

test.use({
  timezoneId: 'Asia/Ho_Chi_Minh',
  locale: 'en-US',
});

async function logout(page: Page, testInfo: TestInfo) {
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('button', {name: 'メニューを開く'}).click();
  }
  await page.getByRole('button', {name: 'ログアウト'}).click();
  await expect(page.getByRole('heading', {name: 'ログイン'})).toBeVisible();
}

async function login(page: Page, identifier: string, password: string) {
  await page.getByLabel('メールアドレス / ユーザー名').fill(identifier);
  await page.getByLabel('パスワード').fill(password);
  await page.getByRole('button', {name: 'ログイン', exact: true}).click();
}

async function captureDesktop(page: Page, testInfo: TestInfo, filename: string) {
  if (SCREENSHOT_DIR && testInfo.project.name === 'desktop') {
    await page.screenshot({path: `${SCREENSHOT_DIR}\\${filename}`, fullPage: true});
  }
}

test('complete Japanese live presentation journey (student -> company -> student) in Asia/Ho_Chi_Minh', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));

  // 1-2. Open in Japanese Local Sandbox mode and sign in as gakusei
  await page.goto('/login');
  if (testInfo.project.name === 'desktop') {
    await expect(page.getByText('ローカルデモ環境')).toBeVisible();
  } else {
    await expect(page.getByText('ローカルデモ環境')).toBeAttached();
  }
  await expect(page.getByText(/検証用デモアカウント/)).toBeVisible();
  await captureDesktop(page, testInfo, '01-login-ja.png');

  await page.locator('.demo-account-list li', {hasText: 'gakusei'}).getByRole('button', {name: '入力する'}).click();
  await page.getByRole('button', {name: 'ログイン', exact: true}).click();
  await expect(page.getByRole('heading', {name: '学生ホーム'})).toBeVisible();
  await captureDesktop(page, testInfo, '02-student-home-initial.png');

  // 3. Check compatibility-first recommendation ordering before availability update (j5 56% before j1 94%)
  const recSection = page.locator('section.panel', {
    has: page.getByRole('heading', {name: 'あなたへのおすすめ募集'}),
  });
  const initialCards = recSection.locator('article.card-item');
  await expect(initialCards.nth(0)).toContainText('UI/UX・フロントエンド改善インターン');
  await expect(initialCards.nth(0)).toContainText('条件一致');
  await expect(initialCards.nth(1)).toContainText('Web開発インターン');
  await expect(initialCards.nth(1)).toContainText('条件に注意あり');
  await expect(initialCards.nth(1).locator('.score-ring')).toHaveAttribute('aria-label', /94%/);

  // Inspect initial portfolio & matching score (94%, React declared)
  await page.goto('/internships/j1');
  await expect(page.locator('.score-ring')).toHaveAttribute('aria-label', /94%/);
  await captureDesktop(page, testInfo, '06-internship-detail-94.png');

  await page.goto('/portfolio?student=s1');
  await expect(page.getByRole('heading', {name: '高橋 未来'})).toBeVisible();
  await captureDesktop(page, testInfo, '05-portfolio.png');

  // 4-5. Update internship availability (availableFrom before Dec 20) on Profile
  await page.goto('/profile');
  await expect(page.getByRole('heading', {name: 'プロフィール編集'})).toBeVisible();
  await page.locator('#profile-available-from').fill('2026-12-18');
  await captureDesktop(page, testInfo, '03-profile-skills.png');
  await page.getByRole('button', {name: '保存する'}).click();
  await expect(page.getByRole('heading', {name: '高橋 未来'})).toBeVisible();

  // 4. Edit fictional project p1 to include React and meaningful contribution/outcome
  await page.goto('/projects?edit=p1');
  await expect(page.getByRole('heading', {name: 'プロジェクト編集'})).toBeVisible();
  await page
    .getByLabel('自分の具体的な貢献')
    .fill('Reactコンポーネント設計、検索フィルター、参加フォームの状態管理とバリデーションを100%担当。');
  await page
    .getByLabel('成果・学び')
    .fill('学内テストで30名の学生が利用し、登録時間を従来の半分（約2分→1分）に短縮。Reactの状態設計を実践習得。');
  await page.getByRole('button', {name: 'React', exact: true}).click();
  await captureDesktop(page, testInfo, '04-project-edit-p1.png');
  await page.getByRole('button', {name: '保存する'}).click();
  await expect(page.getByRole('heading', {name: '学内イベント管理サイト'})).toBeVisible();

  // 6-8. Confirm recommendations reflect updated profile & conditions (j1 100% moves to #1!)
  await page.goto('/');
  const updatedCards = page
    .locator('section.panel', {has: page.getByRole('heading', {name: 'あなたへのおすすめ募集'})})
    .locator('article.card-item');
  await expect(updatedCards.nth(0)).toContainText('Web開発インターン');
  await expect(updatedCards.nth(0)).toContainText('条件一致');
  await expect(updatedCards.nth(0).locator('.score-ring')).toHaveAttribute('aria-label', /100%/);
  await captureDesktop(page, testInfo, '07-student-home-recommendations-100.png');

  // 9-10. Open Web開発インターン, verify 100% + React evidenced, test localized validation, and submit with p1
  await page.goto('/internships/j1');
  await expect(page.locator('.score-ring')).toHaveAttribute('aria-label', /100%/);
  await expect(page.locator('table.skill-breakdown tr', {hasText: 'React'})).toContainText('実績あり');

  await page.getByRole('button', {name: 'ポートフォリオを添えて応募する'}).click();
  await expect(page.locator('#cover-message-error')).toContainText('志望動機・自己PRメッセージを入力してください。');

  await page.getByRole('button', {name: '学内イベント管理サイト'}).click();
  await page
    .getByLabel('志望動機・自己PRメッセージ *')
    .fill(
      '学内イベント管理サイトでReactを用いたUI実装と入力バリデーションを担当しました。ぜひ貴社の開発現場で実践的に貢献したいです。',
    );
  await captureDesktop(page, testInfo, '08-application-submit.png');
  await page.getByRole('button', {name: 'ポートフォリオを添えて応募する'}).click();
  // MVP修正方針 F4 ②③: the student lands in the conversation with the company, which shows the
  // listing and links the projects sent with the application.
  await expect(page).toHaveURL(/\/messages\?thread=/);
  const chatHead = page.locator('.chat-pane-head');
  await expect(chatHead).toContainText('Web開発インターン');
  await expect(chatHead.locator('.chat-sent-projects').getByRole('link', {name: '学内イベント管理サイト'})).toBeVisible();
  await page.goto('/internships/j1');
  await expect(page.getByText('この募集にはすでに応募済みです')).toBeVisible();

  // 11-12. Log out from /portfolio and sign in as sakura (must land on /company, not NotFound)
  await page.goto('/portfolio?student=s1');
  await logout(page, testInfo);
  await login(page, 'sakura', '4444');
  await expect(page.getByRole('heading', {name: '企業ホーム'})).toBeVisible();

  // 13-14. Find the newly submitted application and inspect attached portfolio evidence
  await page.goto('/company/applications');
  const appPanel = page.locator('section.panel', {hasText: '学内イベント管理サイトでReactを用いたUI実装'});
  await expect(appPanel).toContainText('高橋 未来');
  await appPanel.getByRole('link', {name: '学内イベント管理サイト'}).click();
  await expect(page.getByRole('heading', {name: '公開プロフィール・プロジェクト詳細'})).toBeVisible();
  await expect(page.getByRole('heading', {name: '高橋 未来'})).toBeVisible();

  // 15-18. Return to /company/applications, verify validation, schedule future interview, reload & resave twice
  await page.goto('/company/applications');
  const targetPanel = page.locator('section.panel', {hasText: '学内イベント管理サイトでReactを用いたUI実装'});
  await targetPanel.getByLabel('選考状況を更新').selectOption('interview');

  // Blank date rejected in Japanese
  await targetPanel.getByRole('button', {name: '保存する'}).click();
  await expect(targetPanel.getByRole('alert')).toContainText('「面接」に変更する場合は日時を入力してください');

  // Past date rejected in Japanese
  await targetPanel.getByLabel('面接日時').fill('2020-01-01T10:00');
  await targetPanel.getByRole('button', {name: '保存する'}).click();
  await expect(targetPanel.getByRole('alert')).toContainText('現在より後の日時を指定してください');

  // Unsafe URL scheme rejected in Japanese
  await targetPanel.getByLabel('面接日時').fill('2027-01-15T14:00');
  await targetPanel.getByLabel('面接場所・URL').fill('javascript:alert(1)');
  await targetPanel.getByRole('button', {name: '保存する'}).click();
  await expect(targetPanel.getByRole('alert')).toContainText('安全でない形式のURLは登録できません');

  // Valid schedule save
  await targetPanel.getByLabel('面接場所・URL').fill('ハノイオフィス 3F 会議室A / オンライン併用（デモ）');
  await targetPanel
    .getByLabel('企業からの案内・メモ')
    .fill('Reactコンポーネント実装の工夫点を中心に20分ほどお伺いします。');
  await captureDesktop(page, testInfo, '09-company-applications-schedule.png');
  await targetPanel.getByRole('button', {name: '保存する'}).click();
  await expect(page.getByText('選考状況を更新しました。')).toBeVisible();

  // Reload, verify 14:00 held, edit feedback and save AGAIN, reload, verify still 14:00 (no 7h shift)
  await page.reload();
  const reloadedPanel = page.locator('section.panel', {hasText: '学内イベント管理サイトでReactを用いたUI実装'});
  await expect(reloadedPanel.getByLabel('面接日時')).toHaveValue('2027-01-15T14:00');
  await reloadedPanel.getByLabel('企業からのフィードバック').fill('Reactでの実装工夫が明確でした。面談で詳しく伺います。');
  await reloadedPanel.getByRole('button', {name: '保存する'}).click();
  await expect(page.getByText('選考状況を更新しました。')).toBeVisible();

  await page.reload();
  const reloadedTwice = page.locator('section.panel', {hasText: '学内イベント管理サイトでReactを用いたUI実装'});
  await expect(reloadedTwice.getByLabel('面接日時')).toHaveValue('2027-01-15T14:00');

  // 19-22. Log out, sign in as gakusei, verify status, interview details, notifications, and persistence after reload
  await logout(page, testInfo);
  await login(page, 'gakusei', '4444');
  await expect(page.getByRole('heading', {name: '学生ホーム'})).toBeVisible();

  await page.goto('/applications');
  const studentApp = page.locator('section.panel', {hasText: 'Web開発インターン'});
  await expect(studentApp).toContainText('面接予定');
  await expect(studentApp).toContainText('14:00');
  await expect(studentApp).toContainText('ハノイオフィス 3F 会議室A / オンライン併用（デモ）');
  await expect(studentApp).toContainText('Reactコンポーネント実装の工夫点を中心に20分ほどお伺いします。');
  await expect(studentApp).toContainText('学内イベント管理サイト');
  await captureDesktop(page, testInfo, '10-student-applications-interview.png');

  await page.reload();
  const persistedApp = page.locator('section.panel', {hasText: 'Web開発インターン'});
  await expect(persistedApp).toContainText('面接予定');
  await expect(persistedApp).toContainText('14:00');
  await expect(persistedApp).toContainText('ハノイオフィス 3F 会議室A / オンライン併用（デモ）');

  await page.goto('/notifications');
  await expect(page.getByText(/選考状況が更新されました（Web開発インターン）/).first()).toBeVisible();

  const fitsViewport = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(fitsViewport).toBe(true);
  expect(errors).toEqual([]);
});
