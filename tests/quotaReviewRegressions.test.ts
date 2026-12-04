import { beforeAll, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '@/i18n';
import { configuredSnapshotCaptures } from '@/features/quota/snapshotCaptures';
import { filterEntriesBySearch, type QuotaFileEntry } from '@/features/quota/logic';
import { getQuotaAccountIdentity } from '@/features/quota/accountIdentity';
import { quotaRefreshFailureState } from '@/features/quota/refreshState';
import { GEMINI_SNAPSHOT_CONFIG } from '@/features/quota/providers/geminiSnapshot/data';
import { ManualResetSummary } from '@/features/quota/components/ManualResetSummary';
import { QuotaResetLabel } from '@/features/quota/components/QuotaResetLabel';
import { formatInstantShort } from '@/utils/quota';
import { QUOTA_CLASS_KEYS, bindQuotaClasses } from '@/features/quota/types';

beforeAll(async () => {
  await i18n.changeLanguage('en');
});
const entry = (name: string, disabled = false): QuotaFileEntry => ({
  type: 'gemini-usage-snapshot',
  file: { name, disabled },
});
const snapshot = {
  status: 'success' as const,
  groups: [],
  capturedAtMs: 100,
  accountName: 'Example Operator',
  email: 'operator@example.test',
};
const classes = bindQuotaClasses(
  Object.fromEntries(QUOTA_CLASS_KEYS.map((key) => [key, key])),
  'test'
);
test('bulk capture skips disabled, unconfigured, unsupported and stale targets', async () => {
  let reads = 0;
  const listAccounts = async () => {
    reads++;
    return ['enabled.json', 'disabled.json'];
  };
  const entries = [entry('enabled.json'), entry('disabled.json', true), entry('unconfigured.json')];
  const options = { entries, supportsPlugin: true, isCurrent: () => true, listAccounts };
  expect((await configuredSnapshotCaptures(options)).map((item) => item.file.name)).toEqual([
    'enabled.json',
  ]);
  expect(await configuredSnapshotCaptures({ ...options, supportsPlugin: false })).toEqual([]);
  expect(
    await configuredSnapshotCaptures({ ...options, entries: [entry('disabled.json', true)] })
  ).toEqual([]);
  expect(reads).toBe(1);
  let current = true;
  const result = await configuredSnapshotCaptures({
    ...options,
    isCurrent: () => current,
    listAccounts: async () => {
      current = false;
      return ['enabled.json'];
    },
  });
  expect(result).toEqual([]);
});
test('card, timeline and search can resolve snapshot identity absent from the file scanner', () => {
  const item = entry('opaque-hash.json');
  const quotaFor = () => snapshot;
  expect(getQuotaAccountIdentity(item, snapshot).displayName).toBe('Example Operator');
  expect(filterEntriesBySearch([item], 'operator', quotaFor)).toEqual([item]);
  expect(filterEntriesBySearch([item], 'operator@example.test', quotaFor)).toEqual([item]);
  expect(filterEntriesBySearch([item], 'api-key-secret', quotaFor)).toEqual([]);
  expect(
    getQuotaAccountIdentity({
      type: 'codex',
      file: { name: 'opaque.json', label: 'Example Operator', email: 'operator@example.test' },
    }).displayName
  ).toBe('Example Operator');
});
test('both refresh hosts preserve a prior successful snapshot and its timestamp on failure', () => {
  const state = quotaRefreshFailureState(
    GEMINI_SNAPSHOT_CONFIG,
    snapshot,
    'identity mismatch',
    503
  );
  expect(state).toMatchObject({ ...snapshot, error: 'identity mismatch', errorStatus: 503 });
  expect(
    quotaRefreshFailureState(GEMINI_SNAPSHOT_CONFIG, undefined, 'signed out', 503).status
  ).toBe('error');
});
test('unknown and known-zero reset inventory render one status with no duplicate disabled action', () => {
  for (const count of [null, 0]) {
    const html = renderToStaticMarkup(
      createElement(ManualResetSummary, {
        provider: 'codex',
        onUse: () => {},
        disabled: false,
        quota: { status: 'success', windows: [], rateLimitResetCreditsAvailableCount: count },
      })
    );
    expect(html).not.toContain('<button');
    expect(html.match(count === null ? /Not reported/g : /0 remaining/g)).toHaveLength(1);
  }
});
test('reset and expiry labels put the countdown before the calendar instant', () => {
  const html = renderToStaticMarkup(
    createElement(QuotaResetLabel, {
      display: { relative: 'in 5 days', absolute: '10 Dec at 08:38' },
      classes,
      context: 'expires',
    })
  );
  expect(html.indexOf('Expires in 5 days')).toBeLessThan(html.indexOf('10 Dec at 08:38'));
});
test('English preserves approved copy while other languages localize the absolute instant', () => {
  const now = new Date(2026, 11, 4).getTime(),
    at = new Date(2026, 11, 10, 8, 38).getTime();
  expect(formatInstantShort(at, now, 'en')).toBe('10 Dec at 08:38');
  expect(formatInstantShort(at, now, 'zh-CN')).not.toContain(' at ');
  expect(formatInstantShort(at, now, 'zh-CN')).not.toContain('Dec');
  expect(formatInstantShort(at, now, 'ru')).not.toContain(' at ');
});
