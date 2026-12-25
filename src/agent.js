#!/usr/bin/env node
// Base Market Scout: an autonomous agent that buys live market data with
// vAPI Call (x402, settled in Base USDC) and writes a momentum brief.
//
// Flow, with no mocked data anywhere:
//   1. `vapi search`   - discover the CoinGecko listing on vAPI Call
//   2. `vapi inspect`  - read its request contract and quoted price (free)
//   3. budget guard    - refuse to pay above --max-usd
//   4. `vapi pay`      - sign one USDC authorization on Base, get live prices
//   5. score + report  - rank assets, write report.json and report.md
//
// The wallet key never leaves this machine: the vapi CLI signs locally
// under its own per-call and per-day spend caps.

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeFile } from "node:fs/promises";
import { rankAssets, briefLine } from "./signal.js";

const run = promisify(execFile);

function parseArgs(argv) {
  const args = { assets: "bitcoin,ethereum", maxUsd: 0.01, dryRun: false, out: "." };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--assets") args.assets = argv[++i];
    else if (argv[i] === "--max-usd") args.maxUsd = Number(argv[++i]);
    else if (argv[i] === "--out") args.out = argv[++i];
    else if (argv[i] === "--dry-run") args.dryRun = true;
    else if (argv[i] === "--help") args.help = true;
  }
  return args;
}

async function vapi(argv) {
  const bin = process.env.VAPI_BIN || "vapi";
  const { stdout } = await run(bin, argv, { timeout: 120000, maxBuffer: 4 * 1024 * 1024 });
  return JSON.parse(stdout);
}

function quotedUsd(inspect) {
  const match = String(inspect.price ?? "").match(/[\d.]+/);
  return match ? Number(match[0]) : NaN;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log("Usage: node src/agent.js [--assets bitcoin,ethereum] [--max-usd 0.01] [--dry-run] [--out .]");
    return;
  }

  console.log("[scout] goal: live momentum brief for", args.assets);
  console.log("[scout] budget guard: never pay more than $" + args.maxUsd + " for one call");

  const search = await vapi(["search", "CoinGecko", "--limit", "5", "--json"]);
  const listing = (search.items ?? []).find((i) => i.ref === "coingecko-x402");
  if (!listing) throw new Error("CoinGecko listing not found on vAPI Call");
  console.log("[scout] discovered listing:", listing.ref, "-", listing.card?.title ?? "");

  const inspect = await vapi(["inspect", "coingecko-x402", "--json"]);
  const price = quotedUsd(inspect);
  console.log("[scout] inspect:", inspect.name, inspect.method, "quoted $" + price,
    "network", inspect.payment?.network, "payTo", inspect.payment?.payTo);
  if (!(price > 0) || price > args.maxUsd) {
    throw new Error(`quoted $${price} exceeds budget guard $${args.maxUsd}; not paying`);
  }

  if (args.dryRun) {
    console.log("[scout] dry-run: quote is inside budget, stopping before payment");
    return;
  }

  const body = {
    ids: args.assets,
    vs_currencies: "usd",
    include_24hr_vol: "true",
    include_market_cap: "true",
    include_24hr_change: "true",
    include_last_updated_at: "true",
  };
  console.log("[scout] paying vAPI Call x402 endpoint on Base (USDC)...");
  const paid = await vapi([
    "pay", "coingecko-x402",
    "--endpoint", inspect.name,
    "--body", JSON.stringify(body),
    "--max", String(args.maxUsd),
    "--json",
  ]);

  const prices = paid.body ?? paid.response ?? paid.data;
  const payment = paid.payment ?? {};
  const tx = payment.transaction ?? payment.txHash ?? payment.settlement?.transaction ?? null;
  if (!prices || typeof prices !== "object") {
    throw new Error("paid call returned no price body: " + JSON.stringify(paid).slice(0, 400));
  }

  const ranked = rankAssets(prices);
  console.log("[scout] live prices received, momentum ranking:");
  for (const asset of ranked) console.log("  " + briefLine(asset));
  console.log("[scout] payment:", JSON.stringify(payment));
  if (tx) console.log("[scout] Base tx: https://basescan.org/tx/" + tx);

  const report = {
    generatedAt: new Date().toISOString(),
    goal: `live momentum brief for ${args.assets}`,
    source: "CoinGecko via vAPI Call (x402, Base USDC)",
    listing: "coingecko-x402",
    endpoint: inspect.name,
    quotedUsd: price,
    budgetGuardUsd: args.maxUsd,
    payment,
    baseTx: tx,
    basescan: tx ? `https://basescan.org/tx/${tx}` : null,
    ranking: ranked,
  };
  await writeFile(`${args.out}/report.json`, JSON.stringify(report, null, 2) + "\n");
  const md = [
    "# Base Market Scout brief",
    "",
    `Generated: ${report.generatedAt}`,
    `Source: ${report.source}, quoted $${price}, budget guard $${args.maxUsd}`,
    tx ? `Base payment tx: https://basescan.org/tx/${tx}` : "Base payment tx: see report.json",
    "",
    ...ranked.map((a) => `- ${briefLine(a)}`),
    "",
    "Not financial advice. Scores rank 24h momentum with a liquidity sanity check.",
    "",
  ].join("\n");
  await writeFile(`${args.out}/report.md`, md);
  console.log("[scout] wrote report.json and report.md to", args.out);
}

main().catch((error) => {
  console.error("[scout] failed:", error.message);
  process.exit(1);
});
