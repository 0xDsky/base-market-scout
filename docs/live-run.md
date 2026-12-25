# Live run proof

Real end-to-end run of this agent against live vAPI Call, 25 Dec 2026.

- Listing: `coingecko-x402` (CoinGecko, verified), endpoint `simple_price`
- Quote inspected before paying: $0.005, network `eip155:8453` (Base mainnet)
- Budget guard: $0.01, payment signed locally by the vAPI CLI wallet
- Settlement: success, 5000 atomic USDC to the CoinGecko payee
- Base mainnet tx: https://basescan.org/tx/0x795d53e52edf4b816ef00e66cc1c62a20aea475390f8f1d8d57e31ef36158b6d
- Agent wallet (payer): 0xA2B43bd59BdC339660AaF213041849795C8a0B6C

Output brief from that run:

- bitcoin: $49324 (+4.80% 24h) score 42.1 - strong momentum
- solana: $61.21 (+3.65% 24h) score 37.4 - strong momentum
- ethereum: $1562.47 (+2.27% 24h) score 24.4 - positive momentum

Reproduce: `node src/agent.js --assets bitcoin,ethereum,solana --max-usd 0.01`
