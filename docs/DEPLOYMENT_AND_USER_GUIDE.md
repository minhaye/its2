# Hướng dẫn Cài đặt, Triển khai & Sử dụng MVP Phase 2 (JP / VI)

## 1. Kiến trúc tổng quan / アーキテクチャ概要

- **Frontend**: React 19 + TypeScript + Vite + React Router (`src/`).
- **Backend / Database**: Supabase Auth + PostgreSQL + Row Level Security (RLS) (`supabase/migrations/`).
- **Chế độ kép (Dual-Mode)**:
  - Khi chưa cấu hình `.env.local` (`VITE_SUPABASE_URL` & `VITE_SUPABASE_PUBLISHABLE_KEY`), ứng dụng chạy bằng **Local Sandbox (`src/lib/localSandbox.ts`)** với dữ liệu mẫu tách biệt hoàn toàn để kiểm thử và demo nhanh.
  - Khi đã cấu hình biến môi trường Supabase, ứng dụng tự động dùng **Supabase Auth + Data API (`src/lib/supabaseBackend.ts`)**. Không bao giờ tự động import dữ liệu demo trình duyệt vào tài khoản thật.

## 2. Cấu hình Supabase & Migration / Supabase構築手順

1. Tạo một Project mới trên [Supabase](https://supabase.com).
2. Trong **SQL Editor**, chạy lần lượt **đủ 4 migration** theo đúng thứ tự tên file (thiếu file nào thì quy tắc nghiệp vụ/phân quyền tương ứng sẽ không có hiệu lực):
   1. `supabase/migrations/20261209000100_phase2_schema.sql`: bảng, ràng buộc, trigger cơ bản.
   2. `supabase/migrations/20261209000200_phase2_rls_and_grants.sql`: RLS và quyền truy cập.
   3. `supabase/migrations/20261212000100_phase2_hardening.sql`: quy tắc scout/ứng tuyển/hội thoại theo `docs/MVP_SPEC.md`, thông báo, RPC nguyên tử, avatar/logo.
   4. `supabase/migrations/20261212000200_phase2_party_checks_local_date.sql`: chặn dò thông tin qua thông báo lỗi trigger (ISSUE-004) và so hạn nộp theo ngày Việt Nam UTC+07 (ISSUE-005).
   - (Tuỳ chọn) `supabase/seed.sql` để xác minh danh mục kỹ năng chuẩn (`skills`).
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

## 3. Triển khai lên Vercel / Vercelデプロイ手順

1. Kết nối repository `https://github.com/minhaye/its2` với Vercel (`vercel.json` đã cấu hình sẵn SPA rewrite).
2. Thiết lập Environment Variables trên Vercel (`Preview` & `Production`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
3. Build Command: `npm run build` | Output Directory: `dist` | Node.js: `>=22.12.0`.

## 4. Tài khoản Demo kiểm thử (Local Sandbox Mode) / 検証用デモアカウント

Mật khẩu chung cho các tài khoản demo cục bộ: `4444` (có nút **Điền nhanh / 入力する** trực tiếp ở màn hình `/login`).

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

> Dữ liệu demo được lưu trong trình duyệt. Nếu đã mở bản cũ trước đó, bấm **Đặt lại dữ liệu** (データを初期化) ở cuối menu bên trái để nạp dữ liệu mẫu mới (ví dụ tài khoản `linh`).

## 5. Hướng dẫn sử dụng nhanh / 利用ガイド（学生・企業）

**Điều hướng**: menu bên trái được nhóm theo mục đích (sinh viên: Hồ sơ của tôi / Tìm & so sánh / Ứng tuyển & Liên lạc; doanh nghiệp: Doanh nghiệp & Tin tuyển dụng / Tuyển dụng / Liên lạc & Bài tập), có biểu tượng và số mục chưa đọc. Trên điện thoại (≤850px), bấm nút ☰ ở góc trái phía trên để mở menu; bấm ra ngoài hoặc nhấn Esc để đóng. Trang chủ có thanh tiến độ hướng dẫn từng bước và danh sách "việc nên làm tiếp".

### Dành cho Sinh viên (学生向け)
1. **Onboarding & Hồ sơ (`/profile`)**: Chọn mẫu khởi đầu nếu chưa có kinh nghiệm, chọn kỹ năng chuẩn + điều kiện thực tập mong muốn (hình thức, địa điểm, thời lượng, số giờ/tuần).
2. **Dự án & Thành tích (`/projects`, `/portfolio`)**: Thêm dự án/thành tích và gắn thẻ kỹ năng để chuyển trạng thái từ *Tự khai báo* sang *Có minh chứng dự án*.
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
