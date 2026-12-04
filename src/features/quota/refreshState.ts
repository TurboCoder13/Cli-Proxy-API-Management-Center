import type { QuotaAdapter, QuotaCardState } from './providers';

/** A failed capture/read must not erase the last successfully saved snapshot. */
export function quotaRefreshFailureState(
  adapter: QuotaAdapter,
  previous: QuotaCardState | undefined,
  message: string,
  status?: number
): QuotaCardState {
  if (adapter.type === 'gemini-usage-snapshot' && previous?.status === 'success') {
    return { ...previous, error: message, errorStatus: status };
  }
  return adapter.buildErrorState(message, status);
}
