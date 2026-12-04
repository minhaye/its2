# YIS / Ichichi — Nền tảng kết nối sinh viên và doanh nghiệp

Giúp sinh viên chứng minh kinh nghiệm, hiểu khoảng trống kỹ năng và tìm cơ hội
thực tập phù hợp, thay vì chỉ xem danh sách thông tin.

## Trạng thái và mục tiêu

Phase 2 Task 01 chuẩn bị nền tảng phát triển nhóm. Ứng dụng hiện tại vẫn là
**demo Phase 1 dành cho sinh viên**, dùng `localStorage` và đăng nhập/đăng ký giả lập.
Chưa có tài khoản thật, dữ liệu dùng chung hay giao diện doanh nghiệp hoạt động.
Không nhập dữ liệu cá nhân thật.

Năm nhóm MVP được giữ nguyên:
1. Quản lý portfolio/dự án, thành tích và trực quan hóa kỹ năng.
2. Tìm kiếm doanh nghiệp và cơ hội thực tập.
3. Ghép nối sinh viên–doanh nghiệp.
4. Ứng tuyển và doanh nghiệp gửi scout.
5. Gợi ý doanh nghiệp theo hồ sơ.

Giữ phong cách giao diện Phase 1 và chuyển đổi tiếng Nhật/Việt. Demo đang có
hồ sơ, CRUD dự án, portfolio, lời mời và bài thực hành phía sinh viên.
Portfolio chưa chia sẻ dữ liệu giữa thiết bị; đổi tab cùng origin không phải
đồng bộ giữa tài khoản. Đăng ký hiện chỉ hiện thông báo, không tạo tài khoản.

## Công nghệ

| Lớp | Quyết định |
|---|---|
| Frontend | React + TypeScript + Vite; React Router |
| Giao diện | CSS hiện có; cải tiến dần, không thay toàn bộ |
| Backend dự kiến | Supabase Data API |
| Database / Auth / phân quyền dự kiến | Supabase PostgreSQL / Auth / RLS |
| Lưu tệp | Supabase Storage nếu thực sự cần; ưu tiên liên kết |
| Kiểm thử | Vitest + Testing Library, Node test runner, Playwright |
| Git / triển khai | GitHub hiện có, cấu hình Vercel SPA hiện có |

Chưa cài Supabase SDK. Không thêm Next.js, Redux, Express hay server riêng.
Giữ `package-lock.json` và Rollup WASM alias/override để tương thích chính sách
native addon trên Windows; không hạ/nâng dependency tùy tiện.

## Cài đặt và môi trường

Cần Git, Node.js **>=22.12.0** (khuyến nghị Node 22 LTS) và npm.

```powershell
git clone https://github.com/minhaye/its2.git
cd its2
npm ci
```

Nếu đã có checkout thì dùng checkout hiện có, không khởi tạo repository mới.
`npm ci` sử dụng lockfile; lỗi cài đặt cần được điều tra, không chạy
`npm audit fix --force` hay đổi toolchain chỉ để bỏ qua lỗi.

`.env.example` chứa hai biến rỗng cho task tích hợp sau:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Demo hiện không cần hai biến này. Chỉ khi **chưa có** `.env.local`, có thể sao chép
template bằng PowerShell:

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Không ghi đè/đọc/chia sẻ `.env.local` của người khác. Mọi biến `VITE_*` đều có thể
xuất hiện trong bundle công khai: tuyệt đối không đặt service-role key, secret key,
mật khẩu database vào đó. Publishable key chỉ dùng an toàn khi RLS/grants đúng.
Client tương lai đặt tại `src/lib/supabase.ts`, kiểu DB tại
`src/lib/database.types.ts`; chưa tạo client/kết nối trong Task 01.

## Lệnh phát triển và kiểm thử

```powershell
npm run dev          # Loopback 127.0.0.1; dùng URL Vite in ra
npm run build        # Extract legacy + TypeScript + Vite -> dist/
npm test             # Extract legacy + Vitest/React
npm run test:legacy  # 6 kiểm thử archive, không phải backend
npx playwright install chromium
npm run test:e2e     # Build rồi chạy preview + desktop/mobile Chromium
npm run preview     # Cần build trước; không tự build/extract
```

