import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import {describe, expect, it, vi} from 'vitest';
import App from './App';
import {legacyDestination} from './lib/routes';
import {createSandboxSeed, LocalSandboxBackend, SANDBOX_AUTH, SANDBOX_STORE} from './lib/localSandbox';
import {AUTH_STORE, LANG_STORE, SESSION} from './lib/storage';
import {AppProvider} from './state/AppContext';

// These component journeys explicitly exercise the isolated sandbox fixture.
// Real application entry points always use Supabase.
vi.mock('./lib/backendFactory', async () => {
  const {LocalSandboxBackend} = await import('./lib/localSandbox');
  const backend = new LocalSandboxBackend();
  return {getBackendClient: () => backend, resetBackendSingletonForTesting: () => undefined};
});

async function mount(path = '/', accountId: string | null = 's1') {
  localStorage.setItem(LANG_STORE, 'vi');
  if (accountId) {
    localStorage.setItem(SANDBOX_AUTH, accountId);
    if (accountId.startsWith('s')) {
      localStorage.setItem(AUTH_STORE, 'gakusei');
      localStorage.setItem(SESSION, JSON.stringify({studentId: accountId}));
    }
  }
  const user = userEvent.setup();
  const result = render(
    <MemoryRouter initialEntries={[path]}>
      <AppProvider>
        <App />
      </AppProvider>
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(screen.queryByText('Đang tải dữ liệu...')).not.toBeInTheDocument();
  });
  return {...result, user};
}

