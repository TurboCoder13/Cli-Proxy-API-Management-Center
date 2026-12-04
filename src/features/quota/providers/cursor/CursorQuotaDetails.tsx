import { useTranslation } from 'react-i18next';
import type { QuotaBodyProps } from '../../types';
import type { CursorQuotaState } from './types';

export function CursorQuotaDetails({ quota, classes }: QuotaBodyProps<CursorQuotaState>) {
  const { t, i18n } = useTranslation();
  const money = (value: number) =>
    new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'USD' }).format(value);
  return (
    <>
      {quota.windows.map((window) => (
        <p key={window.id} className={classes.quotaMessage}>
          {t(`cursor_quota.${window.id}_description`)}
        </p>
      ))}
      {(quota.includedUsed !== null || quota.includedRemaining !== null) && (
        <div className={classes.quotaMessage}>
          {quota.includedUsed !== null && (
            <div>{t('cursor_quota.included_used', { amount: money(quota.includedUsed) })}</div>
          )}
          {quota.includedRemaining !== null && (
            <div>
              {t('cursor_quota.included_remaining', { amount: money(quota.includedRemaining) })}
            </div>
          )}
          {quota.includedLimit !== null && (
            <div>{t('cursor_quota.included_limit', { amount: money(quota.includedLimit) })}</div>
          )}
        </div>
      )}
      <p>{t('cursor_quota.local_usage')}</p>
      <div className={classes.quotaMessage}>{t('cursor_quota.scope')}</div>
      {quota.summary.map((metric) => (
        <div className={classes.quotaRow} key={metric.key}>
          <div className={classes.quotaRowHeader}>
            <span className={classes.quotaModel}>{t(`cursor_quota.${metric.key}`)}</span>
            <span className={classes.quotaAmount}>
              {metric.value.toLocaleString(i18n.language)}
            </span>
          </div>
        </div>
      ))}
    </>
  );
}
