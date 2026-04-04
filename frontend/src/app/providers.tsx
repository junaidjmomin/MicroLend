'use client'

import { WagmiProvider } from 'wagmi'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { config } from '@/lib/wagmi'
import { useState } from 'react'
import { AnonAadhaarProvider } from '@anon-aadhaar/react'

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient())

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <AnonAadhaarProvider _useTestAadhaar={process.env.NEXT_PUBLIC_AADHAAR_TEST_MODE === 'true'}>
          {children}
        </AnonAadhaarProvider>
      </QueryClientProvider>
    </WagmiProvider>
  )
}
