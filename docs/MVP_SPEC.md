# YIS MVP Phase 2 — Team A product specification

## Source and usage

- Source: `MVP資料_水2_イチイチ (3).xlsx`, sheet `A MVP(Phase2)開発進捗管理シート`, rows 4–20, columns G–I and L.
- The task IDs, feature groups, Japanese task names and Vietnamese details below are transcribed from that workbook. Each numbered requirement is preserved verbatim; Markdown paragraph spacing is added for readability.
- Scope: Team A only, five MVP feature groups, 17 tasks. Team B and superseded multi-developer coding plans are out of scope.
- The user's latest workflow decision: one designated vibe coder and their coding agent implement and integrate the entire product. Spreadsheet task owners retain responsibility for documentation, review, testing and acceptance. Task order is a tracking structure, not a requirement to use separate implementers.
- Task 01 has been confirmed complete by the user. The supplied repository audit shows its PR merged into `main` (`d8a1300`). Do not redo it; inspect the current repository baseline.
- The workbook's progress, issue and memo cells are not implementation evidence and are deliberately not copied into the requirements. Use actual code and tests to determine status and update `docs/DEVELOPMENT_LOG.md`.
- Follow `AGENTS.md`. Older technical guidance in `docs/PHASE2_DEVELOPMENT.md` remains useful where compatible; log material conflicts and confirm with the implementer before changing an explicit requirement. This file is a snapshot of the provided Excel, not permission to invent new product rules.

## Task requirements

### Task 01 — Phase 1ソースコード確認・技術選定・Gitリポジトリ作成・開発環境構築

- **機能:** -
- **Source:** L4

① Rà soát mã nguồn Phase 1, xác định phần tái sử dụng.

② Chốt công nghệ Frontend, Backend và Database.

③ Thiết lập Git Repository, branch, quyền thành viên và quy tắc merge code.

④ Thống nhất cấu trúc source code và môi trường phát triển.

### Task 02 — データベース設計・構築・接続設定・テストデータ作成

- **機能:** -
- **Source:** L5

① Thiết kế ERD và cấu trúc dữ liệu cho tài khoản, hồ sơ sinh viên, doanh nghiệp, kỹ năng, dự án, tin tuyển dụng, yêu thích, ứng tuyển, Scout, tin nhắn và thông báo.

② Thiết lập quan hệ giữa sinh viên – kỹ năng – dự án và doanh nghiệp – tin tuyển dụng – yêu cầu kỹ năng.

③ Sử dụng Supabase/PostgreSQL làm nguồn dữ liệu dùng chung, đảm bảo dữ liệu được lưu và truy cập từ nhiều tài khoản, thiết bị.

④ Thiết lập khóa ngoại, ràng buộc dữ liệu và cơ chế chống ứng tuyển trùng.

⑤ Chuẩn bị dữ liệu mẫu đa dạng, bao gồm sinh viên chưa có kinh nghiệm, sinh viên có dự án và các vị trí tuyển dụng có yêu cầu khác nhau.

⑥ Thống nhất cấu trúc dữ liệu để các chức năng sử dụng nhất quán.

### Task 03 — 学生・企業アカウント登録・ログイン・認証・権限管理実装

- **機能:** -
- **Source:** L6

① Xây dựng chức năng đăng ký, đăng nhập, đăng xuất bằng Supabase Auth.

② Phân biệt hai vai trò sinh viên và doanh nghiệp ngay khi đăng ký.

③ Điều hướng đến giao diện tương ứng với vai trò sau khi đăng nhập.

④ Sinh viên được quản lý hồ sơ, dự án, ứng tuyển và Scout của bản thân.

⑤ Doanh nghiệp được quản lý hồ sơ công ty, tin tuyển dụng, ứng viên và Scout thuộc doanh nghiệp mình; được xem Portfolio sinh viên trong phạm vi cho phép.

⑥ Sử dụng RLS để kiểm soát quyền truy cập dữ liệu, không chỉ giới hạn bằng giao diện.

⑦ Duy trì phiên đăng nhập, xử lý lỗi xác thực và ngăn truy cập trái quyền.

