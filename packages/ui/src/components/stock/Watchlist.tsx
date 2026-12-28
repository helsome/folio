import React, { useEffect, useReducer, useRef } from 'react';
import { CirclePlus, X } from 'lucide-react';
import { useAtomValue, useSetAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import {
  watchlistAtom,
  quoteCacheAtomFamily,
  watchlistLatestTimestampAtom,
  watchlistMarketSourceAtom,
  watchlistQuotesAreDemoAtom,
  fetchQuoteAtom,
  addToWatchlistAtom,
  removeFromWatchlistAtom,
  activeSymbolAtom,
  activeViewAtom,
} from '../../atoms';
import { useFinagentClient } from '../../client';
import { Input } from '../primitives/Input';
import { Button } from '../primitives/Button';
import { DataFreshness } from '../primitives/DataFreshness';
import { DemoBadge } from '../primitives/DemoBadge';
import { currencyForSymbol, formatMoney } from '../../lib/money';

const SYMBOL_REGEX = /^[A-Z0-9]{1,6}\.(US|HK|SG|SH|SZ|HAS)$/;
const DASH = '\u2014';

const formatPercent = (value: number): string =>
  `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;

export const Watchlist: React.FC<{ showHeader?: boolean; compact?: boolean }> = ({
  showHeader = true,
  compact = false,
}) => {
  const { t } = useTranslation();
  const client = useFinagentClient();
  const watchlist = useAtomValue(watchlistAtom);
  const addSymbol = useSetAtom(addToWatchlistAtom);
  const removeSymbol = useSetAtom(removeFromWatchlistAtom);
  const setActiveSymbol = useSetAtom(activeSymbolAtom);
  const setActiveView = useSetAtom(activeViewAtom);
  const activeSymbol = useAtomValue(activeSymbolAtom);
  const latestTimestamp = useAtomValue(watchlistLatestTimestampAtom);
  const marketSource = useAtomValue(watchlistMarketSourceAtom);
  const quotesAreDemo = useAtomValue(watchlistQuotesAreDemoAtom);

  const [newSymbol, setNewSymbol] = React.useState('');
  const [error, setError] = React.useState('');

  // Local static-info name cache: symbol -> display name.
  const nameCache = useRef(new Map<string, string>());
  const inflight = useRef(new Set<string>());
  const [, force] = useReducer((x: number) => x + 1, 0);

  const resolveName = (symbol: string): string => {
    const cached = nameCache.current.get(symbol);
    if (cached !== undefined) return cached;
    if (!inflight.current.has(symbol)) {
      inflight.current.add(symbol);
      client.market
        .getStaticInfo(symbol)
        .then((res) => {
          nameCache.current.set(
            symbol,
            res.ok && res.data.name ? res.data.name : symbol
          );
        })
        .catch(() => {
          nameCache.current.set(symbol, symbol);
        })
        .finally(() => {
          inflight.current.delete(symbol);
          force();
        });
    }
    return symbol;
  };

  const handleAddSymbol = () => {
    const symbol = newSymbol.trim().toUpperCase();
    if (!symbol) return;

    if (!SYMBOL_REGEX.test(symbol)) {
      setError('Invalid symbol format. Use: AAPL.US, 0700.HK');
      return;
    }

    if (watchlist.includes(symbol)) {
      setError('Symbol already in watchlist');
      return;
    }

    addSymbol(symbol);
    setNewSymbol('');
    setError('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleAddSymbol();
    }
  };

  return (
    <div className="folio-watchlist flex h-full flex-col">
      <div className="folio-watchlist-header border-b mac-section-divider px-3 py-3">
        {showHeader && (
          <div className="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 px-0.5">
            <span className="text-[11px] font-semibold uppercase text-foreground/42">
              {t('navigation.watchlist')}
            </span>
            <span className="flex min-w-0 items-center gap-2">
              {quotesAreDemo && <DemoBadge />}
              <DataFreshness
                providerName={marketSource.providerName}
                delayed={marketSource.delayed}
                updatedAtMs={
                  latestTimestamp ? latestTimestamp * 1000 : undefined
                }
                className="min-w-0 text-right leading-tight"
              />
            </span>
          </div>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1.5">
          <Input
            value={newSymbol}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setNewSymbol(e.target.value.toUpperCase());
              setError('');
            }}
            onKeyDown={handleKeyDown}
            aria-label={t('navigation.watchlistAddSymbol')}
            placeholder="AAPL.US"
            error={error}
            className="h-8 w-full min-w-0 text-[12px]"
          />
          <Button type="button" size="icon" onClick={handleAddSymbol} aria-label={t('navigation.watchlistAddSymbol')}>
            <CirclePlus className="h-4 w-4" strokeWidth={1.8} />
          </Button>
        </div>
      </div>

      <div className="folio-watchlist-list flex-1 overflow-y-auto p-1.5">
        {watchlist.map((symbol) => (
          <WatchlistRow
            key={symbol}
            symbol={symbol}
            name={resolveName(symbol)}
            compact={compact}
            active={symbol === activeSymbol}
            onSelect={() => {
              setActiveSymbol(symbol);
              setActiveView('overview');
            }}
            onRemove={() => removeSymbol(symbol)}
          />
        ))}
        {watchlist.length === 0 && (
          <div className="py-8 text-center text-[13px] text-foreground/44">
            <p>{t('navigation.watchlistEmpty')}</p>
            <p className="mt-1">{t('navigation.watchlistAddSymbols')}</p>
          </div>
        )}
      </div>
    </div>
  );
};

interface WatchlistRowProps {
  symbol: string;
  name: string;
  compact: boolean;
  active: boolean;
  onSelect: () => void;
  onRemove: () => void;
}

const WatchlistRow: React.FC<WatchlistRowProps> = ({
  symbol,
  name,
  compact,
  active,
  onSelect,
  onRemove,
}) => {
  const { t } = useTranslation();
  const client = useFinagentClient();
  const cache = useAtomValue(quoteCacheAtomFamily(symbol));
  const fetchQuote = useSetAtom(fetchQuoteAtom);

  useEffect(() => {
    fetchQuote({ client, symbol });
    const interval = setInterval(() => fetchQuote({ client, symbol }), 30000);
    return () => clearInterval(interval);
  }, [client, symbol, fetchQuote]);

  const quote = cache.data;
  const loading = !quote && !cache.error;
  const companyName = name.toUpperCase() !== symbol ? name : null;
  const quoteErrorLabel = compact
    ? t('navigation.watchlistQuoteUnavailable')
    : t('security.header.quoteUnavailable', { error: cache.error });
  const changeColor = quote
    ? quote.change >= 0
      ? 'var(--positive)'
      : 'var(--negative)'
    : undefined;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={symbol}
      title={companyName ?? undefined}
      data-testid={`watchlist-row-${symbol}`}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onSelect();
        }
      }}
      className={`folio-watchlist-row group relative flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 transition-colors ${
        active
          ? 'folio-watchlist-row--active bg-[var(--mac-blue-soft)]'
          : 'hover:bg-[var(--mac-sidebar-hover)]'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[12px] font-bold uppercase tracking-tight text-foreground">
            {symbol}
          </span>
          {!compact && companyName && <span className="truncate text-[11px] text-foreground/48">{companyName}</span>}
        </div>
      </div>

      <div className="shrink-0 text-right tabular-nums">
        {loading ? (
          <div className="h-3.5 w-14 animate-pulse rounded bg-foreground/10" />
        ) : quote ? (
          <>
            <div className="text-[12px] font-semibold text-foreground">
              {formatMoney(quote.lastPrice, currencyForSymbol(symbol))}
            </div>
            <div className="text-[11px]" style={{ color: changeColor }}>
              {formatPercent(quote.changePercent)}
            </div>
          </>
        ) : (
          <div
            className="text-[12px] text-foreground/40"
            title={cache.error ? quoteErrorLabel : undefined}
          >
            {DASH}
            {cache.error && (
              <div className={compact ? 'sr-only' : 'text-[10px]'} data-testid={`watchlist-error-${symbol}`}>
                {t('navigation.watchlistQuoteUnavailable')}
              </div>
            )}
          </div>
        )}
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-foreground/38 opacity-0 transition-smooth hover:bg-foreground/8 hover:text-[var(--negative)] group-hover:opacity-100 focus-visible:opacity-100"
        aria-label={t('navigation.watchlistRemoveSymbol', { symbol })}
      >
        <X className="h-3 w-3" strokeWidth={1.8} />
      </button>
    </div>
  );
};
