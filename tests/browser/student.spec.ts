import {test, expect} from '@playwright/test';

test('student routes, persistence, tasks, legacy redirects, and responsive layout', async ({page}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto('/profile');
  await page.getByRole('button', {name: 'Tiếng Việt'}).click();
  await expect(page.getByRole('heading', {name: 'Đăng nhập'})).toBeVisible();
  await page.getByLabel('Email / Tên đăng nhập').fill('gakusei');
  await page.getByLabel('Mật khẩu').fill('4444');
  await page.getByRole('button', {name: 'Đăng nhập', exact: true}).click();

  await expect(page.getByRole('heading', {name: 'Chỉnh sửa hồ sơ'})).toBeVisible();
  await page.getByLabel('Họ tên *').fill('Browser test student');
  await page.getByRole('button', {name: 'Lưu', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Browser test student', exact: true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Browser test student', exact: true})).toBeVisible();

  await page.goto('/projects?new=1');
  await page.getByLabel('Tên dự án *').fill('Browser project');
  await page.getByLabel('Nội dung / kết quả *').fill('Created in production preview');
  await page.getByLabel('Vai trò của bạn *').fill('Developer');
  await page.getByRole('button', {name: 'React', exact: true}).click();
  await page.getByRole('button', {name: 'Lưu', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Browser project', exact: true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Browser project', exact: true})).toBeVisible();

  // Student s2 accepts scout i1
  await page.evaluate(() => localStorage.setItem('ichichi_phase2_sandbox_auth_v1', 's2'));
  await page.goto('/invitations/i1');
  await page.getByRole('button', {name: 'Chấp nhận', exact: true}).click();
  // MVP修正方針 F4 ②: accepting opens the conversation; the answer is kept.
  await expect(page).toHaveURL(/\/messages\?thread=/);
  await page.goto('/invitations/i1');
  await expect(page.getByText('Đã chấp nhận', {exact: true})).toBeVisible();
  await page.reload();
  await expect(page.getByText('Đã chấp nhận', {exact: true})).toBeVisible();

  // Student s3 submits practical task t1
  await page.evaluate(() => localStorage.setItem('ichichi_phase2_sandbox_auth_v1', 's3'));
  await page.goto('/tasks?id=t1');
  await page.getByLabel('Câu trả lời').fill('My browser answer');
  await page.getByLabel('URL sản phẩm').fill('https://github.com/example/browser-answer');
  await page.getByRole('button', {name: 'Nộp bài', exact: true}).click();
  await expect(page.locator('.status.submitted')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Câu trả lời')).toHaveValue('My browser answer');
  await expect(page.getByLabel('URL sản phẩm')).toHaveValue('https://github.com/example/browser-answer');
  await expect(page.locator('.status.submitted')).toBeVisible();

  // Legacy route redirect and no company controls on student side
  await page.evaluate(() => localStorage.setItem('ichichi_phase2_sandbox_auth_v1', 's1'));
  await page.goto('/#E01');
  // The site root without the legacy hash, wherever the suite runs (local preview or PLAYWRIGHT_BASE_URL).
  await expect(page).toHaveURL(new URL('/', testInfo.project.use.baseURL).href);
  await expect(page.getByRole('heading', {name: 'Trang chủ sinh viên'})).toBeVisible();
  await expect(page.getByText('Menu doanh nghiệp', {exact: true})).toHaveCount(0);

  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(fitsViewport).toBe(true);
  await page.screenshot({path: testInfo.outputPath('student-home.png'), fullPage: true});
  expect(errors).toEqual([]);
});
