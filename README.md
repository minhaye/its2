# Ichichi — Student frontend

Frontend **React + Vite + TypeScript**, chỉ dành cho sinh viên. Không có giao diện
hay thao tác quản trị doanh nghiệp. Thông tin doanh nghiệp mẫu chỉ được đọc trong
lời mời/bài tập đã có.

## Chạy local

Cần Node.js **22.12+** (khuyến nghị Node 22 LTS) và npm.

```sh
npm ci
npm run dev
```

Mở URL Vite in ra terminal. Không mở `index.html` trực tiếp bằng `file://`.

```sh
npm test           # Kiểm thử React + lưu trữ + điều hướng
npm run test:legacy # Kiểm thử bản gốc lưu trữ, không phải app đang deploy
npm run build      # TypeScript + production build → dist/
npm run preview    # Xem bản production local
```

Kiểm thử trên trình duyệt thật (desktop + mobile):

```sh
npx playwright install chromium
npm run test:e2e
```

Có thể dùng Chrome đã cài thay vì tải Chromium: đặt biến môi trường
`PLAYWRIGHT_CHANNEL=chrome` trước khi chạy `npm run test:e2e`.

Rollup dùng bản WebAssembly chính thức (`@rollup/wasm-node`, qua npm alias và
override) để không phụ thuộc native addon bị Windows Application Control chặn.
Không cần tắt chính sách bảo mật của máy. Nếu npm 10 gặp lỗi nội bộ `edgesOut`
khi cài lần đầu, có thể dùng `npx --yes npm@11 ci`.

## Deploy Vercel

1. Đưa project lên repository Git của bạn.
2. Vercel → **Add New Project** → import repository.
3. Chọn root directory chứa `package.json`, framework **Vite**.
4. Build command: `npm run build`; output directory: `dist`.
5. Chọn Node.js 22.x. Không cần biến môi trường hay database.
6. Deploy. Kiểm tra mở trực tiếp/tải lại `/profile`, `/projects`, `/tasks`.

`vercel.json` đã có SPA rewrite để URL con không bị 404. Có thể deploy bằng
Vercel CLI nếu đã đăng nhập; project này chưa được tự động publish.

## Tính năng giữ lại

- Trang chủ, chỉnh sửa hồ sơ, xem portfolio.
- Thêm/sửa/xóa dự án và các URL tài liệu ngoài.
- Xem thông báo, chi tiết lời mời và thông tin vị trí thực tập.
- Chấp nhận/từ chối lời mời; nộp/cập nhật bài thực hành.
- Landing page đăng nhập với tài khoản mock công khai `gakusei / 4444` (sinh viên `s1`), có đăng xuất.
- Form tạo tài khoản (tên hiển thị, tên đăng nhập, Gmail, mật khẩu) mô phỏng đăng ký thành công và hiện thông báo 4 giây. Không lưu tài khoản/mật khẩu; vẫn dùng tài khoản mock để đăng nhập.
- Đổi tiếng Nhật–Việt mà không mất nội dung form đang nhập.
- Liên kết cũ `#S01`…`#S07`, `#P01` chuyển sang URL mới.
- Liên kết doanh nghiệp cũ và URL không tồn tại về trang chủ sinh viên.

## Dữ liệu và giới hạn

Đây vẫn là **demo frontend**, không phải hệ thống nhiều người dùng:

- `localStorage` giữ nguyên các khóa `ichichi_phase1_demo_*_v1` và khóa ngôn ngữ.
- Dữ liệu cũ trên **cùng origin** được đọc lại, không tự reset khi mở app.
- Dữ liệu từ `file://`, localhost hoặc domain khác **không tự chuyển sang Vercel**.
- Portfolio chỉ hiển thị dữ liệu ở trình duyệt hiện tại; gửi URL cho người khác
  không đồng nghĩa chia sẻ hồ sơ đã chỉnh sửa.
- Đăng nhập chỉ được mô phỏng trên frontend, lưu trạng thái bằng khóa `ichichi_phase1_mock_login_v1`; **không phải cơ chế phân quyền/bảo mật**.
- Không có database, API hay thông báo/lời mời mới từ bên ngoài. Không nhập thông tin cá nhân thật.
- “Đặt lại dữ liệu” xóa các thay đổi trên trình duyệt và khôi phục dữ liệu mẫu (hồ sơ, dự án, phản hồi lời mời, bài nộp...), không đăng xuất hay đổi ngôn ngữ.
- Nếu lưu trữ lỗi, app báo lỗi và không báo lưu thành công. Dữ liệu không đọc
  được sẽ không bị tự ghi đè; nút đặt lại dữ liệu cần xác nhận.

Muốn đăng nhập, dữ liệu dùng chung và portfolio chia sẻ thật: thêm backend/database
ở giai đoạn tiếp theo, ví dụ Supabase.

## Cấu trúc

```text
src/
  components/       Layout, field, status, link, tag…
  pages/            Các màn hình React dành cho sinh viên
  state/            Context, thao tác cập nhật dữ liệu
  lib/              Lưu trữ, dịch, chuyển liên kết cũ
  types.ts          Kiểu dữ liệu
  generated/        Dữ liệu/bản dịch/CSS gốc được sinh tự động
scripts/
  extract-legacy.mjs
migration/
  original.html     Bản nguyên gốc giữ lại để đối chiếu
tests/              Kiểm thử logic bản gốc
vercel.json         Cấu hình build và SPA rewrite
```

Để giảm sai lệch khi chuyển đổi, script trước dev/build/test trích xuất nguyên
dữ liệu mẫu, từ điển và CSS từ bản gốc sang `src/generated/` (đã gitignore).
Không chỉnh trực tiếp file generated. Giao diện chạy bằng React, không dùng
`innerHTML`, không chạy JavaScript của bản gốc. Thay đổi giao diện mới tại
`src/pages/`, `src/components/`, `src/styles.css`; bổ sung bản dịch ở
`src/lib/i18n.ts`.

## Kiểm tra dependency

```sh
npm audit
npm audit --omit=dev
```

Tại thời điểm chuyển đổi, audit production không báo lỗ hổng. Audit toàn bộ
còn cảnh báo ReDoS ở `picomatch` và chuỗi dependency dev của Vite/Vitest;
registry hiện cung cấp `picomatch` mới nhất 4.0.7, vẫn trong dải bị cảnh báo.
Không áp dụng `npm audit fix --force` vì đề xuất hạ major toolchain không giải
quyết rõ ràng vấn đề. Theo dõi bản vá; chỉ dùng dev server local với dự án tin cậy,
không public dev server. Vercel phục vụ bản static `dist/`, không chạy Vite server.
