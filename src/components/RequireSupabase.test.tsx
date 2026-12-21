import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {RequireSupabase} from './RequireSupabase';

describe('Supabase configuration guard', () => {
  it('shows an actionable error without rendering application data when configuration is missing', () => {
    render(<RequireSupabase configured={false}><p>application data</p></RequireSupabase>);
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa thể kết nối dịch vụ');
    expect(screen.queryByText('application data')).not.toBeInTheDocument();
  });

  it('renders the application when configured', () => {
    render(<RequireSupabase configured><p>application data</p></RequireSupabase>);
    expect(screen.getByText('application data')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