### Task 04 — ユーザーフロー・共通UI/UX再設計・オンボーディング・日越言語表示統一

- **機能:** -
- **Source:** L7

① Giữ phong cách giao diện Phase 1, cải thiện bố cục, điều hướng và khả năng sử dụng trên mobile/desktop.

② Thiết kế hành trình sinh viên: đăng nhập → hoàn thiện hồ sơ → Portfolio → tìm kiếm/đề xuất → Matching → ứng tuyển → theo dõi kết quả.

③ Thiết kế hành trình doanh nghiệp: đăng nhập → hồ sơ công ty → đăng tuyển → tìm ứng viên → Scout/quản lý ứng tuyển → phản hồi.

④ Xây dựng onboarding và hướng dẫn người dùng mới theo từng vai trò.

⑤ Ưu tiên thẻ thông tin, hình ảnh, icon và biểu đồ thay cho văn bản dài.

⑥ Thống nhất chuyển đổi Nhật – Việt trên toàn bộ giao diện, bao gồm menu, biểu mẫu, thông báo và trạng thái.

⑦ Hiển thị rõ trạng thái tải dữ liệu, dữ liệu rỗng, lỗi và thao tác thành công.

### Task 05 — 学生プロフィール・スキル・希望条件登録・テンプレート・作成ガイド実装

- **機能:** プロジェクトポートフォリオ登録・実績・スキル表示機能
- **Source:** L8

① Cho phép sinh viên tạo, xem và chỉnh sửa hồ sơ cá nhân.

② Quản lý họ tên, ảnh đại diện, trường học, ngành học, năm học, giới thiệu bản thân và định hướng nghề nghiệp.

③ Cho phép lựa chọn kỹ năng từ danh mục dùng chung và khai báo trình độ tự đánh giá.

④ Quản lý địa điểm, lịch học, thời gian và hình thức thực tập mong muốn.

⑤ Cung cấp hồ sơ mẫu, hướng dẫn từng bước và gợi ý nội dung cho sinh viên chưa có kinh nghiệm.

⑥ Không bắt buộc sinh viên phải có dự án hoặc kinh nghiệm thực tế mới được sử dụng hệ thống.

⑦ Sử dụng thông tin hồ sơ làm đầu vào cho Portfolio, Matching và Recommendation; cập nhật kết quả khi hồ sơ thay đổi.

### Task 06 — プロジェクト・実績管理・スキル関連付け・ポートフォリオ詳細表示実装

- **機能:** プロジェクトポートフォリオ登録・実績・スキル表示機能
- **Source:** L9

① Cho phép sinh viên thêm, sửa, xóa dự án và thành tích.

② Mỗi dự án quản lý tên, mô tả, thời gian thực hiện, vai trò, đóng góp cá nhân, công nghệ sử dụng, kết quả, hình ảnh và liên kết GitHub/demo nếu có.

③ Cho phép liên kết một dự án với nhiều kỹ năng trong danh mục dùng chung.

④ Kỹ năng có minh chứng là kỹ năng được liên kết với ít nhất một dự án có mô tả đóng góp và kết quả cụ thể; không đồng nghĩa với kỹ năng đã được xác thực độc lập.

⑤ Phân biệt trực quan kỹ năng tự khai báo và kỹ năng có minh chứng.

⑥ Xây dựng trang Portfolio để doanh nghiệp xem hồ sơ, dự án, thành tích và kỹ năng.

⑦ Hướng dẫn sinh viên bổ sung minh chứng và cập nhật liên kết kỹ năng khi dự án thay đổi hoặc bị xóa.

### Task 07 — 企業プロフィール・インターン募集情報・応募条件管理機能実装

- **機能:** 企業・インターンシップ検索機能
- **Source:** L10

① Cho phép doanh nghiệp tạo, chỉnh sửa và hiển thị hồ sơ công ty, gồm tên, logo, giới thiệu, lĩnh vực hoạt động, địa chỉ, môi trường làm việc và thông tin liên hệ.

