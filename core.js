export function offers(data) {
  if (!Array.isArray(data?.data))
    throw Error("Expected a /v1/models catalog with a data array.");
  const rows = [];
  for (const m of data.data) {
    if (!Array.isArray(m?.peers)) continue;
    for (const p of m.peers) {
      if (
        (p?.type ?? m.type) !== "text" ||
        !p?.peerId ||
        !p.serviceId ||
        p.unitBillingModels
      )
        continue;
      const price = (x) => (Number.isFinite(x) && x >= 0 ? x : null);
      const score = p.effectiveReputationScore;
      rows.push({
        name: String(p.displayName || p.provider || p.peerId),
        id: String(p.peerId),
        model: String(m.id || p.serviceId),
        route: p.peerId + "@" + p.serviceId,
        health: p.health?.status || "unknown",
        score:
          Number.isFinite(score) && score >= 0 && score <= 100 ? score : null,
        input: price(p.inputUsdPerMillion),
        output: price(p.outputUsdPerMillion),
        cache: price(p.cachedInputUsdPerMillion),
      });
    }
  }
  return rows;
}
export function reason(r, min, cap) {
  if (r.health === "failing") return "Failing";
  if (r.score === null) return "Unscored";
  if (r.score < min) return "Low trust";
  if (r.input === null || r.output === null) return "No price";
  if (r.input > cap) return "Over cap";
  return "Pass";
}
