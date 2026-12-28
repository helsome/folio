import React, { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, BriefcaseBusiness, ChevronRight, GitCompareArrows, Search } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useAtomValue, useSetAtom } from 'jotai'
import type { ApiResult, CalendarEvent, HeatmapTile, ResearchReport } from '@finagent/core'
import { formatCurrency, formatDateTime, formatShortDate, formatSignedCurrency, resolveLocale } from '@finagent/i18n'
import {
  activeSymbolAtom,
  agentPanelVisibleAtom,
  alertStateAtom,
  fetchPortfolioAtom,
  loadAlertsAtom,
  navSectionAtom,
  portfolioCacheAtom,
  portfolioViewAtom,
  watchlistAtom,
} from '../../atoms'
import { researchOriginAtom } from '../../atoms/discoverAtoms'
import { analyzePortfolioRiskAtom } from '../../atoms/portfolioRiskAtoms'
import { loadSymbolReports } from '../../atoms/researchAtoms'
import { thesesAtom } from '../../atoms/thesisAtoms'
import { mapUpcomingEvents, thesesNeedingReview, todayReviewIdAtom } from '../../atoms/todayAtoms'
import { loadTheses } from '../../client/thesis'
import { useFinagentClient } from '../../client'
import { demoCalendarEvents } from '../../demo/demoData'
import { portfolioFailureDetail } from '../../lib/portfolioFailure'
import { AutomationRulesView } from '../automation/AutomationRulesView'
import { HeatmapPanel } from '../heatmap/HeatmapPanel'
import { watchlistHeatmapSource } from '../heatmap/heatmapSource'
import { Button } from '../primitives/Button'
import { DemoBadge } from '../primitives/DemoBadge'
import { Dialog } from '../primitives/Dialog'
import { MarketPulse } from '../pulse/MarketPulse'
import { DailyBriefSection } from './DailyBriefSection'
import { changeTone, TodayPerformance } from './TodayPerformance'
import { SectionState, TodaySection } from './TodaySection'

const EVENT_ROWS = 3
const REPORT_ROWS = 5
const REVIEW_ROWS = 4
const DASH = '—'

function formatWhen(timestamp: number, t: TFunction): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return DASH
  const diff = Date.now() - timestamp
  if (diff < 0) return formatDateTime(timestamp)
  if (diff < 60_000) return t('today.justNow')
  if (diff < 3_600_000) return t('today.minutesAgo', { count: Math.floor(diff / 60_000) })
  if (diff < 86_400_000) return t('today.hoursAgo', { count: Math.floor(diff / 3_600_000) })
  return formatShortDate(timestamp)
}

interface CalendarCapableMarket {
  getCalendarEvents?: (input: { eventType?: string; symbols?: string[] }) => Promise<ApiResult<CalendarEvent[]>>
}

type CalendarState =
  | { status: 'loading' | 'demo' | 'error' }
  | { status: 'ready'; events: CalendarEvent[] }

