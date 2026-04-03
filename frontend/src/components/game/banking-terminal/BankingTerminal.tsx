'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Wallet, Package, ShoppingBag,
  Wrench, Search, Monitor, Landmark,
} from 'lucide-react'
import type { Client, Product } from '@/lib/types'
import { api } from '@/lib/api'
import { useGameStore } from '@/lib/store'
import { useKeyboardScope } from '@/hooks/useKeyboardScope'
import {
  ScanlineOverlay,
  ScreenVignette,
} from '@/components/game/computer-screen/ComputerScreenShell'
import { TerminalHeader } from './TerminalHeader'
import { TerminalStatusBar } from './TerminalStatusBar'
import { ClientProfile } from './sidebar/ClientProfile'
import { ClientSelector } from './sidebar/ClientSelector'
import { SummaryTab } from './tabs/SummaryTab'
import { AccountsTab } from './tabs/AccountsTab'
import { ProductsTab } from './tabs/ProductsTab'
import { CatalogTab } from './tabs/CatalogTab'
import { OperationsTab } from './tabs/OperationsTab'
import { SerasimTab } from './tabs/SerasimTab'
import { InterbankTab } from './tabs/InterbankTab'
import { ChatPanel, type ChatPanelRef } from './chat/ChatPanel'

// ═══════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════

interface BankingTerminalProps {
  client?: Client | null
  source?: 'queue' | 'portfolio' | null
  sessionId: number
  onLoanAccepted?: (client: Client, productId: number) => void
}

type TabId = 'summary' | 'accounts' | 'products' | 'catalog' | 'operations' | 'serasim' | 'interbank'

interface TabConfig {
  id: TabId
  label: string
  icon: typeof LayoutDashboard
}

const CLIENT_TABS: TabConfig[] = [
  { id: 'summary', label: 'Resumo', icon: LayoutDashboard },
  { id: 'accounts', label: 'Contas', icon: Wallet },
  { id: 'products', label: 'Produtos', icon: Package },
  { id: 'catalog', label: 'Catalogo', icon: ShoppingBag },
  { id: 'operations', label: 'Operacoes', icon: Wrench },
  { id: 'serasim', label: 'Serasim', icon: Search },
]

const BANK_TABS: TabConfig[] = [
  { id: 'interbank', label: 'Interbancario', icon: Landmark },
]

const ALL_TABS = [...BANK_TABS, ...CLIENT_TABS]

// ═══════════════════════════════════════════════════════════════════
// BankingTerminal
// ═══════════════════════════════════════════════════════════════════

