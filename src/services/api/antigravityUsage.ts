import { apiClient } from './client';
import { useAuthStore } from '@/stores/useAuthStore';
import { getStatusFromError } from '@/utils/quota/formatters';
import { isRecord } from '@/utils/helpers';

const PLUGIN_ID = 'antigravity-usage';
const pending = new Map<string, Promise<void>>();

/** Only call from explicit user actions. Reads and automatic loaders stay inert. */
export function captureGeminiSnapshot(filename: string): Promise<void> {
  const revision = apiClient.getConnectionRevision();
  const key = JSON.stringify([revision, filename]);
  const existing = pending.get(key);
  if (existing) return existing;
  if (!useAuthStore.getState().supportsPlugin) {
    return Promise.reject(new Error('Antigravity usage capture is not available on this server'));
  }
  const client = apiClient.captureConnection();
  const request = client
    .pluginExtension<unknown>('POST', PLUGIN_ID, 'capture', { filename })
    .then((result) => {
      if (revision !== apiClient.getConnectionRevision()) throw new Error('Connection changed');
      if (
        !isRecord(result) ||
        result.identity_verified !== true ||
        typeof result.email !== 'string'
      ) {
        throw new Error('The server could not verify this capture’s account identity');
      }
    })
    .finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

/** Discovery is read-only and can never trigger a capture. */
export async function listCaptureAccounts(): Promise<string[]> {
  if (!useAuthStore.getState().supportsPlugin) return [];
  const client = apiClient.captureConnection();
  let result: unknown;
  try {
    result = await client.pluginExtension<unknown>('GET', PLUGIN_ID, 'accounts');
  } catch (error: unknown) {
    if (getStatusFromError(error) === 404) return [];
    throw error;
  }
  if (!isRecord(result) || !Array.isArray(result.accounts))
    throw new Error('Invalid capture accounts');
  return result.accounts.flatMap((account: unknown) =>
    isRecord(account) && typeof account.filename === 'string' ? [account.filename] : []
  );
}
