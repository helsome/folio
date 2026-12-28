import React, { useEffect, useState } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import type { Holding, Kline } from '@finagent/core'
import { formatCurrency, formatDateTime, formatPercent, formatPercentRatio } from '@finagent/i18n'
import type { PortfolioView } from '../../atoms/portfolioAtoms'
import { fetchQuoteAtom, quoteCacheAtomFamily } from '../../atoms/quoteAtoms'
import { useFinagentClient } from '../../client'
import { currencyForSymbol } from '../../lib/money'
import { DemoBadge } from '../primitives/DemoBadge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { SectionState } from './TodaySection'

const ROW_LIMIT = 4
const TREND_LIMIT = 30
const DASH = '—'

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function changeTone(value: number | undefined): string {
  if (!isFiniteNumber(value)) return 'folio-overview-muted'
  if (value > 0) return 'text-positive'
  if (value < 0) return 'text-negative'
  return ''
}

interface TodayPerformanceProps {
  portfolio: PortfolioView | null
  portfolioIsDemo: boolean
  portfolioLoading: boolean
  holdingsUnavailable: boolean
  watchlist: string[]
  onOpenSymbol: (symbol: string) => void
  onOpenPortfolio: () => void
  onOpenWatchlist: () => void
}

export const TodayPerformance: React.FC<TodayPerformanceProps> = ({
  portfolio,
  portfolioIsDemo,
  portfolioLoading,
  holdingsUnavailable,
  watchlist,
  onOpenSymbol,
  onOpenPortfolio,
  onOpenWatchlist,
}) => {
  const { t } = useTranslation()
  const [tab, setTab] = useState<string | null>(null)
  const holdings = (portfolio?.holdings ?? [])
    .map((holding) => ({ holding, weight: holdingWeight(holding, portfolio) }))
    .sort((left, right) => {
      if (right.weight === undefined) return left.weight === undefined ? 0 : -1
      if (left.weight === undefined) return 1
      return right.weight - left.weight
    })
  const activeTab = tab ?? (portfolioLoading || holdings.length > 0 ? 'holdings' : 'watchlist')
  const showHoldings = activeTab === 'holdings'

  return (
    <section className="folio-overview-section" aria-labelledby="today-performance-heading" data-testid="today-watchlist-activity">
      <Tabs value={activeTab} onValueChange={setTab}>
        <header className="folio-overview-section-heading">
          <div className="folio-overview-heading-with-meta">
            <h2 id="today-performance-heading">{t(showHoldings ? 'today.holdingsPerformance' : 'navigation.watchlist')}</h2>
            {showHoldings && portfolioIsDemo && <DemoBadge />}
          </div>
          {showHoldings && isFiniteNumber(portfolio?.cash) && (
            <span className="folio-overview-meta">
              {t('portfolio.cash')} <span className="folio-overview-cash">{formatCurrency(portfolio?.cash, portfolio?.baseCurrency)}</span>
            </span>
          )}
        </header>
        <div className="folio-overview-performance-controls">
          <TabsList aria-labelledby="today-performance-heading" className="folio-overview-tabs">
            <TabsTrigger value="holdings">{t('portfolio.holdings')}</TabsTrigger>
            <TabsTrigger value="watchlist">{t('navigation.watchlist')}</TabsTrigger>
          </TabsList>
          <button type="button" className="folio-overview-link" onClick={showHoldings ? onOpenPortfolio : onOpenWatchlist}>
            {t(showHoldings ? 'navigation.portfolio' : 'today.openWatchlist')}
          </button>
        </div>
        <TabsContent value="holdings" className="mt-0" forceMount hidden={!showHoldings}>
          {showHoldings && (holdings.length > 0 ? (
            <table className="folio-overview-table">
              <PerformanceHeader showWeight showTrend={!portfolioIsDemo} />
              <tbody>
                {holdings.slice(0, ROW_LIMIT).map(({ holding, weight }, index) => (
                  <PerformanceRow
                    key={`${holding.symbol}-${index}`}
                    symbol={holding.symbol}
                    holding={holding}
                    weight={weight}
                    portfolio={portfolio}
                    sampleHolding={portfolioIsDemo}
                    onOpen={onOpenSymbol}
                  />
                ))}
              </tbody>
            </table>
          ) : (
            <SectionState
              kind={portfolioLoading ? 'loading' : holdingsUnavailable ? 'error' : 'empty'}
              message={t(holdingsUnavailable ? 'portfolio.failureDetail.partial' : 'portfolio.noHoldingsToDisplay')}
            />
          ))}
        </TabsContent>
        <TabsContent value="watchlist" className="mt-0" forceMount hidden={showHoldings}>
          {!showHoldings && (watchlist.length > 0 ? (
            <table className="folio-overview-table">
              <PerformanceHeader />
              <tbody>
                {watchlist.slice(0, ROW_LIMIT).map((symbol) => (
                  <PerformanceRow key={symbol} symbol={symbol} onOpen={onOpenSymbol} />
                ))}
              </tbody>
            </table>
          ) : (
            <SectionState kind="empty" message={t('navigation.watchlistEmpty')} />
          ))}
        </TabsContent>
      </Tabs>
    </section>
  )
}

