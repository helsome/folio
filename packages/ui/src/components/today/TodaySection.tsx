import React from 'react'
import { useTranslation } from 'react-i18next'

interface TodaySectionProps {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}

export const TodaySection: React.FC<TodaySectionProps> = ({ title, action, children, className }) => (
  <section className={`folio-overview-secondary-section min-w-0 ${className ?? ''}`}>
    <header className="folio-overview-section-heading">
      <h2>{title}</h2>
      {action}
    </header>
    {children}
  </section>
)

export const SectionState: React.FC<{ kind: 'loading' | 'error' | 'empty'; message?: string }> = ({ kind, message }) => {
  const { t } = useTranslation()
  if (kind === 'loading') {
    return <p role="status" className="px-2 py-2.5 text-[13px] text-text-muted">{message ?? t('today.sectionLoading')}</p>
  }
  if (kind === 'error') {
    return <p role="alert" className="px-2 py-2.5 text-[13px] text-negative">{message ?? t('today.sectionError')}</p>
  }
  return <p className="px-2 py-2.5 text-[13px] text-text-muted">{message ?? t('today.sectionEmpty')}</p>
}
