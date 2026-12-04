import { listCaptureAccounts } from '@/services/api/antigravityUsage';
import type { QuotaFileEntry } from './logic';

/** Discover capture targets only inside an explicit refresh, never a loader. */
export async function configuredSnapshotCaptures({
  entries,
  supportsPlugin,
  isCurrent,
  listAccounts = listCaptureAccounts,
}: {
  entries: readonly QuotaFileEntry[];
  supportsPlugin: boolean;
  isCurrent: () => boolean;
  listAccounts?: () => Promise<string[]>;
}): Promise<QuotaFileEntry[]> {
  const enabled = entries.filter(
    (entry) => entry.type === 'gemini-usage-snapshot' && !entry.file.disabled
  );
  if (!supportsPlugin || !enabled.length || !isCurrent()) return [];
  const configured = new Set(await listAccounts());
  return isCurrent() ? enabled.filter((entry) => configured.has(entry.file.name)) : [];
}