② Cho phép tạo, sửa, đăng và đóng tin tuyển dụng.

③ Mỗi tin bao gồm tên vị trí, mô tả công việc, kỹ năng bắt buộc, kỹ năng ưu tiên, tiêu chí đánh giá, yêu cầu kinh nghiệm, địa điểm, thời gian, hình thức làm việc, quyền lợi và hạn ứng tuyển.

④ Sử dụng danh mục kỹ năng chung với hồ sơ sinh viên.

⑤ Quản lý trạng thái tin: bản nháp, đang tuyển và đã đóng; xác định tin hết hạn dựa trên hạn ứng tuyển.

⑥ Chỉ cho phép ứng tuyển hoặc gửi Scout mới đối với tin đang tuyển và còn hạn.

⑦ Dữ liệu tuyển dụng được sử dụng trực tiếp trong tìm kiếm, Matching và Recommendation.

### Task 08 — 企業・インターン一覧・検索・絞り込み・詳細表示・お気に入り機能実装

- **機能:** 企業・インターンシップ検索機能
- **Source:** L11

① Xây dựng danh sách doanh nghiệp và vị trí thực tập với giao diện thẻ thông tin trực quan.

② Tìm kiếm theo tên công ty, tên vị trí và kỹ năng.

③ Cho phép kết hợp nhiều bộ lọc theo lĩnh vực, địa điểm, thời gian, hình thức làm việc và yêu cầu kinh nghiệm.

④ Chỉ hiển thị tin đang tuyển, còn hạn trong danh sách cơ hội thực tập.

⑤ Hiển thị số lượng kết quả, trạng thái không tìm thấy kết quả và chức năng xóa bộ lọc.

⑥ Trang chi tiết hiển thị đầy đủ thông tin công ty, công việc, kỹ năng yêu cầu, tiêu chí đánh giá và điều kiện thực tập.

⑦ Cho phép lưu/bỏ lưu cơ hội quan tâm và truy cập danh sách đã lưu.

⑧ Liên kết trang chi tiết với Matching và chức năng ứng tuyển.

### Task 09 — マッチング基準定義・スキルと希望条件に基づく適合度算出ロジック実装

- **機能:** 学生と企業のマッチング機能
- **Source:** L12

① Chuẩn hóa danh mục kỹ năng giữa hồ sơ sinh viên, dự án và yêu cầu tuyển dụng.

② Phân loại kỹ năng sinh viên thành: có minh chứng, chỉ tự khai báo và còn thiếu.

③ Quy định điểm tương ứng: 1; 0,5; 0. Kỹ năng bắt buộc có trọng số 2, kỹ năng ưu tiên có trọng số 1. Không tính trùng một kỹ năng.

④ Điểm Matching (%) = tổng điểm kỹ năng nhân trọng số / tổng trọng số yêu cầu × 100.

⑤ Đối chiếu thêm địa điểm, thời gian, hình thức thực tập và yêu cầu kinh nghiệm; hiển thị riêng các điều kiện chưa phù hợp, không cộng điểm tùy ý.

⑥ Trả về điểm Matching, kỹ năng đáp ứng, kỹ năng thiếu, dự án minh chứng, điều kiện chưa phù hợp và lý do đánh giá.

⑦ Nếu tin tuyển dụng chưa có yêu cầu kỹ năng, hiển thị chưa đủ dữ liệu tính điểm.

⑧ Sử dụng chung thuật toán cho sinh viên, tìm kiếm ứng viên và Recommendation; cập nhật kết quả khi dữ liệu thay đổi.

### Task 10 — 適合度・充足／不足スキル・実績根拠・改善アドバイス表示実装

- **機能:** 学生と企業のマッチング機能
- **Source:** L13

① Hiển thị điểm Matching bằng tỷ lệ phần trăm, thanh tiến độ hoặc biểu đồ trực quan.

② Phân biệt kỹ năng bắt buộc và kỹ năng ưu tiên, đồng thời hiển thị trạng thái có minh chứng, tự khai báo hoặc còn thiếu.

