"use client"

import { useState, useCallback } from "react"
import { createPortal } from "react-dom"
import type { Client, CompleteRegistrationResponse, DemandType } from "@/lib/types"
import { getFollowUpDemandTypeForProduct, getFollowUpLabel } from "@/lib/credit-flow"
import type { RegistrationResult } from "./types"
import { CompletionScreen } from "./CompletionScreen"
import { DirectLoanContract } from "./DirectLoanContract"
import { LoanProposalModal } from "@/components/game/LoanProposalModal"
import { ComputerScreen } from "@/components/game/computer-screen"

interface PostRegistrationFlowProps {
  sessionId: number
  client: Client
  completionResult: CompleteRegistrationResponse
  pendingCreditProduct: { id: number; product_type: string } | null
  pendingCDBProduct: { id: number; product_type: string } | null
  onComplete: (result: RegistrationResult) => void
}

export function PostRegistrationFlow({
  sessionId,
  client,
  completionResult,
  pendingCreditProduct,
  pendingCDBProduct,
  onComplete,
}: PostRegistrationFlowProps) {
  const [showCreditFlow, setShowCreditFlow] = useState(false)
  const [showCDBModal, setShowCDBModal] = useState(false)
  const [creditDone, setCreditDone] = useState(false)
  const [cdbDone, setCDBDone] = useState(false)
  const pendingCreditDemandType = getFollowUpDemandTypeForProduct(pendingCreditProduct)
  const pendingCreditLabel = getFollowUpLabel(pendingCreditDemandType)

  const handleLoanComplete = useCallback(() => {
    setShowCreditFlow(false)
    setCreditDone(true)
  }, [])

  const handleCDBClose = useCallback(() => {
    setShowCDBModal(false)
    setCDBDone(true)
  }, [])

  // Pre-approved loans use DirectLoanContract inline
  if (completionResult.pre_approved_loans?.length) {
    return (
      <>
        <DirectLoanContract
          sessionId={sessionId}
          clientId={client.id}
          clientName={client.name}
          preApprovedLoans={completionResult.pre_approved_loans}
          completionResult={completionResult}
          onComplete={(contracted) => onComplete({ approved: true, loanContracted: contracted })}
          onOpenCreditFlow={pendingCreditProduct && pendingCreditDemandType && pendingCreditDemandType !== "loan_request" && !creditDone
            ? () => setShowCreditFlow(true)
            : undefined}
          creditFlowLabel={pendingCreditLabel}
        />

        {showCreditFlow && pendingCreditProduct && pendingCreditDemandType && createPortal(
          <ComputerScreen
            client={{
              ...client,
              is_bank_client: true,
              demand_type: pendingCreditDemandType as DemandType,
              demand_details: {
                ...client.demand_details,
                product_id: pendingCreditProduct.id,
              },
            }}
            sessionId={sessionId}
            onClose={() => { setShowCreditFlow(false); setCreditDone(true) }}
            onOpenLoanProposal={() => {}}
          />,
          document.body,
        )}
      </>
    )
  }

  return (
    <>
      <CompletionScreen
        result={completionResult}
        clientName={client.name}
        pendingCreditLabel={pendingCreditProduct ? pendingCreditLabel : undefined}
        onClose={() => onComplete({ approved: true })}
        onOpenCreditFlow={pendingCreditProduct && !creditDone ? () => setShowCreditFlow(true) : undefined}
        onOpenCDBInvestment={pendingCDBProduct && !cdbDone ? () => setShowCDBModal(true) : undefined}
        creditDone={creditDone}
        cdbDone={cdbDone}
      />

      {showCreditFlow && pendingCreditProduct && pendingCreditDemandType && createPortal(
        pendingCreditDemandType === "loan_request" ? (
          <LoanProposalModal
            client={{
              ...client,
              is_bank_client: true,
              demand_type: "loan_request" as DemandType,
              demand_details: {
                ...client.demand_details,
                product_id: pendingCreditProduct.id,
              },
            }}
            sessionId={sessionId}
            productId={pendingCreditProduct.id}
            onComplete={handleLoanComplete}
            onClose={() => setShowCreditFlow(false)}
          />
        ) : (
          <ComputerScreen
            client={{
              ...client,
              is_bank_client: true,
              demand_type: pendingCreditDemandType as DemandType,
              demand_details: {
                ...client.demand_details,
                product_id: pendingCreditProduct.id,
              },
            }}
            sessionId={sessionId}
            onClose={() => setShowCreditFlow(false)}
            onOpenLoanProposal={() => {}}
          />
        ),
        document.body,
      )}

      {showCDBModal && pendingCDBProduct && createPortal(
        <ComputerScreen
          client={{
            ...client,
            is_bank_client: true,
            demand_type: "invest_cdb" as DemandType,
          }}
          sessionId={sessionId}
          onClose={handleCDBClose}
          onOpenLoanProposal={() => {}}
        />,
        document.body,
      )}
    </>
  )
}
