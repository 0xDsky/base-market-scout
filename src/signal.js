// Pure scoring logic, kept separate from I/O so it is unit-testable.

export function scoreAsset(asset) {
  const change = Number(asset.usd_24h_change ?? 0);
  const volume = Number(asset.usd_24h_vol ?? 0);
  const marketCap = Number(asset.usd_market_cap ?? 0);
  const turnover = marketCap > 0 ? volume / marketCap : 0;

  // Momentum dominates; turnover is a liquidity sanity check, capped so a
  // thin, spiky asset cannot outrank a liquid mover on volume alone.
  const momentum = Math.max(-10, Math.min(10, change)) * 8;
  const liquidity = Math.min(20, turnover * 100);
  const score = Math.round((momentum + liquidity) * 10) / 10;

  let stance = "watch";
  if (score >= 25) stance = "strong momentum";
  else if (score >= 10) stance = "positive momentum";
  else if (score <= -25) stance = "sharp drawdown";
  else if (score <= -10) stance = "negative momentum";

  return { score, stance, turnover: Math.round(turnover * 10000) / 10000 };
}

export function rankAssets(prices) {
  return Object.entries(prices)
    .filter(([, v]) => v && typeof v.usd === "number")
    .map(([id, v]) => ({ id, ...v, ...scoreAsset(v) }))
    .sort((a, b) => b.score - a.score);
}

export function briefLine(asset) {
  const change = Number(asset.usd_24h_change ?? 0);
  const sign = change >= 0 ? "+" : "";
  return `${asset.id}: $${asset.usd} (${sign}${change.toFixed(2)}% 24h) score ${asset.score} - ${asset.stance}`;
}
