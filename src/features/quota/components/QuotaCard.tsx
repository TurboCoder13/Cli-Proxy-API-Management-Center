import { CursorQuotaDetails } from '../providers/cursor/CursorQuotaDetails';
import type { CursorQuotaState } from '../providers/cursor/types';
/**
 * Provider quota card: identity, loading/error state, quota body, and actions.
 * Claude observations remain visible while refreshing or after a failed read.
 */

import { useNow } from '@/hooks/useNow';
import { ManualResetSummary } from './ManualResetSummary';
import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { IconExternalLink, IconRefreshCw } from '@/components/ui/icons';
import type { GeminiSnapshotQuotaState } from '../providers/geminiSnapshot/types';
import type { ClaudeQuotaState, CodexQuotaState, ResolvedTheme } from '@/types';
import { resolveQuotaErrorMessage } from '@/utils/quota';
import { getQuotaAccountIdentity } from '../accountIdentity';
import {
  getAuthFileIcon,
  getThemeSurfaceIconBackground,
  getTypeLabel,
  isThemeSurfaceIconProvider,
} from '@/features/authFiles/constants';
import { bindQuotaClasses } from '../types';
import { QUOTA_ADAPTERS, type QuotaCardState } from '../providers';
import { isQuotaRefreshDisabled, type QuotaFileEntry } from '../logic';
import { QUOTA_USAGE_LINKS } from '../constants';
import { useClaudeResetGrants } from '../providers/claude/ClaudeResetGrants';
import { ClaudeResetGrantDialog } from '../providers/claude/ClaudeResetGrantDialog';
import { ClaudeResetGrantDetails } from '../providers/claude/ClaudeResetGrantDetails';
import { hasClaudeUsageData } from '../providers/claude/data';
import { CodexCreditOverageDialog } from '../providers/codex/CodexCreditOverageDialog';
import { CodexQuotaDetails } from '../providers/codex/CodexQuotaDetails';
import { CodexCreditOverageRow } from '../providers/codex/CodexCreditOverageRow';
import { useCodexCreditOverage } from '../providers/codex/useCodexCreditOverage';
import bodyStyles from './QuotaBody.module.scss';
import styles from './QuotaCard.module.scss';

/** Bind the quota-page styles to the shared rendering contract. */
const quotaClasses = bindQuotaClasses(bodyStyles, 'QuotaBody.module.scss');

export type QuotaCardProps = {
  entry: QuotaFileEntry;
  quota?: QuotaCardState;
  resolvedTheme: ResolvedTheme;
  canRefresh: boolean;
  resetting: boolean;
  /** Initial cascade delay; null disables entrance motion for later mounts. */
  entranceDelayMs?: number | null;
  /** Codex only: credentials in the panel sharing this account user's credit setting. */
  creditOverageSharedCount?: number;
  onRefresh: () => void;
  onReset: () => void;
};

