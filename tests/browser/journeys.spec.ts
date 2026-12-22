import {test, expect, type Page, type TestInfo} from '@playwright/test';

/**
 * Task 16 ①② (Task 17 ③): the full student and company journeys through shared data,
 * starting from a brand-new student account:
 *   register → profile → project evidence → search → matching → apply
 *   → company reviews and invites to interview → company finds the student and scouts
 *   → student sees the interview and the scout, accepts → both sides message each other.
 * Runs in the local sandbox (demo mode); each Playwright project gets a fresh browser storage.
 */

const STUDENT = {name: 'E2E Journey Student', email: 'journey.student@example.test', password: 'journey-pass-1'};
const MESSAGE_FROM_STUDENT = 'Cảm ơn lời mời, em rất muốn trao đổi thêm!';

async function logout(page: Page, testInfo: TestInfo) {
  // On phones the navigation (and logout) lives in the off-canvas drawer.
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('button', {name: 'Mở menu'}).click();
  }
  await page.getByRole('button', {name: 'Đăng xuất'}).click();
  await expect(page.getByRole('heading', {name: 'Đăng nhập'})).toBeVisible();
}

async function login(page: Page, identifier: string, password: string) {
  await page.getByLabel('Email / Tên đăng nhập').fill(identifier);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', {name: 'Đăng nhập', exact: true}).click();
}