const PerformanceHeader: React.FC<{ showWeight?: boolean; showTrend?: boolean }> = ({ showWeight = false, showTrend = true }) => {
  const { t } = useTranslation()
  return (
    <thead>
      <tr>
        <th scope="col">{t('portfolio.import.columnSymbol')}</th>
        <th scope="col">{t('today.lastPrice')}</th>
        <th scope="col">{t('today.dayChange')}</th>
        {showTrend && <th scope="col" className="folio-overview-trend-column">{t('today.recentTrend')}</th>}
        {showWeight && <th scope="col">{t('today.assetWeight')}</th>}
      </tr>
    </thead>
  )
}

function holdingWeight(holding: Holding, portfolio: PortfolioView | undefined | null): number | undefined {
  const assets = portfolio?.totalAssets
  const currency = portfolio?.baseCurrency?.trim().toUpperCase()
  if (assets === undefined || !Number.isFinite(assets) || assets <= 0 || !currency) return undefined

  // The provider's converted value is denominated in the snapshot base currency.
  const snapshotCurrency = portfolio?.snapshot.baseCurrency?.trim().toUpperCase()
  const holdingCurrency = holding.currency?.trim().toUpperCase()
  const value = holdingCurrency === currency && Number.isFinite(holding.marketValue)
    ? holding.marketValue
    : currency === snapshotCurrency ? holding.marketValueBase : undefined
  const weight = value === undefined ? undefined : value / assets
  return isFiniteNumber(weight) ? weight : undefined
}

