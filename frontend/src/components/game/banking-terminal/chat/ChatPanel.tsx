'use client'

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, Sparkles } from 'lucide-react'
import { api } from '@/lib/api'
import { useGameStore } from '@/lib/store'
import { DEMAND_LABELS } from '@/lib/types'
import type { Client, Product, ChatMessage, ChatDialogueOption, ChatMood } from '@/lib/types'
import { ChatMessageBubble } from './ChatMessage'
import { ChatChoices } from './ChatChoices'
import { ChatNegotiation } from './ChatNegotiation'

// ═══════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════

export interface ChatPanelRef {
  startOffer: (product: Product) => void
  addSystemMessage: (text: string) => void
}

interface ChatPanelProps {
  client: Client
  sessionId: number
  source: 'queue' | 'portfolio'
  onLoanAccepted?: (client: Client, productId: number) => void
  onProductSold?: (productId: number) => void
}

type ChatState = 'idle' | 'active' | 'waiting_response' | 'resolved'

// ═══════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function createMessage(
  sender: ChatMessage['sender'],
  text: string,
  mood?: ChatMessage['mood'],
): ChatMessage {
  return {
    id: createId(),
    sender,
    text,
    mood,
    timestamp: Date.now(),
  }
}

const personalityColors: Record<string, string> = {
  receptivo: '#10b981',
  cauteloso: '#f59e0b',
  impaciente: '#ef4444',
  desconfiado: '#8b5cf6',
  fiel: '#0ea5e9',
}

const personalityLabels: Record<string, string> = {
  receptivo: 'Receptivo',
  cauteloso: 'Cauteloso',
  impaciente: 'Impaciente',
  desconfiado: 'Desconfiado',
  fiel: 'Fiel',
}

// Maps backend Portuguese mood strings to the frontend ChatMood type
const POSITIVE_MOODS = new Set(['feliz', 'satisfeito', 'cauteloso_positivo'])
const NEGATIVE_MOODS = new Set([
  'levemente_insatisfeito', 'preocupado', 'irritado',
  'hostil', 'decepcionado',
])

function mapMood(backendMood: string): ChatMood {
  if (POSITIVE_MOODS.has(backendMood)) return 'positive'
  if (NEGATIVE_MOODS.has(backendMood)) return 'negative'
  return 'neutral'
}

// Product types that support negotiation UI (mirrors backend NEGOTIABLE_TYPES)
const NEGOTIABLE_PRODUCT_TYPES = new Set([
  'credit_card', 'personal_loan', 'payroll_loan',
  'insurance', 'cdb', 'premium_savings',
])

// ═══════════════════════════════════════════════════════════════════
// Typing Indicator
// ═══════════════════════════════════════════════════════════════════