describe('Phase 2 Student & Company Platform', () => {
  it('renders student dashboard, recommendations, role-scoped navigation, and no company controls', async () => {
    await mount('/');
    expect(screen.getByRole('heading', {name: 'Trang chủ sinh viên'})).toBeInTheDocument();
    expect(screen.getByRole('heading', {name: 'Doanh nghiệp gợi ý theo hồ sơ'})).toBeInTheDocument();
    expect(screen.queryByText('Menu doanh nghiệp')).not.toBeInTheDocument();
    expect(screen.queryByText('Đổi vai trò')).not.toBeInTheDocument();
    // 9 Phase 2 student pages + company directory (S10) + public portfolio (S11).
    expect(screen.getByRole('navigation').querySelectorAll('a')).toHaveLength(11);
    expect(screen.getByRole('heading', {name: 'Vị trí thực tập gợi ý cho bạn'})).toBeInTheDocument();
    expect(screen.getByRole('heading', {name: 'Hành động gợi ý tiếp theo'})).toBeInTheDocument();
  });

  it('saves student profile and skills, and applies starter template cleanly', async () => {
    const {user} = await mount('/profile');
    expect(screen.getByLabelText('Họ tên *')).toHaveValue('高橋 未来');

    // The seeded profile has content, so applying a template asks before overwriting it.
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getAllByRole('button', {name: 'Áp dụng mẫu này'})[0]);
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('sẽ bị thay bằng nội dung mẫu'));
    expect(screen.getByRole('status')).toHaveTextContent('Đã áp dụng mẫu');

    await user.clear(screen.getByLabelText('Họ tên *'));
    await user.type(screen.getByLabelText('Họ tên *'), 'Updated Mirai');
    await user.click(screen.getByRole('button', {name: 'Lưu'}));

    await waitFor(() => {
      expect(screen.getByRole('heading', {name: 'Hồ sơ công khai & chi tiết dự án'})).toBeInTheDocument();
    });
    const saved = JSON.parse(localStorage.getItem(SANDBOX_STORE)!);
    expect(saved.students[0].fullName).toBe('Updated Mirai');
  });

  it('keeps unsaved profile input when the template confirmation is cancelled', async () => {
    const {user} = await mount('/profile');
    await user.clear(screen.getByLabelText('Chuyên ngành *'));
    await user.type(screen.getByLabelText('Chuyên ngành *'), 'My own major');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await user.click(screen.getAllByRole('button', {name: 'Áp dụng mẫu này'})[0]);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Chuyên ngành *')).toHaveValue('My own major');
    expect(screen.queryByText(/Đã áp dụng mẫu/)).not.toBeInTheDocument();
  });

  it('lists companies for students with search, empty state and a detail page with open listings', async () => {
    const {user} = await mount('/companies');
    expect(screen.getByRole('heading', {level: 1, name: 'Danh sách doanh nghiệp'})).toBeInTheDocument();
    expect(screen.getByText('3 doanh nghiệp')).toBeInTheDocument();

    const keyword = screen.getByLabelText('Tìm kiếm (tên, giới thiệu doanh nghiệp)');
    await user.type(keyword, 'no-such-company');
    expect(screen.getByText('Không tìm thấy doanh nghiệp phù hợp.')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', {name: 'Xóa bộ lọc'})[0]);
    expect(screen.getByText('3 doanh nghiệp')).toBeInTheDocument();

    await user.type(keyword, 'VietBridge');
    expect(screen.getByText('1 doanh nghiệp')).toBeInTheDocument();
    await user.click(screen.getByRole('link', {name: 'VietBridge Labs（サンプル）'}));
    expect(await screen.findByRole('heading', {level: 1, name: 'VietBridge Labs（サンプル）'})).toBeInTheDocument();
    expect(screen.getByRole('heading', {name: 'Vị trí thực tập đang tuyển (1)'})).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'UI/UX・フロントエンド改善インターン'})).toHaveAttribute(
      'href',
      '/internships/j5',
    );
  });

  it('preserves Vietnamese and Japanese company content in search and detail', async () => {
    const seed = createSandboxSeed();
    const company = seed.companies.find(item => item.id === 'c3')!;
    company.name = 'Công ty mẫu 3';
    company.description = 'Đội ngũ phát triển phần mềm / ソフトウェア開発';
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));

    const {user} = await mount('/companies');
    await user.type(screen.getByLabelText('Tìm kiếm (tên, giới thiệu doanh nghiệp)'), 'Công ty mẫu');
    await user.click(screen.getByRole('link', {name: 'Công ty mẫu 3'}));
    expect(await screen.findByRole('heading', {level: 1, name: 'Công ty mẫu 3'})).toBeInTheDocument();
    expect(screen.getByText('Đội ngũ phát triển phần mềm / ソフトウェア開発')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: '日本語'}));
    expect(screen.getByRole('heading', {level: 1, name: 'Công ty mẫu 3'})).toBeInTheDocument();
    expect(screen.getByText('Đội ngũ phát triển phần mềm / ソフトウェア開発')).toBeInTheDocument();
  });

  it('blocks applying after the deadline and hides expired listings from search', async () => {
    const seed = createSandboxSeed();
    const listing = seed.internships.find(item => item.id === 'j1')!;
    listing.applicationDeadline = '2020-01-31';
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));

    const {user} = await mount('/internships/j1');
    expect(screen.getByRole('heading', {name: 'Web開発インターン'})).toBeInTheDocument();
    expect(screen.getByText('Vị trí này đã quá hạn nộp hồ sơ nên không thể ứng tuyển.')).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Nộp đơn ứng tuyển bằng Portfolio'})).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Lời giới thiệu & lý do ứng tuyển *')).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', {name: /Tìm doanh nghiệp & thực tập/}));
    expect(await screen.findByText(/4 kết quả/)).toBeInTheDocument();
    expect(screen.queryByRole('link', {name: 'Web開発インターン'})).not.toBeInTheDocument();
  });

  it('switches language without discarding form input', async () => {
    const {user} = await mount('/profile');
    await user.clear(screen.getByLabelText('Họ tên *'));
    await user.type(screen.getByLabelText('Họ tên *'), 'Unsaved draft');
    await user.click(screen.getByRole('button', {name: '日本語'}));
    expect(screen.getByLabelText('名前 *')).toHaveValue('Unsaved draft');
    expect(document.documentElement.lang).toBe('ja');
    await user.click(screen.getByRole('button', {name: 'Tiếng Việt'}));
    expect(screen.getByLabelText('Họ tên *')).toHaveValue('Unsaved draft');
  });

  it('creates, edits, safely renders XSS attempts, links skills, and deletes a project', async () => {
    const {user} = await mount('/projects?new=1');
    await user.type(screen.getByLabelText('Tên dự án *'), '<img src=x onerror=alert(1)>');
    await user.type(screen.getByLabelText('Nội dung / kết quả *'), 'My Phase 2 project');
    await user.type(screen.getByLabelText('Vai trò của bạn *'), 'Developer');
    await user.click(screen.getByRole('button', {name: 'React'}));
    await user.click(screen.getByRole('button', {name: 'Lưu'}));

    await waitFor(() => {
      expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    });
    expect(document.querySelector('img')).not.toBeInTheDocument();

    const saved = JSON.parse(localStorage.getItem(SANDBOX_STORE)!);
    const created = saved.projects.at(-1);
    expect(created.studentId).toBe('s1');
    expect(created.skillIds.length).toBe(1);

    const row = screen.getByText('<img src=x onerror=alert(1)>').closest('.project-row')!;
    await user.click(within(row as HTMLElement).getByRole('link', {name: 'Chỉnh sửa'}));
    await user.clear(screen.getByLabelText('Tên dự án *'));
    await user.type(screen.getByLabelText('Tên dự án *'), 'Edited project');
    await user.click(screen.getByRole('button', {name: 'Lưu'}));

    await waitFor(() => {
      expect(screen.getByText('Edited project')).toBeInTheDocument();
    });

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const updatedRow = screen.getByText('Edited project').closest('.project-row')!;
    await user.click(within(updatedRow as HTMLElement).getByRole('button', {name: 'Xóa'}));

    await waitFor(() => {
      const afterDelete = JSON.parse(localStorage.getItem(SANDBOX_STORE)!);
      expect(afterDelete.projects.some((item: {id: string}) => item.id === created.id)).toBe(false);
    });
  });

  it('searches, filters, bookmarks internships, and applies with portfolio', async () => {
    const {user} = await mount('/internships');
    expect(screen.getByText(/5 kết quả/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Tìm kiếm (tên công ty, vị trí, kỹ năng)'), 'Python');
    expect(screen.getByText(/1 kết quả/)).toBeInTheDocument();
    expect(screen.getByText('データ分析インターン')).toBeInTheDocument();

    await user.click(screen.getByRole('button', {name: 'Xóa bộ lọc'}));
    expect(screen.getByText(/5 kết quả/)).toBeInTheDocument();

    await user.click(screen.getByRole('link', {name: 'Web開発インターン'}));
    expect(screen.getByRole('heading', {name: 'Web開発インターン'})).toBeInTheDocument();

    await user.click(screen.getByRole('button', {name: '学内イベント管理サイト'}));
    await user.type(
      screen.getByLabelText('Lời giới thiệu & lý do ứng tuyển *'),
      'Excited to join Web Frontend intern team!',
    );
    await user.click(screen.getByRole('button', {name: 'Nộp đơn ứng tuyển bằng Portfolio'}));

    await waitFor(() => {
      expect(screen.getByText('Bạn đã ứng tuyển vị trí này rồi')).toBeInTheDocument();
    });
  });

  it('answers own scout cleanly and isolates other students scouts', async () => {
    const {user} = await mount('/invitations/i1', 's2');
    await user.click(screen.getByRole('button', {name: 'Chấp nhận'}));
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(SANDBOX_STORE)!);
      expect(saved.scouts[0].status).toBe('accepted');
    });
    // Terminal state: reply buttons removed
    expect(screen.queryByRole('button', {name: 'Từ chối'})).not.toBeInTheDocument();
  });

  it('does not expose another student invitation', async () => {
    await mount('/invitations/i1', 's1');
    expect(screen.getByText('Không tìm thấy lời mời.')).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Chấp nhận'})).not.toBeInTheDocument();
  });

  it('submits and updates a practical task with an answer and a deliverable link (実践課題 ②)', async () => {
    const {user} = await mount('/tasks?id=t1', 's3');
    // The company's deadline and evaluation criteria are shown before submitting (実践課題 ①②).
    expect(screen.getByText('Hạn nộp')).toBeInTheDocument();
    expect(screen.getByText('Tiêu chí đánh giá')).toBeInTheDocument();

    // Neither an answer nor a link: nothing is stored.
    await user.click(screen.getByRole('button', {name: 'Nộp bài'}));
    expect(screen.getByText('Vui lòng nhập câu trả lời hoặc URL sản phẩm.')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(SANDBOX_STORE) || '{"tasks":[{}]}').tasks[0].submission || '').toBe('');

    // A link must be http(s).
    await user.type(screen.getByLabelText('URL sản phẩm'), 'javascript:alert(1)');
    await user.click(screen.getByRole('button', {name: 'Nộp bài'}));
    expect(screen.getByText('URL sản phẩm phải bắt đầu bằng http:// hoặc https://.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('URL sản phẩm'));

    await user.type(screen.getByLabelText('Câu trả lời'), 'My answer');
    await user.click(screen.getByRole('button', {name: 'Nộp bài'}));

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(SANDBOX_STORE)!).tasks[0].submission).toBe('My answer');
    });

    await user.type(screen.getByLabelText('Câu trả lời'), ' updated');
    await user.type(screen.getByLabelText('URL sản phẩm'), 'https://github.com/example/answer');
    await user.click(screen.getByRole('button', {name: 'Cập nhật bài nộp'}));

    await waitFor(() => {
      const task = JSON.parse(localStorage.getItem(SANDBOX_STORE)!).tasks[0];
      expect(task.submission).toBe('My answer updated');
      expect(task.submissionUrl).toBe('https://github.com/example/answer');
    });
  });

  it('closes a practical task after its deadline and keeps the earlier submission visible (実践課題 ①②)', async () => {
    const seed = createSandboxSeed();
    seed.tasks[0] = {...seed.tasks[0], dueAt: '2020-01-01T00:00:00.000Z', submission: 'Earlier answer', status: 'submitted'};
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));
    await mount('/tasks?id=t1', 's3');
    expect(screen.getByText('Đã quá hạn nộp nên bài tập này không còn nhận bài.')).toBeInTheDocument();
    expect(screen.getByText('Earlier answer')).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Cập nhật bài nộp'})).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Câu trả lời')).not.toBeInTheDocument();
  });

  it('reports storage errors and keeps form data available', async () => {
    const {user} = await mount('/profile');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    await user.click(screen.getByRole('button', {name: 'Lưu'}));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Không thể lưu dữ liệu');
    });
    expect(screen.getByRole('heading', {name: 'Chỉnh sửa hồ sơ'})).toBeInTheDocument();
  });

  it('does not silently overwrite corrupt data', async () => {
    localStorage.setItem(SANDBOX_STORE, '{corrupt');
    const {user} = await mount('/profile');
    expect(screen.getByRole('alert')).toHaveTextContent('Không đọc được dữ liệu');
    await user.click(screen.getByRole('button', {name: 'Lưu'}));
    expect(localStorage.getItem(SANDBOX_STORE)).toBe('{corrupt');
  });

  it('never shows an empty profile form while the data of a fresh login is still loading', async () => {
    // Login from the login page commits the user before the data arrives. The profile form must
    // wait for the data: an empty form, if saved, would overwrite the real profile.
    const {user} = await mount('/profile', null);
    expect(await screen.findByRole('heading', {name: 'Đăng nhập'})).toBeInTheDocument();
    // Simulate network latency (Supabase mode): the student's data arrives after the login.
    const original = LocalSandboxBackend.prototype.getStudentBundle;
    vi.spyOn(LocalSandboxBackend.prototype, 'getStudentBundle').mockImplementation(function (
      this: LocalSandboxBackend,
      ...args: Parameters<LocalSandboxBackend['getStudentBundle']>
    ) {
      return new Promise(resolve => setTimeout(resolve, 50)).then(() => original.apply(this, args));
    });
    await user.type(screen.getByLabelText('Email / Tên đăng nhập'), 'gakusei');
    await user.type(screen.getByLabelText('Mật khẩu'), '4444');
    await user.click(screen.getByRole('button', {name: 'Đăng nhập'}));
    expect(await screen.findByRole('heading', {name: 'Chỉnh sửa hồ sơ'})).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Đang tải dữ liệu...')).not.toBeInTheDocument());
    // The empty fallback form reuses the display name, so check fields only the saved profile has.
    expect(screen.getByLabelText('Chuyên ngành *')).toHaveValue('ベトナム日本IT');
  });

  it('restores an unsaved profile draft, and drops it when the account signs out in another tab', async () => {
    const draftKeys = () =>
      Array.from({length: sessionStorage.length}, (_, i) => sessionStorage.key(i) || '').filter(k =>
        k.startsWith('its2_form_draft_v1:'),
      );
    const first = await mount('/profile');
    const major = screen.getByLabelText('Chuyên ngành *');
    await first.user.clear(major);
    await first.user.type(major, 'Draft major');
    await waitFor(() => expect(draftKeys()).toHaveLength(1));
    first.unmount();

    // Coming back (navigation or reload in the same tab) restores the unsaved input.
    const second = await mount('/profile');
    expect(screen.getByLabelText('Chuyên ngành *')).toHaveValue('Draft major');
    expect(screen.getByText(/Đã khôi phục nội dung bạn nhập/)).toBeInTheDocument();

    // Another tab logs out (demo mode shares localStorage): this tab's drafts are dropped too.
    localStorage.removeItem(SANDBOX_AUTH);
    localStorage.removeItem(AUTH_STORE);
    window.dispatchEvent(new StorageEvent('storage', {key: SANDBOX_AUTH}));
    expect(await screen.findByRole('heading', {name: 'Đăng nhập'})).toBeInTheDocument();
    expect(draftKeys()).toEqual([]);
    second.unmount();
  });

  it('tells students when company contact is not released yet versus not provided (Task 07 ①)', async () => {
    // s1's application to c1 (app1) is only "reviewing": contact stays hidden.
    const first = await mount('/companies/c1');
    expect(screen.getByText(/Thông tin liên hệ được hiển thị sau khi/)).toBeInTheDocument();
    expect(screen.queryByText('hr@sakura-demo.local')).not.toBeInTheDocument();
    expect(screen.queryByText('鈴木 健太')).not.toBeInTheDocument();
    first.unmount();

    // At interview stage the backend releases the contact person and email.
    const mountAtInterview = async (contact: {contactPerson: string; contactEmail: string} | null) => {
      const seed = createSandboxSeed();
      seed.applications.find(item => item.id === 'app1')!.status = 'interview';
      if (contact) Object.assign(seed.companies.find(item => item.id === 'c1')!, contact);
      localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));
      return mount('/companies/c1');
    };
    const released = await mountAtInterview(null);
    expect(screen.getByText('hr@sakura-demo.local')).toBeInTheDocument();
    expect(screen.getByText('鈴木 健太')).toBeInTheDocument();
    expect(screen.queryByText(/Thông tin liên hệ được hiển thị sau khi/)).not.toBeInTheDocument();
    released.unmount();

    // Released, but the company entered only a contact person: show the person, note the missing email.
    const personOnly = await mountAtInterview({contactPerson: '鈴木 健太', contactEmail: ''});
    expect(screen.getByText('鈴木 健太')).toBeInTheDocument();
    expect(screen.getByText('Doanh nghiệp chưa cung cấp email liên hệ.')).toBeInTheDocument();
    personOnly.unmount();

    // Released, but the company entered no contact details at all.
    await mountAtInterview({contactPerson: '', contactEmail: ''});
    expect(screen.getByText('Doanh nghiệp chưa cung cấp thông tin liên hệ.')).toBeInTheDocument();
    expect(screen.queryByText(/Thông tin liên hệ được hiển thị sau khi/)).not.toBeInTheDocument();
  });

  it('shows a load error with Retry instead of empty lists when the data never loaded (Task 04 ⑦)', async () => {
    const {user} = await mount('/applications', null);
    expect(await screen.findByRole('heading', {name: 'Đăng nhập'})).toBeInTheDocument();
    const failing = vi.spyOn(LocalSandboxBackend.prototype, 'listInternships').mockRejectedValue(new Error('offline'));
    await user.type(screen.getByLabelText('Email / Tên đăng nhập'), 'gakusei');
    await user.type(screen.getByLabelText('Mật khẩu'), '4444');
    await user.click(screen.getByRole('button', {name: 'Đăng nhập'}));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không thể tải dữ liệu.');
    // Unknown data must not be presented as "you have no applications".
    expect(screen.queryByText(/Chưa có đơn ứng tuyển nào/)).not.toBeInTheDocument();

    failing.mockRestore();
    await user.click(within(alert).getByRole('button', {name: 'Thử lại'}));
    await waitFor(() => {
      expect(screen.queryByText('Không thể tải dữ liệu.')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('heading', {name: 'Lịch sử ứng tuyển & Tiến độ xét tuyển'})).toBeInTheDocument();
  });

  it('confirms before resetting demo data', async () => {
    const {user} = await mount('/profile', 's3');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await user.click(screen.getByRole('button', {name: 'Đặt lại dữ liệu'}));
    expect(localStorage.getItem(SANDBOX_AUTH)).toBe('s3');
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Không thể hoàn tác'));
    confirm.mockReturnValue(true);
    await user.click(screen.getByRole('button', {name: 'Đặt lại dữ liệu'}));
    await waitFor(() => {
      expect(localStorage.getItem(SANDBOX_AUTH)).toBe('s1');
      expect(screen.getByRole('heading', {name: 'Trang chủ sinh viên'})).toBeInTheDocument();
    });
  });

  it('supports student & company login, registration without storing plain password, and role isolation', async () => {
    const {user} = await mount('/profile', null);
    expect(await screen.findByRole('heading', {name: 'Đăng nhập'})).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();

    // Wrong password rejected
    await user.type(screen.getByLabelText('Email / Tên đăng nhập'), 'gakusei');
    await user.type(screen.getByLabelText('Mật khẩu'), 'wrong');
    await user.click(screen.getByRole('button', {name: 'Đăng nhập'}));
    expect(screen.getByRole('alert')).toHaveTextContent('Đăng nhập thất bại');

    // Valid student login redirects to requested /profile
    await user.clear(screen.getByLabelText('Mật khẩu'));
    await user.type(screen.getByLabelText('Mật khẩu'), '4444');
    await user.click(screen.getByRole('button', {name: 'Đăng nhập'}));
    await waitFor(() => {
      expect(screen.getByRole('heading', {name: 'Chỉnh sửa hồ sơ'})).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', {name: 'Đăng xuất'}));
    await waitFor(() => {
      expect(screen.getByRole('heading', {name: 'Đăng nhập'})).toBeInTheDocument();
    });

    // Register new company account
    await user.click(screen.getByRole('button', {name: 'Tạo tài khoản mới'}));
    await user.selectOptions(screen.getByLabelText('Loại tài khoản *'), 'company');
    await user.type(screen.getByLabelText('Tên hiển thị / Họ tên *'), 'HR Lead');
    await user.type(screen.getByLabelText('Tên doanh nghiệp *'), 'Nova Tech');
    await user.type(screen.getByLabelText('Email *'), 'hr@novatech.example.com');
    await user.type(screen.getByLabelText('Mật khẩu'), 'SecretPass123');
    await user.click(screen.getByRole('button', {name: 'Đăng ký tài khoản'}));

    await waitFor(() => {
      expect(screen.getByRole('heading', {name: 'Trang chủ doanh nghiệp'})).toBeInTheDocument();
    });
    expect(screen.getByRole('navigation').querySelectorAll('a')).toHaveLength(8);
    expect(JSON.stringify(localStorage)).not.toContain('SecretPass123');
  });

  it('handles company portal candidate matching, application update, and direct messaging', async () => {
    const {user} = await mount('/company/candidates', 'u_c1');
    expect(screen.getByRole('heading', {name: 'Tìm kiếm ứng viên & Xếp hạng phù hợp'})).toBeInTheDocument();
    expect(screen.getByText('高橋 未来')).toBeInTheDocument();

    // Update student application status from company side
    await user.click(screen.getByRole('link', {name: 'Quản lý ứng viên'}));
    await waitFor(() => {
      expect(screen.getByRole('heading', {name: 'Quản lý ứng viên'})).toBeInTheDocument();
    });
    const statusSelect = screen.getAllByLabelText('Cập nhật trạng thái xét tuyển')[0];
    await user.selectOptions(statusSelect, 'interview');
    await user.type(screen.getAllByLabelText('Lịch phỏng vấn')[0], '2027-01-20T10:00');
    await user.click(screen.getAllByRole('button', {name: 'Lưu'})[0]);
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Đã cập nhật trạng thái ứng tuyển');
    });

    // Send direct message
    await user.click(screen.getAllByRole('button', {name: 'Nhắn tin'})[0]);
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Nhập tin nhắn...')).toBeInTheDocument();
    });
    await user.type(screen.getByPlaceholderText('Nhập tin nhắn...'), 'Hello from Sakura Tech!');
    await user.click(screen.getByRole('button', {name: 'Gửi'}));
    await waitFor(() => {
      expect(screen.getByText('Hello from Sakura Tech!')).toBeInTheDocument();
    });
  });

  it('handles old routes and unknown URLs and updates after storage event', async () => {
    expect(legacyDestination('#S03?edit=p1')).toBe('/projects?edit=p1');
    expect(legacyDestination('#S05?id=i1')).toBe('/invitations/i1');
    expect(legacyDestination('#P01?student=s2')).toBe('/portfolio?student=s2');
    expect(legacyDestination('#E01')).toBe('/');
    expect(legacyDestination('#C00')).toBe('/');

    await mount('/#S02');
    expect(screen.getByRole('heading', {name: 'Chỉnh sửa hồ sơ'})).toBeInTheDocument();

    const seed = createSandboxSeed();
    seed.students[0].fullName = 'Updated from another tab';
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));
    fireEvent(window, new StorageEvent('storage', {key: SANDBOX_STORE}));

    await waitFor(() => {
      expect(screen.getByDisplayValue('Updated from another tab')).toBeInTheDocument();
    });
  });

  it('rejects unsafe external URLs in a public portfolio', async () => {
    const seed = createSandboxSeed();
    seed.projects[0].githubUrl = 'javascript:alert(1)';
    seed.projects[0].demoUrl = 'https://example.com';
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));

    await mount('/portfolio?student=s1');
    expect(screen.queryByRole('link', {name: 'GitHub'})).not.toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Xem bản demo'})).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('lets a demo-registered account log back in with its own password (salted hash only)', async () => {
    const {user} = await mount('/', null);
    await screen.findByRole('heading', {name: 'Đăng nhập'});
    await user.click(screen.getByRole('button', {name: 'Tạo tài khoản mới'}));
    expect(screen.getByText(/mật khẩu được lưu dạng băm/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Tên hiển thị / Họ tên *'), 'New Student');
    // Local part collides with the seeded username "sakura": must not shadow or be shadowed by it.
    await user.type(screen.getByLabelText('Email *'), 'sakura@student.example.com');
    await user.type(screen.getByLabelText('Mật khẩu'), 'MyPass789');
    await user.click(screen.getByRole('button', {name: 'Đăng ký tài khoản'}));
    await waitFor(() => {
      expect(screen.getByRole('heading', {name: 'Trang chủ sinh viên'})).toBeInTheDocument();
    });
    const stored = JSON.parse(localStorage.getItem(SANDBOX_STORE)!);
    const account = stored.accounts.find((a: {email: string}) => a.email === 'sakura@student.example.com');
    expect(account.username).not.toBe('sakura');
    expect(account.passwordHash).toMatch(/^[0-9a-f]{64}$/);
    expect(account.passwordSalt).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.stringify(localStorage)).not.toContain('MyPass789');

    await user.click(screen.getByRole('button', {name: 'Đăng xuất'}));
    await screen.findByRole('heading', {name: 'Đăng nhập'});

    // The shared seed password does not open a registered account
    await user.type(screen.getByLabelText('Email / Tên đăng nhập'), 'sakura@student.example.com');
    await user.type(screen.getByLabelText('Mật khẩu'), '4444');
    await user.click(screen.getByRole('button', {name: 'Đăng nhập'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Đăng nhập thất bại');

    await user.clear(screen.getByLabelText('Mật khẩu'));
    await user.type(screen.getByLabelText('Mật khẩu'), 'MyPass789');
    await user.click(screen.getByRole('button', {name: 'Đăng nhập'}));
    await waitFor(() => {
      expect(screen.getByRole('heading', {name: 'Trang chủ sinh viên'})).toBeInTheDocument();
    });
    expect(screen.getAllByText(/New Student/).length).toBeGreaterThan(0);
  });

  it('explains failed email confirmation links on the login page', async () => {
    await mount('/login#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid', null);
    expect(await screen.findByRole('alert')).toHaveTextContent('Liên kết xác nhận không hợp lệ hoặc đã hết hạn');
    // Demo mode has no confirmation emails, so no resend action is offered.
    expect(screen.queryByRole('button', {name: 'Gửi lại email xác nhận'})).not.toBeInTheDocument();
  });

  it('shows error toast styling (alert role, not success) for validation failures in both locales', async () => {
    const {user} = await mount('/profile');
    const nameInput = screen.getByLabelText('Họ tên *');
    await user.clear(nameInput);
    await user.type(nameInput, '   ');
    await user.click(screen.getByRole('button', {name: 'Lưu'}));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveClass('toast-error');
    expect(alert).toHaveTextContent('Họ tên và chuyên ngành là bắt buộc');

    await user.click(screen.getByRole('button', {name: '日本語'}));
    await user.click(screen.getByRole('button', {name: '保存する'}));
    const jaAlert = await screen.findByRole('alert');
    expect(jaAlert).toHaveClass('toast-error');
    expect(jaAlert).toHaveTextContent('名前と専攻は必須です');
  });

  it('validates application cover message and interview scheduling with localized feedback in ja and vi', async () => {
    const studentView = await mount('/internships/j1');
    await studentView.user.click(screen.getByRole('button', {name: 'Nộp đơn ứng tuyển bằng Portfolio'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng nhập lời giới thiệu và lý do ứng tuyển.');
    expect(screen.getByLabelText('Lời giới thiệu & lý do ứng tuyển *')).toHaveAttribute('aria-invalid', 'true');

    await studentView.user.click(screen.getByRole('button', {name: '日本語'}));
    await studentView.user.click(screen.getByRole('button', {name: 'ポートフォリオを添えて応募する'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('志望動機・自己PRメッセージを入力してください。');
    studentView.unmount();

    const companyView = await mount('/company/applications', 'u_c1');
    const statusSelect = screen.getAllByLabelText('Cập nhật trạng thái xét tuyển')[0];
    await companyView.user.selectOptions(statusSelect, 'interview');
    await companyView.user.click(screen.getAllByRole('button', {name: 'Lưu'})[0]);
    expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng nhập ngày giờ khi chuyển sang "Phỏng vấn"');

    await companyView.user.type(screen.getAllByLabelText('Lịch phỏng vấn')[0], '2020-01-01T10:00');
    await companyView.user.click(screen.getAllByRole('button', {name: 'Lưu'})[0]);
    expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng chọn thời gian phỏng vấn trong tương lai');

    await companyView.user.clear(screen.getAllByLabelText('Lịch phỏng vấn')[0]);
    await companyView.user.type(screen.getAllByLabelText('Lịch phỏng vấn')[0], '2027-01-20T10:00');
    await companyView.user.type(screen.getAllByLabelText('Địa điểm / Link phỏng vấn')[0], 'javascript:alert(1)');
    await companyView.user.click(screen.getAllByRole('button', {name: 'Lưu'})[0]);
    expect(await screen.findByRole('alert')).toHaveTextContent('không chấp nhận giao thức URL không an toàn');
  });

  it('excludes past interviews from Home upcoming actions while preserving historical records and company notes', async () => {
    const seed = createSandboxSeed();
    seed.applications[0].status = 'interview';
    seed.applications[0].interviewAt = '2024-05-01T07:00:00Z';
    seed.applications[0].interviewLocation = 'https://meet.example.com/demo-room';
    seed.applications[0].nextStepNote = '記録メモ：ポートフォリオ確認済み';
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));

    const home = await mount('/');
    expect(home.container.querySelector('.action-list a[href*="interview"]')).toBeNull();
    expect(screen.queryByText(/Lịch phỏng vấn: ソフトウェアテスト実習/)).not.toBeInTheDocument();
    expect(screen.getByText(/Thời gian phỏng vấn đã qua/)).toBeInTheDocument();
    home.unmount();

    await mount('/applications');
    expect(screen.getByText('Thời gian phỏng vấn đã ghi nhận')).toBeInTheDocument();
    expect(screen.getByText('Ghi chú / hướng dẫn từ doanh nghiệp')).toBeInTheDocument();
    expect(screen.getByText('記録メモ：ポートフォリオ確認済み')).toBeInTheDocument();
    const safeLink = screen.getByRole('link', {name: 'https://meet.example.com/demo-room'});
    expect(safeLink).toHaveAttribute('target', '_blank');
    expect(safeLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('never renders unsafe interview location schemes as links and suppresses duplicate apply advice for applied listings', async () => {
    const seed = createSandboxSeed();
    seed.applications[0].status = 'interview';
    seed.applications[0].interviewAt = '2027-01-20T07:00:00Z';
    seed.applications[0].interviewLocation = 'javascript:alert(1)';
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));

    const apps = await mount('/applications');
    expect(screen.getByText('javascript:alert(1)')).toBeInTheDocument();
    expect(screen.queryByRole('link', {name: 'javascript:alert(1)'})).not.toBeInTheDocument();
    apps.unmount();

    // s1 already applied to j2 (app1): matching breakdown for j2 must not suggest applying again.
    await mount('/matching?internship=j2');
    const progressLinks = screen.getAllByRole('link', {name: 'Xem tiến độ ứng tuyển'});
    expect(progressLinks.length).toBeGreaterThan(0);
    expect(progressLinks[0]).toHaveAttribute('href', '/applications?id=app1');
    expect(screen.queryByText(/Bạn đáp ứng tốt yêu cầu! Có thể ứng tuyển ngay/)).not.toBeInTheDocument();
  });

  it('indexes achievement/certificate skill tags in company candidate search without changing declared evidence', async () => {
    const {user} = await mount('/company/candidates', 'u_c1');
    await user.selectOptions(screen.getByLabelText('Vị trí đang tuyển'), 'j2');
    await user.type(screen.getByLabelText('Tìm sinh viên'), 'Teamwork');
    // s1 has Teamwork only via achievement a1 (not on p1 or profile), so search finds s1
    expect(screen.getByText('高橋 未来')).toBeInTheDocument();
    // Evidence status remains declared (supporting claim), not project-evidenced
    const card = screen.getByText('高橋 未来').closest('article')!;
    expect(within(card).getByTitle('Tự khai báo / tham khảo (chưa có dự án minh chứng)')).toHaveTextContent('Làm việc nhóm');
  });

  it('prioritizes condition-compatible recommendations before higher-score listings with condition warnings', async () => {
    await mount('/');
    const recSection = screen.getByRole('heading', {name: 'Vị trí thực tập gợi ý cho bạn'}).closest('section')!;
    const cards = within(recSection).getAllByRole('article');
    // j5 (56%, condition-aligned) ranks ahead of j1 (94%, availability mismatch)
    expect(within(cards[0]).getByRole('link', {name: 'UI/UX・フロントエンド改善インターン'})).toBeInTheDocument();
    expect(within(cards[0]).getByText('Khớp điều kiện')).toBeInTheDocument();
    expect(within(cards[1]).getByRole('link', {name: 'Web開発インターン'})).toBeInTheDocument();
    expect(within(cards[1]).getByText('Có điều kiện cần lưu ý')).toBeInTheDocument();
    expect(within(recSection).getByText(/Thứ tự gợi ý ưu tiên các vị trí khớp điều kiện thực tập trước/)).toBeInTheDocument();
  });

  it('logs out from student /portfolio and lands cleanly on /company when logging in as a company', async () => {
    const {user} = await mount('/portfolio?student=s1', 's1');
    expect(screen.getByRole('heading', {name: '高橋 未来'})).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Đăng xuất'}));
    expect(await screen.findByRole('heading', {name: 'Đăng nhập'})).toBeInTheDocument();

    await user.type(screen.getByLabelText('Email / Tên đăng nhập'), 'sakura');
    await user.type(screen.getByLabelText('Mật khẩu'), '4444');
    await user.click(screen.getByRole('button', {name: 'Đăng nhập'}));

    await waitFor(() => {
      expect(screen.getByRole('heading', {name: 'Trang chủ doanh nghiệp'})).toBeInTheDocument();
    });
    expect(screen.queryByText('Không tìm thấy thông tin')).not.toBeInTheDocument();
  });
});
