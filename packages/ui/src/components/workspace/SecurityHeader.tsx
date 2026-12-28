import React, { useEffect, useState } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import type { Quote, StaticInfo, MarketStatus } from '@finagent/core';
import { activeSymbolAtom, navSectionAtom } from '../../atoms';
import { useFinagentClient } from '../../client';
import { currencyForSymbol, formatMoney } from '../../lib/money';
import { Button } from '../primitives/Button';
import { DataFreshness } from '../primitives/DataFreshness';
const DASH = '\u2014';

const formatNumber = (value: number): string => Number.isFinite(value) ? value.toLocaleString() : DASH;
const formatSigned = (value: number): string =>
  !Number.isFinite(value) ? DASH : `${value >= 0 ? '+' : ''}${value.toFixed(2)}`;
const formatPercent = (value: number): string =>
  !Number.isFinite(value) ? DASH : `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;

interface StatCellProps {
  label: string;
  value: string;
}

const StatCell: React.FC<StatCellProps> = ({ label, value }) => (
  <div className="min-w-0">
    <div className="truncate text-[11px] text-text-muted">
      {label}
    </div>
    <div title={value} className="mt-0.5 truncate text-[12px] font-medium tabular-nums">{value}</div>
  </div>
);

export const SecurityHeader: React.FC = () => {
  const { t } = useTranslation();
  const client = useFinagentClient();
  const symbol = useAtomValue(activeSymbolAtom);
  const setNavSection = useSetAtom(navSectionAtom);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [info, setInfo] = useState<StaticInfo | null>(null);
  const [marketStatus, setMarketStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!symbol) {
      setQuote(null);
      setInfo(null);
      setMarketStatus(null);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setQuote(null);
    setInfo(null);
    setMarketStatus(null);

    const marketSuffix = symbol.split('.').pop()?.toUpperCase();

    const load = async () => {
      const quoteRes = await client.market.getQuote(symbol);
      if (cancelled) return;
      if (!quoteRes.ok) {
        setError(quoteRes.error.message);
        setLoading(false);
        return;
      }
      setQuote(quoteRes.data);

      client.market
        .getStaticInfo(symbol)
        .then((res) => {
          if (!cancelled && res.ok) setInfo(res.data);
        })
        .catch(() => {
          /* leave info null -> "—" */
        });

      client.market
        .getMarketStatus()
        .then((res) => {
          if (cancelled || !res.ok) return;
          const match = marketSuffix
            ? res.data.find(
                (s: MarketStatus) => s.market.toUpperCase() === marketSuffix
              )
            : undefined;
          setMarketStatus(match ? match.status : null);
        })
        .catch(() => {
          /* leave market status null -> "—" */
        });

      setLoading(false);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [client, symbol]);

  if (!symbol) return null;

  if (error) {
    return (
      <div className="shrink-0 bg-surface px-5 py-4">
        <div
          className="text-[13px] font-semibold uppercase tracking-wide text-foreground/72"
          data-testid="security-header-symbol"
        >
          {symbol}
        </div>
        <div className="mt-1 text-[12px] text-foreground/54">
          {t('security.header.quoteUnavailable', { error })}
        </div>
      </div>
    );
  }

  if (loading || !quote) {
    return (
      <div className="shrink-0 bg-surface px-5 py-4">
        <div className="flex items-center gap-2">
          <div className="h-4 w-24 animate-pulse rounded bg-foreground/10" />
          <div className="h-4 w-12 animate-pulse rounded bg-foreground/8" />
        </div>
        <div className="mt-2 h-8 w-40 animate-pulse rounded bg-foreground/10" />
      </div>
    );
  }

  const changeColor = quote.change > 0 ? 'var(--positive)' : quote.change < 0 ? 'var(--negative)' : 'inherit';
  const name = info?.name ?? symbol;
  // Quote prices are always in the instrument's own currency: prefer the
  // provider-reported code, fall back to the symbol's routed market.
  const currency = info?.currency ?? currencyForSymbol(symbol);
  const formatPrice = (value: number): string => formatMoney(value, currency);

  const stats: StatCellProps[] = [
    { label: t('security.header.open'), value: formatPrice(quote.open) },
    { label: t('security.header.high'), value: formatPrice(quote.high) },
    { label: t('security.header.low'), value: formatPrice(quote.low) },
    { label: t('security.header.prevClose'), value: formatPrice(quote.prevClose) },
    { label: t('security.header.volume'), value: formatNumber(quote.volume) },
  ];

  return (
    <div className="shrink-0 bg-surface px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <h1 className="shrink-0 text-[16px] font-semibold" data-testid="security-header-symbol">
            {quote.symbol}
          </h1>
          {name !== symbol && <span title={name} className="truncate text-[13px] text-text-muted">{name}</span>}
          {marketStatus && <span className="shrink-0 text-[11px] text-text-muted">{marketStatus}</span>}
        </div>
        <Button size="sm" onClick={() => setNavSection('research')} data-testid="deep-research-button">
          {t('security.header.deepResearch')}
        </Button>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
        <div className="text-[30px] font-semibold leading-tight tracking-tight">
          {formatPrice(quote.lastPrice)}
        </div>
        <div className="text-[13px] font-medium" style={{ color: changeColor }}>
          {formatSigned(quote.change)} ({formatPercent(quote.changePercent)})
        </div>
        <DataFreshness
          providerName={quote.source?.providerName}
          delayed={quote.source?.delayed === true}
          updatedAtMs={quote.timestamp ? quote.timestamp * 1000 : undefined}
        />
      </div>
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(76px,1fr))] gap-2 border-t border-border pt-2">
        {stats.map((stat) => (
          <StatCell key={stat.label} label={stat.label} value={stat.value} />
        ))}
      </div>
    </div>
  );
};