const PerformanceRow: React.FC<{
  symbol: string
  holding?: Holding
  weight?: number
  portfolio?: PortfolioView | null
  sampleHolding?: boolean
  onOpen: (symbol: string) => void
}> = ({ symbol, holding, weight, portfolio, sampleHolding = false, onOpen }) => {
  const { t } = useTranslation()
  const client = useFinagentClient()
  const cache = useAtomValue(quoteCacheAtomFamily(symbol))
  const fetchQuote = useSetAtom(fetchQuoteAtom)
  const holdingPrice = holding?.marketPrice
  const previousClose = holding?.prevClose
  const holdingChange = isFiniteNumber(holdingPrice) && isFiniteNumber(previousClose) && previousClose > 0
    ? (holdingPrice / previousClose - 1) * 100
    : undefined
  const fetchLiveQuote = !sampleHolding && holdingChange === undefined

  useEffect(() => {
    if (fetchLiveQuote) void fetchQuote({ client, symbol })
  }, [client, fetchLiveQuote, fetchQuote, symbol])

  const quote = fetchLiveQuote ? cache.data : null
  const quoteIsDemo = quote != null && (cache.isDemo || quote.source?.providerId === 'demo')
  const useHoldingPrice = holdingChange !== undefined || !isFiniteNumber(quote?.lastPrice) || (quoteIsDemo && holding != null)
  const lastPrice = useHoldingPrice ? holdingPrice : quote?.lastPrice
  const dayChange = useHoldingPrice ? holdingChange : quote?.changePercent
  const source = useHoldingPrice ? portfolio?.snapshot.source : quote?.source
  const showQuoteDemo = !useHoldingPrice && quoteIsDemo
  const quoteTime = quote?.timestamp && quote.timestamp < 1e12 ? quote.timestamp * 1000 : quote?.timestamp
  const sourceDetail = [source?.providerName, source?.delayed && t('portfolio.heatmap.delayed'),
    !useHoldingPrice && quoteTime && formatDateTime(quoteTime)].filter(Boolean).join(' · ')
  const quoteStatus = fetchLiveQuote && !quote
    ? cache.loading ? t('today.sectionLoading') : cache.error ? t('today.quoteUnavailable') : undefined
    : undefined

  return (
    <tr>
      <th scope="row">
        <div className="folio-overview-symbol">
          <button type="button" className="folio-overview-symbol-link" onClick={() => onOpen(symbol)}>{symbol}</button>
          {holding?.name && holding.name !== symbol && <span className="folio-overview-symbol-name" title={holding.name}>{holding.name}</span>}
          {showQuoteDemo && <DemoBadge />}
        </div>
      </th>
      <td className="tnum" title={quoteStatus || sourceDetail || undefined}>
        {isFiniteNumber(lastPrice) ? formatCurrency(lastPrice, holding?.currency || currencyForSymbol(symbol)) : <span aria-label={quoteStatus}>{DASH}</span>}
      </td>
      <td className={`tnum ${changeTone(dayChange)}`}>{formatPercent(dayChange)}</td>
      {!sampleHolding && (
        <td className="folio-overview-trend-column">
          <SecurityTrend symbol={symbol} isSample={showQuoteDemo} />
        </td>
      )}
      {holding && <td className="tnum">{formatPercentRatio(weight)}</td>}
    </tr>
  )
}

function getTrendPoints(bars: Kline[]): Kline[] {
  const pointsByTime = new Map<number, Kline>()
  for (const bar of bars) {
    if (bar && bar.source?.providerId !== 'demo' && isFiniteNumber(bar.close) && bar.close > 0 && isFiniteNumber(bar.timestamp) && bar.timestamp > 0) {
      pointsByTime.set(bar.timestamp, bar)
    }
  }
  return [...pointsByTime.values()].sort((a, b) => a.timestamp - b.timestamp).slice(-TREND_LIMIT)
}

const SecurityTrend: React.FC<{ symbol: string; isSample: boolean }> = ({ symbol, isSample }) => {
  const { t } = useTranslation()
  const client = useFinagentClient()
  const [result, setResult] = useState<{ client: typeof client; symbol: string; bars: Kline[] } | null>(null)

  useEffect(() => {
    if (isSample) return
    let cancelled = false
    void (async () => {
      let bars: Kline[] = []
      try {
        const response = await client.market.getKline({ symbol, period: '1d', limit: TREND_LIMIT })
        if (response.ok) bars = getTrendPoints(response.data)
      } catch {
        // A missing or failed history request leaves the trend unavailable.
      }
      if (!cancelled) setResult({ client, symbol, bars })
    })()
    return () => { cancelled = true }
  }, [client, isSample, symbol])

  const bars = result?.client === client && result.symbol === symbol ? result.bars : []
  if (isSample || bars.length < 2) return <span className="folio-overview-muted">{DASH}</span>

  const first = bars[0].close
  const last = bars[bars.length - 1].close
  const closes = bars.map((bar) => bar.close)
  const lowest = Math.min(...closes)
  const spread = Math.max(...closes) - lowest
  const points = closes.map((close, index) => {
    const x = 2 + (index / (closes.length - 1)) * 76
    const y = spread === 0 ? 12 : 22 - ((close - lowest) / spread) * 20
    return `${x},${y}`
  })
  const change = (last / first - 1) * 100
  const label = t('today.trendSummary', { count: closes.length, change: formatPercent(change) })
  const provider = bars[bars.length - 1].source?.providerName
  return (
    <svg className={`folio-overview-sparkline ${changeTone(change)}`} viewBox="0 0 80 24" role="img" aria-label={label}>
      <title>{provider ? `${label} · ${provider}` : label}</title>
      <polyline points={points.join(' ')} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
