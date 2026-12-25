# Base Market Scout

An autonomous Base AI agent that buys live market data through
[vAPI Call](https://vapinetwork.ai) (x402, settled in Base USDC) and turns it
into a momentum brief. No API keys, no mocked responses: the agent discovers
the CoinGecko listing on vAPI Call, reads its quoted price, refuses to pay
above its budget guard, pays one x402 call from its own local wallet, scores
the live prices, and writes `report.json` + `report.md` with the Base
transaction hash as proof.

## Why this exists

Agents usually stop where an API key signup begins. With vAPI Call the agent
pays per request in USDC on Base, under spend caps it cannot exceed, and every
paid call leaves an onchain receipt. This repo is a small, original,
end-to-end example of that loop doing useful work: a momentum brief a trading
or research agent can consume.

## Reproduce in under 10 minutes

Requirements: Node.js 22+, and the vAPI CLI with a funded Base USDC wallet
(one call costs $0.005 at the time of writing).

```bash
npm i -g vapi-network   # the vapi CLI
vapi setup              # create a local wallet, keys stay on your machine
vapi fund               # add a little Base USDC (a few cents is enough)
git clone https://github.com/0xDsky/base-market-scout.git
cd base-market-scout
npm test                # unit tests for the scoring logic
node src/agent.js --dry-run          # discover + inspect + budget check, no payment
node src/agent.js                    # pay the live call and write the brief
node src/agent.js --assets bitcoin,ethereum,solana --max-usd 0.01
```

On a Linux server without a keyring, follow the vAPI docs for
`VAPI_VAULT_PASSWORD` before `vapi setup`.

## How it works

1. **Discover** - `vapi search "CoinGecko"` finds the verified
   `coingecko-x402` listing on vAPI Call.
2. **Inspect** - `vapi inspect coingecko-x402` returns the request contract,
   quoted price, network (`eip155:8453`, Base) and payee. Free.
3. **Budget guard** - if the quote is above `--max-usd` (default $0.01) the
   agent stops and pays nothing. The vAPI wallet's own per-call and per-day
   caps apply on top of this.
4. **Pay** - `vapi pay coingecko-x402 --endpoint simple_price --max 0.01`
   signs one USDC authorization locally; settlement lands on Base and the
   receipt carries the transaction hash.
5. **Score** - `src/signal.js` ranks assets by 24h momentum with a capped
   liquidity (turnover) sanity check, then writes the brief.

## Configuration

Copy `.env.example` to `.env` if you need overrides. The only variable is
`VAPI_BIN`, the path to the `vapi` CLI when it is not on your `PATH`.
No secrets belong in this repo: the wallet vault lives in `~/.vapi`, managed
by the vAPI CLI, and is never read by this code.

## Safety

- Spend is capped three times: `--max-usd`, the CLI `--max` quote check, and
  the wallet's per-call/per-day caps.
- The agent never signs anything except the single x402 payment the CLI
  prepares, and it prints the payment receipt and BaseScan link.
- Output is a data brief, not financial advice.

## License

MIT
