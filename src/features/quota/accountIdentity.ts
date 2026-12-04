import type { AuthFileItem } from '@/types';
import { getQuotaDisplayName } from '@/utils/quota/identity';
import type { QuotaCardState } from './providers';
import type { GeminiSnapshotQuotaState } from './providers/geminiSnapshot/types';

/** Resolve public identity once for headings, timeline labels, and search. */
export function getQuotaAccountIdentity(
  entry: { type: string; file: AuthFileItem },
  quota?: QuotaCardState
) {
  const snapshot =
    entry.type === 'gemini-usage-snapshot'
      ? (quota as GeminiSnapshotQuotaState | undefined)
      : undefined;
  const email = snapshot?.email || entry.file.email;
  const displayName = snapshot?.accountName || snapshot?.email || getQuotaDisplayName(entry.file);
  return {
    displayName,
    email,
    searchTerms: [displayName, email, entry.file.name, entry.file.label],
  };
}
