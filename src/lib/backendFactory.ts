import type {BackendClient} from './backend';
import {SupabaseBackend} from './supabaseBackend';

let sharedBackend: BackendClient | null = null;

export function getBackendClient(): BackendClient {
  if (!sharedBackend) {
    sharedBackend = new SupabaseBackend();
  }
  return sharedBackend;
}

export function resetBackendSingletonForTesting(): void {
  sharedBackend = null;
}
