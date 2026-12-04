import { useNow } from '@/hooks/useNow';
import { buildResetDisplay } from '@/utils/quota';
import { QuotaResetLabel } from '../../components/QuotaResetLabel';
import { useTranslation } from 'react-i18next';
import { QuotaMeter } from '../../components/QuotaMeter';
import type { QuotaBodyProps } from '../../types';
import type { CursorQuotaState } from './types';

export function CursorQuotaBody({ quota, classes }: QuotaBodyProps<CursorQuotaState>) {
  const { t, i18n } = useTranslation();
  const money = (value: number) =>
    new Intl.NumberFormat(i18n.language, {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  const nowMs = useNow();
  return (
    <>
      <div className={classes.codexPlan}>
        <span className={classes.codexPlanLabel}>{t('cursor_quota.plan')}</span>
        <span className={classes.codexPlanValue}>{quota.plan ?? t('cursor_quota.unknown')}</span>
        {quota.monthlyPrice !== null && (
          <span>{t('cursor_quota.per_month', { price: money(quota.monthlyPrice) })}</span>
        )}
      </div>
      {quota.windows.length === 0 && (
        <div className={classes.quotaMessage}>{t('cursor_quota.unavailable')}</div>
      )}
      {quota.windows.map((window, index) => {
        const reset = buildResetDisplay(
          null,
          window.resetAtMs ?? quota.resetAtMs,
          nowMs,
          i18n.resolvedLanguage
        );
        return (
          <div className={classes.quotaRow} key={window.id}>
            <div className={classes.quotaRowHeader}>
              <span className={classes.quotaModel}>{t(`cursor_quota.${window.id}`)}</span>
              <div className={classes.quotaMeta}>
                <span className={classes.quotaPercent}>
                  {t('cursor_quota.percent_remaining', {
                    percent: Math.floor(100 - window.usedPercent + 1e-9),
                  })}
                </span>
                {reset && <QuotaResetLabel display={reset} classes={classes} />}
              </div>
            </div>
            <QuotaMeter percent={100 - window.usedPercent} classes={classes} index={index} />
          </div>
        );
      })}
      <div className={classes.quotaRow}>
        <div className={classes.quotaRowHeader}>
          <span className={classes.quotaModel}>{t('cursor_quota.on_demand')}</span>
          <span>
            {t(
              quota.onDemandEnabled === null
                ? 'cursor_quota.unknown'
                : quota.onDemandEnabled
                  ? 'cursor_quota.enabled'
                  : 'cursor_quota.disabled'
            )}
          </span>
        </div>
        {quota.onDemandEnabled === true && quota.onDemandLimit !== null && (
          <div className={classes.quotaMessage}>
            {t('cursor_quota.monthly_limit', { amount: money(quota.onDemandLimit) })}
          </div>
        )}
      </div>
    </>
  );
}
