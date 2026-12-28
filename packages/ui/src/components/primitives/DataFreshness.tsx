import React from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Data-source freshness line (spec §34): "Yahoo Finance · Updated 13:45:12".
 * Renders nothing until a timestamp is available — never fabricates one.
 */
export const DataFreshness: React.FC<{
  providerName?: string;
  /** Epoch ms. */
  updatedAtMs?: number;
  delayed?: boolean;
  className?: string;
}> = ({ providerName, updatedAtMs, delayed = false, className }) => {
  const { t, i18n } = useTranslation();
  if (!updatedAtMs || !Number.isFinite(updatedAtMs) || updatedAtMs <= 0) return null;
  const time = new Date(updatedAtMs).toLocaleTimeString(i18n.language, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const source = providerName ? `${providerName} · ` : '';
  return (
    <span className={`text-[11px] tabular-nums text-text-muted ${className ?? ''}`}>
      {source}{t('security.workspace.updated', { time })}
      {delayed ? ` · ${t('security.workspace.delayed')}` : ''}
    </span>
  );
};