③ Liên kết kỹ năng có minh chứng với dự án tương ứng trong Portfolio.

④ Hiển thị riêng các yêu cầu bắt buộc chưa đáp ứng và điều kiện thực tập chưa phù hợp.

⑤ Giải thích lý do đạt điểm Matching dựa trên kết quả Task 09.

⑥ Đề xuất hành động cụ thể: bổ sung kỹ năng, cập nhật hồ sơ, hoàn thiện dự án hoặc cân nhắc ứng tuyển.

⑦ Không hiển thị điểm hoặc lời khuyên thiếu căn cứ khi chưa đủ dữ liệu; hướng dẫn người dùng bổ sung thông tin.

### Task 11 — 企業向け候補学生検索・適合度順表示・マッチング理由表示実装

- **機能:** 学生と企業のマッチング機能
- **Source:** L14

① Cho phép doanh nghiệp lựa chọn một vị trí đang tuyển thuộc công ty mình.

② Hiển thị danh sách sinh viên cho phép doanh nghiệp tìm kiếm hồ sơ.

③ Sử dụng thuật toán Matching chung để đánh giá ứng viên theo vị trí đã chọn.

④ Cho phép tìm kiếm theo tên, kỹ năng và lọc theo điều kiện thực tập; mặc định sắp xếp theo điểm Matching giảm dần.

⑤ Hiển thị tóm tắt hồ sơ, kỹ năng đáp ứng, kỹ năng thiếu, minh chứng và điều kiện chưa phù hợp.

⑥ Ứng viên chưa đủ dữ liệu tính điểm được hiển thị riêng hoặc cuối danh sách.

⑦ Cho phép xem Portfolio chi tiết và chuyển trực tiếp đến chức năng gửi Scout.

### Task 12 — ポートフォリオによる応募・応募者管理・選考進捗表示実装

- **機能:** 企業への応募・スカウト機能
- **Source:** L15

① Cho phép sinh viên ứng tuyển từ trang chi tiết vị trí thực tập hoặc Recommendation bằng Portfolio.

② Hồ sơ ứng tuyển gồm vị trí tuyển dụng, Portfolio, dự án minh chứng được lựa chọn nếu có và lời giới thiệu cá nhân.

③ Chỉ cho phép ứng tuyển vào tin đang tuyển, còn hạn; ngăn một sinh viên ứng tuyển trùng vào cùng vị trí.

④ Doanh nghiệp xem danh sách hồ sơ theo từng vị trí và cập nhật trạng thái: đã ứng tuyển, đang xem xét, mời phỏng vấn, chấp nhận hoặc từ chối.

⑤ Khi mời phỏng vấn, cho phép bổ sung thời gian và hướng dẫn.

⑥ Sinh viên theo dõi lịch sử ứng tuyển, trạng thái hiện tại, lịch phỏng vấn và phản hồi.

⑦ Đồng bộ dữ liệu giữa hai phía và tạo thông báo khi có hồ sơ mới hoặc thay đổi trạng thái.

⑧ Điểm Matching chỉ mang tính tham khảo, không tự động từ chối ứng viên có điểm thấp.

### Task 13 — 企業からのスカウト送信・学生側の承諾・辞退・履歴表示実装

- **機能:** 企業への応募・スカウト機能
- **Source:** L16

① Cho phép doanh nghiệp gửi lời mời thực tập đến sinh viên từ danh sách ứng viên hoặc Portfolio.

② Mỗi lời mời liên kết với một vị trí đang tuyển và bao gồm thông tin công ty, vị trí, lý do lựa chọn và lời nhắn.

③ Sinh viên nhận thông báo, xem chi tiết và lựa chọn chấp nhận hoặc từ chối.

④ Quản lý trạng thái Scout: chờ phản hồi, đã chấp nhận và đã từ chối.

⑤ Ngăn gửi trùng lời mời đang chờ phản hồi cho cùng sinh viên và vị trí.

⑥ Khi sinh viên chấp nhận, thiết lập kết nối để hai bên trao đổi; không tự động tạo hồ sơ ứng tuyển hoặc xác nhận trúng tuyển.

