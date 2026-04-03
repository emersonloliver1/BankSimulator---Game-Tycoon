"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence } from "framer-motion"
import { useGameStore } from "@/lib/store"
import { useClientPatience } from "@/hooks/useClientPatience"
import { api } from "@/lib/api"


import { isFollowUpDemandType, resolveClientFollowUpDemandType } from "@/lib/credit-flow"
import type { Client, DemandType, SessionState } from "@/lib/types"
import { HUD } from "@/components/game/HUD"
import { ClientQueue } from "@/components/game/ClientQueue"
import { BankView } from "@/components/game/bank-view"
import { ActionBar } from "@/components/game/ActionBar"
import { SidePanel } from "@/components/game/SidePanel"
import { Notifications } from "@/components/game/Notifications"
import { NotificationCenter } from "@/components/game/NotificationCenter"
import { MusicControl } from "@/components/game/MusicControl"
import { RegistrationModal } from "@/components/game/registration"
import { LoanProposalModal } from "@/components/game/LoanProposalModal"
import { ComputerScreen } from "@/components/game/computer-screen"
import { BankingTerminal } from "@/components/game/banking-terminal/BankingTerminal"
import { ApprovalNotification } from "@/components/game/ApprovalNotification"

export default function GamePage() {
  const router = useRouter()
  const { session, loadSession, isLoading, registrationClient, closeRegistration, computerScreenClient, closeComputerScreen, openComputerScreen, serveClient, refreshPortfolio, refreshQueue, addNotification, removeNotification, notifications, queue } = useGameStore()
  const bankingTerminalOpen = useGameStore(s => s.bankingTerminalOpen)
  const bankingTerminalClient = useGameStore(s => s.bankingTerminalClient)
  const bankingTerminalSource = useGameStore(s => s.bankingTerminalSource)
  const [restoring, setRestoring] = useState(() => !session)
  const [loanProposalClient, setLoanProposalClient] = useState<typeof registrationClient>(null)
  const [loanIsPreApproved, setLoanIsPreApproved] = useState(false)
  const [accountOpeningClient, setAccountOpeningClient] = useState<typeof registrationClient>(null)
  const queueHotkeysEnabled =
    !bankingTerminalOpen &&
    !computerScreenClient &&
    !registrationClient &&
    !loanProposalClient &&
    !accountOpeningClient

  // Track pre-approved clients we've already notified about
  const [notifiedPreApproved, setNotifiedPreApproved] = useState<Set<number>>(new Set())

  // Detect returning clients with pre-approved loans in queue
  useEffect(() => {
    if (!session || !queue) return
    for (const client of queue) {
      if (
        client.status === "waiting" &&
        client.demand_type === "loan_request" &&
        client.demand_details?.has_pre_approved &&
        !notifiedPreApproved.has(client.id)
      ) {
        setNotifiedPreApproved((prev) => new Set(prev).add(client.id))
        const preApproved = client.demand_details as Record<string, unknown>
        addNotification("approval", `Emprestimo pre-aprovado: ${client.name}`, {
          persistent: true,
          action: {
            label: "Aprovar Desembolso",
            clientId: client.id,
            clientName: client.name,
            productId: Number(preApproved.pre_approved_product_id) || 0,
            preApproved: {
              product_type: String(preApproved.product_type || "personal_loan"),
              product_name: String(preApproved.product_name || "Emprestimo"),
              amount: Number(preApproved.amount || 0),
              term_months: Number(preApproved.term_months || 24),
              interest_rate: Number(preApproved.interest_rate || 0),
              monthly_payment: Number(preApproved.monthly_payment || 0),
            },
          },
        })
      }
    }
  }, [queue, session, notifiedPreApproved, addNotification])

  const approvalNotifications = notifications.filter((n) => n.type === "approval" && n.action)

  function routeCreditFlow(client: Client, options?: { preApproved?: boolean; skipAccountCheck?: boolean }) {
    const demandType = resolveClientFollowUpDemandType(client)
    if (!demandType) return false

    const creditClient: Client = {
      ...client,
      demand_type: demandType,
      demand_details: {
        ...client.demand_details,
        follow_up_demand_type: demandType,
      },
    }

    const needsAccount = !options?.skipAccountCheck && (creditClient.accounts?.length ?? 0) === 0
    if (needsAccount) {
      setAccountOpeningClient(creditClient)
      return true
    }

    if (demandType === "loan_request") {
      setLoanIsPreApproved(Boolean(options?.preApproved))
      setLoanProposalClient(creditClient)
      return true
    }

    setLoanIsPreApproved(false)
    openComputerScreen(creditClient)
    return true
  }

  useClientPatience()

  useEffect(() => {
    if (session) return

    const token = localStorage.getItem('banksim_token')
    if (!token) {
      router.push("/")
      return
    }

    api.getMySessions()
      .then((data) => {
        const active = data.sessions?.find((currentSession: SessionState) => currentSession.status === 'active')
        if (active) {
          return loadSession(active.id)
        } else {
          router.push("/")
        }
      })
      .catch(() => router.push("/"))
      .finally(() => setRestoring(false))
  }, [loadSession, router, session])

  useEffect(() => {
    if (!restoring && !isLoading && !session) {
      router.push("/")
    }
  }, [restoring, isLoading, session, router])

  useEffect(() => {
    if (session) refreshPortfolio()
  }, [session?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!session) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Restaurando partida...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden select-none">
      {/* Ambient vignette */}
      <div className="fixed inset-0 pointer-events-none z-[60]"
        style={{ boxShadow: `inset 0 0 150px 30px var(--game-vignette)` }}
      />

      <HUD />

      <div className="flex flex-1 overflow-hidden relative">
        <ClientQueue />
        <BankView />
        <SidePanel />
      </div>

      <ActionBar hotkeysEnabled={queueHotkeysEnabled} />
      <Notifications />
      <NotificationCenter />

      {/* Pre-approved loan approval notifications */}
      {approvalNotifications.length > 0 && session && (
        <div className="fixed top-16 right-4 z-[101] flex flex-col gap-2" style={{ marginTop: `${notifications.filter(n => n.type !== 'approval').length * 52}px` }}>
          <AnimatePresence>
            {approvalNotifications.map((n) => (
              <ApprovalNotification
                key={n.id}
                notification={n as typeof n & { action: NonNullable<typeof n.action> }}
                sessionId={session.id}
                onApprove={async (clientId, productId) => {
                  try {
                    await api.quickLoanContract(session.id, clientId, productId)
                    removeNotification(n.id)
                    addNotification('success', `Emprestimo pre-aprovado contratado!`)
                    refreshPortfolio()
                    refreshQueue()
                  } catch (e) {
                    addNotification('error', `Erro: ${e instanceof Error ? e.message : 'Erro ao contratar'}`)
                  }
                }}
                onConfigure={(clientId) => {
                  const client = queue?.find((c) => c.id === clientId)
                  if (client) {
                    removeNotification(n.id)
                    routeCreditFlow({
                      ...client,
                      demand_details: { ...client.demand_details, product_id: n.action?.productId },
                    }, { preApproved: true })
                  }
                }}
                onDismiss={(id) => removeNotification(id)}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      <MusicControl />

      {bankingTerminalOpen && session && (
        <BankingTerminal
          client={bankingTerminalClient}
          source={bankingTerminalSource}
          sessionId={session.id}
          onLoanAccepted={(client, productId) => {
            routeCreditFlow({
              ...client,
              demand_details: { ...client.demand_details, product_id: productId },
            })
          }}
        />
      )}

      {computerScreenClient && session && (
        <ComputerScreen
          client={computerScreenClient}
          sessionId={session.id}
          onClose={() => {
            closeComputerScreen()
            refreshPortfolio()
            refreshQueue()
          }}
          onOpenLoanProposal={(client) => {
            closeComputerScreen()
            routeCreditFlow(client)
          }}
        />
      )}

      {registrationClient && session && (
        <RegistrationModal
          client={registrationClient}
          sessionId={session.id}
          playerRole={session.player_role}
          onComplete={async (result) => {
            const client = registrationClient
            closeRegistration()
            if (result.committeePending && result.committeeCaseId) {
              addNotification(
                'warning',
                result.message || `Comitê de crédito em análise: ${client.name}`,
                {
                  id: `committee-pending-${result.committeeCaseId}`,
                  persistent: true,
                  meta: { caseId: result.committeeCaseId, committeeStatus: result.committeeStatus, clientId: client.id },
                },
              )
              refreshPortfolio()
              refreshQueue()
              return
            }
            if (result.approved) {
              // If loan was already contracted via DirectLoanContract
              if (result.loanContracted) {
                addNotification('success', `Emprestimo contratado: ${client.name}`)
                refreshPortfolio()
                refreshQueue()
                return
              }
              const registeredClient = { ...client, is_bank_client: true }
              if (result.nextDemandType && isFollowUpDemandType(result.nextDemandType)) {
                const followUpClient: Client = {
                  ...registeredClient,
                  demand_type: result.nextDemandType as DemandType,
                  demand_details: {
                    ...registeredClient.demand_details,
                    follow_up_demand_type: result.nextDemandType,
                    product_id: result.nextProductId || registeredClient.demand_details?.product_id,
                  },
                }
                if (routeCreditFlow(followUpClient)) return
              }
              if (client.demand_type === 'open_account') {
                addNotification('success', `Cadastro aprovado e conta aberta: ${client.name}`)
              } else if (client.demand_type === 'buy_card') {
                addNotification('success', `Cadastro aprovado e cartao emitido: ${client.name}`)
              } else {
                addNotification('success', `Cadastro aprovado: ${client.name}`)
              }
              refreshPortfolio()
              refreshQueue()
            } else {
              await serveClient(client.id, { type: 'deny_loan' })
              addNotification('info', `Cadastro negado: ${client.name}`)
              refreshPortfolio()
              refreshQueue()
            }
          }}
          onClose={closeRegistration}
        />
      )}

      {accountOpeningClient && session && (
        <ComputerScreen
          client={{
            ...accountOpeningClient,
            demand_type: 'open_account' as DemandType,
            demand_details: {
              ...accountOpeningClient.demand_details,
              follow_up_demand_type: resolveClientFollowUpDemandType(accountOpeningClient) ?? accountOpeningClient.demand_details?.follow_up_demand_type,
            },
          }}
          sessionId={session.id}
          onClose={() => {
            setAccountOpeningClient(null)
            refreshPortfolio()
            refreshQueue()
          }}
          onOpenLoanProposal={(client) => {
            setAccountOpeningClient(null)
            routeCreditFlow(client, { skipAccountCheck: true })
          }}
        />
      )}

      {loanProposalClient && session && (
        <LoanProposalModal
          client={loanProposalClient}
          sessionId={session.id}
          productId={Number(loanProposalClient.demand_details?.product_id) || undefined}
          preApproved={loanIsPreApproved}
          onComplete={async (result) => {
            setLoanProposalClient(null)
            setLoanIsPreApproved(false)
            if (result.status === 'pending_analysis' && result.caseId) {
              addNotification(
                'warning',
                result.message || `Comitê de crédito em análise: ${loanProposalClient.name}`,
                {
                  id: `committee-pending-${result.caseId}`,
                  persistent: true,
                  meta: { caseId: result.caseId, committeeStatus: result.status, clientId: loanProposalClient.id },
                },
              )
            } else if (result.status === 'approved') {
              addNotification('success', `Emprestimo aprovado: ${loanProposalClient.name}`)
            } else if (result.status === 'client_rejected') {
              addNotification('info', `Emprestimo recusado pelo cliente: ${loanProposalClient.name}`)
            } else {
              addNotification('error', `Emprestimo reprovado pelo comitê: ${loanProposalClient.name}`)
            }
            refreshPortfolio()
            refreshQueue()
          }}
          onClose={() => { setLoanProposalClient(null); setLoanIsPreApproved(false) }}
        />
      )}

    </div>
  )
}
