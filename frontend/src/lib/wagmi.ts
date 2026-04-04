import { createConfig, http } from 'wagmi'
import { sepolia, mainnet } from 'wagmi/chains'
import { injected, metaMask } from 'wagmi/connectors'

export const config = createConfig({
  chains: [sepolia, mainnet],
  connectors: [
    metaMask(),
    injected(),
  ],
  transports: {
    [sepolia.id]: http('REMOVED_CREDENTIAL'),
    [mainnet.id]: http(),
  },
})
