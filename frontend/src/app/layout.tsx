import type { Metadata } from "next"
import { Outfit, JetBrains_Mono } from "next/font/google"
import { ThemeProvider } from "@/components/ThemeProvider"
import { ServiceWorkerCleanup } from "@/components/ServiceWorkerCleanup"
import "./globals.css"

const outfit = Outfit({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
})

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
})

export const metadata: Metadata = {
  title: "BankSim — Simulador Bancário Tycoon",
  description: "Gerencie seu banco, atenda clientes, aprove empréstimos e construa seu império financeiro.",
  other: {
    "gpu-preference": "high-performance",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Request dedicated GPU for WebGL/Canvas rendering */}
        <meta name="gpu-preference" content="high-performance" />
        {/* Chromium: prefer discrete GPU */}
        <meta httpEquiv="origin-trial" content="" />
      </head>
      <body className={`${outfit.variable} ${jetbrainsMono.variable} font-sans antialiased`}>
        <ServiceWorkerCleanup />
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
