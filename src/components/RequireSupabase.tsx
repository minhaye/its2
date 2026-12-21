import type {ReactNode} from 'react';

/** A missing deployment configuration must never silently switch to browser-local data. */
export function RequireSupabase({configured, children}: {configured: boolean; children: ReactNode}) {
  if (configured) return children;
  return (
    <main className="loading-shell" role="alert">
      <h1>サービスに接続できません / Chưa thể kết nối dịch vụ</h1>
      <p>管理者にお問い合わせください。</p>
      <p>Vui lòng liên hệ quản trị viên để kiểm tra cấu hình kết nối.</p>
    </main>
  );
}