export function BankingTerminal({ client: initialClient, source, sessionId, onLoanAccepted }: BankingTerminalProps) {
  const agency = useGameStore((s) => s.agency)
  const openBankingTerminal = useGameStore((s) => s.openBankingTerminal)
  const closeBankingTerminal = useGameStore((s) => s.closeBankingTerminal)
  const chatPanelRef = useRef<ChatPanelRef>(null)
  const scopeRef = useRef<HTMLDivElement | null>(null)

  const [selectedClient, setSelectedClient] = useState<Client | null>(initialClient ?? null)
  const [activeClient, setActiveClient] = useState<Client | null>(null)
  const [clientLoading, setClientLoading] = useState(() => Boolean(initialClient?.id))
  const [activeSource, setActiveSource] = useState<'queue' | 'portfolio'>(source ?? 'portfolio')
  const [activeTab, setActiveTab] = useState<TabId>(initialClient ? 'summary' : 'interbank')
  const [attendanceTimer, setAttendanceTimer] = useState(0)
  const [soldProducts, setSoldProducts] = useState<Set<number>>(new Set())

  const queue = useGameStore((s) => s.queue)
  const clientsServedToday = queue.filter((c) => c.status === 'served').length

  // Fetch full client data (with accounts) when selected client changes
  useEffect(() => {
    if (!selectedClient?.id) return

    let active = true
    api.getClient(sessionId, selectedClient.id)
      .then((fullClient) => {
        if (active) setActiveClient(fullClient)
      })
      .catch(() => {
        if (active) setActiveClient(selectedClient)
      }) // fallback to partial
      .finally(() => {
        if (active) setClientLoading(false)
      })

    return () => {
      active = false
    }
  }, [selectedClient, sessionId])

  // Timer
  useEffect(() => {
    const interval = setInterval(() => {
      setAttendanceTimer((t) => t + 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  // Handle client selection from sidebar
  function handleSelectClient(client: Client, src: 'queue' | 'portfolio') {
    setSelectedClient(client)
    setActiveClient(client)
    setClientLoading(true)
    setActiveSource(src)
    setAttendanceTimer(0)
    setActiveTab('summary')
    setSoldProducts(new Set())
    openBankingTerminal(client, src)
  }

  // Handle product offer -> delegates to ChatPanel via ref
  const handleStartOffer = useCallback((product: Product) => {
    chatPanelRef.current?.startOffer(product)
  }, [])

  // Handle product sold -> updates soldProducts set for CatalogTab
  const handleProductSold = useCallback((productId: number) => {
    setSoldProducts((prev) => new Set(prev).add(productId))
  }, [])

  // Handle operation log -> delegates to ChatPanel via ref
  const handleOperationLog = useCallback((message: string) => {
    chatPanelRef.current?.addSystemMessage(message)
  }, [])

  // The display client is the fully-loaded one, or the partial one during loading
  const displayClient = selectedClient
    ? activeClient?.id === selectedClient.id
      ? activeClient
      : selectedClient
    : null

  // Status text
  const statusText = !displayClient
    ? 'AGUARDANDO SELECAO DE CLIENTE'
    : clientLoading
      ? `CARREGANDO DADOS | ${displayClient.name}`
      : activeSource === 'queue'
        ? `ATENDIMENTO FILA | ${displayClient.name}`
        : `ATENDIMENTO CARTEIRA | ${displayClient.name}`

  useKeyboardScope({
    rootRef: scopeRef,
    onEscape: closeBankingTerminal,
    enterActivatesPrimary: true,
    autoFocus: 'primary',
  })

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center"
      >
        {/* Backdrop */}
        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />

        {/* Terminal — always dark theme (it's a CRT monitor) */}
        <motion.div
          initial={{ scaleY: 0.005, opacity: 0.8 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={{
            scaleY: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
            opacity: { duration: 0.1 },
          }}
          className="dark relative w-full h-full max-w-[100vw] max-h-[100vh]"
          style={{ transformOrigin: 'center center' }}
        >
          {/* CRT Bezel */}
          <div
            className="bg-card h-full rounded-none md:rounded-2xl md:m-2 p-1.5 md:p-2.5 border border-border/40 flex flex-col"
            style={{
              boxShadow: '0 25px 80px rgba(0,0,0,0.6), 0 0 1px rgba(255,255,255,0.05) inset, 0 0 40px rgba(16,185,129,0.04)',
            }}
          >
            {/* Screen glass */}
            <div
              ref={scopeRef}
              className="relative flex-1 rounded-lg md:rounded-xl overflow-hidden bg-card flex flex-col min-h-0"
              style={{
                boxShadow: 'inset 0 0 80px rgba(0,0,0,0.5), inset 0 0 2px rgba(16,185,129,0.08)',
              }}
            >
              {/* CRT effects */}
              <ScanlineOverlay />
              <ScreenVignette />

              {/* Header */}
              <div className="relative z-10">
                <TerminalHeader agencyName={agency?.name} />
              </div>

              {/* Main Layout: sidebar | content | chat */}
              <div className="relative z-10 flex-1 min-h-0 flex">
                {/* Sidebar */}
                <div data-kbd-ignore-scope="true" className="w-[280px] border-r border-emerald-500/[0.08] flex flex-col min-h-0 bg-card/30">
                  {/* Client Profile (top) */}
                  {displayClient && (
                    <div className="border-b border-emerald-500/[0.08] overflow-y-auto scrollbar-thin max-h-[50%]">
                      <ClientProfile client={activeClient ?? displayClient} />
                    </div>
                  )}

                  {/* Client Selector (bottom) */}
                  <div className="flex-1 min-h-0">
                    <ClientSelector
                      onSelectClient={handleSelectClient}
                    />
                  </div>
                </div>

                <>
                  {/* Main Content Area */}
                  <div className="flex-1 min-w-0 flex flex-col min-h-0">
                    {/* Tab Navigation */}
                    <div className="flex items-center gap-0.5 border-b-2 border-emerald-500/30 bg-emerald-950/80 dark:bg-emerald-950/60 px-3 py-1.5 overflow-x-auto scrollbar-thin shadow-sm">
                      {ALL_TABS.map((tab) => {
                        const Icon = tab.icon
                        const isActive = activeTab === tab.id
                        const needsClient = tab.id !== 'interbank'
                        const disabled = needsClient && !displayClient
                        return (
                          <button
                            key={tab.id}
                            onClick={() => !disabled && setActiveTab(tab.id)}
                            disabled={disabled}
                            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-mono font-bold uppercase tracking-[0.1em] transition-all whitespace-nowrap border-b-2 -mb-[3px] ${
                              isActive
                                ? 'text-emerald-300 border-emerald-400 bg-emerald-500/20'
                                : disabled
                                  ? 'text-emerald-500/20 border-transparent cursor-not-allowed'
                                  : 'text-emerald-500/60 border-transparent hover:text-emerald-300 hover:border-emerald-500/40 hover:bg-emerald-500/10'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            {tab.label}
                          </button>
                        )
                      })}
                    </div>

                    {/* Tab Content */}
                    <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-5">
                      {activeTab === 'interbank' ? (
                        <motion.div key="interbank" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                          <InterbankTab sessionId={sessionId} />
                        </motion.div>
                      ) : !displayClient ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-3">
                          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                            <Monitor className="w-7 h-7 text-emerald-400/60" />
                          </div>
                          <p className="text-sm font-mono font-bold text-emerald-400/60">Selecione um cliente</p>
                          <p className="text-xs text-muted-foreground/50 font-mono max-w-[250px]">
                            Use o seletor na barra lateral para escolher um cliente da fila ou da carteira.
                          </p>
                        </div>
                      ) : clientLoading ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-3">
                          <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                          <span className="text-[10px] font-mono text-muted-foreground/50">
                            Carregando dados do cliente...
                          </span>
                        </div>
                      ) : activeClient ? (
                        <AnimatePresence mode="wait">
                          {activeTab === 'summary' && (
                            <motion.div key="summary" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                              <SummaryTab client={activeClient} sessionId={sessionId} />
                            </motion.div>
                          )}
                          {activeTab === 'accounts' && (
                            <motion.div key="accounts" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                              <AccountsTab client={activeClient} sessionId={sessionId} />
                            </motion.div>
                          )}
                          {activeTab === 'products' && (
                            <motion.div key="products" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                              <ProductsTab client={activeClient} sessionId={sessionId} />
                            </motion.div>
                          )}
                          {activeTab === 'catalog' && (
                            <motion.div key="catalog" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                              <CatalogTab client={activeClient} sessionId={sessionId} onStartOffer={handleStartOffer} soldProducts={soldProducts} />
                            </motion.div>
                          )}
                          {activeTab === 'operations' && (
                            <motion.div key="operations" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                              <OperationsTab client={activeClient} sessionId={sessionId} onOperationLog={handleOperationLog} />
                            </motion.div>
                          )}
                          {activeTab === 'serasim' && (
                            <motion.div key="serasim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                              <SerasimTab client={activeClient} sessionId={sessionId} />
                            </motion.div>
                          )}
                        </AnimatePresence>
                      ) : null}
                    </div>
                  </div>

                  {/* Chat Panel */}
                  <div className="w-[320px] flex flex-col min-h-0">
                    {activeClient && !clientLoading && activeTab !== 'interbank' ? (
                      <ChatPanel
                        key={activeClient.id}
                        ref={chatPanelRef}
                        client={activeClient}
                        sessionId={sessionId}
                        source={activeSource}
                        onLoanAccepted={onLoanAccepted}
                        onProductSold={handleProductSold}
                      />
                    ) : (
                      <div className="flex-1 flex items-center justify-center">
                        <span className="text-[9px] font-mono text-muted-foreground/40">
                          {activeTab === 'interbank' ? 'Modulo Interbancario' : 'Aguardando...'}
                        </span>
                      </div>
                    )}
                  </div>
                </>
              </div>

              {/* Status Bar */}
              <div className="relative z-10">
                <TerminalStatusBar
                  status={statusText}
                  timer={attendanceTimer}
                  clientsServedToday={clientsServedToday}
                  showKeyboardHints
                />
              </div>
            </div>

            {/* Monitor bottom bezel */}
            <div className="flex items-center justify-between px-4 pt-2 pb-0.5">
              <span className="text-[7px] font-mono text-muted-foreground/60 tracking-[0.2em]">
                BANKSIM TERMINAL-3000
              </span>
              <div className="flex items-center gap-1.5">
                <motion.div
                  className="w-1.5 h-1.5 rounded-full bg-emerald-500/70"
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ repeat: Infinity, duration: 2.5 }}
                  style={{ boxShadow: '0 0 4px #10b981' }}
                />
                <span className="text-[7px] font-mono text-muted-foreground/60">PWR</span>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