⑦ Hiển thị lịch sử và đồng bộ trạng thái Scout giữa hai phía.

### Task 14 — 学生・企業間メッセージ・アプリ内通知機能実装

- **機能:** 企業への応募・スカウト機能
- **Source:** L17

① Cho phép sinh viên và doanh nghiệp trao đổi trực tiếp khi đã có hồ sơ ứng tuyển hoặc Scout được chấp nhận.

② Mỗi cuộc trao đổi liên kết với sinh viên, doanh nghiệp và vị trí tuyển dụng tương ứng.

③ Hiển thị nội dung tin nhắn, người gửi, thời gian gửi và lịch sử trao đổi.

④ Lưu tin nhắn trên database dùng chung và đảm bảo chỉ các bên liên quan được truy cập.

⑤ Tạo thông báo trong ứng dụng khi có tin nhắn mới, Scout, hồ sơ ứng tuyển hoặc thay đổi trạng thái xét tuyển.

⑥ Hiển thị số thông báo chưa đọc và hỗ trợ đánh dấu đã đọc.

⑦ Liên kết thông báo đến nội dung liên quan để người dùng có thể thực hiện hành động tiếp theo.

### Task 15 — プロフィールベースの企業レコメンド・推薦理由表示・学生ダッシュボード実装

- **機能:** プロフィールに基づく企業レコメンド機能
- **Source:** L18

① Đề xuất doanh nghiệp và vị trí thực tập dựa trên hồ sơ, kỹ năng, dự án và điều kiện mong muốn của sinh viên.

② Chỉ đề xuất tin đang tuyển, còn hạn.

③ Tái sử dụng kết quả Matching; ưu tiên vị trí đáp ứng điều kiện thực tập, sau đó sắp xếp theo điểm Matching giảm dần.

④ Hiển thị lý do đề xuất, điểm phù hợp, kỹ năng đáp ứng, kỹ năng thiếu và các điều kiện cần lưu ý.

⑤ Cập nhật đề xuất khi hồ sơ, Portfolio hoặc yêu cầu tuyển dụng thay đổi.

⑥ Dashboard hiển thị cơ hội đề xuất, mức độ hoàn thiện hồ sơ, tình trạng ứng tuyển, Scout và hành động tiếp theo.

⑦ Tính mức độ hoàn thiện hồ sơ dựa trên các nhóm thông tin: thông tin cá nhân, học vấn, định hướng nghề nghiệp, kỹ năng và điều kiện thực tập.

⑧ Hướng dẫn người dùng mới bổ sung hồ sơ nếu chưa đủ dữ liệu đề xuất; không yêu cầu bắt buộc phải có dự án.

### Task 16 — MVP結合テスト・ユーザー体験評価・権限確認・UI調整・不具合修正

- **機能:** -
- **Source:** L19

① Kiểm thử toàn bộ hành trình sinh viên: đăng ký → Portfolio → tìm kiếm → Matching → đề xuất → ứng tuyển → nhận phản hồi.

② Kiểm thử hành trình doanh nghiệp: đăng tuyển → tìm ứng viên → Scout → quản lý hồ sơ → phản hồi.

③ Kiểm thử nhiều tài khoản trên các thiết bị khác nhau, database và phân quyền.

④ Kiểm tra giao diện mobile/desktop, độ trực quan và chuyển đổi Nhật – Việt.

⑤ Đánh giá khả năng giải quyết điểm đau của người dùng và sửa các lỗi phát hiện.

### Task 17 — 最終動作確認・デプロイ・利用手順作成・ソリューションインタビュー②用URL準備

- **機能:** -
- **Source:** L20

① Cấu hình hosting, database production và biến môi trường.

② Triển khai website lên môi trường thực tế.

③ Kiểm thử lại các luồng P0, kiểm tra URL và tài khoản demo.

④ Hoàn thiện hướng dẫn cài đặt và sử dụng.

⑤ Chuẩn bị sản phẩm và URL phục vụ Solution Interview ② trước buổi học ngày 16/12.