export const TodayView: React.FC = () => {
  const { t, i18n } = useTranslation()
  const locale = resolveLocale('system', i18n.resolvedLanguage ?? i18n.language)
  const client = useFinagentClient()
  const watchlist = useAtomValue(watchlistAtom)
  const portfolio = useAtomValue(portfolioViewAtom)
  const portfolioCache = useAtomValue(portfolioCacheAtom)
  const alertState = useAtomValue(alertStateAtom)
  const activeSymbol = useAtomValue(activeSymbolAtom)
  const reviewId = useAtomValue(todayReviewIdAtom)
  const theses = useAtomValue(thesesAtom)
  const heatmapSource = useMemo(() => watchlistHeatmapSource(watchlist), [watchlist])

  const setActiveSymbol = useSetAtom(activeSymbolAtom)
  const setAgentPanelVisible = useSetAtom(agentPanelVisibleAtom)
  const setNavSection = useSetAtom(navSectionAtom)
  const setResearchOrigin = useSetAtom(researchOriginAtom)
  const setReviewId = useSetAtom(todayReviewIdAtom)
  const setTheses = useSetAtom(thesesAtom)
  const fetchPortfolio = useSetAtom(fetchPortfolioAtom)
  const loadAlerts = useSetAtom(loadAlertsAtom)
  const analyzeRisk = useSetAtom(analyzePortfolioRiskAtom)

  const [reports, setReports] = useState<ResearchReport[] | null>(null)
  const [thesesLoading, setThesesLoading] = useState(true)
  const [calendar, setCalendar] = useState<CalendarState>({ status: 'loading' })
  const [calendarReload, setCalendarReload] = useState(0)
  const [automationOpen, setAutomationOpen] = useState(false)
  const [allReviewsVisible, setAllReviewsVisible] = useState(false)
  const agentPanelVisible = useAtomValue(agentPanelVisibleAtom)

  useEffect(() => {
    void fetchPortfolio(client)
    void loadAlerts(client)
  }, [client, fetchPortfolio, loadAlerts])

  useEffect(() => {
    let cancelled = false
    setReports(null)
    setThesesLoading(true)
    void loadSymbolReports().then((nextReports) => {
      if (!cancelled) setReports(nextReports)
    })
    void loadTheses().then((nextTheses) => {
      if (cancelled) return
      setTheses(nextTheses)
      setThesesLoading(false)
    })
    return () => { cancelled = true }
  }, [client, setTheses])

  useEffect(() => {
    const market = client.market as typeof client.market & CalendarCapableMarket
    const loadCalendar = market.getCalendarEvents?.bind(market)
    if (!loadCalendar) {
      setCalendar({ status: 'demo' })
      return
    }

    let cancelled = false
    setCalendar({ status: 'loading' })
    void (async () => {
      try {
        const result = await loadCalendar({ eventType: 'financial', symbols: watchlist })
        if (cancelled) return
        setCalendar(result.ok ? { status: 'ready', events: result.data } : { status: 'error' })
      } catch {
        if (!cancelled) setCalendar({ status: 'error' })
      }
    })()
    return () => { cancelled = true }
  }, [calendarReload, client, watchlist])

  const needsReview = thesesNeedingReview(theses).sort((a, b) => b.updatedAt - a.updatedAt)
  const visibleReviews = allReviewsVisible ? needsReview : needsReview.slice(0, REVIEW_ROWS)
  const portfolioIsDemo = Boolean(portfolio && (
    portfolio.snapshot.source?.providerId === 'demo' ||
    (portfolio.snapshot === portfolioCache.data && portfolioCache.isDemo)
  ))
  const portfolioFailure = portfolio && portfolio.snapshot !== portfolioCache.data ? null : portfolioCache.failure
  const portfolioFailureMessage = portfolioFailure?.kind === 'provider-error'
    ? t('portfolio.failureDetail.providerError')
    : portfolioFailure && portfolioFailureDetail(t, portfolioFailure)
  const portfolioPending = !portfolio && (portfolioCache.loading || (
    portfolioCache.data === null && portfolioCache.failure === null && portfolioCache.error === null
  ))
  const portfolioSource = portfolio?.snapshot.source
  const updatedTime = portfolio?.snapshot.marketTime ?? portfolio?.snapshot.fetchedAt
  const recentReports = reports?.filter((report) => report != null).sort((a, b) => b.generatedAt - a.generatedAt).slice(0, REPORT_ROWS)
  const recentAlerts = alertState.events.filter((event) => event != null).sort((a, b) => b.triggeredAt - a.triggeredAt).slice(0, 5)
  const events = mapUpcomingEvents(
    calendar.status === 'demo' ? demoCalendarEvents(t) : calendar.status === 'ready' ? calendar.events : [],
    Date.now() / 1000,
    EVENT_ROWS,
  )

  const openSymbol = (symbol: string) => {
    setActiveSymbol(symbol)
    setNavSection('watchlist')
  }

  const openHeatmapResearch = (tile: HeatmapTile) => {
    setActiveSymbol(tile.workspaceSymbol)
    setResearchOrigin({ from: 'today', label: tile.workspaceSymbol })
    setNavSection('research')
  }

  return (
    <main className="folio-today-dashboard" data-testid="today-view">
      <div className="folio-overview-content">
        <header className="folio-overview-page-heading">
          <h1>{t('today.overview')}</h1>
          <span className="folio-overview-meta">
            {new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', weekday: 'long' }).format()}
          </span>
        </header>

        <section className="folio-overview-asset-summary" aria-labelledby="today-assets-title" data-testid="today-portfolio-glance">
          <div className="folio-overview-primary-asset">
            <div className="folio-overview-heading-with-meta">
              <h2 id="today-assets-title">{t('today.totalAssets')}{portfolio?.baseCurrency && ` · ${portfolio.baseCurrency}`}</h2>
              {portfolioIsDemo && <DemoBadge />}
            </div>
            {portfolio ? (
              <>
                <div className="folio-overview-asset-value tnum">{formatCurrency(portfolio.totalAssets, portfolio.baseCurrency)}</div>
                <div className="folio-overview-daily-pnl">
                  <span className={`tnum ${changeTone(portfolio.todayPnL)}`}>{formatSignedCurrency(portfolio.todayPnL, portfolio.baseCurrency)}</span>
                  <span className="folio-overview-muted">{t('portfolio.today')}</span>
                </div>
              </>
            ) : (
              <SectionState
                kind={portfolioPending ? 'loading' : portfolioFailure || portfolioCache.error ? 'error' : 'empty'}
                message={portfolioFailureMessage ?? (portfolioCache.error ? undefined : t('today.noPortfolioData'))}
              />
            )}
          </div>
          {portfolio && (
            <div className="folio-overview-asset-details">
              <dl>
                <div>
                  <dt>{t('today.marketValue')}</dt>
                  <dd className="tnum">{formatCurrency(portfolio.marketValue, portfolio.baseCurrency)}</dd>
                </div>
                <div>
                  <dt>{t('today.totalPnL')}</dt>
                  <dd className={`tnum ${changeTone(portfolio.totalPnL)}`}>{formatSignedCurrency(portfolio.totalPnL, portfolio.baseCurrency)}</dd>
                </div>
              </dl>
              {!portfolioIsDemo && updatedTime !== undefined && Number.isFinite(updatedTime) && updatedTime > 0 && (
                <span className="folio-overview-meta">
                  {[portfolioSource?.providerName, t('portfolio.freshnessUpdated', { time: formatDateTime(updatedTime) })].filter(Boolean).join(' · ')}
                </span>
              )}
            </div>
          )}
          {portfolioFailure?.kind === 'partial' && portfolio && (
            <div className="folio-overview-partial"><SectionState kind="error" message={portfolioFailureMessage ?? undefined} /></div>
          )}
          {!portfolio && !portfolioPending && (portfolioFailure || portfolioCache.error) && (
            <Button variant="outline" size="sm" onClick={() => void fetchPortfolio(client)}>{t('common.retry')}</Button>
          )}
        </section>

        <section className="folio-overview-section" aria-labelledby="today-review-heading" data-testid="today-theses-review">
          <header className="folio-overview-section-heading">
            <div className="folio-overview-heading-with-meta">
              <h2 id="today-review-heading">{t('today.thesesNeedingReview')}</h2>
              {!thesesLoading && needsReview.length > 0 && <span className="folio-overview-count tnum">{needsReview.length}</span>}
            </div>
            {!thesesLoading && needsReview.length > REVIEW_ROWS ? (
              <button
                type="button"
                className="folio-overview-link"
                aria-expanded={allReviewsVisible}
                aria-controls="today-review-list"
                onClick={() => setAllReviewsVisible((visible) => !visible)}
              >
                {t(allReviewsVisible ? 'today.showFewerReviews' : 'today.showAllReviews')}
              </button>
            ) : !thesesLoading && needsReview.length > 1 && <span className="folio-overview-meta">{t('today.sortedByUpdated')}</span>}
          </header>
          {thesesLoading ? <SectionState kind="loading" /> : needsReview.length === 0 ? (
            <SectionState kind="empty" message={t(theses.length === 0 ? 'today.noTheses' : 'today.allThesesUpToDate')} />
          ) : (
            <ul id="today-review-list" className="folio-overview-review-list">
              {visibleReviews.map((thesis) => (
                <li key={thesis.id}>
                  <button
                    type="button"
                    className="folio-overview-review-row"
                    aria-current={agentPanelVisible && reviewId === thesis.id ? true : undefined}
                    data-testid={`today-review-${thesis.id}`}
                    onClick={() => {
                      setReviewId(thesis.id)
                      setAgentPanelVisible(true)
                    }}
                  >
                    <strong>{thesis.symbol}</strong>
                    <span className="folio-overview-review-summary">{thesis.summary}</span>
                    <span className="folio-overview-review-time tnum" title={formatDateTime(thesis.updatedAt)}>{formatWhen(thesis.updatedAt, t)}</span>
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <TodayPerformance
          portfolio={portfolio}
          portfolioIsDemo={portfolioIsDemo}
          portfolioLoading={portfolioPending}
          holdingsUnavailable={portfolioFailure?.kind === 'partial'}
          watchlist={watchlist}
          onOpenSymbol={openSymbol}
          onOpenPortfolio={() => setNavSection('portfolio')}
          onOpenWatchlist={() => setNavSection('watchlist')}
        />

        <section className="folio-overview-section" aria-labelledby="today-events-title" data-testid="today-upcoming-events">
          <header className="folio-overview-section-heading">
            <div className="folio-overview-heading-with-meta">
              <h2 id="today-events-title">{t('today.upcomingEvents')}</h2>
              {calendar.status === 'demo' && <DemoBadge />}
            </div>
            <button type="button" className="folio-overview-link" onClick={() => setNavSection('events')}>{t('navigation.events')}</button>
          </header>
          {calendar.status === 'loading' ? <SectionState kind="loading" /> : calendar.status === 'error' ? (
            <div className="folio-overview-state-action">
              <SectionState kind="error" message={t('events.loadError')} />
              <Button variant="outline" size="sm" onClick={() => setCalendarReload((value) => value + 1)}>{t('common.retry')}</Button>
            </div>
          ) : events.length === 0 ? <SectionState kind="empty" message={t('today.noUpcomingEvents')} /> : (
            <ul className="folio-overview-event-list">
              {events.map((event) => {
                const hasLocalDate = Boolean(event.localDate && /^\d{4}-\d{2}-\d{2}$/.test(event.localDate))
                const date = hasLocalDate ? new Date(`${event.localDate}T12:00:00Z`) : new Date(event.date * 1000)
                const validDate = Number.isFinite(date.getTime())
                const label = validDate ? new Intl.DateTimeFormat(locale, {
                  month: 'short',
                  day: 'numeric',
                  timeZone: hasLocalDate ? 'UTC' : undefined,
                }).format(date) : DASH
                return (
                  <li key={event.id}>
                    <time className="folio-overview-meta tnum" dateTime={validDate ? (hasLocalDate ? event.localDate : date.toISOString()) : undefined}>{label}</time>
                    <div className="folio-overview-event-main">
                      {event.symbol && <strong>{event.symbol}</strong>}
                      <span>{event.name || event.content || t('events.event')}</span>
                    </div>
                    {event.name && event.content && <span className="folio-overview-event-detail">{event.content}</span>}
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <div className="folio-overview-actions">
          <QuickAction icon={Search} label={t('today.quickActionDeepResearch')} onClick={() => {
            if (activeSymbol == null && watchlist.length > 0) setActiveSymbol(watchlist[0])
            setNavSection('research')
          }} />
          <QuickAction icon={BriefcaseBusiness} label={t('today.quickActionReviewPortfolio')} onClick={() => {
            setNavSection('portfolio')
            void analyzeRisk().catch(() => undefined)
          }} />
          <QuickAction icon={GitCompareArrows} label={t('today.quickActionCompareStocks')} onClick={() => setNavSection('compare')} />
        </div>

        <div className="folio-overview-secondary">
          <DailyBriefSection onManage={() => setAutomationOpen(true)} />
          <MarketPulse />
          <TodaySection title={t('today.triggeredAlerts')}>
            {alertState.loading && recentAlerts.length === 0 ? <SectionState kind="loading" /> : alertState.error ? (
              <SectionState kind="error" />
            ) : recentAlerts.length === 0 ? <SectionState kind="empty" message={t('today.noTriggeredAlerts')} /> : (
              <ul className="folio-overview-secondary-list">
                {recentAlerts.map((event) => (
                  <li key={event.id}>
                    <div className="min-w-0">
                      <strong>{event.symbol ? `${event.symbol} · ` : ''}{event.title}</strong>
                      {event.message && <p>{event.message}</p>}
                    </div>
                    <span className="folio-overview-meta tnum">{formatWhen(event.triggeredAt, t)}</span>
                  </li>
                ))}
              </ul>
            )}
          </TodaySection>
          <TodaySection title={t('today.recentResearch')}>
            {!recentReports ? <SectionState kind="loading" /> : recentReports.length === 0 ? (
              <SectionState kind="empty" message={t('today.noResearchReports')} />
            ) : (
              <ul className="folio-overview-secondary-list">
                {recentReports.map((report) => (
                  <li key={report.id}>
                    <div className="min-w-0">
                      <strong>{report.symbol} · <span className="capitalize">{report.stance}</span></strong>
                      <p>{report.summary}</p>
                    </div>
                    <button
                      type="button"
                      className="folio-overview-link"
                      data-testid={`today-continue-${report.symbol}`}
                      onClick={() => {
                        setActiveSymbol(report.symbol)
                        setResearchOrigin({ from: 'today', label: t('today.continueLabel') })
                        setNavSection('research')
                      }}
                    >
                      {t('today.continueResearch')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </TodaySection>
        </div>

        <div className="folio-overview-section" data-testid="today-heatmap">
          <HeatmapPanel source={heatmapSource} onSelect={(tile) => setActiveSymbol(tile.workspaceSymbol)} onResearch={openHeatmapResearch} />
        </div>
      </div>

      <Dialog open={automationOpen} onClose={() => setAutomationOpen(false)} title={t('today.automation')}>
        <AutomationRulesView />
      </Dialog>
    </main>
  )
}

const QuickAction: React.FC<{ icon: LucideIcon; label: string; onClick: () => void }> = ({ icon: Icon, label, onClick }) => (
  <button type="button" onClick={onClick} className="folio-overview-quick-action">
    <Icon size={16} aria-hidden="true" />
    <span>{label}</span>
    <ArrowUpRight size={13} aria-hidden="true" />
  </button>
)
