import {render, screen, within, fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import {describe, expect, it, vi} from 'vitest';
import App from './App';
import {AppProvider} from './state/AppContext';
import {AUTH_STORE, freshData, LANG_STORE, SESSION, STORE} from './lib/storage';
import {legacyDestination} from './lib/routes';

function mount(path = '/', authenticated = true) {
  localStorage.setItem(LANG_STORE, 'vi');
  if (authenticated) localStorage.setItem(AUTH_STORE, 'gakusei');
  const user = userEvent.setup();
  const result = render(<MemoryRouter initialEntries={[path]}><AppProvider><App /></AppProvider></MemoryRouter>);
  return {...result, user};
}

describe('React student frontend', () => {
  it('renders student home, navigation, and no company controls', () => {
    mount();
    expect(screen.getByRole('heading', {name: 'Trang chủ sinh viên'})).toBeInTheDocument();
    expect(screen.queryByText('Menu doanh nghiệp')).not.toBeInTheDocument();
    expect(screen.queryByText('Đổi vai trò')).not.toBeInTheDocument();
    expect(screen.getByRole('navigation').querySelectorAll('a')).toHaveLength(5);
  });

  it('loads old data/session, ignores company role, and saves a profile', async () => {
    const data = freshData();
    data.students[1].name = 'Existing name';
    data.extraLegacyField = {preserve: true};
    localStorage.setItem(STORE, JSON.stringify(data));
    localStorage.setItem(SESSION, JSON.stringify({role: 'company', studentId: 's2', companyId: 'c1'}));
    const {user} = mount('/profile');
    expect(screen.getByLabelText('Họ tên *')).toHaveValue('Existing name');
    await user.clear(screen.getByLabelText('Họ tên *'));
    await user.type(screen.getByLabelText('Họ tên *'), 'New name');
    await user.click(screen.getByRole('button', {name: 'Lưu'}));
    expect(screen.getByRole('heading', {name: 'Hồ sơ công khai & chi tiết dự án'})).toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem(STORE)!);
    expect(saved.students[1].name).toBe('New name');
    expect(saved.extraLegacyField).toEqual({preserve: true});
    expect(saved.companies).toEqual(data.companies);
    expect(saved.evaluations).toEqual(data.evaluations);
  });

  it('switches language without discarding form input', async () => {
    const {user} = mount('/profile');
    await user.clear(screen.getByLabelText('Họ tên *'));
    await user.type(screen.getByLabelText('Họ tên *'), 'Unsaved draft');
    await user.click(screen.getByRole('button', {name: '日本語'}));
    expect(screen.getByLabelText('名前 *')).toHaveValue('Unsaved draft');
    expect(document.documentElement.lang).toBe('ja');
    await user.click(screen.getByRole('button', {name: 'Tiếng Việt'}));
    expect(screen.getByLabelText('Họ tên *')).toHaveValue('Unsaved draft');
  });

  it('creates, edits, safely renders and deletes a project', async () => {
    const {user} = mount('/projects?new=1');
    await user.type(screen.getByLabelText('Tên dự án *'), '<img src=x onerror=alert(1)>');
    await user.type(screen.getByLabelText('Nội dung / kết quả *'), 'My project');
    await user.type(screen.getByLabelText('Vai trò của bạn *'), 'Developer');
    await user.click(screen.getByRole('button', {name: 'Lưu'}));
    let saved = JSON.parse(localStorage.getItem(STORE)!);
    const project = saved.projects.at(-1);
    expect(project.studentId).toBe('s1');
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img')).not.toBeInTheDocument();
    const row = screen.getByText('<img src=x onerror=alert(1)>').closest('.project-row')!;
    await user.click(within(row as HTMLElement).getByRole('link', {name: 'Chỉnh sửa'}));
    await user.clear(screen.getByLabelText('Tên dự án *'));
    await user.type(screen.getByLabelText('Tên dự án *'), 'Edited project');
    await user.click(screen.getByRole('button', {name: 'Lưu'}));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const updatedRow = screen.getByText('Edited project').closest('.project-row')!;
    await user.click(within(updatedRow as HTMLElement).getByRole('button', {name: 'Xóa'}));
    saved = JSON.parse(localStorage.getItem(STORE)!);
    expect(saved.projects.some((item: {id: string}) => item.id === project.id)).toBe(false);
  });

  it('answers invitations for the selected student', async () => {
    localStorage.setItem(SESSION, JSON.stringify({studentId: 's2'}));
    const {user} = mount('/invitations/i1');
    await user.click(screen.getByRole('button', {name: 'Chấp nhận'}));
    expect(JSON.parse(localStorage.getItem(STORE)!).invitations[0].status).toBe('accepted');
    await user.click(screen.getByRole('button', {name: 'Từ chối'}));
    expect(JSON.parse(localStorage.getItem(STORE)!).invitations[0].status).toBe('declined');
  });

  it('does not expose another student’s invitation', () => {
    mount('/invitations/i1');
    expect(screen.getByText('Không tìm thấy lời mời.')).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Chấp nhận'})).not.toBeInTheDocument();
  });

  it('submits and updates a practical task', async () => {
    localStorage.setItem(SESSION, JSON.stringify({studentId: 's3'}));
    const {user} = mount('/tasks?id=t1');
    await user.type(screen.getByLabelText('Bài làm hoặc URL sản phẩm *'), 'My answer');
    await user.click(screen.getByRole('button', {name: 'Nộp bài'}));
    expect(JSON.parse(localStorage.getItem(STORE)!).tasks[0].submission).toBe('My answer');
    await user.type(screen.getByLabelText('Bài làm hoặc URL sản phẩm *'), ' updated');
    await user.click(screen.getByRole('button', {name: 'Cập nhật bài nộp'}));
    expect(JSON.parse(localStorage.getItem(STORE)!).tasks[0].submission).toBe('My answer updated');
  });

  it('reports storage errors and keeps form data available', async () => {
    const {user} = mount('/profile');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {throw new Error('quota');});
    await user.click(screen.getByRole('button', {name: 'Lưu'}));
    expect(screen.getByRole('status')).toHaveTextContent('Không thể lưu dữ liệu');
    expect(screen.getByRole('heading', {name: 'Chỉnh sửa hồ sơ'})).toBeInTheDocument();
  });

  it('does not silently overwrite corrupt data', async () => {
    localStorage.setItem(STORE, '{corrupt');
    const {user} = mount('/profile');
    expect(screen.getByRole('alert')).toHaveTextContent('Không đọc được dữ liệu');
    await user.click(screen.getByRole('button', {name: 'Lưu'}));
    expect(localStorage.getItem(STORE)).toBe('{corrupt');
  });

  it('removes student switching and confirms before resetting data', async () => {
    localStorage.setItem(SESSION, JSON.stringify({studentId: 's3'}));
    const {user} = mount('/profile');
    expect(screen.queryByLabelText('Chuyển sinh viên')).not.toBeInTheDocument();
    expect(screen.queryByText('Bản demo')).not.toBeInTheDocument();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await user.click(screen.getByRole('button', {name: 'Đặt lại dữ liệu'}));
    expect(JSON.parse(localStorage.getItem(SESSION)!).studentId).toBe('s3');
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Không thể hoàn tác'));
    confirm.mockReturnValue(true);
    await user.click(screen.getByRole('button', {name: 'Đặt lại dữ liệu'}));
    expect(JSON.parse(localStorage.getItem(SESSION)!).studentId).toBe('s1');
    expect(screen.getByRole('heading', {name: 'Trang chủ sinh viên'})).toBeInTheDocument();
  });

  it('shows login with public credentials, rejects a wrong password and returns to the requested page', async () => {
    const {user} = mount('/profile', false);
    expect(screen.getByRole('heading', {name: 'Đăng nhập'})).toBeInTheDocument();
    expect(screen.getByText('gakusei')).toBeInTheDocument();
    expect(screen.getByText('4444')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Tên đăng nhập'), 'gakusei');
    await user.type(screen.getByLabelText('Mật khẩu'), 'wrong');
    await user.click(screen.getByRole('button', {name: 'Đăng nhập'}));
    expect(screen.getByRole('alert')).toHaveTextContent('Không thể đăng nhập');
    await user.clear(screen.getByLabelText('Mật khẩu'));
    await user.type(screen.getByLabelText('Mật khẩu'), '4444');
    await user.click(screen.getByRole('button', {name: 'Đăng nhập'}));
    expect(screen.getByRole('heading', {name: 'Chỉnh sửa hồ sơ'})).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_STORE)).toBe('gakusei');
    expect(JSON.parse(localStorage.getItem(SESSION)!).studentId).toBe('s1');
    await user.click(screen.getByRole('button', {name: 'Đăng xuất'}));
    expect(screen.getByRole('heading', {name: 'Đăng nhập'})).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_STORE)).toBeNull();
  });

  it('offers mock registration and shows a dismissible success toast without storing credentials', async () => {
    const {user} = mount('/login', false);
    for (const text of [
      'Xây dựng hồ sơ, giới thiệu dự án và quản lý lời mời từ doanh nghiệp cùng bài thực hành tại một nơi.',
      'Hồ sơ, dự án và bài thực hành',
      'Lời mời và thông báo từ doanh nghiệp',
      'Dữ liệu demo chỉ ở trình duyệt này, không được chia sẻ hoặc đồng bộ.',
      'Ai cũng có thể đăng nhập bằng tài khoản này. Không nhập thông tin cá nhân thật.',
      'Bắt đầu với tài khoản sinh viên của bạn.',
    ]) expect(screen.queryByText(text)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Tạo tài khoản mới'}));
    expect(screen.getByRole('heading', {name: 'Tạo tài khoản mới'})).toBeInTheDocument();
    await user.type(screen.getByLabelText('Tên hiển thị'), 'New student');
    await user.type(screen.getByLabelText('Tên đăng nhập'), 'newstudent');
    await user.type(screen.getByLabelText('Gmail'), 'newstudent@gmail.com');
    await user.type(screen.getByLabelText('Mật khẩu'), 'password123');
    await user.click(screen.getByRole('button', {name: 'Đăng ký'}));
    expect(screen.getByRole('status')).toHaveTextContent('Đăng ký thành công!');
    expect(screen.getByRole('heading', {name: 'Đăng nhập'})).toBeInTheDocument();
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue('');
    expect(localStorage.getItem(AUTH_STORE)).toBeNull();
    expect(JSON.stringify(localStorage)).not.toContain('password123');
    await user.click(screen.getByRole('button', {name: 'Đóng'}));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('handles old routes and unknown URLs', () => {
    expect(legacyDestination('#S03?edit=p1')).toBe('/projects?edit=p1');
    expect(legacyDestination('#S05?id=i1')).toBe('/invitations/i1');
    expect(legacyDestination('#P01?student=s2')).toBe('/portfolio?student=s2');
    expect(legacyDestination('#E01')).toBe('/');
    expect(legacyDestination('#C00')).toBe('/');
    mount('/#S02');
    expect(screen.getByRole('heading', {name: 'Chỉnh sửa hồ sơ'})).toBeInTheDocument();
  });

  it('updates data after a storage event from another tab', () => {
    mount();
    const data = freshData();
    data.students[0].name = 'Updated from another tab';
    localStorage.setItem(STORE, JSON.stringify(data));
    fireEvent(window, new StorageEvent('storage', {key: STORE}));
    expect(screen.getByText('Xin chào, Updated from another tab!')).toBeInTheDocument();
  });

  it('rejects unsafe external URLs in a public portfolio', () => {
    const data = freshData();
    data.projects[0].github = 'javascript:alert(1)';
    data.projects[0].demo = 'https://example.com';
    localStorage.setItem(STORE, JSON.stringify(data));
    mount('/portfolio?student=s1');
    expect(screen.queryByRole('link', {name: 'GitHub'})).not.toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Xem bản demo'})).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
