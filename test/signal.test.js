import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreAsset, rankAssets } from "../src/signal.js";

test("liquid mover outranks flat asset", () => {
  const mover = scoreAsset({ usd_24h_change: 5, usd_24h_vol: 1e9, usd_market_cap: 1e11 });
  const flat = scoreAsset({ usd_24h_change: 0, usd_24h_vol: 1e9, usd_market_cap: 1e11 });
  assert.ok(mover.score > flat.score);
  assert.equal(mover.stance, "strong momentum");
});

test("drawdown is labelled, thin volume cannot fake liquidity", () => {
  const crash = scoreAsset({ usd_24h_change: -8, usd_24h_vol: 1e12, usd_market_cap: 1e10 });
  assert.equal(crash.stance, "sharp drawdown");
  assert.ok(crash.turnover > 1);
});

test("ranking sorts by score and drops non-price rows", () => {
  const ranked = rankAssets({
    bitcoin: { usd: 100, usd_24h_change: 1, usd_24h_vol: 10, usd_market_cap: 1000 },
    ethereum: { usd: 10, usd_24h_change: 6, usd_24h_vol: 10, usd_market_cap: 1000 },
    junk: { note: "no price" },
  });
  assert.deepEqual(ranked.map((r) => r.id), ["ethereum", "bitcoin"]);
});
