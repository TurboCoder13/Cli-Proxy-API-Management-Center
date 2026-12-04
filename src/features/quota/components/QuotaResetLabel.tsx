import { useTranslation } from 'react-i18next';
import type { ResetDisplay } from '@/utils/quota';
import type { QuotaClassMap } from '../types';

export interface QuotaResetLabelProps {
  display: ResetDisplay;
  classes: QuotaClassMap;
  soon?: boolean;
  context?: 'resets' | 'expires';
}

/** A countdown on the left and its local calendar instant on the right. */
export function QuotaResetLabel({
  display,
  classes,
  soon = false,
  context = 'resets',
}: QuotaResetLabelProps) {
  const { t } = useTranslation();
  return (
    <>
      {display.relative && (
        <span
          className={
            soon
              ? `${classes.quotaResetRelative} ${classes.quotaResetRelativeSoon}`
              : classes.quotaResetRelative
          }
        >
          {t(`quota_management.${context}_relative`, { relative: display.relative })}
        </span>
      )}
      <span className={classes.quotaReset}>{display.absolute}</span>
    </>
  );
}
