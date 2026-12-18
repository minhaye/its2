# YIS / Ichichi — Nền tảng kết nối sinh viên và doanh nghiệp (MVP Phase 2)

Giúp sinh viên chứng minh kinh nghiệm qua dự án thực tế, nhận diện khoảng trống kỹ năng và tìm cơ hội thực tập phù hợp; giúp doanh nghiệp chuẩn hóa tiêu chí tuyển dụng và đánh giá ứng viên dựa trên minh chứng năng lực. và aaaaa

## Trạng thái MVP Phase 2



Toàn bộ chức năng MVP Phase 2 đã được triển khai trên nhánh hiện tại với kiến trúc sẵn sàng cho cả **Supabase Production (Auth + PostgreSQL + RLS)** và **Local Sandbox Demo** (khi chưa cấu hình biến môi trường Supabase):


1. **Quản lý hồ sơ, dự án, thành tích & minh chứng kỹ năng**: Hồ sơ sinh viên, điều kiện thực tập mong muốn, 4 mẫu khởi đầu cho người chưa có kinh nghiệm, CRUD dự án & thành tích gắn kỹ năng chuẩn, phân biệt kỹ năng có minh chứng vs tự khai báo.
2. **Quản lý doanh nghiệp & Tìm kiếm cơ hội thực tập**: Hồ sơ doanh nghiệp & môi trường làm việc; tin tuyển dụng chuẩn hóa (kỹ năng bắt buộc/ưu tiên, tiêu chí đánh giá, kinh nghiệm, hình thức, địa điểm, thời lượng, giờ/tuần, trợ cấp, hạn nộp); tìm kiếm, lọc đa chiều, sắp xếp, số lượng kết quả, lưu tin quan tâm.
3. **Matching Sinh viên – Doanh nghiệp**: Bộ tính điểm thuần (`src/features/matching/engine.ts`) đối chiếu kỹ năng chuẩn, minh chứng dự án và điều kiện thực tập; hiển thị lý do, kỹ năng thiếu, liên kết dự án minh chứng và gợi ý hành động cụ thể; xếp hạng ứng viên cho doanh nghiệp.
4. **Ứng tuyển bằng Portfolio, Scout & Nhắn tin/Thông báo**: Sinh viên ứng tuyển chọn dự án đính kèm, theo dõi tiến độ/lịch phỏng vấn/rút đơn (chặn nộp trùng); doanh nghiệp quản lý pipeline & gửi scout kèm lý do; nhắn tin 2 chiều (chỉ mở khi có kết nối) & thông báo trong ứng dụng.
5. **Gợi ý doanh nghiệp theo hồ sơ**: Dashboard sinh viên tổng hợp gợi ý doanh nghiệp tái sử dụng logic Matching, tự động tính lại khi hồ sơ thay đổi, kèm thanh hoàn thiện hồ sơ và hướng dẫn người mới 3 bước.

## Công nghệ & Cấu trúc mã nguồn

| Lớp | Quyết định |
|---|---|
| Frontend | React 19 + TypeScript + Vite + React Router |
| Styling & i18n | CSS kế thừa Phase 1 + mở rộng Phase 2; chuyển đổi Nhật – Việt (`ja | vi`) đồng bộ |
| Backend / DB / Auth / RLS | Supabase (`@supabase/supabase-js`), PostgreSQL migrations & RLS (`supabase/`) |
| Kiểm thử | Vitest + Testing Library, Node archive tests, PostgreSQL RLS tests, Playwright Desktop & Mobile |

```text
src/
  features/
    skills/           Danh mục kỹ năng chuẩn hóa & alias
    matching/         Logic tính điểm phù hợp thuần & unit test
    recommendations/  Tổng hợp gợi ý doanh nghiệp & unit test
    students/         Hồ sơ mẫu & tính hoàn thiện hồ sơ
    internships/      Bộ lọc & sắp xếp tin tuyển dụng
    types.ts          Domain models & ServiceError chuẩn hóa
  lib/
    supabase.ts       Client Supabase duy nhất
    database.types.ts Kiểu schema PostgreSQL
    backend.ts        Giao diện service bất đồng bộ thống nhất
    supabaseBackend.ts Triển khai Supabase Data API + Auth
    localSandbox.ts   Sandbox cục bộ kiểm soát RBAC khi chưa nối Supabase
    i18n.ts, routes.ts
  components/         Layout phân quyền, UI primitives, biểu đồ SVG, Onboarding, MatchBreakdown
  pages/              Các trang Sinh viên & Doanh nghiệp (`pages/company/`)
supabase/
  migrations/         Schema PostgreSQL + triggers toàn vẹn + RLS & grants
  seed.sql            Kiểm tra seed kỹ năng
  tests/              Suite kiểm thử bảo mật & RLS PostgreSQL
tests/
  browser/            Playwright E2E (Desktop Chrome & Mobile Pixel 7): đăng ký → ứng tuyển → phỏng vấn → Scout → nhắn tin
  student-only.test.cjs  Kiểm thử archive Phase 1 trên migration/original.html
```

Xem chi tiết hướng dẫn cài đặt Supabase, triển khai Vercel và hướng dẫn sử dụng tại [docs/DEPLOYMENT_AND_USER_GUIDE.md](docs/DEPLOYMENT_AND_USER_GUIDE.md).

## Cài đặt và kiểm thử cục bộ

Yêu cầu: Git, Node.js `>=22.12.0`, npm.

```powershell
npm ci
npx playwright install chromium
```

### Chạy ứng dụng & kiểm thử (chạy tuần tự các lệnh có build/extract)

```powershell
npm run dev          # Chạy tại http://127.0.0.1:5173
npm run build        # Extract legacy + TypeScript + Vite -> dist/
npm test             # Extract legacy + Vitest (matching, recommendations, RBAC, UI)
npm run test:legacy  # Kiểm thử archive Phase 1
npm run test:e2e     # Build + Playwright Desktop & Mobile Chromium
```

> Kiểm tra lại một bản đã deploy ở **chế độ demo** (không cấu hình biến Supabase): `$env:PLAYWRIGHT_BASE_URL="https://<url>"; npx playwright test --workers=1`. Khi đặt biến này, Playwright không khởi động server cục bộ. Không chạy với bản dùng Supabase thật: bài test đăng nhập bằng tài khoản mẫu và đăng ký tài khoản mới.

> Trên Windows, hãy chạy `npm test` từ đường dẫn có ký tự ổ đĩa viết hoa (ví dụ `cd D:\GitHub\its2`). Nếu terminal đang ở `d:\...` (chữ thường), Vitest có thể báo "failed to find the runner" (ISSUE-010 trong `docs/DEVELOPMENT_LOG.md`).

Để kết nối Supabase thật, sao chép `.env.example` thành `.env.local` và điền `VITE_SUPABASE_URL` cùng `VITE_SUPABASE_PUBLISHABLE_KEY` sau khi chạy các migration trong `supabase/migrations/`. Tuyệt đối không đặt `service_role` key vào biến `VITE_*`.
