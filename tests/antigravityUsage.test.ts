import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { apiClient } from '@/services/api/client';
import { captureGeminiSnapshot, listCaptureAccounts } from '@/services/api/antigravityUsage';
import { useAuthStore } from '@/stores/useAuthStore';
import { authFilesApi } from '@/services/api/authFiles';
import {
  GEMINI_SNAPSHOT_CONFIG,
  parseGeminiUsageSnapshot,
} from '@/features/quota/providers/geminiSnapshot/data';

let supportsPlugin = true;
const spies: { mockRestore: () => void }[] = [];
afterEach(() => {
  spies.forEach((spy) => spy.mockRestore());
  spies.length = 0;
  supportsPlugin = true;
});
function configure() {
  apiClient.setConfig({ apiBase: 'http://fixture.test', managementKey: 'fixture' });
  const state = useAuthStore.getState();
  spies.push(
    spyOn(useAuthStore, 'getState').mockImplementation(() => ({ ...state, supportsPlugin }))
  );
  spies.push(spyOn(apiClient, 'captureConnection').mockReturnValue(apiClient));
}
const verified = { identity_verified: true, email: 'account@example.test' };

describe('explicit Antigravity captures', () => {
  test('saved reads never call a capture endpoint and legacy identity stays unverified', async () => {
    configure();
    const extension = spyOn(apiClient, 'pluginExtension');
    spies.push(extension);
    spies.push(spyOn(authFilesApi, 'downloadText').mockResolvedValue('{"usage":{"groups":[]}}'));
    await GEMINI_SNAPSHOT_CONFIG.fetchQuota({ name: 'saved.json' }, (() => '') as never);
    expect(extension).not.toHaveBeenCalled();
    expect(
      parseGeminiUsageSnapshot('{"account_label":"Example Account","usage":{"groups":[]}}').identityVerified
    ).toBeFalse();
  });
  test('deduplicates one account while allowing the other independently', async () => {
    configure();
    const resolves: ((result: unknown) => void)[] = [];
    const extension = spyOn(apiClient, 'pluginExtension').mockImplementation(
      () => new Promise((resolve) => resolves.push(resolve))
    );
    spies.push(extension);
    const first = captureGeminiSnapshot('first.json');
    expect(captureGeminiSnapshot('first.json')).toBe(first);
    const second = captureGeminiSnapshot('second.json');
    expect(extension).toHaveBeenCalledTimes(2);
    expect(extension.mock.calls[0]).toEqual([
      'POST',
      'antigravity-usage',
      'capture',
      { filename: 'first.json' },
    ]);
    resolves.forEach((resolve) => resolve(verified));
    await Promise.all([first, second]);
  });
  test('does not retry after an error and requires another explicit action', async () => {
    configure();
    const extension = spyOn(apiClient, 'pluginExtension').mockRejectedValue(
      new Error('signed out')
    );
    spies.push(extension);
    await expect(captureGeminiSnapshot('first.json')).rejects.toThrow('signed out');
    await Promise.resolve();
    expect(extension).toHaveBeenCalledTimes(1);
    extension.mockResolvedValue(verified);
    await captureGeminiSnapshot('first.json');
    expect(extension).toHaveBeenCalledTimes(2);
  });
  test('rejects an old connection response without a follow-up read', async () => {
    configure();
    let resolve!: (result: unknown) => void;
    spies.push(
      spyOn(apiClient, 'pluginExtension').mockImplementation(
        () =>
          new Promise((res) => {
            resolve = res;
          })
      )
    );
    const read = spyOn(authFilesApi, 'downloadText');
    spies.push(read);
    const capture = captureGeminiSnapshot('first.json');
    apiClient.setConfig({ apiBase: 'http://other.test', managementKey: 'other-fixture' });
    resolve(verified);
    await expect(capture).rejects.toThrow('Connection changed');
    expect(read).not.toHaveBeenCalled();
  });
  test('discovery only uses GET and unsupported servers start no requests', async () => {
    configure();
    const extension = spyOn(apiClient, 'pluginExtension').mockResolvedValue({
      accounts: [{ filename: 'first.json' }],
    });
    spies.push(extension);
    expect(await listCaptureAccounts()).toEqual(['first.json']);
    expect(extension.mock.calls[0]).toEqual(['GET', 'antigravity-usage', 'accounts']);
    supportsPlugin = false;
    expect(await listCaptureAccounts()).toEqual([]);
    await expect(captureGeminiSnapshot('first.json')).rejects.toThrow('not available');
    expect(extension).toHaveBeenCalledTimes(1);
  });
});
