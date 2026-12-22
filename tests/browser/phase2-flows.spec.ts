import {test, expect} from '@playwright/test';

test('end-to-end Phase 2 student and company workflows across roles', async ({page}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  // 1. Student logs in and tests internship search -> matching -> apply with portfolio
  await page.goto('/login');
  await page.getByRole('button', {name: 'Tiếng Việt'}).click();
  await page.getByLabel('Email / Tên đăng nhập').fill('gakusei');
  await page.getByLabel('Mật khẩu').fill('4444');
  await page.getByRole('button', {name: 'Đăng nhập', exact: true}).click();

  await expect(page.getByRole('heading', {name: 'Doanh nghiệp gợi ý theo hồ sơ'})).toBeVisible();
  await page.goto('/internships');
  await expect(page.getByText('5 kết quả')).toBeVisible();
  await page.getByLabel('Tìm kiếm (tên công ty, vị trí, kỹ năng)').fill('React');
  await expect(page.getByText('Web開発インターン')).toBeVisible();
  await page.getByRole('link', {name: 'Web開発インターン'}).click();

  await expect(page.getByRole('heading', {name: 'Phân tích mức độ phù hợp & khoảng trống kỹ năng'})).toBeVisible();
  await page.getByRole('button', {name: '学内イベント管理サイト'}).click();
  await page.getByLabel('Lời giới thiệu & lý do ứng tuyển *').fill('E2E Portfolio Application');
  await page.getByRole('button', {name: 'Nộp đơn ứng tuyển bằng Portfolio'}).click();
  // MVP修正方針 F4 ②: after applying, the conversation with the company opens.
  await expect(page).toHaveURL(/\/messages\?thread=/);
  await expect(page.locator('.chat-pane-head')).toContainText('Web開発インターン');
  await page.goto('/internships/j1');
  await expect(page.getByText('Bạn đã ứng tuyển vị trí này rồi')).toBeVisible();

  // Switch to Japanese and verify clean translation without crashing
  await page.getByRole('button', {name: '日本語'}).click();
  await expect(page.getByRole('heading', {name: '募集情報'})).toBeVisible();
  await page.getByRole('button', {name: 'Tiếng Việt'}).click();

  // Logout and login as Company (sakura / 4444). On phones the navigation is an off-canvas
  // drawer: it must open from the header button and expose logout inside it.
  if (testInfo.project.name === 'mobile') {
    await expect(page.getByRole('button', {name: 'Đăng xuất'})).toBeHidden();
    await page.getByRole('button', {name: 'Mở menu'}).click();
    await expect(page.getByRole('button', {name: 'Đóng menu'})).toBeVisible();
  }
  await page.getByRole('button', {name: 'Đăng xuất'}).click();
  await page.getByLabel('Email / Tên đăng nhập').fill('sakura');
  await page.getByLabel('Mật khẩu').fill('4444');
  await page.getByRole('button', {name: 'Đăng nhập', exact: true}).click();

  await expect(page.getByRole('heading', {name: 'Trang chủ doanh nghiệp'})).toBeVisible();

  // Create a new internship listing
  await page.goto('/company/internships?new=1');
  await page.getByLabel('Vị trí thực tập *').fill('QA Automation E2E Intern');
  await page.getByLabel('Mô tả công việc *').fill('Write Playwright E2E specs with mentors.');
  await page.getByRole('button', {name: 'Lưu', exact: true}).click();
  await expect(page.getByText('QA Automation E2E Intern')).toBeVisible();

  // Candidate matching & ranking
  await page.goto('/company/candidates');
  await expect(page.getByRole('heading', {name: 'Tìm kiếm ứng viên & Xếp hạng phù hợp'})).toBeVisible();
  await expect(page.getByText('高橋 未来').first()).toBeVisible();

  // Applications management & update status
  await page.goto('/company/applications');
  await expect(page.getByText('E2E Portfolio Application')).toBeVisible();
  await page.getByLabel('Cập nhật trạng thái xét tuyển').first().selectOption('interview');
  await page.getByLabel('Lịch phỏng vấn', {exact: true}).first().fill('2027-01-20T10:00');
  await page.getByRole('button', {name: 'Lưu'}).first().click();
  await expect(page.getByRole('status')).toContainText('Đã cập nhật trạng thái ứng tuyển');

  // Direct messaging
  await page.getByRole('button', {name: 'Nhắn tin'}).first().click();
  await page.getByPlaceholder('Nhập tin nhắn...').fill('Mời bạn tham gia phỏng vấn tuần tới!');
  await page.getByRole('button', {name: 'Gửi', exact: true}).click();
  await expect(page.getByText('Mời bạn tham gia phỏng vấn tuần tới!')).toBeVisible();

  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(fitsViewport).toBe(true);
  await page.screenshot({path: testInfo.outputPath('company-messages.png'), fullPage: true});
  expect(errors).toEqual([]);
});
