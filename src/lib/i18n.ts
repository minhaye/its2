import {VI_DICT} from '../generated/legacy-data.js';
import type {Language} from '../types';

const dictionary: Record<string, string> = {
  ...VI_DICT,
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
