'use client'

import { Check, RefreshCw, X } from 'lucide-react'

import type { LoanPaymentRead } from '@/lib/types'

import { formatMoney, getPaymentConfig } from './formatters'

export function PaymentTimeline({
  payments,
  highlightMissed,
}: {
  payments: LoanPaymentRead[]
  highlightMissed?: boolean
}) {
  const maxVisible = 12
  const hasOverflow = payments.length > maxVisible
  const visiblePayments = hasOverflow ? payments.slice(payments.length - maxVisible) : payments

  return (
    <div className="mt-2">
      <p className="mb-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Parcelas</p>
      <div className="grid grid-cols-8 gap-1">
        {hasOverflow && (
          <span className="flex items-center justify-center text-[9px] text-muted-foreground/60">...</span>
        )}
        {visiblePayments.map((payment) => {
          const config = getPaymentConfig(payment.status)
          const pulseMissed = highlightMissed && payment.status === 'missed'
          return (
            <div
              key={payment.id}
              title={`#${payment.installment_number} - ${formatMoney(payment.amount)} - ${payment.status}`}
              className={[
                'flex h-8 flex-col items-center justify-center rounded-md border text-[8px] font-bold',
                config.bg,
                config.border,
                config.text,
                pulseMissed ? 'animate-pulse ring-1 ring-red-500/40' : '',
              ].join(' ')}
            >
              {config.icon === 'check' && <Check className="h-2.5 w-2.5" />}
              {config.icon === 'x' && <X className="h-2.5 w-2.5" />}
              {config.icon === 'late' && <Check className="h-2.5 w-2.5" />}
              {config.icon === 'swap' && <RefreshCw className="h-2.5 w-2.5" />}
              {config.icon === 'clock' && <span className="text-[9px]">{payment.installment_number}</span>}
              <span className="text-[6px] leading-none opacity-60">{payment.installment_number}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
