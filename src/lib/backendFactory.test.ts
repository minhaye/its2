import {describe, expect, it, vi} from 'vitest';
import {getBackendClient, resetBackendSingletonForTesting} from './backendFactory';

vi.mock('./supabase', () => ({isSupabaseConfigured: false, getSupabaseClient: () => null}));

describe('application backend', () => {
  it('never selects browser-local demo data when Supabase configuration is missing', () => {
    resetBackendSingletonForTesting();
    expect(getBackendClient().mode).toBe('supabase');
  });
});
