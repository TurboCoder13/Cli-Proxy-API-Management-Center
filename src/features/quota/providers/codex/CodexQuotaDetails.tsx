import { useTranslation } from 'react-i18next';
import type { CodexQuotaState } from '@/types';
import { useNow } from '@/hooks/useNow';
import { buildResetDisplay, formatInstantShort, parseIsoToMs, resolveResetMs } from '@/utils/quota';
import { formatDateTimeValue } from '@/utils/format';
import { resolveTimeZoneLabel } from '@/utils/time/timezone';
import { QuotaResetLabel } from '../../components/QuotaResetLabel';
import { collectQuotaRowInstants, pickUrgentRowId, resetCreditRowId } from '../../resetSchedule';
import type { QuotaBodyProps } from '../../types';

export function CodexQuotaDetails({ quota, classes }: QuotaBodyProps<CodexQuotaState>) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const locale = i18n.resolvedLanguage;
  const soonestRowId = pickUrgentRowId(collectQuotaRowInstants('codex', quota), now);
  const subscriptionActiveUntil = quota.subscriptionActiveUntil ?? null;
  const creditBalance = quota.creditBalance ?? null;
  const creditsUnlimited = quota.creditsUnlimited === true;
  const rateLimitResetCreditsAvailableCount = quota.rateLimitResetCreditsAvailableCount ?? null;
  const rateLimitResetCredits = quota.rateLimitResetCredits ?? [];
  const rateLimitResetCreditsError = quota.rateLimitResetCreditsError ?? '';
  // Renewal was the one date on this card in a different shape (a full
  // toLocaleString). Reformatted from the instant so it reads like the rest,
  // falling back to the old rendering when the payload isn't parseable.
  const subscriptionMs = resolveResetMs([subscriptionActiveUntil]);
  const expiryDisplay = subscriptionActiveUntil
    ? buildResetDisplay(
        subscriptionMs === null ? formatDateTimeValue(subscriptionActiveUntil) : null,
        subscriptionMs,
        now,
        locale
      )
    : null;
  return (
    <>
      <div className={classes.codexPlan}>
        {expiryDisplay && (
          <span className={classes.codexPlanItem}>
            <QuotaResetLabel display={expiryDisplay} classes={classes} context="expires" />
          </span>
        )}
        {(creditsUnlimited || creditBalance !== null) && (
          <span className={classes.codexPlanItem}>
            <span className={classes.codexPlanLabel}>{t('codex_quota.credit_balance_label')}</span>
            <span className={classes.codexPlanValue}>
              {creditsUnlimited ? t('codex_quota.credit_unlimited') : creditBalance}
            </span>
          </span>
        )}
        {rateLimitResetCreditsAvailableCount !== null && (
          <span className={classes.codexPlanItem}>
            <span className={classes.codexPlanLabel}>{t('codex_quota.reset_credits_label')}</span>
            <span className={classes.codexPlanValue}>
              {rateLimitResetCreditsAvailableCount.toString()}
            </span>
          </span>
        )}
      </div>
      {rateLimitResetCredits.length > 0 ? (
        <div className={classes.codexResetCredits}>
          <div className={classes.codexResetCreditsTitle}>
            {t('codex_quota.reset_credits_expiry_label', { timezone: resolveTimeZoneLabel() })}
          </div>
          {rateLimitResetCredits.map((credit, index) => {
            const expiresAtMs = parseIsoToMs(credit.expiresAt);
            const expiresDisplay = buildResetDisplay(
              expiresAtMs === null ? credit.expiresAt : formatInstantShort(expiresAtMs),
              expiresAtMs,
              now,
              locale
            );
            // One expression for both the key and the highlight — two copies
            // that drift would emphasize the wrong row.
            const rowId = resetCreditRowId(credit, index);
            const soon = rowId === soonestRowId;
            return (
              <div
                key={rowId}
                className={
                  soon
                    ? `${classes.codexResetCreditRow} ${classes.codexResetCreditRowSoon}`
                    : classes.codexResetCreditRow
                }
                title={soon ? t('quota_management.soonest_row_hint') : undefined}
              >
                <span className={classes.codexResetCreditLabel}>
                  {t('codex_quota.reset_credit_number', { index: index + 1 })}
                </span>
                <span className={classes.codexResetCreditTime}>
                  {expiresDisplay && (
                    <QuotaResetLabel
                      display={expiresDisplay}
                      classes={classes}
                      soon={soon}
                      context="expires"
                    />
                  )}
                </span>
              </div>
            );
          })}
        </div>
      ) : rateLimitResetCreditsError ? (
        <div className={classes.codexResetCreditsError}>
          {t('codex_quota.reset_credits_expiry_failed', {
            message: rateLimitResetCreditsError,
          })}
        </div>
      ) : null}
    </>
  );
}
