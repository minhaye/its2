import {VI_DICT} from '../generated/legacy-data.js';
import type {Language} from '../types';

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
  'プロフィールとプロジェクトをまとめ、企業からの招待や実践課題をひとつの場所で管理しましょう。': 'Xây dựng hồ sơ, giới thiệu dự án và quản lý lời mời từ doanh nghiệp cùng bài thực hành tại một nơi.',
  '企業からの招待とお知らせ': 'Lời mời và thông báo từ doanh nghiệp',
  '学生アカウントで始めましょう。': 'Bắt đầu với tài khoản sinh viên của bạn.',
  '閲覧用の共通アカウント': 'Tài khoản mock để trải nghiệm',
  '誰でもこのアカウントでログインできます。実際の個人情報は入力しないでください。': 'Ai cũng có thể đăng nhập bằng tài khoản này. Không nhập thông tin cá nhân thật.',
  'ログインできませんでした。gakusei / 4444 を入力し、ブラウザの保存設定をご確認ください。': 'Không thể đăng nhập. Hãy nhập gakusei / 4444 và kiểm tra cài đặt lưu trữ của trình duyệt.',
  'このブラウザの変更を削除し、サンプルデータに戻します。': 'Xóa các thay đổi trên trình duyệt này và khôi phục dữ liệu mẫu.',
  'プロフィール、プロジェクト、招待への返信、課題の提出内容など、このブラウザで保存した変更を削除し、サンプルデータに戻します。元に戻せません。続行しますか？': 'Thao tác này sẽ xóa các thay đổi đã lưu trên trình duyệt này (hồ sơ, dự án, phản hồi lời mời, bài nộp...) và khôi phục dữ liệu mẫu ban đầu. Không thể hoàn tác. Bạn có muốn tiếp tục?',
  'はい、削除しますか？': 'Bạn có muốn xóa dự án này?',
  '保存されたデモデータを初期状態に戻しますか？': 'Bạn có muốn đặt lại toàn bộ dữ liệu demo về trạng thái ban đầu?',
  '保存できませんでした。ブラウザの保存設定をご確認ください。': 'Không thể lưu dữ liệu. Hãy kiểm tra cài đặt lưu trữ của trình duyệt.',
  '保存データを読み込めませんでした。元のデータは変更していません。初期化するか、保存データを確認してください。': 'Không đọc được dữ liệu đã lưu. Dữ liệu gốc chưa bị thay đổi. Hãy kiểm tra dữ liệu hoặc đặt lại demo.',
  'このデバイスだけのデモデータです。共有・同期はされません。': 'Dữ liệu demo chỉ ở trình duyệt này, không được chia sẻ hoặc đồng bộ.',
  'プロフィール・プロジェクト・実践課題': 'Hồ sơ, dự án và bài thực hành',
};

export function translate(raw: string, language: Language): string {
  if (language === 'ja') return raw;
  if (dictionary[raw]) return dictionary[raw];
  const year = raw.match(/^(\d+)年$/);
  if (year) return `Năm ${year[1]}`;
  const greeting = raw.match(/^(.+) さん、こんにちは。$/);
  if (greeting) return `Xin chào, ${greeting[1]}!`;
  return raw;
}