Không mở `index.html` qua `file://`, không public Vite dev server.
Playwright dùng browser context riêng, preview tại `127.0.0.1:4173`.
Nếu chủ động dùng Chrome đã cài, đặt `$env:PLAYWRIGHT_CHANNEL='chrome'`;
để dùng Chromium mặc định, bỏ override bằng
`Remove-Item Env:PLAYWRIGHT_CHANNEL -ErrorAction SilentlyContinue`.
Không chạy đồng thời các lệnh có build/extraction.

Kiểm chứng Task 01 và giới hạn kiểm thử được ghi trong báo cáo bàn giao bên ngoài
repository; test demo không chứng minh Auth/RLS hay tương tác tài khoản thật.
Có thể kiểm tra advisory bằng `npm audit` và `npm audit --omit=dev`;
không coi cảnh báo trong tài liệu cũ là kết quả hiện tại.

## Tổ chức mã nguồn

```text
src/App.tsx, main.tsx    Entry và tích hợp route chung
src/pages/              Giữ các trang đang chạy, chuyển đổi tăng dần
src/components/         Layout, field, tag, status, date, safe external link
src/lib/                i18n, route compatibility, demo storage
src/state/              AppContext demo; dần chỉ giữ UI preferences/notices
src/types.ts            Kiểu demo hiện tại, chưa phải schema database
src/test/               Thiết lập/helper kiểm thử React
src/generated/          Output bị ignore; không chỉnh thủ công
tests/browser/          Playwright
tests/student-only.test.cjs  Kiểm thử archive
scripts/extract-legacy.mjs   Build dependency đang dùng
migration/original.html     Nguồn seed/dictionary/CSS, không phải SQL migration
```

Các ranh giới **dự kiến**, chỉ tạo khi có implementation:
`src/features/{auth,students,portfolios,companies,internships,matching,applications,scouting,recommendations}/`,
`supabase/migrations/`, `supabase/tests/`. Không tạo thư mục rỗng hoặc di chuyển
hàng loạt. Xem [hợp đồng kỹ thuật và quyền sở hữu module](docs/PHASE2_DEVELOPMENT.md).

Giữ `migration/original.html` và script extraction: predev/build/pretest phụ thuộc
chúng để tạo seed, bản dịch và CSS. Tái sử dụng trang và `components/ui.tsx`;
thay mock identity và persistence từng feature sau khi có Auth/RLS.

## Làm việc nhóm với Git

- `main` là nhánh tích hợp ổn định. Không push thay đổi feature trực tiếp lên main.
- Mỗi feature/fix có nhánh riêng: `feat/`, `fix/`, `chore/`, `test/`.
- Mở PR nhỏ, có đồng đội review cơ bản trước khi merge; build và test liên quan phải pass.
- Ưu tiên squash merge; đồng bộ với main thường xuyên, không force-push nhánh chung.
- Thống nhất trước khi sửa route, types, locale, CSS/components chung, schema,
  `package.json` hoặc lockfile. Không tự đổi quyền GitHub hay triển khai.
- Chủ dự án tự mời thành viên làm collaborator. Giai đoạn này không bắt buộc branch
  protection, ruleset, CI tự động hay quy trình phê duyệt phức tạp.
- Nhánh nền tảng: `chore/phase2-foundation`; merge vào main qua PR sau review.
  Chi tiết cộng tác: xem tài liệu kỹ thuật. Chính sách Git đơn giản không làm giảm
  yêu cầu Auth, phân quyền database hay Supabase RLS.

## Backend và triển khai tiếp theo

Task database/Auth sẽ bổ sung SDK, UUID ownership, membership doanh nghiệp,
migrations/RLS, session bootstrap và async services. Không tự nhập dữ liệu demo
trong browser vào tài khoản thật. Quy tắc privacy, status, matching còn cần chủ
feature duyệt trước khi đưa vào schema.

Giữ `vercel.json`: framework Vite, build `npm run build`, output `dist`, SPA rewrite.
Metadata `.vercel/` được ignore không chứng minh site đã deploy hoặc Git integration
đúng. Chủ dự án cần xác minh project/root/Node/build/redirect URLs và môi trường
preview/production sau; Task 01 không deploy, tạo Supabase hay đổi cấu hình cloud.
