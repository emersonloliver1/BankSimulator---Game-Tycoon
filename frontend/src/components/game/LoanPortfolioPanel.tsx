'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'

import { api } from '@/lib/api'
import type { CreditCardSummary, LoanDetailRead, PortfolioLoansSummary } from '@/lib/types'

import { ActiveLoansList } from './loan-portfolio/ActiveLoansList'
import { CreditCardsSection } from './loan-portfolio/CreditCardsSection'
import { OverdueLoansSection, type ActionResult } from './loan-portfolio/OverdueLoansSection'
import { RenegotiationModal } from './loan-portfolio/RenegotiationModal'
import { SummaryDashboard } from './loan-portfolio/SummaryDashboard'

interface LoanPortfolioPanelProps {
  sessionId: number
}

type RenegotiationTarget = {
  id: number
  type: 'loan' | 'card'
  name: string
  subtitle: string
} | null

export function LoanPortfolioPanel({ sessionId }: LoanPortfolioPanelProps) {
  const [summary, setSummary] = useState<PortfolioLoansSummary | null>(null)
  const [loans, setLoans] = useState<LoanDetailRead[]>([])
  const [overdueLoans, setOverdueLoans] = useState<LoanDetailRead[]>([])
  const [cards, setCards] = useState<CreditCardSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<number | null>(null)
  const [actionResults, setActionResults] = useState<ActionResult[]>([])
  const [expandedLoanId, setExpandedLoanId] = useState<number | null>(null)
  const [expandedOverdueLoanId, setExpandedOverdueLoanId] = useState<number | null>(null)
  const [expandedCardId, setExpandedCardId] = useState<number | null>(null)
  const [renegotiationTarget, setRenegotiationTarget] = useState<RenegotiationTarget>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [summaryData, loansData, overdueData, cardsData] = await Promise.all([
        api.getLoanPortfolio(sessionId),
        api.getLoanPortfolioLoans(sessionId),
        api.getLoanPortfolioOverdue(sessionId),
        api.getLoanPortfolioCards(sessionId),
      ])
      setSummary(summaryData)
      setLoans(Array.isArray(loansData?.loans) ? loansData.loans : [])
      setOverdueLoans(Array.isArray(overdueData?.loans) ? overdueData.loans : [])
      setCards(Array.isArray(cardsData?.cards) ? cardsData.cards : [])
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  useEffect(() => {
    void fetchData()
  }, [fetchData])

  async function handleCollectionAction(kind: 'loan' | 'card', itemId: number, action: 'charge' | 'writeoff') {
    setActionLoading(itemId)
    try {
      const response = kind === 'loan'
        ? await api.collectLoan(sessionId, itemId, action)
        : await api.collectCard(sessionId, itemId, action)
      setActionResults((prev) => [...prev, { itemId, targetType: kind, success: response.success, message: response.message }])
      await fetchData()
    } catch (error) {
      setActionResults((prev) => [
        ...prev,
        { itemId, targetType: kind, success: false, message: error instanceof Error ? error.message : 'Erro na acao' },
      ])
    } finally {
      setActionLoading(null)
      window.setTimeout(() => {
        setActionResults((prev) => prev.filter((entry) => !(entry.itemId === itemId && entry.targetType === kind)))
      }, 4000)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <>
      <div className="space-y-4">
        <SummaryDashboard summary={summary} />

        <ActiveLoansList
          loans={loans}
          expandedLoanId={expandedLoanId}
          onToggleExpand={(id) => setExpandedLoanId((prev) => (prev === id ? null : id))}
        />

        {overdueLoans.length > 0 && (
          <OverdueLoansSection
            loans={overdueLoans}
            collectionActive={summary?.collection_dept_active ?? false}
            actionLoading={actionLoading}
            actionResults={actionResults}
            expandedLoanId={expandedOverdueLoanId}
            onToggleExpand={(id) => setExpandedOverdueLoanId((prev) => (prev === id ? null : id))}
            onCharge={(loanId) => void handleCollectionAction('loan', loanId, 'charge')}
            onWriteoff={(loanId) => void handleCollectionAction('loan', loanId, 'writeoff')}
            onOpenRenegotiation={(loan) => setRenegotiationTarget({
              id: loan.id,
              type: 'loan',
              name: loan.client_name,
              subtitle: `${loan.product_name} com ${loan.missed_payments} parcela(s) em atraso`,
            })}
          />
        )}

        {cards.length > 0 && (
          <CreditCardsSection
            cards={cards}
            expandedCardId={expandedCardId}
            actionLoading={actionLoading}
            actionResults={actionResults}
            onToggleExpand={(id) => setExpandedCardId((prev) => (prev === id ? null : id))}
            onCharge={(cardId) => void handleCollectionAction('card', cardId, 'charge')}
            onWriteoff={(cardId) => void handleCollectionAction('card', cardId, 'writeoff')}
            onOpenRenegotiation={(card) => setRenegotiationTarget({
              id: card.id,
              type: 'card',
              name: card.client_name,
              subtitle: `${card.card_product} com ${card.bill_status}`,
            })}
          />
        )}

        {loans.length === 0 && overdueLoans.length === 0 && cards.length === 0 && (
          <p className="py-8 text-center text-xs text-muted-foreground/60">Nenhum emprestimo na carteira</p>
        )}
      </div>

      <RenegotiationModal
        sessionId={sessionId}
        target={renegotiationTarget}
        onClose={() => setRenegotiationTarget(null)}
        onCompleted={fetchData}
      />
    </>
  )
}
