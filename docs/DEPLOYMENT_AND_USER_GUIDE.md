# Hướng dẫn Cài đặt, Triển khai & Sử dụng MVP Phase 2 (JP / VI)

## 1. Kiến trúc tổng quan / アーキテクチャ概要

- **Frontend**: React 19 + TypeScript + Vite + React Router (`src/`).
- **Backend / Database**: Supabase Auth + PostgreSQL + Row Level Security (RLS) (`supabase/migrations/`).
- **Nguồn dữ liệu**: Ứng dụng dùng **Supabase Auth + Data API (`src/lib/supabaseBackend.ts`)**. Nếu thiếu cấu hình `VITE_SUPABASE_URL` hoặc `VITE_SUPABASE_PUBLISHABLE_KEY`, ứng dụng hiển thị lỗi kết nối và không dùng dữ liệu sandbox. Fixture sandbox chỉ còn dùng trong test; ứng dụng không tự nhập dữ liệu trình duyệt vào tài khoản thật.

## 2. Cấu hình Supabase & Migration / Supabase構築手順

1. Tạo một Project mới trên [Supabase](https://supabase.com).
2. Trong **SQL Editor**, chạy lần lượt **đủ 5 migration** theo đúng thứ tự tên file (thiếu file nào thì quy tắc nghiệp vụ/phân quyền tương ứng sẽ không có hiệu lực):
   1. `supabase/migrations/20261209000100_phase2_schema.sql`: bảng, ràng buộc, trigger cơ bản.
   2. `supabase/migrations/20261209000200_phase2_rls_and_grants.sql`: RLS và quyền truy cập.
   3. `supabase/migrations/20261212000100_phase2_hardening.sql`: quy tắc scout/ứng tuyển/hội thoại theo `docs/MVP_SPEC.md`, thông báo, RPC nguyên tử, avatar/logo.
   4. `supabase/migrations/20261212000200_phase2_party_checks_local_date.sql`: chặn dò thông tin qua thông báo lỗi trigger (ISSUE-004) và so hạn nộp theo ngày Việt Nam UTC+07 (ISSUE-005).
   5. `supabase/migrations/20261213000100_phase2_spec_fields.sql`: địa chỉ công ty (Task 07 ①), công nghệ sử dụng của dự án (Task 06 ②), bắt buộc lý do chọn khi gửi Scout (Task 13 ②) — ISSUE-014, ISSUE-016.
   - (Tuỳ chọn) `supabase/seed.sql`: kiểm tra nhanh danh mục kỹ năng chuẩn (`skills`) và dấu hiệu của từng migration (RLS đã bật trên mọi bảng `public`, các cột/hàm/trigger mới). Đây chỉ là kiểm tra cài đặt; bài kiểm tra phân quyền thật sự là `supabase/tests/rls_security.sql` ở bước 3.
   - Sơ đồ quan hệ dữ liệu (ERD): `docs/ERD.md`.
3. Để kiểm tra bảo mật RLS & tính toàn vẹn phân quyền:
   - Chạy `supabase/tests/rls_security.sql` (cần role `postgres`; toàn bộ chạy trong một transaction và tự `rollback`, không để lại dữ liệu). Kết quả đúng kết thúc bằng thông báo `ALL RLS SECURITY ASSERTIONS PASSED`; lỗi luôn bắt đầu bằng `FAIL:`.
   - Ngoài SQL Editor có thể chạy `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_security.sql` (chuỗi kết nối chỉ dùng trên máy cục bộ; không đưa vào biến `VITE_*` và không commit).
4. Vào **Project Settings → API** lấy `Project URL` và `anon / publishable key`.
5. Tạo `.env.local` từ `.env.example` (không commit `.env.local`):
   ```dotenv
   VITE_SUPABASE_URL=https://<your-project>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
   ```
   > **Lưu ý bảo mật**: Tuyệt đối không đưa `service_role` key hoặc database password vào biến `VITE_*`.
6. Trong **Authentication → URL Configuration**, thêm Site URL & Redirect URLs (ví dụ `http://127.0.0.1:5173/**` và URL Vercel production của bạn).
7. **Xác nhận email khi đăng ký** (**Authentication → Sign In / Providers → Email → Confirm email**):
   - **Bật** (mặc định): sau khi đăng ký, người dùng thấy thông báo "hãy mở email để xác nhận" và chỉ đăng nhập được sau khi bấm link. Dịch vụ email có sẵn của Supabase giới hạn số email mỗi giờ; nếu dùng cho nhiều người thật, hãy cấu hình **Custom SMTP** (Authentication → Emails → SMTP Settings).
   - **Tắt** (khuyến nghị cho dự án demo phục vụ Solution Interview ②): đăng ký xong là đăng nhập ngay, dùng được email giả kiểu `student.a@example.test`. Chỉ tắt trên dự án demo/staging, không dùng cho dữ liệu thật.

## 3. Triển khai lên Vercel / Vercelデプロイ手順

1. Kết nối repository `https://github.com/minhaye/its2` với Vercel (`vercel.json` đã cấu hình sẵn SPA rewrite).
2. Thiết lập Environment Variables trên Vercel (`Preview` & `Production`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
3. Build Command: `npm run build` | Output Directory: `dist` | Node.js: `>=22.12.0`.

## 4. Tài khoản Demo kiểm thử cũ (chỉ dùng trong test) / 旧テストデータ

> Từ bản Supabase-only, ứng dụng không mở chế độ demo cục bộ. Bảng dưới đây chỉ mô tả fixture dùng trong các test cũ; đăng nhập ứng dụng bằng tài khoản Supabase ở mục 4b.

Fixture sandbox trong bộ test cũ có mật khẩu chung `4444`; mật khẩu này không đăng nhập được vào Supabase.

| Vai trò | Tên đăng nhập | Nội dung mẫu |
|---|---|---|
| Sinh viên (`s1`) | `gakusei` | Takahashi Mirai — Web Frontend, 1 dự án & 1 giải hackathon |
| Sinh viên (`s2`) | `minhan` | Nguyễn Minh An — Data Analysis (Python/SQL), nhận scout `i1` |
| Sinh viên (`s3`) | `haruka` | Satō Haruka — Backend Java/Spring Boot, bài thực hành `t1` |
| Sinh viên (`s4`) | `huy` | Lê Quang Huy — UI/UX Figma, 1 dự án nhỏ |
| Sinh viên (`s5`) | `linh` | Phạm Thùy Linh — năm 1, **chưa có kinh nghiệm và chưa có dự án** (chỉ kỹ năng tự khai báo; dùng để thử onboarding, mẫu hồ sơ và Matching khi thiếu minh chứng — Task 02 ⑤) |
| Doanh nghiệp (`c1`) | `sakura` | Sakura Tech — 2 tin tuyển dụng, ứng viên & tin nhắn |
| Doanh nghiệp (`c2`) | `mirai` | Mirai Systems — Data & Backend |
| Doanh nghiệp (`c3`) | `vietbridge` | VietBridge Labs |

> Fixture sandbox chỉ phục vụ test; ứng dụng hiện tại không đọc dữ liệu đó từ trình duyệt.

## 4b. Tài khoản & dữ liệu mẫu trên Supabase (staging / demo) / Supabase用デモデータ

Ứng dụng **không** tự chép dữ liệu demo trình duyệt sang Supabase (AGENTS.md). Trên dự án Supabase dùng cho demo, tạo dữ liệu mẫu **giả lập** như sau (không dùng thông tin cá nhân thật):

1. Tắt "Confirm email" trên dự án demo (mục 2.7), hoặc dùng hộp thư của thành viên nhóm.
2. Mở URL đã deploy → **Đăng ký** và chọn đúng vai trò. Vai trò được lưu khi đăng ký (trigger `on_auth_user_created` hoặc RPC `register_account_profile`), nên hãy tạo tài khoản qua màn hình đăng ký thay vì "Add user" trong Dashboard (Dashboard không gửi metadata vai trò, tài khoản sẽ thành sinh viên).
3. Tạo tối thiểu (giống dữ liệu demo cục bộ):
   - 2 doanh nghiệp (ví dụ `company.a@example.test`, `company.b@example.test`): điền hồ sơ công ty (địa chỉ, môi trường làm việc, liên hệ) và đăng 4–5 tin với kỹ năng bắt buộc/ưu tiên, hình thức (online/offline/hybrid), địa điểm, yêu cầu kinh nghiệm và hạn nộp khác nhau. Để ít nhất 1 tin không đặt yêu cầu kỹ năng nếu muốn trình diễn trạng thái "chưa đủ dữ liệu".
   - 3 sinh viên: 1 sinh viên **chưa có kinh nghiệm/dự án** (chỉ dùng mẫu hồ sơ và kỹ năng tự khai báo), 1 sinh viên có dự án ghi rõ **đóng góp cá nhân và kết quả** (để kỹ năng thành "có minh chứng"), 1 sinh viên để Portfolio ở chế độ "riêng tư" (để kiểm tra phân quyền Scout).
4. Chạy `supabase/tests/rls_security.sql` trên dự án (mục 2.3) và lưu ngày + kết quả vào `docs/DEVELOPMENT_LOG.md`.
5. Đi lại các luồng P0 trên URL bằng 2 trình duyệt/thiết bị (sinh viên và doanh nghiệp cùng lúc): đăng ký → hồ sơ → dự án → tìm kiếm → Matching → ứng tuyển; doanh nghiệp xem ứng viên → mời phỏng vấn → Scout; sinh viên chấp nhận Scout → nhắn tin; kiểm tra thông báo hai phía.

### Môi trường Supabase test đã chuẩn bị ngày 2026-12-18

Checkout local hiện kết nối Supabase thật qua `.env.local`. Schema hiện tại đã có 21 bảng với RLS, 26 kỹ năng chuẩn và dữ liệu mẫu lấy từ `createSandboxSeed()` của repo theo yêu cầu của chủ dự án: 5 sinh viên, 3 doanh nghiệp, 5 tin tuyển dụng, 4 dự án và 2 thành tích. Có sẵn đơn ứng tuyển, Scout, hội thoại/tin nhắn, bài thực hành và đánh giá để kiểm tra hai vai trò. Đây là lần nạp được yêu cầu riêng; ứng dụng không tự nhập dữ liệu trình duyệt.

Đăng nhập tại `http://127.0.0.1:5173/login` bằng **email Supabase** tương ứng:

| Dữ liệu mẫu | Email đăng nhập |
|---|---|
| `gakusei` — sinh viên Web | `sv.cao@itss2.test` |
| `minhan` — sinh viên Data | `sv.trungbinh@itss2.test` |
| `haruka` — sinh viên Backend | `sv.backend@itss2.test` |
| `huy` — sinh viên UI/UX | `sv.uiux@itss2.test` |
| `linh` — sinh viên chưa có dự án | `sv.thap@itss2.test` |
| `sakura` — Sakura Tech | `dn.web@itss2.test` |
| `mirai` — Mirai Systems | `dn.data@itss2.test` |
| `vietbridge` — VietBridge Labs | `dn.vietbridge@itss2.test` |

Các tài khoản này dùng mật khẩu Supabase riêng, không dùng mật khẩu sandbox `4444`. Năm tài khoản có sẵn giữ nguyên mật khẩu; thông tin của ba tài khoản bổ sung nằm trong file local được Git bỏ qua `test-results/repository-seed-accounts.json`. Không đưa file này lên Git.

Ngày 2026-12-21 đã bổ sung ba tài khoản `sinhvien1@itss2.test`–`sinhvien3@itss2.test` và ba tài khoản `congty1@itss2.test`–`congty3@itss2.test`. Mỗi sinh viên có portfolio mẫu; mỗi doanh nghiệp có một tin mẫu. Mật khẩu thử nghiệm được lưu trong file local Git bỏ qua `test-results/easy-test-accounts-20261221.json`; chỉ dùng trên môi trường thử nghiệm.

Schema đã được áp dụng trên môi trường này; không cần chạy lại bộ migration khởi tạo. Dữ liệu ứng dụng cũ nằm trong schema lưu trữ bị khóa `itss_legacy_archive_20261218` và không được ứng dụng hiện tại sử dụng. Để bản Vercel kết nối Supabase sau khi merge, đặt cả hai biến public `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY` trong cài đặt môi trường Vercel rồi redeploy. Nếu thiếu cấu hình, bản Supabase-only hiển thị lỗi kết nối và không dùng dữ liệu sandbox.

## 5. Hướng dẫn sử dụng nhanh / 利用ガイド（学生・企業）

**Điều hướng**: menu bên trái được nhóm theo mục đích (sinh viên: Hồ sơ của tôi / Tìm & so sánh / Ứng tuyển & Liên lạc; doanh nghiệp: Doanh nghiệp & Tin tuyển dụng / Tuyển dụng / Liên lạc & Bài tập), có biểu tượng và số mục chưa đọc. Trên điện thoại (≤850px), bấm nút ☰ ở góc trái phía trên để mở menu; bấm ra ngoài hoặc nhấn Esc để đóng. Trang chủ có thanh tiến độ hướng dẫn từng bước và danh sách "việc nên làm tiếp".

### Dành cho Sinh viên (学生向け)
1. **Onboarding & Hồ sơ (`/profile`)**: Chọn mẫu khởi đầu nếu chưa có kinh nghiệm, chọn kỹ năng chuẩn + điều kiện thực tập mong muốn (hình thức, địa điểm, thời lượng, số giờ/tuần).
2. **Dự án & Thành tích (`/projects`, `/portfolio`)**: Thêm dự án, ghi rõ **đóng góp cá nhân** và **kết quả**, rồi gắn kỹ năng để chuyển trạng thái từ *Tự khai báo* sang *Có minh chứng dự án*. Có thể ghi thêm "Công nghệ sử dụng" dạng tự do. Thành tích/chứng chỉ là thông tin bổ sung, không tự làm kỹ năng thành "có minh chứng" (Task 06 ④).
3. **Tìm kiếm & Phân tích phù hợp (`/internships`, `/matching`)**: Tìm kiếm theo từ khóa/lĩnh vực/địa điểm/hình thức, lưu tin quan tâm, xem điểm phù hợp + kỹ năng thiếu + hành động gợi ý.
4. **Ứng tuyển, Scout & Nhắn tin (`/applications`, `/notifications`, `/messages`, `/tasks`)**: Nộp đơn kèm dự án minh chứng, theo dõi lịch phỏng vấn/tiến độ, phản hồi lời mời scout, nộp bài thực hành và nhắn tin trực tiếp với doanh nghiệp.

### Dành cho Doanh nghiệp (企業向け)
1. **Hồ sơ & Tin tuyển dụng (`/company/profile`, `/company/internships`)**: Chuẩn hóa kỹ năng bắt buộc vs ưu tiên, tiêu chí đánh giá, quyền lợi, trợ cấp, hạn nộp và hình thức làm việc.
2. **Tìm ứng viên theo Matching (`/company/candidates`)**: Chọn vị trí tuyển dụng để xem ứng viên xếp hạng theo độ phù hợp cùng dự án minh chứng.
3. **Xét tuyển, Scout & Nhắn tin (`/company/applications`, `/company/scouts`, `/company/messages`, `/company/tasks`)**: Cập nhật trạng thái xét tuyển, đặt lịch phỏng vấn, gửi scout kèm lý do lựa chọn, gửi bài thực hành và đánh giá nội bộ.

## 6. Checklist chuẩn bị Solution Interview ②

- [x] Kiểm tra chuyển đổi ngôn ngữ Nhật – Việt ở mọi màn hình không làm mất dữ liệu đang nhập.
- [x] Kiểm tra hiển thị trên Desktop & Mobile (không tràn ngang).
- [x] Kiểm tra bảo mật & phân quyền: sinh viên không xem/sửa được mục doanh nghiệp, không sửa đơn của sinh viên khác; đánh giá nội bộ chỉ hiển thị cho doanh nghiệp sở hữu.
- [ ] Gắn URL deploy production và tài khoản Supabase thực tế trước khi gửi link cho người phỏng vấn (sau khi chủ dự án cấu hình Supabase & Vercel).
