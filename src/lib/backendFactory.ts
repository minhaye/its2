import type {BackendClient} from './backend';
import {LocalSandboxBackend} from './localSandbox';
import {isSupabaseConfigured} from './supabase';
import {SupabaseBackend} from './supabaseBackend';

let sharedBackend: BackendClient | null = null;

export function getBackendClient(): BackendClient {
  if (!sharedBackend) {
    sharedBackend = isSupabaseConfigured ? new SupabaseBackend() : new LocalSandboxBackend();
  }
  return sharedBackend;
}

export function resetBackendSingletonForTesting(): void {
  sharedBackend = null;
}