function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 6 }}
      className="flex items-center gap-2 px-3 py-2"
    >
      <div className="flex items-center gap-1 px-3 py-2 rounded-lg bg-muted/30 border border-border/30">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-emerald-400/60"
            animate={{ y: [0, -4, 0] }}
            transition={{
              repeat: Infinity,
              duration: 0.8,
              delay: i * 0.15,
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>
      <span className="text-[9px] font-mono text-muted-foreground/40 italic">
        digitando...
      </span>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// ChatPanel — Main chat panel component
// ═══════════════════════════════════════════════════════════════════

export const ChatPanel = forwardRef<ChatPanelRef, ChatPanelProps>(
  function ChatPanel({ client, sessionId, source, onLoanAccepted, onProductSold }, ref) {
    // ── State ──────────────────────────────────────────────────
    const [messages, setMessages] = useState<ChatMessage[]>([])
    const [currentOptions, setCurrentOptions] = useState<ChatDialogueOption[] | null>(null)
    const [chatState, setChatState] = useState<ChatState>('idle')
    const [activeProduct, setActiveProduct] = useState<Product | null>(null)
    const [turn, setTurn] = useState(0)
    const [totalTurns, setTotalTurns] = useState(0)
    const [goodTurns, setGoodTurns] = useState(0)
    const [badTurns, setBadTurns] = useState(0)
    const [negotiable, setNegotiable] = useState(false)
    const [isTyping, setIsTyping] = useState(false)
    const [showNegotiation, setShowNegotiation] = useState(false)

    const scrollRef = useRef<HTMLDivElement>(null)
    const serveClient = useGameStore((s) => s.serveClient)

    // ── Auto-scroll ────────────────────────────────────────────
    useEffect(() => {
      if (scrollRef.current) {
        requestAnimationFrame(() => {
          scrollRef.current?.scrollTo({
            top: scrollRef.current.scrollHeight,
            behavior: 'smooth',
          })
        })
      }
    }, [messages, isTyping, currentOptions, showNegotiation])

    // ── Helper: add message ────────────────────────────────────
    const addMessage = useCallback(
      (sender: ChatMessage['sender'], text: string, mood?: ChatMessage['mood']) => {
        setMessages((prev) => [...prev, createMessage(sender, text, mood)])
      },
      [],
    )

    // ── On mount: initial system message ───────────────────────
    useEffect(() => {
      if (source === 'queue' && client.demand_type) {
        const demandLabel = DEMAND_LABELS[client.demand_type] || client.demand_type
        addMessage('system', `Cliente ${client.name} selecionado. Demanda: ${demandLabel}`)
      } else if (source === 'portfolio') {
        addMessage('system', `Cliente ${client.name} da carteira selecionado. Navegue pelo catalogo para ofertar produtos.`)
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // ── startOffer ─────────────────────────────────────────────
    const startOffer = useCallback(
      async (product: Product) => {
        // Reset conversation state for new offer
        setActiveProduct(product)
        setChatState('active')
        setGoodTurns(0)
        setBadTurns(0)
        setShowNegotiation(false)

        addMessage('system', `Iniciando oferta: ${product.name}`)

        try {
          const response = await api.startChat(sessionId, client.id, product.id)

          // Client greeting
          addMessage('client', response.greeting, 'neutral')

          setCurrentOptions(response.options)
          setTurn(response.turn)
          setTotalTurns(response.total_turns)
          setNegotiable(NEGOTIABLE_PRODUCT_TYPES.has(product.product_type))
        } catch (error) {
          const msg = error instanceof Error ? error.message : 'Erro ao iniciar chat'
          addMessage('system', `Erro: ${msg}`)
          setChatState('idle')
          setActiveProduct(null)
        }
      },
      [sessionId, client.id, addMessage],
    )

    // ── Handle option selection ────────────────────────────────
    const handleSelectOption = useCallback(
      async (option: ChatDialogueOption) => {
        if (!activeProduct || chatState !== 'active') return

        // Add employee message
        addMessage('employee', option.text)

        // Track quality turns
        const newGood = option.quality === 'good' ? goodTurns + 1 : goodTurns
        const newBad = option.quality === 'bad' ? badTurns + 1 : badTurns
        setGoodTurns(newGood)
        setBadTurns(newBad)

        // Clear options while waiting
        setCurrentOptions(null)
        setIsTyping(true)
        setChatState('waiting_response')

        try {
          const response = await api.chatInteract(sessionId, client.id, {
            choice_id: option.id,
            choice_quality: option.quality,
            turn,
            total_turns: totalTurns,
            good_turns: newGood,
            bad_turns: newBad,
            product_id: activeProduct.id,
          })

          // Simulate typing delay (1-2s)
          const delay = 1000 + Math.random() * 1000
          await new Promise((resolve) => setTimeout(resolve, delay))

          setIsTyping(false)

          // Add client response with mapped mood
          const mappedMood = mapMood(response.client_response.mood)
          addMessage('client', response.client_response.text, mappedMood)

          const nextTurn = turn + 1
          setTurn(nextTurn)

          if (response.is_final) {
            // Resolve the offer
            await resolveOffer(activeProduct, newGood, newBad)
          } else {
            // Show next options or negotiation
            if (negotiable && nextTurn >= Math.floor(totalTurns * 0.6)) {
              setShowNegotiation(true)
            }
            setCurrentOptions(response.next_options)
            setChatState('active')
          }
        } catch (error) {
          setIsTyping(false)
          const msg = error instanceof Error ? error.message : 'Erro na interacao'
          addMessage('system', `Erro: ${msg}`)
          setChatState('active')
        }
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [activeProduct, chatState, turn, totalTurns, goodTurns, badTurns, negotiable, sessionId, client.id],
    )

    // ── Resolve offer ──────────────────────────────────────────
    const resolveOffer = useCallback(
      async (product: Product, finalGood: number, finalBad: number) => {
        setChatState('waiting_response')
        setCurrentOptions(null)
        setShowNegotiation(false)

        try {
          // Check if demand matches product type
          const demandProductMap: Record<string, string[]> = {
            loan_request: ['personal_loan', 'payroll_loan'],
            buy_card: ['credit_card'],
            buy_insurance: ['insurance'],
          }
          const matchingTypes = demandProductMap[client.demand_type] || []
          const demandMatch = matchingTypes.includes(product.product_type)

          const response = await api.chatResolve(sessionId, client.id, {
            product_id: product.id,
            good_turns: finalGood,
            bad_turns: finalBad,
            demand_match: demandMatch,
          })

          if (response.accepted) {
            addMessage('system', `Oferta aceita! ${response.message}`)

            // Notify parent that this product was sold
            onProductSold?.(product.id)

            // If it's a loan product and we have a callback, open the LoanProposalModal
            const isLoan = ['personal_loan', 'payroll_loan'].includes(product.product_type)
            if (isLoan && onLoanAccepted) {
              onLoanAccepted(client, product.id)
            } else {
              // Sell the product via store
              try {
                await serveClient(client.id, {
                  type: 'sell_product',
                  product_id: product.id,
                })
              } catch {
                // Store action may fail silently — product was still sold on backend
              }
            }
          } else {
            addMessage('system', `Oferta recusada. ${response.message}`)
          }

          setChatState('resolved')
          setActiveProduct(null)
        } catch (error) {
          const msg = error instanceof Error ? error.message : 'Erro ao resolver oferta'
          addMessage('system', `Erro: ${msg}`)
          setChatState('idle')
        }
      },
      [sessionId, client.id, client.demand_type, addMessage, serveClient, onLoanAccepted, onProductSold],
    )

    // ── Handle negotiation proposal ────────────────────────────
    const handleNegotiationPropose = useCallback(
      (proposal: { tier?: string; amount?: number; term?: number; rate?: number }) => {
        const parts: string[] = []
        if (proposal.tier) parts.push(`Categoria: ${proposal.tier}`)
        if (proposal.amount) {
          const formatted = proposal.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
          parts.push(`Valor: ${formatted}`)
        }
        if (proposal.term) parts.push(`Prazo: ${proposal.term} meses`)
        if (proposal.rate) parts.push(`Taxa: ${proposal.rate.toFixed(1)}% a.a.`)

        addMessage('employee', `Proposta: ${parts.join(' | ')}`)
        setShowNegotiation(false)

        // After proposing, treat it like a good-quality turn and continue
        const newGood = goodTurns + 1
        setGoodTurns(newGood)

        // If we're near the end, resolve
        if (turn >= totalTurns - 1 && activeProduct) {
          resolveOffer(activeProduct, newGood, badTurns)
        }
      },
      [addMessage, goodTurns, badTurns, turn, totalTurns, activeProduct, resolveOffer],
    )

    // ── Expose methods via ref ─────────────────────────────────
    useImperativeHandle(
      ref,
      () => ({
        startOffer,
        addSystemMessage: (text: string) => addMessage('system', text),
      }),
      [startOffer, addMessage],
    )

    // ── Personality indicator ──────────────────────────────────
    const personalityKey = client.personality || 'receptivo'
    const personalityColor = personalityColors[personalityKey] || '#71717a'
    const personalityLabel = personalityLabels[personalityKey] || personalityKey

    // ── Render ─────────────────────────────────────────────────
    return (
      <div className="flex flex-col h-full bg-black/20 border-l border-emerald-500/[0.08]">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-emerald-500/[0.08] bg-card/30">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-3.5 h-3.5 text-emerald-500/50" />
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-emerald-400/70">
              Chat
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Client name */}
            <span className="text-[9px] font-mono text-muted-foreground/60 truncate max-w-[120px]">
              {client.name.split(' ')[0]}
            </span>

            {/* Personality dot */}
            <div className="flex items-center gap-1">
              <motion.div
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor: personalityColor,
                  boxShadow: `0 0 4px ${personalityColor}60`,
                }}
                animate={{ opacity: [0.6, 1, 0.6] }}
                transition={{ repeat: Infinity, duration: 2.5 }}
                title={personalityLabel}
              />
            </div>

            {/* Turn counter */}
            {chatState !== 'idle' && chatState !== 'resolved' && totalTurns > 0 && (
              <span className="text-[8px] font-mono text-emerald-400/50 tabular-nums">
                {turn}/{totalTurns}
              </span>
            )}
          </div>
        </div>

        {/* Messages area */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto py-3 space-y-2 scrollbar-thin"
        >
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <ChatMessageBubble key={msg.id} message={msg} />
            ))}
          </AnimatePresence>

          {/* Typing indicator */}
          <AnimatePresence>
            {isTyping && <TypingIndicator />}
          </AnimatePresence>

          {/* Negotiation UI */}
          <AnimatePresence>
            {showNegotiation && activeProduct && (
              <ChatNegotiation
                product={activeProduct}
                client={client}
                onPropose={handleNegotiationPropose}
              />
            )}
          </AnimatePresence>
        </div>

        {/* Bottom area: choices or idle state */}
        <div className="border-t border-emerald-500/[0.08] bg-card/20">
          <AnimatePresence mode="wait">
            {/* Active choices */}
            {currentOptions && currentOptions.length > 0 && chatState === 'active' && (
              <ChatChoices
                options={currentOptions}
                onSelect={handleSelectOption}
                disabled={chatState !== 'active'}
              />
            )}

            {/* Idle state */}
            {chatState === 'idle' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center gap-2 py-6 px-4"
              >
                <Sparkles className="w-4 h-4 text-emerald-500/30" />
                <span className="text-[9px] font-mono text-muted-foreground/40 text-center leading-relaxed">
                  Selecione um produto no catalogo para iniciar a oferta
                </span>
              </motion.div>
            )}

            {/* Waiting for response */}
            {chatState === 'waiting_response' && !isTyping && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center justify-center py-4"
              >
                <span className="text-[9px] font-mono text-muted-foreground/40 italic">
                  Processando...
                </span>
              </motion.div>
            )}

            {/* Resolved state */}
            {chatState === 'resolved' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center gap-2 py-4 px-4"
              >
                <span className="text-[9px] font-mono text-muted-foreground/40 text-center">
                  Conversa finalizada. Selecione outro produto para nova oferta.
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    )
  },
)