export function QuotaCard(props: QuotaCardProps) {
  const {
    entry,
    quota,
    resolvedTheme,
    canRefresh,
    resetting,
    entranceDelayMs,
    creditOverageSharedCount = 1,
    onRefresh,
    onReset,
  } = props;
  const { t } = useTranslation();
  const adapter = QUOTA_ADAPTERS[entry.type];
  const file = entry.file;
  const retainedClaudeUsage =
    entry.type === 'claude' && hasClaudeUsageData(quota as ClaudeQuotaState | undefined);
  const snapshot =
    entry.type === 'gemini-usage-snapshot'
      ? (quota as GeminiSnapshotQuotaState | undefined)
      : undefined;
  const { displayName, email: accountEmail } = getQuotaAccountIdentity(entry, quota);
  const nowMs = useNow();

  // Capture the entrance delay only at mount, without a render-time ref read.
  const [mountEntranceDelayMs] = useState<number | null>(entranceDelayMs ?? null);
  const entranceStyle =
    mountEntranceDelayMs === null
      ? undefined
      : ({ '--card-delay': `${mountEntranceDelayMs}ms` } as CSSProperties);

  const status = quota?.status ?? 'idle';
  const loading = status === 'loading';
  const claudeReset = useClaudeResetGrants(
    file,
    entry.type === 'claude' && status !== 'idle',
    !canRefresh || loading || resetting,
    quota,
    onRefresh
  );
  const providerType =
    entry.type === 'plugin'
      ? String(
          file.quotaProvider ?? file['quota_provider'] ?? file.provider ?? file.type ?? 'plugin'
        )
      : entry.type;
  const iconSrc = getAuthFileIcon(providerType, resolvedTheme);
  const typeLabel = getTypeLabel(t, providerType);
  const usageLink = QUOTA_USAGE_LINKS[entry.type];
  const usageLinkHint = usageLink
    ? t(
        usageLink.isGuide
          ? 'quota_management.quota_guide_hint'
          : 'quota_management.usage_dashboard_hint',
        { provider: typeLabel }
      )
    : undefined;
  const errorMessage = resolveQuotaErrorMessage(
    t,
    quota?.errorStatus,
    quota?.error || t('common.unknown_error')
  );
  // Reset inventory stays visible; expiry details remain in the disclosure.
  const showClaudeReset = entry.type === 'claude' && status === 'success';
  const claudeAfterPlan = showClaudeReset ? (
    <>
      {claudeReset.message && (
        <div role="status" className={quotaClasses.codexResetCreditsError}>
          {t(`claude_reset.${claudeReset.message}`)}
        </div>
      )}
    </>
  ) : undefined;
  const creditOverage = useCodexCreditOverage(
    file,
    entry.type === 'codex' ? (quota as CodexQuotaState | undefined) : undefined,
    !canRefresh || loading || resetting
  );
  const codexAfterPlan = creditOverage.visible ? (
    <CodexCreditOverageRow
      entry={creditOverage.entry}
      classes={quotaClasses}
      disabled={creditOverage.blocked}
      name={displayName}
      onManage={creditOverage.openDialog}
    />
  ) : undefined;
  const showReset =
    status === 'success' &&
    Boolean(adapter.resetQuota) &&
    quota !== undefined &&
    Boolean(adapter.canResetQuota?.(quota));

  return (
    <article
      className={`${styles.card} ${mountEntranceDelayMs === null ? '' : styles.cardEnter}`}
      style={entranceStyle}
    >
      <header className={styles.head}>
        <span
          className={styles.iconWrap}
          title={typeLabel}
          style={
            isThemeSurfaceIconProvider(providerType)
              ? { background: getThemeSurfaceIconBackground(resolvedTheme) }
              : undefined
          }
        >
          {iconSrc ? (
            <img src={iconSrc} alt="" className={styles.icon} />
          ) : (
            <span className={styles.iconFallback}>{typeLabel.slice(0, 1).toUpperCase()}</span>
          )}
        </span>
        <span className={styles.identity}>
          <span className={styles.fileName} title={displayName}>
            {displayName}
          </span>
          <span className={styles.provider}>
            {typeLabel}
            {accountEmail && accountEmail !== displayName ? ` · ${accountEmail}` : ''}
          </span>
        </span>
        {usageLink && (
          <a
            className={`${styles.actionPill} ${styles.usageLink}`}
            href={usageLink.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={usageLinkHint}
            title={usageLinkHint}
          >
            <IconExternalLink size={13} aria-hidden="true" />
            {t(
              usageLink.isGuide
                ? 'quota_management.quota_guide'
                : 'quota_management.usage_dashboard'
            )}
          </a>
        )}
        <button
          type="button"
          className={styles.refreshIcon}
          onClick={onRefresh}
          disabled={isQuotaRefreshDisabled(canRefresh, loading, resetting || claudeReset.busy)}
          aria-label={t('auth_files.quota_refresh_hint')}
          title={t('auth_files.quota_refresh_hint')}
        >
          <IconRefreshCw size={16} className={loading ? styles.spinning : undefined} />
        </button>
      </header>

      <div className={styles.body}>
        {quota?.error && status === 'success' && (
          <div role="alert" className={styles.errorStrip}>
            {quota.error}
          </div>
        )}
        {status === 'idle' ? (
          <button
            type="button"
            className={styles.idleBody}
            onClick={onRefresh}
            disabled={!canRefresh}
          >
            <IconRefreshCw size={15} aria-hidden="true" className={styles.idleGlyph} />
            <span className={styles.idleHint}>{t(`${adapter.i18nPrefix}.idle`)}</span>
          </button>
        ) : loading && !retainedClaudeUsage ? (
          <div className={styles.skeleton} aria-busy="true">
            <span className={styles.srOnly}>{t(`${adapter.i18nPrefix}.loading`)}</span>
            {[0, 1].map((row) => (
              <div key={row} className={styles.skeletonRow} aria-hidden="true">
                <span className={styles.skeletonLabel} />
                <span className={styles.skeletonTrack} />
              </div>
            ))}
          </div>
        ) : status === 'error' ? (
          <div className={styles.errorStrip} role="alert">
            {t(`${adapter.i18nPrefix}.load_failed`, { message: errorMessage })}
          </div>
        ) : quota && !retainedClaudeUsage ? (
          <adapter.Body quota={quota} classes={quotaClasses} afterPlan={claudeAfterPlan} />
        ) : !retainedClaudeUsage ? (
          <div className={styles.idleHint}>{t(`${adapter.i18nPrefix}.idle`)}</div>
        ) : null}
        {loading && retainedClaudeUsage && (
          <div role="status" aria-busy="true" className={quotaClasses.quotaMessage}>
            {t(`${adapter.i18nPrefix}.loading`)}
          </div>
        )}
        {retainedClaudeUsage && quota && (
          <adapter.Body quota={quota} classes={quotaClasses} afterPlan={claudeAfterPlan} />
        )}
      </div>

      {showClaudeReset && (
        <ManualResetSummary
          provider="claude"
          grants={claudeReset.grants}
          loading={claudeReset.loading}
          error={claudeReset.message}
          nowMs={nowMs}
          pendingGrantId={claudeReset.pendingGrantId}
          canUse={claudeReset.isGrantUsable}
          unavailableReason={claudeReset.unavailableReason}
          disabled={claudeReset.blocked}
          onUse={claudeReset.openDialog}
        />
      )}
      {entry.type === 'codex' && status === 'success' && quota && (
        <ManualResetSummary
          provider="codex"
          quota={quota as CodexQuotaState}
          disabled={!showReset || !canRefresh || loading || resetting}
          onUse={onReset}
        />
      )}
      <details className={styles.details}>
        <summary>{t('quota_management.details')}</summary>
        <div className={styles.sourceFile}>{file.name}</div>
        {entry.type === 'cursor-local' && quota && (
          <CursorQuotaDetails quota={quota as CursorQuotaState} classes={quotaClasses} />
        )}
        {showClaudeReset && (
          <ClaudeResetGrantDetails grants={claudeReset.grants} classes={quotaClasses} />
        )}
        {entry.type === 'codex' && codexAfterPlan}
        {entry.type === 'codex' && quota && (
          <CodexQuotaDetails quota={quota as CodexQuotaState} classes={quotaClasses} />
        )}
        {snapshot && (
          <div>
            {t(
              snapshot.identityVerified
                ? 'quota_management.identity_verified'
                : 'quota_management.identity_unverified'
            )}
          </div>
        )}
      </details>
      {entry.type === 'claude' && (
        <ClaudeResetGrantDialog
          open={claudeReset.open}
          grants={claudeReset.grants}
          selected={claudeReset.selected}
          canRedeemGrant={claudeReset.canRedeemGrant}
          onSelect={claudeReset.selectGrant}
          busy={claudeReset.busy}
          loading={claudeReset.loading}
          pendingGrantId={claudeReset.pendingGrantId}
          message={claudeReset.message}
          name={displayName}
          onConfirm={() => void claudeReset.confirm()}
          onClose={claudeReset.closeDialog}
        />
      )}
      {creditOverage.context && (
        <CodexCreditOverageDialog
          open={creditOverage.open}
          context={creditOverage.context}
          entry={creditOverage.entry}
          operation={creditOverage.operation}
          writeDisabled={creditOverage.writeDisabled}
          contextCurrent={creditOverage.contextCurrent}
          sharedCredentialCount={creditOverageSharedCount}
          selection={creditOverage.selection}
          pendingTarget={creditOverage.pendingTarget}
          feedback={creditOverage.feedback}
          onSelect={creditOverage.selectValue}
          onSave={() => void creditOverage.save()}
          onClose={creditOverage.closeDialog}
        />
      )}
    </article>
  );
}
