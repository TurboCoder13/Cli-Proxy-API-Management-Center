import { useTranslation } from 'react-i18next';
import type { AnthropicResetGrant } from '@/services/api/claudeResetGrants';
import type { CodexQuotaState } from '@/types';
import { resetGrantKind } from '../providers/claude/resetGrantChoice';
import styles from './ManualResetSummary.module.scss';

interface CommonProps {
  disabled: boolean;
  onUse: (grantId?: string) => void;
}
type Props = CommonProps &
  (
    | {
        provider: 'claude';
        grants: readonly AnthropicResetGrant[];
        loading: boolean;
        error: string;
        pendingGrantId?: string;
        canUse: (id: string) => boolean;
        unavailableReason: (id: string) => string;
        nowMs: number;
      }
    | { provider: 'codex'; quota: CodexQuotaState }
  );

/** Remaining inventory and currently applicable resets are different quantities. */
export function ManualResetSummary(props: Props) {
  const { t } = useTranslation();
  if (props.provider === 'claude' && props.pendingGrantId)
    return (
      <div className={styles.summary}>
        <div className={styles.row}>
          <span className={styles.copy}>{t('claude_reset.unknown')}</span>
          <button
            type="button"
            className={styles.usable}
            disabled={props.disabled}
            aria-haspopup="dialog"
            onClick={() => props.onUse(props.pendingGrantId)}
          >
            {t('claude_reset.retry')}
          </button>
        </div>
      </div>
    );
  const rows: {
    key: string;
    label: string;
    remaining: number | null;
    usable: number | null;
    grantId?: string;
    reason?: string;
  }[] = [];
  if (props.provider === 'claude') {
    const live = props.grants.filter(
      (grant) => grant.resetsLeft > 0 && (!grant.endsAt || Date.parse(grant.endsAt) > props.nowMs)
    );
    const kinds = [...new Set(live.map(resetGrantKind))];
    for (const kind of kinds) {
      const grants = live.filter((grant) => resetGrantKind(grant) === kind);
      const usable = grants.filter((grant) => props.canUse(grant.id));
      rows.push({
        key: kind,
        label: t(`claude_reset.kind_${kind}`),
        remaining: grants.reduce((sum, grant) => sum + grant.resetsLeft, 0),
        usable: usable.reduce((sum, grant) => sum + grant.resetsLeft, 0),
        grantId: usable[0]?.id,
        reason: props.unavailableReason(grants[0].id),
      });
    }
    if (!rows.length)
      rows.push({
        key: 'all',
        label: t('quota_management.manual_resets'),
        remaining: props.loading || props.error ? null : 0,
        usable: 0,
        reason: props.error
          ? t('quota_management.unavailable')
          : props.loading
            ? t('common.loading')
            : t('claude_reset.no_grants'),
      });
  } else {
    rows.push({
      key: 'all',
      label: t('quota_management.manual_resets'),
      remaining: props.quota.rateLimitResetCreditsAvailableCount ?? null,
      usable: props.quota.rateLimitResetCreditsApplicableAvailableCount ?? null,
      reason: props.quota.rateLimitResetCreditsError
        ? t('quota_management.unavailable')
        : props.quota.rateLimitResetCreditsApplicableAvailableCount == null
          ? t('quota_management.not_reported')
          : t('quota_management.resets_unusable'),
    });
  }
  return (
    <div className={styles.summary}>
      {rows.map((row) => (
        <div key={row.key} className={styles.row}>
          <span className={styles.copy}>
            <strong>{row.label}</strong>
            <span>
              {row.remaining === null
                ? row.reason
                : t('quota_management.resets_remaining', { count: row.remaining })}
            </span>
          </span>
          {row.remaining !== null && row.remaining > 0 && (
          <button
            type="button"
            className={styles.usable}
            disabled={props.disabled || !row.usable}
            title={!row.usable ? row.reason : undefined}
            aria-haspopup="dialog"
            onClick={() => props.onUse(row.grantId)}
          >
            {row.usable ? t('quota_management.resets_usable', { count: row.usable }) : row.reason}
          </button>
          )}
        </div>
      ))}
    </div>
  );
}