test('new student and company complete the apply, interview, scout and messaging journey', async ({page}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));

  // 1. Register a new student account.
  await page.goto('/login');
  await page.getByRole('button', {name: 'Tiếng Việt'}).click();
  await page.getByRole('button', {name: 'Tạo tài khoản mới'}).click();
  await page.getByLabel('Loại tài khoản *').selectOption('student');
  await page.getByLabel('Tên hiển thị / Họ tên *').fill(STUDENT.name);
  await page.getByLabel('Email *').fill(STUDENT.email);
  await page.getByLabel('Mật khẩu').fill(STUDENT.password);
  await page.getByRole('button', {name: 'Đăng ký tài khoản'}).click();
  await expect(page.getByRole('heading', {name: 'Trang chủ sinh viên'})).toBeVisible();

  // 2. Complete the profile (no experience needed) and add one project as skill evidence.
  await page.goto('/profile');
  await page.getByLabel('Họ tên *').fill(STUDENT.name);
  await page.getByLabel('Chuyên ngành *').fill('Công nghệ thông tin');
  await page.getByRole('button', {name: '+ HTML'}).click();
  await page.getByRole('button', {name: '+ CSS'}).click();
  await page.getByRole('button', {name: 'Lưu', exact: true}).click();
  await expect(page.getByRole('heading', {name: STUDENT.name, exact: true})).toBeVisible();

  await page.goto('/projects?new=1');
  await page.getByLabel('Tên dự án *').fill('Journey portfolio site');
  await page.getByLabel('Nội dung / kết quả *').fill('Responsive portfolio built and published for a class showcase.');
  await page.getByLabel('Vai trò của bạn *').fill('Frontend developer');
  await page.getByRole('button', {name: 'HTML', exact: true}).click();
  await page.getByRole('button', {name: 'CSS', exact: true}).click();
  await page.getByRole('button', {name: 'Lưu', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Journey portfolio site', exact: true})).toBeVisible();

  // Task 16 ① / Task 15 ①④: with the profile and a project saved, the dashboard recommends
  // listings with a score and reasons based on that data (not the "add more data" fallback).
  await page.goto('/');
  const recommended = page.locator('section.panel', {
    has: page.getByRole('heading', {name: 'Vị trí thực tập gợi ý cho bạn'}),
  });
  await expect(recommended.locator('.card-item').first()).toBeVisible();
  await expect(recommended.locator('.card-item').first().locator('.reason-list li').first()).toBeVisible();
  await expect(recommended.locator('.score-ring[aria-label$="%"]').first()).toBeVisible();
  await expect(recommended.getByText('Hồ sơ còn thiếu thông tin nên chưa thể tính')).toHaveCount(0);
  await expect(
    page.getByText('Hãy bổ sung hồ sơ, kỹ năng và dự án minh chứng để nhận gợi ý doanh nghiệp chính xác hơn.'),
  ).toHaveCount(0);

  // 3. Search → matching analysis → apply with the project attached.
  await page.goto('/internships');
  await page.getByLabel('Tìm kiếm (tên công ty, vị trí, kỹ năng)').fill('Web開発');
  await page.getByRole('link', {name: 'Web開発インターン'}).click();
  await expect(page.getByRole('heading', {name: 'Phân tích mức độ phù hợp & khoảng trống kỹ năng'})).toBeVisible();
  await page.getByRole('button', {name: 'Journey portfolio site'}).click();
  await page.getByLabel('Lời giới thiệu & lý do ứng tuyển *').fill('Journey application cover message');
  await page.getByRole('button', {name: 'Nộp đơn ứng tuyển bằng Portfolio'}).click();
  // MVP修正方針 F4 ②③: straight to the conversation, which links the projects sent.
  await expect(page).toHaveURL(/\/messages\?thread=/);
  await expect(page.locator('.chat-pane-head .chat-sent-projects')).toContainText('Journey portfolio site');
  await page.goto('/internships/j1');
  await expect(page.getByText('Bạn đã ứng tuyển vị trí này rồi')).toBeVisible();

  // 4. Company reviews the new application and invites the student to an interview.
  await logout(page, testInfo);
  await login(page, 'sakura', '4444');
  await expect(page.getByRole('heading', {name: 'Trang chủ doanh nghiệp'})).toBeVisible();
  await page.goto('/company/applications');
  const application = page.locator('.panel', {hasText: 'Journey application cover message'});
  await expect(application).toContainText(STUDENT.name);
  await expect(application).toContainText('Journey portfolio site');
  await application.getByLabel('Cập nhật trạng thái xét tuyển').selectOption('interview');
  await application.getByLabel('Lịch phỏng vấn', {exact: true}).fill('2027-01-20T10:00');
  await application.getByLabel('Địa điểm / Link phỏng vấn').fill('Online meeting room A');
  await application.getByRole('button', {name: 'Lưu'}).click();
  await expect(page.getByText('Đã cập nhật trạng thái ứng tuyển')).toBeVisible();

  // 5. Company finds the student for its other listing and sends a scout.
  await page.goto('/company/candidates');
  await page.getByLabel('Vị trí đang tuyển').selectOption({label: 'ソフトウェアテスト実習'});
  await page.getByLabel('Tìm sinh viên').fill(STUDENT.name);
  const card = page.locator('.card-item', {hasText: STUDENT.name});
  await expect(card).toBeVisible();
  await card.getByRole('link', {name: 'Gửi lời mời'}).click();
  await expect(page.getByRole('heading', {name: 'Tạo và gửi lời mời'})).toBeVisible();
  await page.getByLabel('Lý do lựa chọn (kỹ năng/dự án nổi bật) *').fill('Your HTML/CSS project fits our QA team.');
  await page.getByRole('button', {name: 'Gửi lời mời'}).click();
  await expect(page.getByText('Đã gửi lời mời. Sinh viên sẽ thấy trong mục thông báo.')).toBeVisible();

  // 6. The student sees the interview invitation and the scout, accepts, and opens the chat.
  await logout(page, testInfo);
  await login(page, STUDENT.email, STUDENT.password);
  await expect(page.getByRole('heading', {name: 'Trang chủ sinh viên'})).toBeVisible();
  await page.goto('/applications');
  await expect(page.getByText('Online meeting room A')).toBeVisible();

  await page.goto('/notifications');
  const scoutRow = page.getByRole('row', {name: /ソフトウェアテスト実習/});
  await scoutRow.getByRole('link', {name: 'Chi tiết'}).click();
  await expect(page.getByText('Your HTML/CSS project fits our QA team.')).toBeVisible();
  // MVP修正方針 F4 ⑤: an optional reply template the student can edit before answering.
  await page.getByRole('button', {name: 'Chấp nhận (muốn tìm hiểu thêm)'}).click();
  await expect(page.getByLabel('Tin nhắn phản hồi (không bắt buộc)')).toHaveValue(/^Em xin cảm ơn quý công ty/);
  await page.getByRole('button', {name: 'Chấp nhận', exact: true}).click();
  // F4 ②: accepting opens the conversation for that listing.
  await expect(page).toHaveURL(/\/messages\?thread=/);
  await expect(page.locator('.chat-pane-head')).toContainText('ソフトウェアテスト実習');
  await page.getByPlaceholder('Nhập tin nhắn...').fill(MESSAGE_FROM_STUDENT);
  await page.getByRole('button', {name: 'Gửi', exact: true}).click();
  await expect(page.getByText(MESSAGE_FROM_STUDENT)).toBeVisible();

  // 7. The company sees the accepted scout and the student's message.
  await logout(page, testInfo);
  await login(page, 'sakura', '4444');
  await page.goto('/company/scouts');
  const answeredScout = page.getByRole('row', {name: new RegExp(STUDENT.name)});
  await expect(answeredScout.locator('.status.accepted')).toBeVisible();
  await answeredScout.getByText('Phản hồi của sinh viên').click();
  await expect(answeredScout).toContainText('Em xin cảm ơn quý công ty');
  await page.goto('/company/messages');
  await page.getByRole('button', {name: new RegExp(`${STUDENT.name}.*ソフトウェアテスト実習`)}).click();
  await expect(page.getByText(MESSAGE_FROM_STUDENT)).toBeVisible();

  const fitsViewport = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(fitsViewport).toBe(true);
  expect(errors).toEqual([]);
});
