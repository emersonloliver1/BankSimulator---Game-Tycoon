"use client"

import { ComputerScreenShell } from "./ComputerScreenShell"
import { DepositScreen } from "./DepositScreen"
import { WithdrawalScreen } from "./WithdrawalScreen"
import { ComplaintScreen } from "./ComplaintScreen"
import { ProductSaleScreen } from "./ProductSaleScreen"
import { LoanScreen } from "./LoanScreen"
import { AccountOpeningScreen } from "./AccountOpeningScreen"
import { LimitIncreaseScreen } from "./LimitIncreaseScreen"
import { CDBInvestmentScreen } from "./CDBInvestmentScreen"
import { MortgageScreen } from "./MortgageScreen"
import { WorkingCapitalScreen } from "./WorkingCapitalScreen"
import { PensionScreen } from "./PensionScreen"
import type { Client } from "@/lib/types"

const SCREEN_CONFIG: Record<string, { title: string }> = {
  open_account: { title: "Abertura de Conta" },
  deposit: { title: "Deposito" },
  withdrawal: { title: "Saque" },
  complaint: { title: "Reclamacao" },
  buy_insurance: { title: "Venda de Seguro" },
  buy_card: { title: "Venda de Cartao" },
  loan_request: { title: "Solicitacao de Credito" },
  limit_increase: { title: "Aumento de Limite" },
  invest_cdb: { title: "Investimento CDB" },
  request_mortgage: { title: "Financiamento Imobiliário" },
  request_working_capital: { title: "Capital de Giro" },
  buy_pension: { title: "Previdência Privada" },
}

interface ComputerScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
  onOpenLoanProposal: (client: Client) => void
}

export function ComputerScreen({ client, sessionId, onClose, onOpenLoanProposal }: ComputerScreenProps) {
  const config = SCREEN_CONFIG[client.demand_type]
  if (!config) return null

  function renderContent() {
    switch (client.demand_type) {
      case "open_account":
        return <AccountOpeningScreen client={client} sessionId={sessionId} onClose={onClose} onOpenLoanProposal={onOpenLoanProposal} />
      case "deposit":
        return <DepositScreen client={client} sessionId={sessionId} onClose={onClose} />
      case "withdrawal":
        return <WithdrawalScreen client={client} sessionId={sessionId} onClose={onClose} />
      case "complaint":
        return <ComplaintScreen client={client} sessionId={sessionId} onClose={onClose} />
      case "buy_insurance":
      case "buy_card":
        return <ProductSaleScreen client={client} sessionId={sessionId} onClose={onClose} />
      case "loan_request":
        return <LoanScreen client={client} sessionId={sessionId} onClose={onClose} onOpenLoanProposal={onOpenLoanProposal} />
      case "limit_increase":
        return <LimitIncreaseScreen client={client} sessionId={sessionId} onClose={onClose} />
      case "invest_cdb":
        return <CDBInvestmentScreen client={client} sessionId={sessionId} onClose={onClose} />
      case "request_mortgage":
        return <MortgageScreen client={client} sessionId={sessionId} onClose={onClose} />
      case "request_working_capital":
        return <WorkingCapitalScreen client={client} sessionId={sessionId} onClose={onClose} />
      case "buy_pension":
        return <PensionScreen client={client} sessionId={sessionId} onClose={onClose} />
      default:
        return null
    }
  }

  return (
    <ComputerScreenShell
      client={client}
      sessionId={sessionId}
      title={config.title}
      onClose={onClose}
    >
      {renderContent()}
    </ComputerScreenShell>
  )
}

