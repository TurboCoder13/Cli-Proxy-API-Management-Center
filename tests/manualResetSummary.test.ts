import { beforeAll, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '@/i18n';
import { ManualResetSummary } from '@/features/quota/components/ManualResetSummary';
import type { AnthropicResetGrant } from '@/services/api/claudeResetGrants';

beforeAll(async () => {
  await i18n.changeLanguage('en');
});
const grant = (fields: Partial<AnthropicResetGrant>): AnthropicResetGrant => ({
  id: 'weekly',
  label: 'Weekly',
  resetsTotal: 3,
  resetsLeft: 3,
  startsAt: null,
  endsAt: null,
  clears: ['seven_day'],
  paused: false,
  usableNow: true,
  useRequiresLimit: true,
  percentUsed: {},
  resetType: 'weekly',
  ...fields,
});
const onUse = () => {};
test('Claude keeps scope and inventory separate from usable counts and drops expired inventory', () => {
  const html = renderToStaticMarkup(
    createElement(ManualResetSummary, {
      provider: 'claude',
      disabled: false,
      onUse,
      loading: false,
      error: '',
      nowMs: 100,
      grants: [
        grant({}),
        grant({ id: 'paused', paused: true, resetsLeft: 2 }),
        grant({ id: 'old', endsAt: new Date(1).toISOString(), resetsLeft: 3 }),
        grant({ id: 'fable', givesBackWeekly: true, resetsLeft: 1 }),
      ],
      canUse: (id) => id === 'weekly' || id === 'fable',
      unavailableReason: () => 'Paused by provider',
    })
  );
  expect(html).toContain('Weekly reset');
  expect(html).toContain('5 remaining');
  expect(html).toContain('Usable now · 3');
  expect(html).toContain('Fable reset');
  expect(html).toContain('Usable now · 1');
  expect(html).not.toContain('8 remaining');
});
test('Codex reports total and applicable counts separately, with no reset-scope invention', () => {
  const html = renderToStaticMarkup(
    createElement(ManualResetSummary, {
      provider: 'codex',
      disabled: false,
      onUse,
      quota: {
        status: 'success',
        windows: [],
        rateLimitResetCreditsAvailableCount: 3,
        rateLimitResetCreditsApplicableAvailableCount: 1,
      },
    })
  );
  expect(html).toContain('3 remaining');
  expect(html).toContain('Usable now · 1');
  expect(html).not.toContain('Weekly reset');
});
test('known zero, unknown inventory and read failure have different representations', () => {
  const markup = (count: number | null, error = '') =>
    renderToStaticMarkup(
      createElement(ManualResetSummary, {
        provider: 'codex',
        disabled: false,
        onUse,
        quota: {
          status: 'success',
          windows: [],
          rateLimitResetCreditsAvailableCount: count,
          rateLimitResetCreditsError: error,
        },
      })
    );
  expect(markup(0)).toContain('0 remaining');
  expect(markup(null)).toContain('Not reported');
  expect(markup(null, 'failed')).toContain('Unavailable');
  expect(markup(null)).not.toContain('0 remaining');
});
test('an uncertain Claude claim retains its original retry entry even after grant expiry', () => {
  const html = renderToStaticMarkup(
    createElement(ManualResetSummary, {
      provider: 'claude',
      disabled: false,
      onUse,
      grants: [],
      loading: false,
      error: 'unknown',
      nowMs: 100,
      pendingGrantId: 'expired-grant',
      canUse: () => false,
      unavailableReason: () => '',
    })
  );
  expect(html).toContain('Retry the same claim');
  expect(html).not.toContain('Usable now');
});
