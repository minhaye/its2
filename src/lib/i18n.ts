import {VI_DICT} from '../generated/legacy-data.js';
import type {Language} from '../types';

export type LocalePair = {ja: string; vi: string};

const NAMESPACED_LOCALES: Record<string, LocalePair> = {
  // App & Roles
  'app.title': {ja: 'インターンシップ・マッチング', vi: 'Kết nối thực tập'},
  'app.subtitle': {ja: '日越インターンシップ・プラットフォーム', vi: 'Nền tảng thực tập Nhật – Việt'},
  'app.colon': {ja: '：', vi: ': '},
  'time.zone.japan': {ja: '（日本時間）', vi: ' (giờ Nhật Bản)'},
  'time.zone.vietnam': {ja: '（ベトナム時間）', vi: ' (giờ Việt Nam)'},
  'time.inputZoneHint': {
    ja: 'お使いの端末のタイムゾーン（{zone}）で入力してください。相手には日本時間とベトナム時間の両方で表示されます。',
    vi: 'Nhập theo múi giờ của thiết bị ({zone}). Bên kia sẽ thấy cả giờ Việt Nam và giờ Nhật Bản.',
  },
  'time.deadlineZone': {ja: '（ベトナム時間の当日23:59まで）', vi: ' (đến 23:59 ngày này, giờ Việt Nam)'},
  'app.listSeparator': {ja: '、', vi: ', '},
  // Counts after a heading or label: 募集中のインターンシップ（2） / Vị trí đang tuyển (2).
  'app.countSuffix': {ja: '（{count}）', vi: ' ({count})'},
  'app.progressSuffix': {ja: '（{count}/{max}）', vi: ' ({count}/{max})'},
  'app.parenthetical': {ja: '（{text}）', vi: ' ({text})'},
  'app.deleteNamedConfirm': {ja: '「{title}」を削除しますか？この操作は取り消せません。', vi: 'Bạn có chắc muốn xóa "{title}"? Thao tác này không thể hoàn tác.'},
  'app.showMore': {ja: '続きを読む', vi: 'Xem thêm'},
  'app.showLess': {ja: '閉じる', vi: 'Thu gọn'},
  'common.undisclosed': {ja: '未公開', vi: 'Chưa công bố'},
  'cards.matchDetails': {ja: '推薦理由・スキルの詳細', vi: 'Lý do gợi ý và chi tiết kỹ năng'},
  'internship.requiredSkills': {ja: '求めるスキル', vi: 'Kỹ năng yêu cầu'},
  'applications.noProjectSelected': {ja: '選択なし', vi: 'Chưa chọn'},
  'applications.relatedTasks': {ja: '実践課題', vi: 'Bài tập thực hành'},
  'applications.taskFeedback': {ja: '企業からのコメント', vi: 'Nhận xét của doanh nghiệp'},
  'messages.contextLinks': {ja: 'この会話に関連する情報', vi: 'Thông tin liên quan đến cuộc trò chuyện'},
  'messages.viewListing': {ja: '募集内容を見る', vi: 'Xem tin tuyển dụng'},
  'messages.viewApplication': {ja: '応募内容を見る', vi: 'Xem hồ sơ ứng tuyển'},
  'messages.viewScout': {ja: 'スカウト内容を見る', vi: 'Xem lời mời'},
  'messages.viewPortfolio': {ja: 'ポートフォリオを見る', vi: 'Xem portfolio'},
  'messages.sendShortcut': {ja: 'Ctrl（⌘）+ Enter で送信\nEnter で改行', vi: 'Ctrl (⌘) + Enter để gửi\nEnter để xuống dòng'},
  'nav.portfolioArea': {ja: 'プロフィール・プロジェクト・ポートフォリオ', vi: 'Hồ sơ, dự án và portfolio'},
  'portfolio.weeklyHours': {ja: '週あたりの参加可能時間', vi: 'Số giờ có thể tham gia mỗi tuần'},
  'portfolio.videoTitle': {ja: '紹介動画', vi: 'Video giới thiệu'},
  'portfolio.teamSizeInline': {ja: '（{n}人チーム）', vi: ' (nhóm {n} người)'},
  'profile.desiredRolesOther': {ja: 'その他の希望職種（任意）', vi: 'Vị trí mong muốn khác (không bắt buộc)'},
  'profile.desiredRolesOtherPlaceholder': {ja: '例：ゲーム開発、組み込み開発', vi: 'Ví dụ: Phát triển game, Lập trình nhúng'},
  'tasks.company.connectionRule': {
    ja: '課題を送れるのは、自社の募集に選考中の応募をしている学生と、スカウトを承諾した学生です。',
    vi: 'Chỉ có thể gửi bài tập cho sinh viên đang ứng tuyển vào tin của công ty hoặc đã chấp nhận lời mời.',
  },
  'tasks.company.noConnectedStudents': {
    ja: '課題を送れる学生がまだいません。応募を受け付けるか、候補者にスカウトを送ってください。',
    vi: 'Chưa có sinh viên nào để gửi bài tập. Hãy chờ ứng tuyển hoặc gửi lời mời cho ứng viên.',
  },
  'skills.group.hard': {ja: 'ハードスキル（専門・技術・語学）', vi: 'Kỹ năng cứng (chuyên môn, kỹ thuật, ngoại ngữ)'},
  'skills.group.soft': {ja: 'ソフトスキル（対人・ビジネス）', vi: 'Kỹ năng mềm (giao tiếp, làm việc)'},
  'skills.category.frontend': {ja: 'フロントエンド', vi: 'Frontend'},
  'skills.category.backend': {ja: 'バックエンド', vi: 'Backend'},
  'skills.category.mobile': {ja: 'モバイル', vi: 'Di động'},
  'skills.category.data': {ja: 'データ・AI', vi: 'Dữ liệu & AI'},
  'skills.category.design': {ja: 'デザイン', vi: 'Thiết kế'},
  'skills.category.devops': {ja: 'インフラ・クラウド・開発ツール', vi: 'Hạ tầng, cloud & công cụ'},
  'skills.category.testing': {ja: 'テスト・品質保証', vi: 'Kiểm thử & QA'},
  'skills.category.general': {ja: 'IT基礎', vi: 'Kiến thức CNTT nền tảng'},
  'skills.category.language': {ja: '語学', vi: 'Ngoại ngữ'},
  'skills.category.soft': {ja: 'ソフトスキル', vi: 'Kỹ năng mềm'},
  'skills.showAll': {ja: 'すべてのスキルを表示（ほか{n}件）', vi: 'Hiện tất cả kỹ năng (thêm {n})'},
  'skills.showFewer': {ja: '表示を減らす', vi: 'Thu gọn danh sách'},
  'skills.noMatch': {
    ja: '該当するスキルがありません。別のキーワードで検索してください。',
    vi: 'Không có kỹ năng phù hợp. Hãy thử từ khóa khác.',
  },
  'skills.allAdded': {ja: '登録できるスキルはすべて追加済みです。', vi: 'Bạn đã thêm tất cả kỹ năng hiện có.'},
  'app.demoBadge': {ja: 'ローカルデモ環境', vi: 'Môi trường Demo cục bộ'},
  'app.supabaseBadge': {ja: 'Supabase 接続中', vi: 'Đã kết nối Supabase'},
  'app.loading': {ja: 'データを読み込んでいます...', vi: 'Đang tải dữ liệu...'},
  'app.loadError': {ja: 'データの読み込みに失敗しました。', vi: 'Không thể tải dữ liệu.'},
  'form.draftRestored': {
    ja: '前回保存されなかった入力内容を復元しました。内容を確認して保存してください。',
    vi: 'Đã khôi phục nội dung bạn nhập nhưng chưa lưu lần trước. Hãy kiểm tra và lưu lại.',
  },
  'form.discardDraft': {ja: '復元した内容を破棄', vi: 'Bỏ nội dung đã khôi phục'},
  'app.refreshFailed': {
    ja: '最新データの更新に失敗しました。前回読み込んだ内容を表示しています。',
    vi: 'Không cập nhật được dữ liệu mới nhất; đang hiển thị dữ liệu đã tải trước đó.',
  },
  'app.retry': {ja: '再試行', vi: 'Thử lại'},
  'app.refresh': {ja: '最新に更新', vi: 'Làm mới'},
  'app.save': {ja: '保存する', vi: 'Lưu'},
  'app.cancel': {ja: 'キャンセル', vi: 'Hủy'},
  'app.edit': {ja: '編集', vi: 'Chỉnh sửa'},
  'app.delete': {ja: '削除', vi: 'Xóa'},
  'app.back': {ja: '戻る', vi: 'Quay lại'},
  'app.close': {ja: '閉じる', vi: 'Đóng'},
  'app.resetDemo': {ja: 'データを初期化', vi: 'Đặt lại dữ liệu'},
  'app.roleStudent': {ja: '学生', vi: 'Sinh viên'},
  'app.roleCompany': {ja: '企業（採用担当）', vi: 'Doanh nghiệp (Nhà tuyển dụng)'},

  // Auth
  'auth.loginTitle': {ja: 'ログイン', vi: 'Đăng nhập'},
  'auth.registerTitle': {ja: 'アカウント作成', vi: 'Tạo tài khoản mới'},
  'auth.heroEyebrow': {ja: '学生と企業をつなぐインターンシップポータル', vi: 'Cổng kết nối sinh viên & doanh nghiệp'},
  'auth.feature.portfolio': {ja: 'プロジェクトでスキルの根拠を示せる', vi: 'Chứng minh kỹ năng bằng dự án thực tế'},
  'auth.feature.matching': {ja: '必須・歓迎スキルと条件から適合度を可視化', vi: 'Thấy rõ mức độ phù hợp theo kỹ năng và điều kiện'},
  'auth.feature.connect': {ja: '応募・スカウト・メッセージを一か所で', vi: 'Ứng tuyển, nhận Scout và nhắn tin tại một nơi'},
  'auth.preview.role': {ja: 'Webフロントエンド志望', vi: 'Định hướng Web Frontend'},
  'auth.heroTitle': {ja: 'あなたの経験を、未来のチャンスへ。', vi: 'Biến trải nghiệm của bạn thành cơ hội tương lai.'},
  'auth.heroDesc': {
    ja: '学生は実績ポートフォリオでスキルを証明し、企業は条件と実績の適合度から最適なインターンシップ候補と出会えます。',
    vi: 'Sinh viên chứng minh năng lực qua dự án thực tế; doanh nghiệp tìm ứng viên phù hợp dựa trên kỹ năng, minh chứng và điều kiện thực tập.',
  },
  'auth.selectRole': {ja: 'アカウント種別 *', vi: 'Loại tài khoản *'},
  'auth.displayName': {ja: '表示名 / 氏名 *', vi: 'Tên hiển thị / Họ tên *'},
  'auth.companyName': {ja: '企業名 *', vi: 'Tên doanh nghiệp *'},
  'auth.email': {ja: 'メールアドレス *', vi: 'Email *'},
  'auth.identifier': {ja: 'メールアドレス / ユーザー名', vi: 'Email / Tên đăng nhập'},
  'auth.password': {ja: 'パスワード', vi: 'Mật khẩu'},
  'auth.loginBtn': {ja: 'ログイン', vi: 'Đăng nhập'},
  'auth.registerBtn': {ja: 'アカウントを作成', vi: 'Đăng ký tài khoản'},
  'auth.switchToRegister': {ja: 'アカウントをお持ちでないですか？', vi: 'Chưa có tài khoản?'},
  'auth.switchToLogin': {ja: 'すでにアカウントをお持ちですか？', vi: 'Đã có tài khoản?'},
  'auth.backToLogin': {ja: 'ログインに戻る', vi: 'Quay lại đăng nhập'},
  'auth.demoDirectoryTitle': {ja: '検証用デモアカウント（共通パスワード：4444）', vi: 'Tài khoản demo kiểm thử (Mật khẩu chung: 4444)'},
  'auth.demoQuickFill': {ja: '入力する', vi: 'Điền nhanh'},
  'auth.registerSuccess': {ja: 'アカウント登録が完了しました！', vi: 'Đăng ký tài khoản thành công!'},
  'auth.confirmEmailNotice': {
    ja: '確認メールを送信しました。メール内のリンクを確認後、ログインしてください。',
    vi: 'Đã gửi email xác thực. Vui lòng xác nhận trong hộp thư trước khi đăng nhập.',
  },
  'auth.invalidLogin': {
    ja: 'ログインに失敗しました。メールアドレス／ユーザー名とパスワードをご確認ください。',
    vi: 'Đăng nhập thất bại. Vui lòng kiểm tra lại email/tên đăng nhập và mật khẩu.',
  },
  'auth.emailNotConfirmed': {
    ja: 'メールアドレスの確認が完了していません。確認メールのリンクを開いてからログインしてください。',
    vi: 'Email chưa được xác nhận. Vui lòng mở liên kết trong email xác nhận rồi đăng nhập.',
  },
  'auth.confirmLinkInvalid': {
    ja: '確認リンクが無効か、有効期限が切れています。確認メールを再送信してください。',
    vi: 'Liên kết xác nhận không hợp lệ hoặc đã hết hạn. Vui lòng gửi lại email xác nhận.',
  },
  'auth.resendConfirmation': {ja: '確認メールを再送信', vi: 'Gửi lại email xác nhận'},
  'auth.resendSent': {
    ja: '確認メールを再送信しました。受信トレイをご確認ください。',
    vi: 'Đã gửi lại email xác nhận. Vui lòng kiểm tra hộp thư.',
  },
  'auth.resendNeedEmail': {
    ja: '再送信するメールアドレスを入力してください。',
    vi: 'Vui lòng nhập email để gửi lại thư xác nhận.',
  },
  'auth.weakPassword': {
    ja: 'パスワードが短すぎるか、弱すぎます（6文字以上）。',
    vi: 'Mật khẩu quá ngắn hoặc quá yếu (tối thiểu 6 ký tự).',
  },
  'auth.profileMissing': {
    ja: 'アカウントのプロフィールを準備できませんでした。時間をおいて再度ログインするか、管理者にお問い合わせください。',
    vi: 'Không thể khởi tạo hồ sơ tài khoản. Vui lòng đăng nhập lại sau hoặc liên hệ quản trị viên.',
  },
  'auth.demoRegisterPasswordNote': {
    ja: 'デモ環境では、パスワードはこのブラウザ内にハッシュ化して保存され、次回のログインに使えます（4文字以上）。',
    vi: 'Trong môi trường demo, mật khẩu được lưu dạng băm trong trình duyệt này và dùng cho lần đăng nhập sau (tối thiểu 4 ký tự).',
  },
  'auth.dataLoadFailed': {
    ja: 'ログインしましたが、一部のデータを読み込めませんでした。',
    vi: 'Đã đăng nhập nhưng không thể tải một phần dữ liệu.',
  },

  // Navigation
  'nav.studentMenu': {ja: '学生メニュー', vi: 'Menu sinh viên'},
  'nav.companyMenu': {ja: '企業メニュー', vi: 'Menu doanh nghiệp'},
  'nav.sDashboard': {ja: 'ダッシュボード', vi: 'Bảng điều khiển'},
  'nav.sProfile': {ja: 'プロフィール・スキル', vi: 'Hồ sơ & Kỹ năng'},
  'nav.sProjects': {ja: 'プロジェクト・実績', vi: 'Dự án & Thành tích'},
  'nav.sPortfolio': {ja: '公開ポートフォリオ', vi: 'Portfolio công khai'},
  'nav.sInternships': {ja: '企業・インターン検索', vi: 'Tìm doanh nghiệp & thực tập'},
  'nav.sMatching': {ja: '適合度・スキル分析', vi: 'Phân tích mức độ phù hợp'},
  'nav.sApplications': {ja: '応募・進捗管理', vi: 'Đơn ứng tuyển & Tiến độ'},
  'nav.sNotifications': {ja: 'スカウト・通知', vi: 'Lời mời & Thông báo'},
  'nav.sMessages': {ja: 'メッセージ', vi: 'Tin nhắn'},
  'nav.sTasks': {ja: '実践課題', vi: 'Bài thực hành'},

  'nav.cDashboard': {ja: '企業ホーム', vi: 'Trang chủ doanh nghiệp'},
  'nav.cProfile': {ja: '企業プロフィール', vi: 'Hồ sơ doanh nghiệp'},
  'nav.cInternships': {ja: '募集管理', vi: 'Quản lý tin tuyển dụng'},
  'nav.cCandidates': {ja: '候補学生・マッチング', vi: 'Tìm ứng viên & Matching'},
  'nav.cApplications': {ja: '応募者管理', vi: 'Quản lý ứng viên'},
  'nav.cScouts': {ja: 'スカウト管理', vi: 'Quản lý lời mời'},
  'nav.cMessages': {ja: 'メッセージ・通知', vi: 'Tin nhắn & Thông báo'},
  'nav.cTasks': {ja: '実践課題・評価', vi: 'Bài tập & Đánh giá'},
  'nav.group.myProfile': {ja: 'マイプロフィール', vi: 'Hồ sơ của tôi'},
  'nav.group.explore': {ja: '探す・比べる', vi: 'Tìm & so sánh'},
  'nav.group.connect': {ja: '応募・連絡', vi: 'Ứng tuyển & Liên lạc'},
  'nav.group.company': {ja: '企業・募集', vi: 'Doanh nghiệp & Tin tuyển dụng'},
  'nav.group.hiring': {ja: '採用活動', vi: 'Tuyển dụng'},
  'nav.group.communicate': {ja: '連絡・課題', vi: 'Liên lạc & Bài tập'},
  'nav.openMenu': {ja: 'メニューを開く', vi: 'Mở menu'},
  'nav.closeMenu': {ja: 'メニューを閉じる', vi: 'Đóng menu'},
  'app.dismissNotice': {ja: '通知を閉じる', vi: 'Ẩn thông báo'},

  // Onboarding
  'onboarding.studentTitle': {ja: 'はじめてのセットアップガイド（3ステップ）', vi: 'Hướng dẫn bắt đầu nhanh (3 bước)'},
  'onboarding.studentDesc': {
    ja: '実務経験がなくても大丈夫です。順番に設定すると企業との適合度とおすすめ精度が上がります。',
    vi: 'Không cần kinh nghiệm đi làm. Hoàn thành 3 bước sau để mở khóa phân tích phù hợp và gợi ý doanh nghiệp chính xác.',
  },
  'onboarding.step1Title': {ja: '1. プロフィールと希望条件', vi: '1. Hồ sơ & Điều kiện thực tập'},
  'onboarding.step1Desc': {ja: 'テンプレートを使えば1分で初期入力できます。', vi: 'Có sẵn hồ sơ mẫu giúp bắt đầu trong 1 phút.'},
  'onboarding.step2Title': {ja: '2. プロジェクト・実績の登録', vi: '2. Dự án & Thành tích minh chứng'},
  'onboarding.step2Desc': {ja: '授業課題や個人制作にスキルを紐づけて実績を証明します。', vi: 'Gắn kỹ năng vào đồ án môn học hoặc dự án cá nhân.'},
  'onboarding.step3Title': {ja: '3. 適合度確認と応募', vi: '3. Xem mức độ phù hợp & Ứng tuyển'},
  'onboarding.step3Desc': {ja: '不足スキルと改善提案を確認してから応募できます。', vi: 'Kiểm tra kỹ năng còn thiếu, nhận gợi ý cải thiện rồi ứng tuyển.'},
  'onboarding.companyTitle': {ja: '企業アカウント初期セットアップ（3ステップ）', vi: 'Hướng dẫn thiết lập doanh nghiệp (3 bước)'},
  'onboarding.companyDesc': {
    ja: '採用基準を明確にし、学生のポートフォリオ実績ベースでマッチングを行います。',
    vi: 'Chuẩn hóa tiêu chí tuyển dụng và tìm kiếm ứng viên dựa trên minh chứng thực tế.',
  },
  'onboarding.cStep1Title': {ja: '1. 企業プロフィール・職場環境', vi: '1. Hồ sơ doanh nghiệp & Môi trường'},
  'onboarding.cStep2Title': {ja: '2. 標準化された募集情報の公開', vi: '2. Đăng tin thực tập chuẩn hóa'},
  'onboarding.cStep3Title': {ja: '3. 適合度順での候補学生スカウト', vi: '3. Lọc ứng viên theo điểm phù hợp & Gửi lời mời'},
  'onboarding.dismiss': {ja: 'ガイドを完了にする', vi: 'Hoàn tất hướng dẫn'},
  'onboarding.reopen': {ja: '利用ガイドを表示', vi: 'Xem hướng dẫn sử dụng'},
  'onboarding.progress': {ja: '{done}/{total} ステップ完了', vi: 'Đã xong {done}/{total} bước'},
  // Profile completeness groups (Task 15 ⑦; ids from src/features/students/completeness.ts)
  'onboarding.check.personal_info': {ja: '個人情報', vi: 'Thông tin cá nhân'},
  'onboarding.check.education': {ja: '学歴', vi: 'Học vấn'},
  'onboarding.check.career_direction': {ja: 'キャリアの方向性', vi: 'Định hướng nghề nghiệp'},
  'onboarding.check.skills': {ja: 'スキル', vi: 'Kỹ năng'},
  'onboarding.check.internship_conditions': {ja: 'インターン希望条件', vi: 'Điều kiện thực tập'},

  // Dashboard & Recommendations
  'dashboard.completeness': {ja: 'プロフィール完成度', vi: 'Mức độ hoàn thiện hồ sơ'},
  'dashboard.recommendedCompanies': {ja: 'あなたへのおすすめ企業', vi: 'Doanh nghiệp gợi ý theo hồ sơ'},
  'dashboard.recommendedDesc': {
    ja: '登録されたスキル・実績・希望条件の変化に応じて自動的に再計算されます。',
    vi: 'Tự động tính lại mỗi khi bạn cập nhật kỹ năng, dự án hoặc điều kiện mong muốn.',
  },
  'dashboard.sparseFallback': {
    ja: 'プロフィールやプロジェクトを追加すると、より精度の高い企業レコメンドが表示されます。',
    vi: 'Hãy bổ sung hồ sơ, kỹ năng và dự án minh chứng để nhận gợi ý doanh nghiệp chính xác hơn.',
  },
  'dashboard.nextActions': {ja: '次のおすすめアクション', vi: 'Hành động gợi ý tiếp theo'},
  'dashboard.openRecs': {ja: 'すべての募集を検索', vi: 'Khám phá tất cả vị trí'},
  'dashboard.savedCount': {ja: 'お気に入り募集', vi: 'Tin đã lưu'},
  'dashboard.activeApps': {ja: '進行中の応募', vi: 'Đơn đang xử lý'},
  'dashboard.unreadNotifs': {ja: '未読の通知', vi: 'Thông báo chưa đọc'},
  'dashboard.projectsAchievements': {ja: 'プロジェクト・実績', vi: 'Dự án & Thành tích'},
  'dashboard.matchingCount': {ja: 'おすすめポジション', vi: 'Vị trí gợi ý'},
  'dashboard.recReasonPrefix': {ja: '推薦理由', vi: 'Lý do gợi ý'},
  'dashboard.recReasonMore': {ja: 'その他の推薦理由', vi: 'Lý do gợi ý khác'},
  'dashboard.skillsToBoost': {ja: '強化するとさらに一致度UP', vi: 'Kỹ năng nên bổ sung để tăng độ phù hợp'},

  // Profile & Templates
  'profile.templatesTitle': {ja: '未経験者向けスターターテンプレート', vi: 'Hồ sơ mẫu dành cho sinh viên chưa có kinh nghiệm'},
  'profile.templatesDesc': {
    ja: '書き方に迷ったら、近い分野のテンプレートを反映して自分の内容に書き換えましょう。',
    vi: 'Nếu chưa biết bắt đầu từ đâu, hãy chọn mẫu gần với định hướng của bạn rồi chỉnh sửa lại.',
  },
  'profile.applyTemplate': {ja: 'このテンプレートを反映', vi: 'Áp dụng mẫu này'},
  'profile.templateApplied': {ja: 'テンプレートをフォームに反映しました。内容を確認して「保存する」を押してください。', vi: 'Đã áp dụng mẫu vào biểu mẫu. Hãy chỉnh sửa nếu cần rồi nhấn Lưu.'},
  'profile.guideTip': {
    ja: '作成のヒント：アルバイト経験がなくても、授業課題・チーム開発・独学で作った小さな画面が十分なアピールになります。',
    vi: 'Mẹo viết hồ sơ: Không cần từng đi làm, bài tập môn học, đồ án nhóm hay sản phẩm tự học đều là minh chứng giá trị.',
  },
  'profile.university': {ja: '大学・学校名', vi: 'Trường học'},
  'profile.desiredRoles': {ja: '希望職種', vi: 'Vị trí mong muốn'},
  'profile.desiredIndustries': {ja: '興味のある分野', vi: 'Lĩnh vực quan tâm'},
  'profile.preferredLocations': {ja: '希望勤務地', vi: 'Địa điểm mong muốn'},
  'profile.preferredWorkModes': {ja: '希望勤務形態', vi: 'Hình thức làm việc mong muốn'},
  'profile.durationPreference': {ja: '希望期間', vi: 'Thời gian thực tập mong muốn'},
  'profile.weeklyHours': {ja: '週あたりの参加可能時間（時間）', vi: 'Số giờ có thể tham gia mỗi tuần (giờ)'},
  'profile.availableFrom': {ja: '参加開始可能日', vi: 'Ngày có thể bắt đầu'},
  'profile.scheduleNotes': {ja: '授業スケジュール・参加可能時間帯', vi: 'Lịch học & khung giờ có thể tham gia'},
  'profile.visibility': {ja: 'ポートフォリオ公開範囲', vi: 'Phạm vi hiển thị Portfolio'},
  'profile.visPrivate': {ja: '非公開（自分のみ）', vi: 'Riêng tư (chỉ mình tôi)'},
  'profile.visCompanies': {ja: '企業に公開', vi: 'Công khai cho doanh nghiệp'},
  'profile.visPublic': {ja: '全体公開（学生・企業）', vi: 'Công khai toàn nền tảng'},
  'profile.skillsManager': {ja: 'スキルと自己評価', vi: 'Quản lý kỹ năng & tự đánh giá'},
  'profile.skillSearch': {ja: 'スキルを検索して追加（例：React、Python、SQL、Figma）', vi: 'Tìm kiếm và thêm kỹ năng (vd: React, Python, SQL, Figma)'},
  'profile.selfLevel': {ja: '自己評価レベル', vi: 'Mức tự đánh giá'},
  'profile.practiceMonths': {ja: '学習・使用期間（ヶ月）', vi: 'Thời gian học/sử dụng (tháng)'},

  // Portfolio, Projects & Achievements
  'portfolio.evidencedSkill': {ja: '実績証明あり', vi: 'Có minh chứng dự án'},
  'portfolio.declaredOnlySkill': {ja: '自己申告・参考（プロジェクト未証明）', vi: 'Tự khai báo / tham khảo (chưa có dự án minh chứng)'},
  'portfolio.evidencePrompt': {
    ja: '「自分の貢献」と「成果」を記入したプロジェクトにスキルを紐づけると「実績あり」になり、企業への信頼度が上がります。',
    vi: 'Gắn kỹ năng vào một dự án có ghi rõ đóng góp cá nhân và kết quả để được tính là "có minh chứng" và tăng độ tin cậy với doanh nghiệp.',
  },
  'portfolio.verifiedSummary': {ja: 'スキル証明ステータス', vi: 'Trạng thái minh chứng kỹ năng'},
  'portfolio.linkedEvidence': {ja: '紐づく実績', vi: 'Minh chứng liên kết'},
  'portfolio.featured': {ja: '注目プロジェクト', vi: 'Dự án nổi bật'},
  'portfolio.summary': {ja: '一言サマリー', vi: 'Tóm tắt ngắn'},
  'portfolio.teamSize': {ja: 'チーム人数', vi: 'Quy mô nhóm (người)'},
  'portfolio.period': {ja: '制作期間', vi: 'Thời gian thực hiện'},
  'portfolio.contribution': {ja: '自分の具体的な貢献', vi: 'Đóng góp cụ thể của bản thân'},
  'portfolio.outcome': {ja: '成果・学び', vi: 'Kết quả & Bài học đạt được'},
  'portfolio.coverImage': {ja: 'カバー画像 URL（任意）', vi: 'URL ảnh minh họa (tùy chọn)'},
  'portfolio.linkedSkills': {ja: 'このプロジェクトで証明するスキル', vi: 'Kỹ năng được minh chứng bởi dự án này'},
  'portfolio.achievementSkills': {
    ja: '関連するスキル（参考情報。スキルの証明にはプロジェクトへの紐づけが必要です）',
    vi: 'Kỹ năng liên quan (tham khảo; để có minh chứng kỹ năng cần gắn vào dự án)',
  },
  'portfolio.achievementsTitle': {ja: '実績・資格・受賞・活動', vi: 'Thành tích, chứng chỉ & hoạt động'},
  'portfolio.addAchievement': {ja: '実績を追加', vi: 'Thêm thành tích'},
  'portfolio.achievementCategory': {ja: '種別', vi: 'Loại thành tích'},
  'portfolio.catAward': {ja: '受賞', vi: 'Giải thưởng'},
  'portfolio.catCertification': {ja: '資格・認定', vi: 'Chứng chỉ'},
  'portfolio.catHackathon': {ja: 'ハッカソン・コンテスト', vi: 'Hackathon / Cuộc thi'},
  'portfolio.catCoursework': {ja: '授業・演習成果', vi: 'Thành tích môn học'},
  'portfolio.catActivity': {ja: '学内活動・インターン', vi: 'Hoạt động / CLB'},
  'portfolio.issuer': {ja: '発行元・主催', vi: 'Tổ chức / Đơn vị cấp'},
  'portfolio.achievedAt': {ja: '取得・実施時期', vi: 'Thời gian đạt được'},
  'portfolio.evidenceUrl': {ja: '証明URL（任意）', vi: 'URL minh chứng (tùy chọn)'},
  'portfolio.companyActions': {ja: '採用担当者向けアクション', vi: 'Thao tác dành cho doanh nghiệp'},

  // Companies & Internships
  'company.profileTitle': {ja: '企業プロフィール管理', vi: 'Quản lý hồ sơ doanh nghiệp'},
  'company.industry': {ja: '事業分野', vi: 'Lĩnh vực hoạt động'},
  'company.sizeBand': {ja: '従業員規模', vi: 'Quy mô nhân sự'},
  'company.location': {ja: '所在地', vi: 'Địa điểm'},
  'company.website': {ja: '企業Webサイト', vi: 'Website doanh nghiệp'},
  'company.description': {ja: '事業概要', vi: 'Giới thiệu doanh nghiệp'},
  'company.workEnvironment': {ja: '働く環境・サポート体制', vi: 'Môi trường làm việc & Hỗ trợ thực tập sinh'},
  'company.cultureTags': {ja: 'カルチャー・特徴（「、」またはカンマ区切り）', vi: 'Văn hóa & điểm nổi bật (cách nhau bởi dấu phẩy)'},
  'company.contactPerson': {ja: '採用担当者名', vi: 'Người liên hệ tuyển dụng'},
  'company.contactEmail': {ja: '連絡先メールアドレス', vi: 'Email liên hệ'},
  'company.listingsTitle': {ja: 'インターンシップ募集管理', vi: 'Quản lý vị trí thực tập'},
  'company.createListing': {ja: '新しい募集を作成', vi: 'Tạo tin tuyển dụng mới'},
  'company.requiredSkills': {ja: '必須スキル', vi: 'Kỹ năng bắt buộc'},
  'company.preferredSkills': {ja: '歓迎スキル', vi: 'Kỹ năng ưu tiên'},
  'company.responsibilities': {ja: '具体的な担当業務', vi: 'Nhiệm vụ cụ thể'},
  'company.experienceReq': {ja: '求める経験水準', vi: 'Yêu cầu kinh nghiệm'},
  'company.workMode': {ja: '勤務形態', vi: 'Hình thức làm việc'},
  'company.duration': {ja: '実施期間', vi: 'Thời lượng thực tập'},
  'company.hoursMin': {ja: '週あたり最小時間', vi: 'Giờ tối thiểu/tuần'},
  'company.hoursMax': {ja: '週あたり最大時間', vi: 'Giờ tối đa/tuần'},
  'company.benefits': {ja: '待遇・得られる経験', vi: 'Quyền lợi & Trải nghiệm nhận được'},
  'company.allowance': {ja: '手当・補足', vi: 'Phụ cấp & ghi chú'},
  'company.deadline': {ja: '応募締切日', vi: 'Hạn nộp hồ sơ'},
  'company.status': {ja: '公開ステータス', vi: 'Trạng thái tin'},
  'company.statusDraft': {ja: '下書き', vi: 'Bản nháp'},
  'company.statusPublished': {ja: '公開中', vi: 'Đang tuyển'},
  'company.statusClosed': {ja: '募集終了', vi: 'Đã đóng'},

  // Search & Filter
  'search.title': {ja: '企業・インターンシップ検索', vi: 'Tìm kiếm doanh nghiệp & cơ hội thực tập'},
  'search.subtitle': {
    ja: 'スキル、分野、勤務地、働き方から自分に合ったインターン先を探しましょう。',
    vi: 'Tìm kiếm theo tên công ty, vị trí, kỹ năng, lĩnh vực, địa điểm và hình thức làm việc.',
  },
  'search.keyword': {ja: 'キーワード検索（企業名・職種・スキル）', vi: 'Tìm kiếm (tên công ty, vị trí, kỹ năng)'},
  'search.allIndustries': {ja: 'すべての分野', vi: 'Tất cả lĩnh vực'},
  'search.allLocations': {ja: 'すべての勤務地', vi: 'Tất cả địa điểm'},
  'search.allModes': {ja: 'すべての勤務形態', vi: 'Tất cả hình thức'},
  'search.allDurations': {ja: 'すべての期間', vi: 'Tất cả thời lượng'},
  'search.allExp': {ja: 'すべての経験条件', vi: 'Tất cả mức kinh nghiệm'},
  'search.onlySaved': {ja: 'お気に入りのみ表示', vi: 'Chỉ xem tin đã lưu'},
  'search.sortBy': {ja: '並び替え', vi: 'Sắp xếp'},
  'search.sortMatch': {ja: '適合度が高い順', vi: 'Phù hợp nhất'},
  'search.sortNewest': {ja: '新着順', vi: 'Mới nhất'},
  'search.sortDeadline': {ja: '締切が近い順', vi: 'Sắp hết hạn'},
  'search.resultsCount': {ja: '{count}件', vi: '{count} kết quả'},
  'search.emptyTitle': {ja: '条件に一致する募集が見つかりませんでした', vi: 'Không tìm thấy cơ hội thực tập phù hợp'},
  'search.resetFilters': {ja: '絞り込みをリセット', vi: 'Xóa bộ lọc'},
  'search.saveBookmark': {ja: 'お気に入りに保存', vi: 'Lưu quan tâm'},
  'search.savedBookmark': {ja: '保存済み', vi: 'Đã lưu'},

  // Matching
  'matching.title': {ja: '適合度・スキルギャップ分析', vi: 'Phân tích mức độ phù hợp & khoảng trống kỹ năng'},
  'matching.subtitle': {
    ja: '募集ポジションごとに「満たしているスキル」「実績根拠」「不足点」「次にすべき行動」を可視化します。',
    vi: 'Trực quan hóa kỹ năng đã đáp ứng, dự án minh chứng, điều kiện chưa khớp và hành động cụ thể tiếp theo.',
  },
  'matching.disclaimer': {
    ja: '※ 適合度スコアはスキル要件の充足度を示す指標であり、採用確率ではありません。希望条件の一致状況は別に表示します。',
    vi: '※ Điểm phù hợp thể hiện mức độ đáp ứng yêu cầu kỹ năng, KHÔNG phải xác suất trúng tuyển. Điều kiện thực tập được đối chiếu và hiển thị riêng.',
  },
  'matching.scoreLabel': {ja: '適合度スコア', vi: 'Mức độ phù hợp'},
  'matching.skillScore': {ja: 'スキル一致度', vi: 'Khớp kỹ năng'},
  'matching.evidenceRatio': {ja: '実績裏付け率', vi: 'Tỷ lệ có minh chứng'},
  'matching.conditionScore': {ja: '条件一致度', vi: 'Khớp điều kiện'},
  'matching.insufficientData': {ja: '情報不足（スコア算出不可）', vi: 'Chưa đủ dữ liệu tính điểm'},
  'matching.eligible': {ja: '応募可能', vi: 'Đủ điều kiện ứng tuyển'},
  'matching.ineligible': {ja: '受付終了（募集終了・締切済み）', vi: 'Không nhận hồ sơ (đã đóng hoặc hết hạn)'},
  'matching.matchedSkills': {ja: '一致したスキルと実績根拠', vi: 'Kỹ năng đáp ứng & dự án minh chứng'},
  'matching.missingRequired': {ja: '不足している必須スキル', vi: 'Kỹ năng bắt buộc còn thiếu'},
  'matching.missingPreferred': {ja: 'あると望ましい歓迎スキル', vi: 'Kỹ năng ưu tiên cần bổ sung'},
  'matching.unmetConditions': {ja: '希望条件とのギャップ', vi: 'Điều kiện thực tập chưa khớp'},
  'matching.cond.work_mode_mismatch': {ja: '希望する勤務形態と異なります', vi: 'Khác với hình thức làm việc mong muốn'},
  'matching.cond.location_mismatch': {ja: '希望勤務地と異なります', vi: 'Khác với địa điểm mong muốn'},
  'matching.cond.duration_mismatch': {ja: '希望する実施期間と異なります', vi: 'Khác với thời lượng thực tập mong muốn'},
  'matching.cond.weekly_hours_mismatch': {ja: '週あたりの稼働時間条件が異なります', vi: 'Số giờ/tuần chưa khớp yêu cầu'},
  'matching.cond.experience_gap': {ja: '求める制作・課題経験の基準に達していません', vi: 'Chưa đủ minh chứng dự án/bài tập yêu cầu'},
  'matching.cond.deadline_passed': {ja: '応募締切を過ぎています', vi: 'Đã quá hạn nộp hồ sơ'},
  'matching.cond.insufficient_profile_data': {ja: 'スキル・プロジェクト・希望条件が未入力です', vi: 'Chưa nhập kỹ năng, dự án hoặc điều kiện'},
  'matching.action.complete_profile': {ja: 'プロフィール・スキル・希望条件を登録して適合度を算出する', vi: 'Hoàn thiện hồ sơ, kỹ năng và điều kiện để tính mức độ phù hợp'},
  'matching.action.build_missing_skills': {ja: '不足している必須スキルを学習・プロジェクトで補う', vi: 'Học và thực hành dự án nhỏ cho kỹ năng bắt buộc còn thiếu'},
  'matching.action.add_project_evidence': {ja: '自己申告スキルを、貢献と成果を記入したプロジェクトに紐づけて証明する', vi: 'Gắn kỹ năng đã khai báo vào dự án có đóng góp và kết quả để làm minh chứng'},
  'matching.action.review_conditions': {ja: '勤務形態・場所・週あたりの参加可能時間を見直す', vi: 'Kiểm tra lại hình thức, địa điểm hoặc thời gian rảnh mỗi tuần'},
  'matching.action.ready_to_apply': {ja: '要件をよく満たしています。ポートフォリオを添えてすぐ応募できます！', vi: 'Bạn đáp ứng tốt yêu cầu! Có thể ứng tuyển ngay bằng Portfolio.'},
  'matching.action.apply_with_learning_plan': {ja: '不足しているスキルの学習計画を自己PRに書き添えて応募しましょう', vi: 'Bạn có thể ứng tuyển kèm kế hoạch học tập kỹ năng còn thiếu.'},

  // Company Candidates
  'candidates.title': {ja: '候補学生検索・適合度ランキング', vi: 'Tìm kiếm ứng viên & Xếp hạng phù hợp'},
  'candidates.subtitle': {
    ja: '募集ポジションを選択すると、スキル・実績・条件の一致度順に学生候補を表示します。',
    vi: 'Chọn vị trí đang tuyển để xem danh sách sinh viên xếp theo mức độ phù hợp, lý do và dự án minh chứng.',
  },
  'candidates.selectListing': {ja: '対象の募集ポジション', vi: 'Vị trí đang tuyển'},
  'candidates.minScore': {ja: '最低スコア', vi: 'Điểm tối thiểu'},
  'candidates.evidencedOnly': {ja: '実績証明ありのみ', vi: 'Chỉ ứng viên có dự án minh chứng'},
  'candidates.viewPortfolio': {ja: 'ポートフォリオを見る', vi: 'Xem Portfolio'},
  'candidates.sendScout': {ja: 'スカウトを送る', vi: 'Gửi lời mời'},
  'candidates.conditionsOnly': {ja: 'インターン条件が合う学生のみ', vi: 'Chỉ ứng viên khớp điều kiện thực tập'},
  'candidates.anyScore': {ja: '指定なし', vi: 'Tất cả'},
  'candidates.clearFilters': {ja: '絞り込みを解除', vi: 'Xóa bộ lọc'},
  'candidates.noOpenListing': {
    ja: '募集中（公開中かつ締切前）のポジションがありません。募集を公開するか締切を更新してください。',
    vi: 'Chưa có vị trí đang tuyển (đã đăng và còn hạn). Hãy đăng tin hoặc cập nhật hạn nộp hồ sơ.',
  },
  'candidates.insufficientGroup': {ja: 'スコア算出に必要なデータが不足している学生', vi: 'Ứng viên chưa đủ dữ liệu tính điểm'},
  'candidates.insufficientGroupDesc': {
    ja: 'これらの学生はスキル・プロジェクトが未登録のため、スコアを表示していません。ポートフォリオを直接確認できます。',
    vi: 'Các sinh viên này chưa khai báo kỹ năng hoặc dự án nên chưa hiển thị điểm. Bạn vẫn có thể xem Portfolio trực tiếp.',
  },
  'candidates.scoutUnavailablePrivate': {
    ja: 'この学生はポートフォリオを非公開にしているため、スカウトは送れません（応募者として閲覧しています）。',
    vi: 'Sinh viên này để Portfolio ở chế độ riêng tư nên không thể gửi Scout (bạn đang xem vì họ đã ứng tuyển).',
  },
  'candidates.noListingSkillsDesc': {
    ja: 'この募集にはスキル要件が設定されていないため、どの学生にも適合度スコアを算出できません（情報不足）。スキル要件を追加すると順位付けされます。',
    vi: 'Tin này chưa đặt yêu cầu kỹ năng nên chưa thể tính điểm cho sinh viên nào. Hãy thêm yêu cầu kỹ năng để xếp hạng ứng viên.',
  },
  'candidates.applied': {ja: '応募：', vi: 'Ứng tuyển:'},
  'candidates.scouted': {ja: 'スカウト：', vi: 'Lời mời:'},
  'dashboard.applyNow': {ja: 'この募集に応募', vi: 'Ứng tuyển ngay'},
  'scouts.defaultMessage': {
    ja: 'プロジェクトを拝見しました。ぜひインターンシップについてお話ししませんか。',
    vi: 'Chúng tôi đã xem dự án của bạn. Bạn có muốn trao đổi thêm về cơ hội thực tập này không?',
  },
  'scouts.reasonPlaceholder': {
    ja: '例：React や GitHub を使ったプロジェクト実績が募集要件と一致しているため',
    vi: 'Ví dụ: Dự án React / GitHub của bạn phù hợp với yêu cầu tuyển dụng',
  },
  'scouts.matchPreview': {ja: 'この募集との一致スキル（共通マッチングによる参考値）', vi: 'Kỹ năng khớp với vị trí này (tham khảo từ Matching chung)'},
  'scouts.duplicateWarning': {
    ja: 'この学生にはこの募集のスカウトを送信済みです。重複して送信できません。',
    vi: 'Bạn đã gửi lời mời cho sinh viên này ở vị trí này. Không thể gửi trùng.',
  },
  'scouts.chatAvailableAfterAccept': {ja: '承諾後にメッセージ可能', vi: 'Nhắn tin sau khi được chấp nhận'},
  'scouts.alreadyAppliedWarning': {
    ja: 'この学生はすでにこの募集に応募しています。応募者管理から選考・連絡を進めてください。',
    vi: 'Sinh viên này đã ứng tuyển vị trí này. Hãy xử lý và liên hệ trong mục Quản lý ứng viên.',
  },
  'scouts.unknownStudent': {ja: '（非公開の学生）', vi: '(Sinh viên không công khai)'},

  // Applications & Scouting
  'applications.title': {ja: '応募履歴・選考進捗', vi: 'Lịch sử ứng tuyển & Tiến độ xét tuyển'},
  'applications.empty': {ja: 'まだ応募はありません。気になる募集に応募しましょう。', vi: 'Chưa có đơn ứng tuyển nào. Hãy khám phá và ứng tuyển bằng Portfolio.'},
  'applications.applyHeading': {ja: 'ポートフォリオで応募する', vi: 'Ứng tuyển bằng Portfolio'},
  'applications.selectProjects': {ja: 'アピールする実績プロジェクトを選択', vi: 'Chọn dự án minh chứng đính kèm'},
  'applications.coverMessage': {ja: '志望動機・自己PRメッセージ *', vi: 'Lời giới thiệu & lý do ứng tuyển *'},
  'applications.coverMessageLabel': {ja: '志望動機・自己PR', vi: 'Lời giới thiệu & lý do ứng tuyển'},
  'applications.submitBtn': {ja: 'ポートフォリオを添えて応募する', vi: 'Nộp đơn ứng tuyển bằng Portfolio'},
  'applications.alreadyApplied': {ja: 'この募集にはすでに応募済みです', vi: 'Bạn đã ứng tuyển vị trí này rồi'},
  'applications.withdraw': {ja: '応募を取り下げる', vi: 'Rút đơn ứng tuyển'},
  'applications.withdrawConfirm': {ja: 'この応募を取り下げますか？取り下げ後は元に戻せません。', vi: 'Bạn chắc chắn muốn rút đơn ứng tuyển này? Thao tác không thể hoàn tác.'},
  'applications.interviewSchedule': {ja: '面接日時', vi: 'Lịch phỏng vấn'},
  'applications.interviewLocation': {ja: '面接場所・URL', vi: 'Địa điểm / Link phỏng vấn'},
  'applications.nextStep': {ja: '次のステップ案内', vi: 'Bước tiếp theo'},
  'applications.companyFeedback': {ja: '企業からのフィードバック', vi: 'Phản hồi từ doanh nghiệp'},
  'applications.updateStatus': {ja: '選考状況を更新', vi: 'Cập nhật trạng thái xét tuyển'},
  'applications.status.submitted': {ja: '応募済み', vi: 'Đã nộp đơn'},
  'applications.status.reviewing': {ja: '書類選考中', vi: 'Đang xét hồ sơ'},
  'applications.status.interview': {ja: '面接', vi: 'Phỏng vấn'},
  'applications.status.interview.scheduling': {ja: '面接日程調整中', vi: 'Đang sắp xếp lịch phỏng vấn'},
  'applications.status.interview.scheduled': {ja: '面接予定', vi: 'Đã có lịch phỏng vấn'},
  'applications.status.interview.done': {ja: '面接済み', vi: 'Đã phỏng vấn'},
  'applications.status.accepted': {ja: '合格', vi: 'Trúng tuyển'},
  'applications.status.rejected': {ja: '見送り', vi: 'Từ chối'},
  'applications.status.withdrawn': {ja: '応募取り下げ', vi: 'Đã rút đơn'},

  'scouts.selectionReason': {ja: '企業があなたを選んだ理由', vi: 'Lý do doanh nghiệp chọn bạn'},
  'scouts.selectionReasonColumn': {ja: '選定理由', vi: 'Lý do lựa chọn'},
  'scouts.selectionReasonInput': {ja: '選定理由（スキル・実績根拠） *', vi: 'Lý do lựa chọn (kỹ năng/dự án nổi bật) *'},
  'scouts.replyNote': {ja: '※ 承諾・辞退は、一度送信すると変更できません。', vi: '※ Sau khi gửi, phản hồi Chấp nhận hoặc Từ chối không thể thay đổi.'},

  // Messaging & Notifications
  'messages.title': {ja: 'メッセージ・連絡履歴', vi: 'Tin nhắn trao đổi trực tiếp'},
  'messages.subtitle': {
    ja: '応募またはスカウトでつながった相手と直接やり取りできます。',
    vi: 'Trao đổi trực tiếp với sinh viên/doanh nghiệp đã kết nối qua đơn ứng tuyển hoặc lời mời.',
  },
  'messages.threads': {ja: '会話スレッド', vi: 'Danh sách hội thoại'},
  'messages.noThreads': {ja: 'まだ会話はありません。応募またはスカウトを行うと会話が開きます。', vi: 'Chưa có cuộc trò chuyện nào. Kết nối sẽ mở khi có đơn ứng tuyển hoặc lời mời.'},
  'messages.inputPlaceholder': {ja: 'メッセージを入力...', vi: 'Nhập tin nhắn...'},
  'messages.send': {ja: '送信', vi: 'Gửi'},
  'messages.readReceipt': {ja: '既読', vi: 'Đã đọc'},
  'messages.unreadBadge': {ja: '未読', vi: 'Chưa đọc'},
  'messages.openChat': {ja: 'メッセージを開く', vi: 'Nhắn tin'},

  'notifications.title': {ja: 'アプリ内通知', vi: 'Thông báo trong ứng dụng'},
  'notifications.markAllRead': {ja: 'すべて既読にする', vi: 'Đánh dấu tất cả đã đọc'},
  'notifications.markRead': {ja: '既読にする', vi: 'Đánh dấu đã đọc'},
  'notifications.empty': {ja: '通知はありません。', vi: 'Chưa có thông báo nào.'},
  'notif.application_received': {ja: '新しい応募が届きました（{internshipTitle}）', vi: 'Có đơn ứng tuyển mới ({internshipTitle})'},
  'notif.application_status_changed': {ja: '選考状況が更新されました（{internshipTitle}）', vi: 'Trạng thái ứng tuyển đã cập nhật ({internshipTitle})'},
  'notif.scout_received': {ja: '{companyName} からスカウトが届きました', vi: 'Bạn nhận được lời mời thực tập từ {companyName}'},
  'notif.message_received': {ja: '{senderName} から新しいメッセージがあります', vi: 'Tin nhắn mới từ {senderName}'},
  'notif.task_received': {ja: '新しい実践課題が届きました（{taskTitle}）', vi: 'Bạn có bài thực hành mới ({taskTitle})'},

  // Errors & Feedback
  'errors.unauthenticated': {ja: 'セッションが切れました。再ログインしてください。', vi: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'},
  'errors.forbidden': {ja: 'この操作を行う権限がありません。', vi: 'Bạn không có quyền thực hiện thao tác này.'},
  'errors.validation': {ja: '入力内容に誤りがあるか、現在の状態ではこの操作を実行できません。', vi: 'Dữ liệu chưa hợp lệ hoặc không thể thực hiện thao tác này ở trạng thái hiện tại.'},
  'errors.not_found': {ja: '対象のデータが見つかりませんでした。', vi: 'Không tìm thấy dữ liệu yêu cầu.'},
  'errors.conflict': {ja: 'すでに登録または応募済みです。', vi: 'Dữ liệu đã tồn tại hoặc bạn đã ứng tuyển vị trí này rồi.'},
  'errors.network': {ja: '通信エラーが発生しました。接続をご確認のうえ再試行してください。', vi: 'Lỗi kết nối mạng. Vui lòng kiểm tra và thử lại.'},
  'errors.unknown': {ja: '保存できませんでした。設定をご確認のうえ再試行してください。', vi: 'Không thể lưu dữ liệu. Vui lòng kiểm tra lại và thử lại.'},
  'errors.noCompanyMembership': {
    ja: 'この企業アカウントは所属企業に紐付いていません。管理者にお問い合わせください。',
    vi: 'Tài khoản doanh nghiệp này chưa được liên kết với doanh nghiệp nào. Vui lòng liên hệ quản trị viên.',
  },
  'errors.logoutFailed': {
    ja: 'サーバー側のログアウトに失敗しましたが、この端末からはログアウトしました。',
    vi: 'Không thể đăng xuất trên máy chủ, nhưng đã đăng xuất khỏi thiết bị này.',
  },

  // Domain rule errors (keys carried in ServiceError.message, see src/lib/domainRules.ts)
  'errors.deadline_passed': {
    ja: '応募締切を過ぎているため、応募できません。',
    vi: 'Đã quá hạn nộp hồ sơ nên không thể ứng tuyển.',
  },
  'errors.not_published': {
    ja: 'この募集は現在公開されていません。',
    vi: 'Tin tuyển dụng này hiện không được công khai.',
  },
  'errors.already_applied': {ja: 'この募集にはすでに応募済みです。', vi: 'Bạn đã ứng tuyển vị trí này rồi.'},
  'errors.scout_student_private': {
    ja: 'この学生はポートフォリオを非公開にしているため、スカウトできません。',
    vi: 'Sinh viên này đặt Portfolio ở chế độ riêng tư nên không thể gửi lời mời.',
  },
  'errors.scout_duplicate': {
    ja: 'この学生にはこの募集で未回答または承諾済みのスカウトがすでにあります。',
    vi: 'Sinh viên này đã có lời mời đang chờ hoặc đã chấp nhận cho vị trí này.',
  },
  'errors.scout_already_applied': {
    ja: 'この学生はすでにこの募集に応募しています。',
    vi: 'Sinh viên này đã ứng tuyển vị trí này rồi.',
  },
  'errors.internship_has_history': {
    ja: '応募・スカウト・課題・評価の履歴がある募集は削除できません。代わりに「募集終了」にしてください。',
    vi: 'Không thể xóa tin đã có đơn ứng tuyển, lời mời, bài tập hoặc đánh giá. Hãy chuyển sang trạng thái "Đã đóng".',
  },
  'errors.connection_required': {
    ja: '応募またはスカウトでつながっている学生にのみ実行できます。',
    vi: 'Chỉ thực hiện được với sinh viên đã kết nối qua đơn ứng tuyển hoặc lời mời.',
  },
  'errors.weekly_hours_range': {
    ja: '週あたりの時間は1〜60の整数で入力し、最小は最大以下にしてください。',
    vi: 'Số giờ/tuần phải là số nguyên từ 1 đến 60, và giờ tối thiểu không lớn hơn giờ tối đa.',
  },
  'errors.gallery_invalid': {
    ja: 'ギャラリー画像は https:// または http:// で始まるURLを最大6件（各2000文字以内）まで登録できます。',
    vi: 'Thư viện ảnh chỉ nhận tối đa 6 URL bắt đầu bằng https:// hoặc http:// (mỗi URL tối đa 2000 ký tự).',
  },
  'errors.required_fields': {ja: '必須項目が入力されていません。', vi: 'Vui lòng nhập đầy đủ các mục bắt buộc.'},
  'errors.field_too_long': {
    ja: '入力内容が長すぎるか、項目数が上限を超えています。',
    vi: 'Nội dung quá dài hoặc vượt quá số mục cho phép.',
  },
  'errors.invalid_option': {
    ja: '選択肢または数値の範囲が正しくありません。',
    vi: 'Giá trị lựa chọn hoặc khoảng số không hợp lệ.',
  },
  'errors.invalid_skill': {ja: '登録できないスキルが含まれています。', vi: 'Có kỹ năng không hợp lệ trong danh sách.'},

  // Common
  'app.saving': {ja: '保存中...', vi: 'Đang lưu...'},
  'app.profileMissing': {
    ja: 'プロフィール情報が見つかりません。プロフィールを作成すると、この画面を利用できます。',
    vi: 'Chưa tìm thấy hồ sơ. Hãy tạo hồ sơ để sử dụng trang này.',
  },
  'app.createProfile': {ja: 'プロフィールを作成', vi: 'Tạo hồ sơ'},
  'common.hoursPerWeek': {ja: '週{min}〜{max}時間', vi: '{min}–{max} giờ/tuần'},
  'common.hoursPerWeekSingle': {ja: '週{n}時間', vi: '{n} giờ/tuần'},
  'common.page.listingDetail': {ja: '募集詳細', vi: 'Chi tiết tin tuyển dụng'},
  'common.page.companyDetail': {ja: '企業詳細', vi: 'Chi tiết doanh nghiệp'},
  'common.page.invitation': {ja: 'スカウト詳細', vi: 'Chi tiết lời mời'},

  // Student company directory
  'nav.sCompanies': {ja: '企業一覧', vi: 'Danh sách doanh nghiệp'},
  'companies.title': {ja: '企業一覧', vi: 'Danh sách doanh nghiệp'},
  'companies.subtitle': {
    ja: '分野・所在地・働く環境から企業を探し、募集中のインターンシップを確認できます。',
    vi: 'Tìm doanh nghiệp theo lĩnh vực, địa điểm, môi trường làm việc và xem các vị trí thực tập đang tuyển.',
  },
  'companies.keyword': {ja: 'キーワード検索（企業名・事業内容）', vi: 'Tìm kiếm (tên, giới thiệu doanh nghiệp)'},
  'companies.resultsCount': {ja: '{count}社', vi: '{count} doanh nghiệp'},
  'companies.empty': {ja: '条件に一致する企業が見つかりませんでした。', vi: 'Không tìm thấy doanh nghiệp phù hợp.'},
  'companies.openListings': {ja: '募集中 {count}件', vi: '{count} vị trí đang tuyển'},
  'companies.noListings': {ja: '現在募集中のインターンシップはありません。', vi: 'Hiện chưa có vị trí thực tập đang tuyển.'},
  'companies.listingsHeading': {ja: '募集中のインターンシップ', vi: 'Vị trí thực tập đang tuyển'},
  'companies.onlyOpen': {ja: '募集中の企業のみ', vi: 'Chỉ doanh nghiệp đang tuyển'},
  'companies.culture': {ja: 'カルチャー・特徴', vi: 'Văn hóa & điểm nổi bật'},
  'companies.viewCompany': {ja: '企業情報を見る', vi: 'Xem doanh nghiệp'},
  'companies.backToList': {ja: '企業一覧に戻る', vi: 'Quay lại danh sách doanh nghiệp'},
  'companies.notFound': {ja: '企業が見つかりません。', vi: 'Không tìm thấy doanh nghiệp.'},

  // Search / listings (deadline, closed listings)
  'search.savedClosed': {ja: '募集終了・締切済みのお気に入り', vi: 'Tin đã lưu đã đóng hoặc hết hạn'},
  'search.savedClosedDesc': {
    ja: 'これらの募集には応募できません。不要ならお気に入りから外してください。',
    vi: 'Không thể ứng tuyển các tin này. Bạn có thể bỏ lưu nếu không cần nữa.',
  },
  'search.removeBookmark': {ja: 'お気に入りから外す', vi: 'Bỏ lưu'},
  'search.openOnlyNote': {
    ja: '公開中で応募締切前の募集のみ表示しています。',
    vi: 'Chỉ hiển thị các tin đang tuyển và còn hạn nộp hồ sơ.',
  },
  'listing.deadlineToday': {ja: '本日締切', vi: 'Hạn chót hôm nay'},
  'listing.deadlineSoon': {ja: '締切まであと{days}日', vi: 'Còn {days} ngày đến hạn'},
  'listing.deadlinePassed': {ja: '締切済み', vi: 'Đã hết hạn'},

  // Applications
  'applications.subtitle': {
    ja: '応募した募集の選考状況、面接予定、企業からの案内を確認できます。',
    vi: 'Theo dõi trạng thái xét tuyển, lịch phỏng vấn và hướng dẫn từ doanh nghiệp.',
  },
  'applications.companySubtitle': {
    ja: '自社の募集に届いた応募を確認し、選考状況を更新します。',
    vi: 'Xem đơn ứng tuyển vào các vị trí của doanh nghiệp và cập nhật trạng thái xét tuyển.',
  },
  'applications.allListings': {ja: 'すべての募集', vi: 'Tất cả vị trí'},
  'applications.allStatuses': {ja: 'すべての状態', vi: 'Tất cả trạng thái'},
  'applications.deadlinePassed': {
    ja: 'この募集は応募締切を過ぎているため、応募できません。',
    vi: 'Vị trí này đã quá hạn nộp hồ sơ nên không thể ứng tuyển.',
  },
  'applications.notOpen': {
    ja: 'この募集は現在公開されていないため、応募できません。',
    vi: 'Vị trí này hiện không mở tuyển nên không thể ứng tuyển.',
  },
  'applications.findOthers': {ja: 'ほかの募集を探す', vi: 'Tìm vị trí khác'},
  'applications.timeline': {ja: '選考の経過', vi: 'Tiến trình xét tuyển'},
  'applications.appliedAt': {ja: '応募日時', vi: 'Thời điểm nộp đơn'},
  'applications.lastUpdated': {ja: '最終更新', vi: 'Cập nhật lần cuối'},
  'applications.currentStatus': {ja: '現在の状態', vi: 'Trạng thái hiện tại'},
  'applications.unavailableListing': {ja: '（閲覧できない募集）', vi: '(Tin tuyển dụng không còn hiển thị)'},
  'applications.projectRemoved': {ja: '（削除されたプロジェクト）', vi: '(Dự án đã bị xóa)'},

  // Matching: eligibility, conditions, actions, reasons
  'matching.partial': {ja: '一部要件が未達', vi: 'Đáp ứng một phần yêu cầu'},
  'matching.cond.not_published': {ja: 'この募集は現在公開されていません', vi: 'Tin tuyển dụng này hiện không mở'},
  'matching.cond.availability_mismatch': {
    ja: '参加開始可能日が対面発表日より後です',
    vi: 'Ngày có thể bắt đầu muộn hơn ngày thuyết trình trực tiếp',
  },
  'matching.action.raise_skill_level': {
    ja: '必要レベルに届いていないスキルを練習して自己評価を上げる',
    vi: 'Luyện tập để nâng mức kỹ năng chưa đạt yêu cầu',
  },
  'matching.reasons': {ja: '評価の理由', vi: 'Lý do đánh giá'},
  'matching.belowMinLevel': {ja: '必要レベルに未達のスキル', vi: 'Kỹ năng chưa đạt mức yêu cầu'},
  'matching.levelGap': {ja: '自己評価 {self} / 必要 {min}', vi: 'Tự đánh giá {self} / Yêu cầu {min}'},
  'matching.reason.insufficient_profile_data': {
    ja: 'プロフィール情報が不足しているため算出できません',
    vi: 'Hồ sơ còn thiếu thông tin nên chưa thể tính',
  },
  'matching.reason.matched_evidenced_skills': {
    ja: '実績で証明されたスキルが{count}件一致',
    vi: '{count} kỹ năng khớp và có minh chứng',
  },
  'matching.reason.matched_declared_skills': {
    ja: '自己申告のみのスキルが{count}件一致',
    vi: '{count} kỹ năng khớp nhưng chỉ tự khai báo',
  },
  'matching.reason.missing_required_skills': {ja: '必須スキルが{count}件不足', vi: 'Thiếu {count} kỹ năng bắt buộc'},
  'matching.reason.missing_preferred_skills': {ja: '歓迎スキルが{count}件不足', vi: 'Thiếu {count} kỹ năng ưu tiên'},
  'matching.reason.conditions_aligned': {ja: '希望条件が募集条件と一致', vi: 'Điều kiện mong muốn khớp với tin tuyển dụng'},
  'matching.reason.unmet_conditions': {ja: '一致しない条件があります', vi: 'Có điều kiện chưa khớp'},
  'matching.reason.below_min_level': {
    ja: '{count}件のスキルが必要レベルに未達',
    vi: '{count} kỹ năng chưa đạt mức yêu cầu',
  },
  'matching.reason.no_skill_requirements': {
    ja: 'スキル要件が未設定のため、スコアは算出しません',
    vi: 'Tin chưa đặt yêu cầu kỹ năng nên không tính điểm',
  },
  'matching.reason.industry_interest_match': {ja: '興味のある分野の募集です', vi: 'Thuộc lĩnh vực bạn quan tâm'},
  'matching.reason.desired_role_match': {ja: '希望職種と一致します', vi: 'Khớp với vị trí bạn mong muốn'},
  'matching.reason.conditions_not_set': {
    ja: '希望条件が未入力のため、条件の一致は確認できていません',
    vi: 'Bạn chưa nhập điều kiện thực tập nên chưa đối chiếu được điều kiện',
  },
  // Company-side wording for reasons that address the student directly.
  'matching.reasonCompany.industry_interest_match': {ja: '学生の興味分野に合う募集です', vi: 'Thuộc lĩnh vực sinh viên quan tâm'},
  'matching.reasonCompany.desired_role_match': {ja: '学生の希望職種と一致します', vi: 'Khớp với vị trí sinh viên mong muốn'},
  'matching.reasonCompany.conditions_not_set': {
    ja: '学生が希望条件を未入力のため、条件の一致は確認できていません',
    vi: 'Sinh viên chưa nhập điều kiện thực tập nên chưa đối chiếu được điều kiện',
  },
  'matching.insufficientCompany.no_profile_skills': {
    ja: 'この学生はスキル・プロジェクトが未登録のため、適合度スコアは算出できません（情報不足）。ポートフォリオを直接確認してください。',
    vi: 'Sinh viên này chưa khai báo kỹ năng hoặc dự án nên chưa đủ dữ liệu tính điểm. Hãy xem Portfolio trực tiếp.',
  },
  'matching.insufficientCompany.no_listing_skills': {
    ja: 'この募集にはスキル要件が設定されていないため、適合度スコアは算出できません（情報不足）。募集管理でスキル要件を追加してください。',
    vi: 'Tin này chưa đặt yêu cầu kỹ năng nên chưa đủ dữ liệu tính điểm. Hãy thêm yêu cầu kỹ năng trong Quản lý tin tuyển dụng.',
  },
  'matching.addListingSkillsCta': {ja: 'スキル要件を追加する', vi: 'Thêm yêu cầu kỹ năng'},

  // Dashboard
  'dashboard.nextActionsEmpty': {
    ja: '現在、優先して対応する項目はありません。',
    vi: 'Hiện chưa có việc cần ưu tiên xử lý.',
  },
  'dashboard.action.pendingScouts': {ja: '未回答のスカウトが{count}件あります', vi: 'Có {count} lời mời chưa phản hồi'},
  'dashboard.action.waitingTasks': {ja: '未提出の実践課題が{count}件あります', vi: 'Có {count} bài thực hành chưa nộp'},
  'dashboard.action.unreadMessages': {ja: '未読メッセージが{count}件あります', vi: 'Có {count} tin nhắn chưa đọc'},
  'dashboard.action.completeItem': {ja: '「{item}」を入力しましょう', vi: 'Hãy bổ sung mục "{item}"'},
  'dashboard.skillChart': {ja: 'スキルの可視化', vi: 'Biểu đồ kỹ năng'},
  'dashboard.otherPositions': {ja: 'ほかのおすすめポジション', vi: 'Vị trí gợi ý khác'},

  // Onboarding
  'onboarding.cStep1Desc': {
    ja: '事業内容・働く環境・カルチャーを登録し、学生に伝えます。',
    vi: 'Giới thiệu lĩnh vực, môi trường làm việc và văn hóa doanh nghiệp.',
  },
  'onboarding.cStep2Desc': {
    ja: '必須・歓迎スキルと条件を明確にした募集を公開します。',
    vi: 'Đăng tin với kỹ năng bắt buộc/ưu tiên và điều kiện rõ ràng.',
  },
  'onboarding.cStep3Desc': {
    ja: '実績根拠のある候補学生を確認し、スカウトを送ります。',
    vi: 'Xem ứng viên có minh chứng và gửi lời mời phù hợp.',
  },
  'onboarding.hint.personal_info': {
    ja: '名前と自己紹介を入力（プロフィール写真は任意）',
    vi: 'Nhập họ tên và giới thiệu bản thân (ảnh đại diện không bắt buộc)',
  },
  'onboarding.hint.education': {ja: '大学・専攻・学年を入力', vi: 'Nhập trường, chuyên ngành và năm học'},
  'onboarding.hint.career_direction': {
    ja: '目標と、希望職種または興味のある分野を入力',
    vi: 'Nhập mục tiêu và vị trí mong muốn hoặc lĩnh vực quan tâm',
  },
  'onboarding.hint.skills': {
    ja: '共通リストからスキルを1件以上選び、自己評価を設定',
    vi: 'Chọn ít nhất 1 kỹ năng từ danh mục và tự đánh giá mức độ',
  },
  'onboarding.hint.internship_conditions': {
    ja: '勤務地・勤務形態・期間・週あたりの参加可能時間を選択',
    vi: 'Chọn địa điểm, hình thức, thời gian thực tập và số giờ mỗi tuần',
  },

  // Profile
  'profile.level1': {ja: '授業で学んだ', vi: 'Đã học trên lớp'},
  'profile.level2': {ja: 'サポートがあれば作れる', vi: 'Làm được khi có hỗ trợ'},
  'profile.level3': {ja: '小さな機能を一人で作れる', vi: 'Tự làm được chức năng nhỏ'},
  'profile.level4': {ja: 'チーム開発で使った', vi: 'Đã dùng trong dự án nhóm'},
  'profile.level5': {ja: '人に教えられる', vi: 'Có thể hướng dẫn người khác'},
  'profile.skillNote': {ja: 'メモ（使った場面など・任意）', vi: 'Ghi chú (bối cảnh sử dụng, tùy chọn)'},
  'profile.templateConfirm': {
    ja: '入力中の専攻・目標・自己紹介・希望条件・スキル一覧がテンプレートの内容で置き換えられます。続行しますか？',
    vi: 'Chuyên ngành, mục tiêu, giới thiệu, điều kiện và danh sách kỹ năng đang nhập sẽ bị thay bằng nội dung mẫu. Bạn có muốn tiếp tục?',
  },
  'profile.templateLanguageNote': {
    ja: '※ テンプレートの文章は現在の表示言語で入力されます。保存前に自分の言葉に書き換えてください。',
    vi: '※ Nội dung mẫu được chèn theo ngôn ngữ hiển thị hiện tại. Hãy sửa lại bằng lời của bạn trước khi lưu.',
  },
  'profile.templatePickLocation': {
    ja: 'テンプレートを反映しました。希望勤務地と参加開始可能日も選択してから保存してください。',
    vi: 'Đã áp dụng mẫu. Hãy chọn thêm địa điểm mong muốn và ngày có thể bắt đầu rồi nhấn Lưu.',
  },
  'profile.requiredMissing': {
    ja: '名前と専攻は必須です。入力してから保存してください。',
    vi: 'Họ tên và chuyên ngành là bắt buộc. Vui lòng nhập trước khi lưu.',
  },
  'profile.weeklyHoursInvalid': {
    ja: '週あたりの参加可能時間は1〜60の整数で入力してください。',
    vi: 'Số giờ có thể tham gia mỗi tuần phải là số nguyên từ 1 đến 60.',
  },
  'profile.completenessHint': {
    ja: '未完了の項目を入力すると、適合度とおすすめの精度が上がります。',
    vi: 'Hoàn thành các mục còn thiếu để tăng độ chính xác của phân tích và gợi ý.',
  },

  // Portfolio, projects, skills chart, gallery
  'portfolio.editAchievement': {ja: '実績を編集', vi: 'Chỉnh sửa thành tích'},
  'portfolio.demoUrl': {ja: 'デモ URL', vi: 'URL demo'},
  'portfolio.gallery': {ja: 'ギャラリー画像 URL（最大6件）', vi: 'URL ảnh thư viện (tối đa 6)'},
  'portfolio.galleryHelp': {
    ja: '画面キャプチャなどの画像URL（https://...）を登録できます。',
    vi: 'Có thể thêm URL ảnh chụp màn hình (https://...).',
  },
  'portfolio.galleryAdd': {ja: '画像URLを追加', vi: 'Thêm URL ảnh'},
  'portfolio.galleryTitle': {ja: 'ギャラリー', vi: 'Thư viện ảnh'},
  'portfolio.imageN': {ja: '画像 {n}', vi: 'Ảnh {n}'},
  'portfolio.imageUnavailable': {ja: '画像を表示できません', vi: 'Không thể hiển thị ảnh'},
  'portfolio.missingFields': {ja: '未入力の項目', vi: 'Mục còn thiếu'},
  'portfolio.missing.links': {ja: 'GitHub またはデモURL', vi: 'GitHub hoặc URL demo'},
  'portfolio.missing.image': {ja: '画像', vi: 'Hình ảnh'},
  'portfolio.missing.skills': {ja: 'スキルの紐づけ', vi: 'Gắn kỹ năng'},
  'portfolio.projectComplete': {ja: '主要な項目はすべて入力済みです', vi: 'Đã nhập đủ các mục chính'},
  'portfolio.addEvidenceFor': {ja: '{skill} をプロジェクトで証明する', vi: 'Thêm minh chứng cho {skill}'},
  'portfolio.practiceMonthsShort': {ja: '{n}ヶ月', vi: '{n} tháng'},
  'portfolio.skillChart': {ja: 'スキルレベル（自己評価）', vi: 'Mức kỹ năng (tự đánh giá)'},
  'portfolio.skillChartDesc': {
    ja: 'バーの長さは自己評価（5段階）です。✓ は実績で証明済み、○ は自己申告のみのスキルです。',
    vi: 'Độ dài thanh là mức tự đánh giá (thang 5). ✓ là có minh chứng, ○ là chỉ tự khai báo.',
  },
  'portfolio.levelOf': {ja: 'レベル {level} / 5', vi: 'Mức {level} / 5'},
  'portfolio.noSkills': {ja: 'スキルはまだ登録されていません。', vi: 'Chưa có kỹ năng nào.'},
  'portfolio.visibilityStatus': {ja: '公開範囲', vi: 'Phạm vi hiển thị'},

  // Messages & notifications
  'messages.emptyThread': {
    ja: 'まだメッセージはありません。最初のメッセージを送りましょう。',
    vi: 'Chưa có tin nhắn nào. Hãy gửi tin nhắn đầu tiên.',
  },
  'messages.unreadCount': {ja: '未読 {count}', vi: '{count} chưa đọc'},
  'notifications.scoutsHeading': {ja: '届いたスカウト', vi: 'Lời mời đã nhận'},
  'notif.application_withdrawn': {
    ja: '{studentName} さんが応募を取り下げました（{internshipTitle}）',
    vi: '{studentName} đã rút đơn ứng tuyển ({internshipTitle})',
  },
  'notif.scout_replied': {
    ja: '{studentName} さんがスカウトに回答しました（{internshipTitle}）',
    vi: '{studentName} đã phản hồi lời mời ({internshipTitle})',
  },
  'projects.deleteLosesEvidence': {
    ja: '削除すると、次のスキルはプロジェクトによる証明がなくなります：{skills}。適合度スコアも再計算されます。',
    vi: 'Nếu xóa, các kỹ năng sau sẽ không còn minh chứng dự án: {skills}. Điểm phù hợp sẽ được tính lại.',
  },
  'companyDash.tile.openListings': {ja: '募集中のポジション', vi: 'Vị trí đang tuyển'},
  'companyDash.tile.inReview': {ja: '選考中の応募', vi: 'Hồ sơ đang xét tuyển'},
  'companyDash.action.completeProfile': {
    ja: '企業プロフィール（分野・紹介文）を入力して、学生に伝わる情報を整えましょう',
    vi: 'Hoàn thiện hồ sơ doanh nghiệp (lĩnh vực, giới thiệu) để sinh viên hiểu rõ về công ty',
  },
  'companyDash.action.publish': {
    ja: '募集中のポジションがありません。募集を公開して候補学生を探しましょう',
    vi: 'Chưa có vị trí đang tuyển. Hãy đăng tin để bắt đầu tìm ứng viên',
  },
  'companyDash.action.newApplications': {ja: '未確認の新しい応募が{count}件あります', vi: 'Có {count} hồ sơ ứng tuyển mới chưa xem'},
  'companyDash.action.interview': {ja: '面接予定：{name} さん（{title}）', vi: 'Lịch phỏng vấn: {name} ({title})'},
  'companyDash.action.acceptedScouts': {
    ja: '承諾されたスカウトが{count}件あります。メッセージで次のステップを伝えましょう',
    vi: '{count} lời mời đã được chấp nhận. Hãy nhắn tin để trao đổi bước tiếp theo',
  },
  'companyDash.action.expired': {
    ja: '締切を過ぎた公開中の募集が{count}件あります。締切を更新するか終了にしてください',
    vi: '{count} tin đang đăng đã quá hạn nộp. Hãy gia hạn hoặc đóng tin',
  },
  'companyDash.action.drafts': {ja: '下書きの募集が{count}件あります', vi: 'Có {count} tin tuyển dụng ở dạng bản nháp'},
  'companyDash.action.findCandidates': {
    ja: '募集要件に合う学生を適合度順に確認し、スカウトを送りましょう',
    vi: 'Xem ứng viên xếp hạng theo mức độ phù hợp và gửi lời mời',
  },
  'notifications.showAll': {ja: 'すべて表示（{count}件）', vi: 'Xem tất cả ({count})'},
  'notifications.showLess': {ja: '最新のみ表示', vi: 'Chỉ hiện mới nhất'},
  'notif.scout_replied.accepted': {
    ja: '{studentName} さんがスカウトを承諾しました（{internshipTitle}）— メッセージを開始できます',
    vi: '{studentName} đã chấp nhận lời mời ({internshipTitle}) — có thể bắt đầu nhắn tin',
  },
  'notif.scout_replied.declined': {
    ja: '{studentName} さんがスカウトを辞退しました（{internshipTitle}）',
    vi: '{studentName} đã từ chối lời mời ({internshipTitle})',
  },

  // Matching breakdown (Task 09 formula, Task 10 ②④⑦, Task 12 ⑧)
  'matching.action.complete_project_details': {
    ja: 'プロジェクトに「自分の貢献」と「成果」を記入して実績として証明する',
    vi: 'Bổ sung "đóng góp cá nhân" và "kết quả" cho dự án để làm minh chứng',
  },
  'matching.insufficient.no_profile_skills': {
    ja: 'スキル・プロジェクト情報が未登録のため、適合度スコアとアドバイスは表示しません。まずプロフィールでスキルを登録してください。',
    vi: 'Bạn chưa khai báo kỹ năng hoặc dự án nên chưa hiển thị điểm và lời khuyên. Hãy thêm kỹ năng vào hồ sơ trước.',
  },
  'matching.insufficient.no_listing_skills': {
    ja: 'この募集にはスキル要件が設定されていないため、適合度スコアは算出できません（情報不足）。条件の一致状況のみ確認できます。',
    vi: 'Tin này chưa đặt yêu cầu kỹ năng nên chưa đủ dữ liệu tính điểm. Bạn chỉ có thể xem mức khớp điều kiện.',
  },
  'matching.addSkillsCta': {ja: 'スキルを登録する', vi: 'Thêm kỹ năng'},
  'matching.skillStatus.evidenced': {ja: '実績あり', vi: 'Có minh chứng'},
  'matching.skillStatus.declared': {ja: '自己申告のみ', vi: 'Chỉ tự khai báo'},
  'matching.skillStatus.missing': {ja: '不足', vi: 'Còn thiếu'},
  'matching.skillBreakdown': {
    ja: 'スキル別の評価（必須 ×2・歓迎 ×1）',
    vi: 'Đánh giá theo từng kỹ năng (bắt buộc ×2, ưu tiên ×1)',
  },
  'matching.colSkill': {ja: 'スキル', vi: 'Kỹ năng'},
  'matching.colImportance': {ja: '区分', vi: 'Loại'},
  'matching.colStatus': {ja: '状態・根拠', vi: 'Trạng thái & minh chứng'},
  'matching.colPoints': {ja: '点数 × 重み', vi: 'Điểm × trọng số'},
  'matching.earnedOf': {ja: '{score}%（{earned}/{total}点）', vi: '{score}% ({earned}/{total} điểm)'},
  'matching.formulaNote': {
    ja: 'プロジェクト実績あり＝1点、自己申告・資格/受賞のみ＝0.5点、不足＝0点。希望条件はスコアに加算せず、別に表示します。',
    vi: 'Có minh chứng dự án = 1, chỉ tự khai báo / chứng chỉ / thành tích = 0,5, còn thiếu = 0. Điều kiện thực tập không cộng vào điểm và được hiển thị riêng.',
  },
  'matching.referenceOnly': {
    ja: '※ スコアは参考値です。スコアだけで応募可否や選考結果が決まることはありません。',
    vi: '※ Điểm chỉ mang tính tham khảo, không tự động quyết định việc ứng tuyển hay kết quả xét tuyển.',
  },
  'matching.unmetRequirements': {ja: '満たしていない必須要件', vi: 'Yêu cầu bắt buộc chưa đáp ứng'},
  'matching.listingSkills': {ja: '募集のスキル要件', vi: 'Yêu cầu kỹ năng của tin'},
  'matching.needsProjectDetails': {ja: '貢献・成果が未入力', vi: 'Thiếu đóng góp/kết quả'},
  'matching.viewAnalysis': {ja: '適合度の詳細', vi: 'Xem phân tích'},
  'matching.noSkillData': {
    ja: 'スキルやプロジェクトが未登録のため、スコアは表示されません。プロフィールにスキルを登録すると、各募集の適合度と不足スキルを確認できます。',
    vi: 'Bạn chưa có kỹ năng hoặc dự án nên chưa hiển thị điểm. Hãy thêm kỹ năng vào hồ sơ để xem mức độ phù hợp và kỹ năng còn thiếu.',
  },
  'matching.notOpenSelected': {
    ja: 'この募集は現在応募を受け付けていません（参考表示）。',
    vi: 'Tin này hiện không nhận hồ sơ (chỉ để tham khảo).',
  },

  // Dashboard (Task 15 ①④⑥)
  'dashboard.recommendedListings': {ja: 'あなたへのおすすめ募集', vi: 'Vị trí thực tập gợi ý cho bạn'},
  'dashboard.recommendedListingsDesc': {
    ja: '公開中・締切前の募集のみ。希望条件を満たす募集を優先し、適合度の高い順に表示します。',
    vi: 'Chỉ gồm tin đang tuyển và còn hạn. Ưu tiên tin khớp điều kiện, sau đó theo điểm phù hợp giảm dần.',
  },
  'dashboard.noRecommendations': {
    ja: '現在おすすめできる募集はありません。',
    vi: 'Hiện chưa có vị trí phù hợp để gợi ý.',
  },
  'dashboard.action.interview': {ja: '面接予定：{title}', vi: 'Lịch phỏng vấn: {title}'},
  'dashboard.forListing': {ja: '「{title}」に向けたアクション', vi: 'Gợi ý cho vị trí "{title}"'},

  // Profile (Task 05)
  'profile.avatarUrl': {ja: 'プロフィール写真 URL（任意）', vi: 'URL ảnh đại diện (tùy chọn)'},
  'company.deadlineRequired': {
    ja: '公開（募集中）にするには、今日以降の応募締切を設定してください。下書きまたは終了にする場合は不要です。',
    vi: 'Để đăng tin (đang tuyển), hãy đặt hạn nộp hồ sơ từ hôm nay trở đi. Không bắt buộc với bản nháp hoặc tin đã đóng.',
  },
  'company.logoUrl': {ja: 'ロゴ画像 URL（任意）', vi: 'URL logo doanh nghiệp (tùy chọn)'},
  'company.address': {ja: '所在地（住所）', vi: 'Địa chỉ'},
  'company.addressPlaceholder': {ja: '例：ハノイ市カウザイ区〇〇通り12番', vi: 'VD: Số 12 phố ..., quận Cầu Giấy, Hà Nội'},
  'company.contactHidden': {
    ja: '連絡先は、面接の案内・採用の連絡を受けた後、またはスカウトを承諾した後に表示されます。',
    vi: 'Thông tin liên hệ được hiển thị sau khi bạn được mời phỏng vấn hoặc trúng tuyển, hoặc sau khi bạn chấp nhận Scout.',
  },
  'company.contactEmailNotProvided': {ja: 'メールアドレスは未登録です。', vi: 'Doanh nghiệp chưa cung cấp email liên hệ.'},
  'company.contactNotProvided': {
    ja: 'この企業は連絡先をまだ登録していません。',
    vi: 'Doanh nghiệp chưa cung cấp thông tin liên hệ.',
  },
  'portfolio.technologies': {ja: '使用技術', vi: 'Công nghệ sử dụng'},
  'portfolio.technologiesPlaceholder': {
    ja: '例：React、Node.js、PostgreSQL（スキル一覧にない技術も自由に記入できます）',
    vi: 'VD: React, Node.js, PostgreSQL (có thể ghi cả công nghệ không có trong danh mục kỹ năng)',
  },
  'company.logoHelp': {
    ja: 'http(s) の画像 URL を入力すると、企業一覧・募集詳細・スカウトに表示されます。空欄の場合は頭文字を表示します。',
    vi: 'Nhập URL ảnh http(s) để hiển thị trong danh sách doanh nghiệp, chi tiết tin tuyển dụng và lời mời. Để trống sẽ hiển thị chữ cái đầu.',
  },
  'profile.avatarHelp': {
    ja: 'https:// で始まる画像URLを入力できます。空欄の場合は頭文字を表示します。',
    vi: 'Nhập URL ảnh bắt đầu bằng https://. Để trống sẽ hiển thị chữ cái đầu của tên.',
  },
  'errors.image_url_invalid': {
    ja: '画像URLは https:// または http:// で始まる2000文字以内で入力してください。',
    vi: 'URL ảnh phải bắt đầu bằng https:// hoặc http:// và tối đa 2000 ký tự.',
  },

  // Projects & portfolio evidence (Task 06 ②④⑤⑦)
  'portfolio.evidenceRuleHelp': {
    ja: '「自分の具体的な貢献」と「成果・学び」の両方を入力すると、このプロジェクトに紐づくスキルが「実績証明あり」になります（第三者による認証ではありません）。',
    vi: 'Khi nhập cả "đóng góp cụ thể" và "kết quả", các kỹ năng gắn với dự án này được tính là "có minh chứng" (không phải xác thực độc lập).',
  },
  'portfolio.notEvidenceYet': {
    ja: '貢献・成果が未入力のため、まだスキルの実績根拠になっていません',
    vi: 'Chưa có đủ đóng góp và kết quả nên chưa là minh chứng kỹ năng',
  },
  'portfolio.isEvidence': {ja: 'スキルの実績根拠になっています', vi: 'Đang là minh chứng cho kỹ năng'},
  'portfolio.completeProject': {ja: 'このプロジェクトを補完', vi: 'Bổ sung dự án này'},
  'portfolio.relatedAchievements': {
    ja: '関連する実績（自己申告として扱われます）',
    vi: 'Thành tích liên quan (được tính là tự khai báo)',
  },
  'portfolio.galleryRemove': {ja: '画像 {n} を削除', vi: 'Xóa ảnh {n}'},

  // Messages (Task 14 ①⑥)
  'messages.readOnly': {
    ja: 'この会話には応募または承諾済みスカウトのつながりがないため、閲覧のみ可能です。',
    vi: 'Cuộc trò chuyện này không có kết nối qua đơn ứng tuyển hoặc lời mời đã chấp nhận nên chỉ có thể xem.',
  },
  'messages.noListing': {ja: '（募集未指定）', vi: '(Chưa gắn vị trí)'},
  'messages.you': {ja: 'あなた', vi: 'Bạn'},

  // Scouts (student side, Task 13 ⑥⑦)
  'scouts.repliedAt': {ja: '回答日時', vi: 'Thời điểm phản hồi'},
  'scouts.chatAfterAccept': {
    ja: 'スカウトを承諾すると、この募集に関する企業とのメッセージ画面に移動します。承諾しても、応募や採用の確定にはなりません。',
    vi: 'Khi chấp nhận lời mời, bạn sẽ được chuyển đến màn hình nhắn tin với doanh nghiệp về vị trí này. Việc chấp nhận không tạo đơn ứng tuyển hay xác nhận trúng tuyển.',
  },

  // Final demo stabilization: interview lifecycle, guidance, validation, match & evidence clarity
  'applications.open': {ja: '応募受付中', vi: 'Đang nhận hồ sơ'},
  'applications.closed': {ja: '受付終了', vi: 'Đã đóng / Hết hạn'},
  'applications.openExplanation': {
    ja: '※ この募集は応募受付中です。適合度スコアや希望条件に注意があっても応募できます。応募後は、企業とのメッセージ画面に移動します。',
    vi: '※ Vị trí này đang nhận hồ sơ. Bạn vẫn có thể ứng tuyển ngay cả khi điểm phù hợp chưa cao hoặc có lưu ý về điều kiện. Sau khi ứng tuyển, bạn sẽ được chuyển đến màn hình nhắn tin với doanh nghiệp.',
  },
  'applications.viewProgress': {ja: '応募進捗を確認', vi: 'Xem tiến độ ứng tuyển'},
  'applications.recordedInterview': {ja: '登録済みの面接日時', vi: 'Thời gian phỏng vấn đã ghi nhận'},
  'applications.companyNote': {ja: '企業からの案内・メモ', vi: 'Ghi chú / hướng dẫn từ doanh nghiệp'},
  'applications.companyNoteHint': {
    ja: '面接の持ち物やオンライン面接の接続方法など、学生に伝えたい案内を記入してください。',
    vi: 'Nhập hướng dẫn bổ sung cho sinh viên (chuẩn bị, cách kết nối, lưu ý...).',
  },
  'applications.interviewDateHint': {
    ja: '「面接」に変更する場合は、今後の日時を入力してください。日程が未定の場合は「書類選考中」のままにしてください。',
    vi: 'Khi chuyển sang "Phỏng vấn", hãy nhập ngày giờ trong tương lai. Nếu chưa chốt lịch, hãy giữ trạng thái "Đang xét hồ sơ".',
  },
  'applications.interviewLocationHint': {
    ja: '会議室などの場所名、または https:// から始まるオンライン面接のURLを入力できます。',
    vi: 'Có thể nhập địa điểm trực tiếp hoặc đường dẫn họp bắt đầu bằng https://.',
  },
  'applications.guidance.submitted': {
    ja: '応募を受け付けました。企業による書類・ポートフォリオ確認をお待ちください。',
    vi: 'Đã gửi hồ sơ. Vui lòng chờ doanh nghiệp xem xét Portfolio.',
  },
  'applications.guidance.reviewing': {
    ja: '企業にて書類・ポートフォリオを確認中です。日程の連絡や次の案内をお待ちください。',
    vi: 'Doanh nghiệp đang xem xét hồ sơ & Portfolio. Vui lòng chờ phản hồi hoặc lịch hẹn.',
  },
  'applications.guidance.interview': {
    ja: '面接が予定されています。日時、場所・URL、企業からの案内を確認して準備してください。',
    vi: 'Đã có lịch phỏng vấn. Hãy kiểm tra thời gian, địa điểm/link và ghi chú từ doanh nghiệp để chuẩn bị.',
  },
  'applications.guidance.interviewUnscheduled': {
    ja: '面接の日程を調整中です。企業からの連絡をお待ちください。',
    vi: 'Đang sắp xếp lịch phỏng vấn. Vui lòng chờ doanh nghiệp thông báo thời gian cụ thể.',
  },
  'applications.guidance.interviewPast': {
    ja: '面接日時を過ぎました。選考結果や次の案内をお待ちください。',
    vi: 'Thời gian phỏng vấn đã qua. Vui lòng chờ kết quả hoặc hướng dẫn tiếp theo từ doanh nghiệp.',
  },
  'applications.guidance.accepted': {
    ja: '合格となりました。企業からの案内やメッセージで今後の手続きを確認してください。',
    vi: 'Chúc mừng bạn đã được chấp nhận! Hãy xem hướng dẫn hoặc tin nhắn từ doanh nghiệp cho bước tiếp theo.',
  },
  'applications.guidance.rejected': {
    ja: '今回の選考は見送りとなりました。フィードバックを確認し、他の募集やポートフォリオ改善に活かしましょう。',
    vi: 'Rất tiếc lần này chưa phù hợp. Hãy xem phản hồi để cải thiện Portfolio và tìm cơ hội khác.',
  },
  'applications.guidance.withdrawn': {
    ja: 'この応募は取り下げられました。',
    vi: 'Đơn ứng tuyển này đã được rút.',
  },
  'matching.fit.aligned': {ja: '条件一致', vi: 'Khớp điều kiện'},
  'matching.fit.warning': {ja: '条件に注意あり', vi: 'Có điều kiện cần lưu ý'},
  'matching.fit.unchecked': {ja: '希望条件未設定', vi: 'Chưa đặt điều kiện'},
  'matching.recommendationOrder': {
    ja: '※ おすすめ順は「希望条件に一致する募集」を優先し、その中で「適合度スコアが高い順」に並べています（条件に注意がある高スコア募集より、条件一致の募集が上位に表示されます）。',
    vi: '※ Thứ tự gợi ý ưu tiên các vị trí khớp điều kiện thực tập trước, sau đó sắp xếp theo điểm phù hợp giảm dần (vị trí khớp điều kiện sẽ xếp trên vị trí điểm cao hơn nhưng có điều kiện chưa khớp).',
  },
  'portfolio.evidenceRuleSummary': {
    ja: '「自分の具体的な貢献」と「成果・学び」を記入したプロジェクトに紐づくスキルは実績あり（1点）、プロフィール登録や資格・受賞のみに紐づくスキルは自己申告・参考（0.5点）として計算されます。',
    vi: 'Kỹ năng gắn với dự án có đủ đóng góp cá nhân và kết quả được tính là có minh chứng (1 điểm); kỹ năng chỉ khai báo ở hồ sơ hoặc gắn chứng chỉ/thành tích được tính là tự khai báo/tham khảo (0,5 điểm).',
  },
  'profile.skillsEvidenceHint': {
    ja: 'ここで登録したスキルは自己申告（0.5点）です。貢献と成果を記入したプロジェクトに紐づけると実績証明あり（1点）になります。資格・受賞タグは参考情報（0.5点）として扱われます。',
    vi: 'Kỹ năng thêm tại đây là tự khai báo (0,5 điểm). Gắn vào dự án có đóng góp & kết quả sẽ được tính là có minh chứng (1 điểm); chứng chỉ/thành tích chỉ là thông tin tham khảo (0,5 điểm).',
  },
  'errors.interview_required': {
    ja: '「面接」に変更する場合は日時を入力してください。日程が未定の場合は「書類選考中」を選択してください。',
    vi: 'Vui lòng nhập ngày giờ khi chuyển sang "Phỏng vấn". Nếu chưa chốt lịch, hãy chọn "Đang xét hồ sơ".',
  },
  'errors.interview_invalid': {
    ja: '有効な日付と時刻を入力してください。',
    vi: 'Vui lòng nhập ngày và giờ hợp lệ.',
  },
  'errors.interview_past': {
    ja: '面接日時には現在より後の日時を指定してください。',
    vi: 'Vui lòng chọn thời gian phỏng vấn trong tương lai.',
  },
  'errors.interview_location_invalid': {
    ja: '面接場所には場所名、または https:// か http:// で始まる有効なURLを入力してください（安全でない形式のURLは登録できません）。',
    vi: 'Địa điểm phỏng vấn chỉ nhận tên địa điểm hoặc đường dẫn http(s):// hợp lệ (không chấp nhận giao thức URL không an toàn).',
  },
  'errors.cover_required': {
    ja: '志望動機・自己PRメッセージを入力してください。',
    vi: 'Vui lòng nhập lời giới thiệu và lý do ứng tuyển.',
  },
  'auth.invalidEmail': {
    ja: '有効なメールアドレスを入力してください。',
    vi: 'Vui lòng nhập địa chỉ email hợp lệ.',
  },
  'auth.passwordTooShort': {
    ja: 'パスワードは4文字以上で入力してください。',
    vi: 'Mật khẩu cần có ít nhất 4 ký tự.',
  },
  // Interview 2 revision, Phase 2 (2026-12-22): MVP修正方針 F1 ③⑤, F2 ①–④⑥, F4 ②③⑤, 実践課題 ①②
  'salary.label': {ja: '給与', vi: 'Mức lương'},
  'salary.type': {ja: '給与形態', vi: 'Hình thức trả lương'},
  'salary.type.undisclosed': {ja: '未公開', vi: 'Chưa công bố'},
  'salary.type.unpaid': {ja: '無給', vi: 'Không lương'},
  'salary.type.hourly': {ja: '時給', vi: 'Theo giờ'},
  'salary.type.daily': {ja: '日給', vi: 'Theo ngày'},
  'salary.type.monthly': {ja: '月給', vi: 'Theo tháng'},
  'salary.type.fixed': {ja: '期間中の総額', vi: 'Trọn gói cả kỳ'},
  'salary.format.hourly': {ja: '時給 {amount}', vi: '{amount}/giờ'},
  'salary.format.daily': {ja: '日給 {amount}', vi: '{amount}/ngày'},
  'salary.format.monthly': {ja: '月給 {amount}', vi: '{amount}/tháng'},
  'salary.format.fixed': {ja: '期間中の総額 {amount}', vi: 'Trọn gói {amount} cho cả kỳ'},
  'salary.desired.hourly': {ja: '時給 {amount}以上', vi: 'Từ {amount}/giờ'},
  'salary.desired.daily': {ja: '日給 {amount}以上', vi: 'Từ {amount}/ngày'},
  'salary.desired.monthly': {ja: '月給 {amount}以上', vi: 'Từ {amount}/tháng'},
  'salary.min': {ja: '金額（下限）', vi: 'Mức tối thiểu'},
  'salary.max': {ja: '金額（上限・任意）', vi: 'Mức tối đa (không bắt buộc)'},
  'salary.currency': {ja: '通貨', vi: 'Đơn vị tiền tệ'},
  'salary.currency.VND': {ja: 'ベトナムドン（VND）', vi: 'Việt Nam đồng (VND)'},
  'salary.currency.JPY': {ja: '日本円（JPY）', vi: 'Yên Nhật (JPY)'},
  'salary.unit': {ja: '給与形態', vi: 'Hình thức'},
  'salary.preview': {ja: '表示イメージ', vi: 'Hiển thị'},
  'company.allowancePlaceholder': {ja: '例：交通費支給（月500,000 VNDまで）、昇給あり', vi: 'VD: Hỗ trợ đi lại (tối đa 500.000 VND/tháng), có xét tăng lương'},
  'profile.desiredSalary': {ja: '希望給与', vi: 'Mức lương mong muốn'},
  'profile.desiredSalaryMin': {ja: '希望額（下限・任意）', vi: 'Mức mong muốn tối thiểu (không bắt buộc)'},
  'profile.desiredSalaryPlaceholder': {ja: '例：4,000,000', vi: 'VD: 4.000.000'},
  'profile.desiredSalaryHint': {ja: '任意項目です。企業には「希望給与」として表示され、募集検索の「希望給与以上」で絞り込めます。マッチ度の計算には使用しません。', vi: 'Không bắt buộc. Doanh nghiệp sẽ thấy mục "Mức lương mong muốn" và bạn có thể lọc tin tuyển theo "Từ mức mong muốn". Không dùng để tính độ phù hợp.'},
  'search.skill': {ja: '専門スキル', vi: 'Kỹ năng chuyên môn'},
  'search.allSkills': {ja: 'すべてのスキル', vi: 'Tất cả kỹ năng'},
  'search.salaryAny': {ja: '指定なし', vi: 'Không giới hạn'},
  'search.salaryPaid': {ja: '有給の募集のみ', vi: 'Chỉ tin có lương'},
  'search.salaryDesired': {ja: '希望給与以上（{amount}）', vi: 'Từ mức mong muốn ({amount})'},
  'search.salaryDesiredUnset': {ja: '希望給与以上（プロフィール未設定）', vi: 'Từ mức mong muốn (chưa thiết lập)'},
  'search.salaryDesiredHint': {ja: 'プロフィールで希望給与を設定すると「希望給与以上」で絞り込めます。', vi: 'Thiết lập mức lương mong muốn trong hồ sơ để lọc "Từ mức mong muốn".'},
  'search.salaryDesiredLink': {ja: 'プロフィールを編集', vi: 'Chỉnh sửa hồ sơ'},
  'search.salaryNote': {ja: '「希望給与以上」では、給与形態と通貨が希望給与と同じで、給与の上限（上限がない場合はその金額）が希望額以上の募集を表示します。', vi: '"Từ mức mong muốn" hiển thị các tin có cùng hình thức trả lương và đơn vị tiền tệ với mức mong muốn, và mức tối đa (hoặc mức lương nếu không có mức tối đa) không thấp hơn mức mong muốn.'},
  'company.internInfoSection': {ja: 'インターン・選考に関する情報', vi: 'Thông tin về thực tập & tuyển chọn'},
  'company.internInfoHelp': {ja: '学生向けの企業ページに表示されます。未入力の項目は「未公開」と表示されます。', vi: 'Hiển thị trên trang doanh nghiệp dành cho sinh viên. Mục để trống sẽ hiển thị "Chưa công bố".'},
  'company.products': {ja: '代表的なプロジェクト・製品', vi: 'Dự án / sản phẩm tiêu biểu'},
  'company.productsPlaceholder': {ja: '例：中小企業向け勤怠管理アプリ（自社開発）、ECサイトの受託開発', vi: 'VD: Ứng dụng chấm công cho doanh nghiệp vừa và nhỏ, phát triển website thương mại điện tử'},
  'company.businessContent': {ja: 'インターンの実際の業務内容', vi: 'Công việc thực tế của thực tập sinh'},
  'company.businessContentPlaceholder': {ja: '例：React での画面開発、テストケースの作成、コードレビューへの対応', vi: 'VD: Phát triển giao diện bằng React, viết test case, chỉnh sửa theo code review'},
  'company.mentorSystem': {ja: 'メンター制度', vi: 'Chế độ mentor'},
  'company.mentorSystemPlaceholder': {ja: '例：現役エンジニアが1名ずつ担当し、週1回の1on1を実施', vi: 'VD: Mỗi thực tập sinh có một kỹ sư hướng dẫn, gặp 1-1 mỗi tuần'},
  'company.selectionSteps': {ja: '選考・面接の流れ（1行に1ステップ）', vi: 'Quy trình tuyển chọn & phỏng vấn (mỗi dòng một bước)'},
  'company.selectionStepsLabel': {ja: '選考・面接の流れ', vi: 'Quy trình tuyển chọn & phỏng vấn'},
  'company.selectionStepsPlaceholder': {ja: '書類選考\n一次面接\n内定', vi: 'Sàng lọc hồ sơ\nPhỏng vấn vòng 1\nThông báo kết quả'},
  'company.selectionStepsHint': {ja: '最大{max}ステップ、各{chars}文字以内で、実施する順に入力してください。', vi: 'Tối đa {max} bước, mỗi bước không quá {chars} ký tự, nhập theo thứ tự thực hiện.'},
  'company.selectionStepsUseTemplate': {ja: 'テンプレートを入力', vi: 'Dùng mẫu'},
  'company.selectionStepsTemplate': {ja: '書類選考（ポートフォリオ確認）\n一次面接（オンライン）\n最終面接\n内定・受け入れ決定', vi: 'Sàng lọc hồ sơ (xem portfolio)\nPhỏng vấn vòng 1 (online)\nPhỏng vấn vòng cuối\nThông báo kết quả & tiếp nhận'},
  'company.selectionStepsPreview': {ja: '表示イメージ', vi: 'Xem trước'},
  'company.contactMethod': {ja: '採用担当者への連絡方法', vi: 'Cách liên hệ bộ phận tuyển dụng'},
  'company.contactMethodPlaceholder': {ja: '例：応募後、本サービスのメッセージ機能でご連絡ください（平日10:00〜18:00）', vi: 'VD: Sau khi ứng tuyển, vui lòng liên hệ qua tin nhắn trên hệ thống (10:00–18:00 ngày thường)'},
  'company.contactMethodHint': {ja: 'すべての学生に公開されます。担当者名・メールアドレスは、選考が面接以降に進んだ学生、またはスカウトを承諾した学生にのみ表示されます。', vi: 'Hiển thị cho mọi sinh viên. Tên và email người phụ trách chỉ hiện với sinh viên đã vào vòng phỏng vấn trở đi hoặc đã chấp nhận lời mời.'},
  'companies.openRolesHeading': {ja: '募集中の職種', vi: 'Vị trí đang tuyển'},
  'companies.matchScore': {ja: '適合度 {score}%', vi: 'Phù hợp {score}%'},
  'companies.notApplied': {ja: '未応募', vi: 'Chưa ứng tuyển'},
  'companies.moreListings': {ja: 'ほか{count}件の募集を見る', vi: 'Xem thêm {count} vị trí khác'},
  'companies.internInfoHeading': {ja: 'インターン・選考について', vi: 'Về thực tập & tuyển chọn'},
  'portfolio.attachments': {ja: '添付資料', vi: 'Tài liệu đính kèm'},
  'portfolio.attachmentsHelp': {ja: '設計書やスライドなどの資料を、共有リンク（http(s)）で最大5件まで登録できます。ファイルのアップロードには対応していません。', vi: 'Thêm tối đa 5 tài liệu (thiết kế, slide…) bằng liên kết chia sẻ http(s). Chưa hỗ trợ tải tệp lên.'},
  'portfolio.attachmentTitlePlaceholder': {ja: '資料名（例：設計書）', vi: 'Tên tài liệu (VD: Tài liệu thiết kế)'},
  'portfolio.attachmentTitleN': {ja: '資料{n}の名前', vi: 'Tên tài liệu {n}'},
  'portfolio.attachmentUrlN': {ja: '資料{n}のURL', vi: 'URL tài liệu {n}'},
  'portfolio.attachmentRemove': {ja: '資料{n}を削除', vi: 'Xóa tài liệu {n}'},
  'portfolio.attachmentAdd': {ja: '資料を追加', vi: 'Thêm tài liệu'},
  'errors.salary_invalid': {ja: '給与の金額は1〜1,000,000,000の整数で入力し、上限は下限以上にしてください。', vi: 'Mức lương phải là số nguyên từ 1 đến 1.000.000.000, và mức tối đa không nhỏ hơn mức tối thiểu.'},
  'errors.salary_min_required': {ja: '給与形態を選んだ場合は、金額（下限）を1〜1,000,000,000の整数で入力してください。', vi: 'Khi chọn hình thức trả lương, vui lòng nhập mức tối thiểu là số nguyên từ 1 đến 1.000.000.000.'},
  'errors.salary_max_invalid': {ja: '金額（上限）は、下限以上かつ1,000,000,000以下の整数で入力してください。', vi: 'Mức tối đa phải là số nguyên không nhỏ hơn mức tối thiểu và không quá 1.000.000.000.'},
  'errors.attachments_invalid': {ja: '添付資料は最大5件です。各資料に名前（100文字以内）とhttp(s)のURLを入力してください。', vi: 'Tối đa 5 tài liệu. Mỗi tài liệu cần có tên (tối đa 100 ký tự) và URL http(s).'},
  'errors.selection_steps_invalid': {ja: '選考の流れは最大8ステップ、各80文字以内で入力してください。', vi: 'Quy trình tuyển chọn tối đa 8 bước, mỗi bước không quá 80 ký tự.'},
  'errors.task_due_past': {ja: '提出期限には、現在より後の日時を指定してください。', vi: 'Vui lòng chọn hạn nộp sau thời điểm hiện tại.'},
  'errors.task_deadline_passed': {ja: '提出期限を過ぎているため、提出できません。', vi: 'Đã quá hạn nộp nên không thể nộp bài.'},
  'errors.submission_required': {ja: '回答または成果物のURLを入力してください。', vi: 'Vui lòng nhập câu trả lời hoặc URL sản phẩm.'},
  'errors.submission_url_invalid': {ja: '成果物のURLは、http:// または https:// で始まる形式で入力してください。', vi: 'URL sản phẩm phải bắt đầu bằng http:// hoặc https://.'},
  'messages.sentProjects': {ja: '応募時に送信したプロジェクト', vi: 'Dự án đã gửi khi ứng tuyển'},
  'messages.selectionStatus': {ja: '選考状況', vi: 'Trạng thái ứng tuyển'},
  'scouts.replyMessage': {ja: '返信メッセージ（任意）', vi: 'Tin nhắn phản hồi (không bắt buộc)'},
  'scouts.replyMessageHint': {ja: '承諾・辞退と一緒に企業へ送信されます。テンプレートを選んでから編集することもできます。', vi: 'Tin nhắn sẽ được gửi đến doanh nghiệp cùng với phản hồi. Bạn có thể chọn mẫu rồi chỉnh sửa.'},
  'scouts.templates': {ja: 'テンプレート', vi: 'Mẫu'},
  'scouts.template.acceptLabel': {ja: '承諾（詳しく話を聞きたい）', vi: 'Chấp nhận (muốn tìm hiểu thêm)'},
  'scouts.template.accept': {ja: 'このたびはスカウトをいただき、誠にありがとうございます。ぜひ詳しくお話を伺いたく、承諾させていただきました。今後の選考の流れについてご教示いただけますと幸いです。どうぞよろしくお願いいたします。', vi: 'Em xin cảm ơn quý công ty đã gửi lời mời. Em rất mong được tìm hiểu thêm nên xin phép chấp nhận lời mời. Mong anh/chị cho em biết các bước tiếp theo của quy trình tuyển chọn. Em xin cảm ơn ạ.'},
  'scouts.template.acceptQuestionLabel': {ja: '承諾（質問がある）', vi: 'Chấp nhận (có câu hỏi)'},
  'scouts.template.acceptQuestion': {ja: 'スカウトをいただき、誠にありがとうございます。募集内容に大変興味を持っております。実際の業務内容や1日の流れについて、詳しくお伺いできますと幸いです。どうぞよろしくお願いいたします。', vi: 'Em cảm ơn quý công ty đã gửi lời mời. Em rất quan tâm đến vị trí này và mong được tìm hiểu thêm về công việc thực tế cũng như lịch làm việc hằng ngày. Em xin cảm ơn ạ.'},
  'scouts.template.declineLabel': {ja: '辞退（条件が合わない）', vi: 'Từ chối (chưa phù hợp)'},
  'scouts.template.decline': {ja: 'このたびはスカウトをいただき、誠にありがとうございます。大変恐縮ではございますが、現在の希望条件と合わないため、今回は辞退させていただきます。またの機会がございましたら、どうぞよろしくお願いいたします。', vi: 'Em xin cảm ơn quý công ty đã gửi lời mời. Rất tiếc hiện tại vị trí này chưa phù hợp với nguyện vọng của em nên em xin phép từ chối lần này. Mong có dịp hợp tác trong tương lai ạ.'},
  'scouts.template.declineTimingLabel': {ja: '辞退（時期が合わない）', vi: 'Từ chối (chưa phù hợp thời gian)'},
  'scouts.template.declineTiming': {ja: 'スカウトをいただき、誠にありがとうございます。あいにく募集の期間に参加することが難しいため、今回は辞退させていただきます。お声がけいただきましたこと、心より感謝申し上げます。', vi: 'Em cảm ơn quý công ty đã gửi lời mời. Rất tiếc em chưa thể tham gia trong thời gian thực tập của vị trí này nên xin phép từ chối lần này. Em chân thành cảm ơn quý công ty đã quan tâm ạ.'},
  'scouts.templateReplaceConfirm': {ja: '入力中の返信メッセージを、選択したテンプレートの内容に置き換えます。よろしいですか？', vi: 'Nội dung phản hồi đang nhập sẽ được thay bằng mẫu đã chọn. Bạn có muốn tiếp tục không?'},
  'scouts.acceptWithDeclineText': {ja: '返信メッセージに辞退用のテンプレートが入力されています。このまま承諾しますか？', vi: 'Tin nhắn phản hồi đang là mẫu từ chối. Bạn vẫn muốn chấp nhận lời mời?'},
  'scouts.declineWithAcceptText': {ja: '返信メッセージに承諾用のテンプレートが入力されています。このまま辞退しますか？', vi: 'Tin nhắn phản hồi đang là mẫu chấp nhận. Bạn vẫn muốn từ chối lời mời?'},
  'scouts.replyDraftRestored': {ja: '前回入力途中の返信を復元しました。', vi: 'Đã khôi phục nội dung phản hồi đang soạn dở.'},
  'scouts.yourReply': {ja: 'あなたの返信', vi: 'Phản hồi của bạn'},
  'scouts.noReplyMessage': {ja: '（返信メッセージなし）', vi: '(Không có tin nhắn kèm theo)'},
  'scouts.studentReply': {ja: '学生からの返信', vi: 'Phản hồi của sinh viên'},
  'tasks.dueAt': {ja: '提出期限', vi: 'Hạn nộp'},
  'tasks.dueAtHint': {ja: '任意。期限を過ぎると、学生は提出できなくなります。', vi: 'Không bắt buộc. Sau thời hạn, sinh viên sẽ không thể nộp bài.'},
  'tasks.noDueAt': {ja: '期限なし', vi: 'Không có hạn'},
  'tasks.evaluationCriteria': {ja: '評価条件', vi: 'Tiêu chí đánh giá'},
  'tasks.evaluationCriteriaPlaceholder': {ja: '例：要件を満たしているか、コードの読みやすさ、説明の分かりやすさ', vi: 'VD: Đáp ứng yêu cầu, code dễ đọc, giải thích rõ ràng'},
  'tasks.closed': {ja: '受付終了', vi: 'Đã hết hạn'},
  'tasks.closedNote': {ja: '提出期限を過ぎたため、この課題の提出は締め切られました。', vi: 'Đã quá hạn nộp nên bài tập này không còn nhận bài.'},
  'tasks.submissionLabel': {ja: '学生の提出内容', vi: 'Bài nộp của sinh viên'},
  'tasks.submissionText': {ja: '回答', vi: 'Câu trả lời'},
  'tasks.submissionTextPlaceholder': {ja: '回答や成果物の説明を入力してください。', vi: 'Nhập câu trả lời hoặc mô tả sản phẩm.'},
  'tasks.submissionUrl': {ja: '成果物のURL', vi: 'URL sản phẩm'},
  'tasks.submissionUrlHint': {ja: 'GitHub、デモ、共有フォルダなどのリンク（http(s)）。回答とURLのどちらか一方は必須です。', vi: 'Liên kết GitHub, demo, thư mục chia sẻ… (http(s)). Cần nhập ít nhất câu trả lời hoặc URL.'},
  'tasks.openDeliverable': {ja: '成果物を開く', vi: 'Mở sản phẩm'},
  'tasks.submittedAt': {ja: '提出日時', vi: 'Thời điểm nộp'},
  'tasks.resource': {ja: '参考資料', vi: 'Tài liệu tham khảo'},
  'tasks.viewApplication': {ja: '応募状況を見る', vi: 'Xem tình trạng ứng tuyển'},
  'tasks.draftRestored': {ja: '前回入力途中の内容を復元しました。', vi: 'Đã khôi phục nội dung đang soạn dở.'},
  'tasks.company.evaluationPrivate': {ja: '自動採点ではありません。評価は自社内でのみ閲覧でき、学生には公開されません。', vi: 'Không phải chấm điểm tự động. Chỉ doanh nghiệp của bạn xem được đánh giá; sinh viên không xem được.'},
};

const dictionary: Record<string, string> = {
  ...VI_DICT,
  'ログイン': 'Đăng nhập',
  'アカウント作成': 'Tạo tài khoản mới',
  '表示名': 'Tên hiển thị',
  '登録する': 'Đăng ký',
  'すでにアカウントをお持ちですか？': 'Đã có tài khoản?',
  'アカウントをお持ちでないですか？': 'Chưa có tài khoản?',
  'ログインに戻る': 'Quay lại đăng nhập',
  '登録が完了しました！': 'Đăng ký thành công!',
  '閉じる': 'Đóng',
  'ログアウト': 'Đăng xuất',
  'ユーザー名': 'Tên đăng nhập',
  'パスワード': 'Mật khẩu',
  'あなたの経験を、未来のチャンスへ。': 'Biến trải nghiệm của bạn thành cơ hội tương lai.',
  '企業からの招待とお知らせ': 'Lời mời và thông báo từ doanh nghiệp',
  '学生アカウントで始めましょう。': 'Bắt đầu với tài khoản sinh viên của bạn.',
  '閲覧用の共通アカウント': 'Tài khoản mock để trải nghiệm',
  'ログインできませんでした。gakusei / 4444 を入力し、ブラウザの保存設定をご確認ください。': 'Không thể đăng nhập. Hãy nhập gakusei / 4444 và kiểm tra cài đặt lưu trữ của trình duyệt.',
  'このブラウザの変更を削除し、サンプルデータに戻します。': 'Xóa các thay đổi trên trình duyệt này và khôi phục dữ liệu mẫu.',
  'プロフィール、プロジェクト、スカウトへの返信、課題の提出内容など、このブラウザで保存した変更を削除し、サンプルデータに戻します。元に戻せません。続行しますか？': 'Thao tác này sẽ xóa các thay đổi đã lưu trên trình duyệt này (hồ sơ, dự án, phản hồi lời mời, bài nộp...) và khôi phục dữ liệu mẫu ban đầu. Không thể hoàn tác. Bạn có muốn tiếp tục?',
  'はい、削除しますか？': 'Bạn có muốn xóa dự án này?',
  '保存されたデモデータを初期状態に戻しますか？': 'Bạn có muốn đặt lại toàn bộ dữ liệu demo về trạng thái ban đầu?',
  '保存できませんでした。ブラウザの保存設定をご確認ください。': 'Không thể lưu dữ liệu. Hãy kiểm tra cài đặt lưu trữ của trình duyệt.',
  '保存データを読み込めませんでした。元のデータは変更していません。初期化するか、保存データを確認してください。': 'Không đọc được dữ liệu đã lưu. Dữ liệu gốc chưa bị thay đổi. Hãy kiểm tra dữ liệu hoặc đặt lại demo.',
  'プロフィール・プロジェクト・実践課題': 'Hồ sơ, dự án và bài thực hành',
  '実績を削除しますか？': 'Bạn có muốn xóa thành tích này?',
  '応募を送信しました。': 'Đã gửi đơn ứng tuyển thành công!',
  '応募を取り下げました。': 'Đã rút đơn ứng tuyển.',
  '選考状況を更新しました。': 'Đã cập nhật trạng thái ứng tuyển.',
  '募集を削除しました。': 'Đã xóa tin tuyển dụng.',
  '企業プロフィールを保存しました。': 'Đã lưu hồ sơ doanh nghiệp.',
  'メッセージを送信しました。': 'Đã gửi tin nhắn.',
  '実績を保存しました。': 'Đã lưu thành tích.',
  '実績を削除しました。': 'Đã xóa thành tích.',
  'この学生のポートフォリオは非公開、または見つかりません。': 'Không tìm thấy hoặc sinh viên này đặt Portfolio ở chế độ riêng tư.',
  '大学・学校名': 'Trường đại học',
  '必須': 'Bắt buộc',
  '歓迎': 'Ưu tiên',
  'なし': 'Không có',
  'タイトル *': 'Tiêu đề *',
  '説明': 'Mô tả chi tiết',
  '一覧へ': 'Xem tất cả',
};

/**
 * Notification titles may have a status-specific variant (e.g. notif.scout_replied.accepted);
 * fall back to the generic key when there is none.
 */
export function notificationTitleKey(titleKey: string, params?: Record<string, string | number>): string {
  const status = params?.status;
  if (status != null) {
    const variant = `${titleKey}.${status}`;
    if (Object.prototype.hasOwnProperty.call(NAMESPACED_LOCALES, variant)) return variant;
  }
  return titleKey;
}

export function translate(raw: string, language: Language, params?: Record<string, string | number>): string {
  let out: string;
  if (Object.prototype.hasOwnProperty.call(NAMESPACED_LOCALES, raw)) {
    out = NAMESPACED_LOCALES[raw][language];
  } else if (language === 'ja') {
    out = raw;
  } else if (dictionary[raw]) {
    out = dictionary[raw];
  } else {
    const year = raw.match(/^(\d+)年$/);
    if (year) {
      out = `Năm ${year[1]}`;
    } else {
      const greeting = raw.match(/^(.+) さん、こんにちは。$/);
      if (greeting) {
        out = `Xin chào, ${greeting[1]}!`;
      } else {
        out = raw;
      }
    }
  }
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      out = out.replaceAll(`{${k}}`, String(v));
    }
  }
  return out;
}
