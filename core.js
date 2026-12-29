export function offers(data) {
  if (!Array.isArray(data?.data))
    throw Error("Expected a /v1/models catalog with a data array.");
  const rows = [];
  for (const m of data.data) {
    if (!Array.isArray(m?.peers)) continue;
    for (const p of m.peers) {
      if (
        (p?.type ?? m.type) !== "text" ||
        ![p?.peerId, p?.serviceId].every(
          (s) =>
            typeof s === "string" && s.length > 0 && !/[\s@\x00-\x1f]/.test(s),
        ) ||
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
        health:
          (typeof p.health?.status === "string" && p.health.status) ||
          "unknown",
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
export function reason(r, min, cap, requireHealthy = false) {
  if (r.health === "failing") return "Failing";
  if (requireHealthy && r.health !== "healthy") return "Unconfirmed";
  if (r.score === null) return "Unscored";
  if (r.score < min) return "Low trust";
  if (r.input === null || r.output === null) return "No price";
  if (r.input > cap) return "Over cap";
  return "Matches filters";
}

export function compare(previous, current) {
  const index = (rows) => {
    const map = new Map(rows.map((r) => [r.route, r]));
    if (map.size !== rows.length)
      throw Error("Duplicate routing ID. Comparison would be ambiguous.");
    return map;
  };
  const left = index(previous),
    right = index(current),
    changes = [];
  for (const route of new Set([...left.keys(), ...right.keys()])) {
    const before = left.get(route),
      after = right.get(route);
    const fields =
      before && after
        ? [
            "input",
            "cache",
            "output",
            "health",
            "score",
            "model",
            "name",
          ].filter((k) => before[k] !== after[k])
        : [];
    const status = !before
      ? "Added"
      : !after
        ? "Removed"
        : fields.some((k) => ["input", "cache", "output"].includes(k))
          ? "Repriced"
          : fields.length
            ? "Updated"
            : null;
    if (status) changes.push({ route, status, fields, before, after });
  }
  return changes;
}
// Only serialize fields used by the viewer, even if the buyer returned extra metadata.
export function snapshot(rows, observedAt) {
  return {
    observedAt,
    data: rows.map((r) => ({
      type: "text",
      id: r.model,
      peers: [
        {
          peerId: r.id,
          serviceId: r.route.split("@")[1],
          displayName: r.name,
          health: { status: r.health },
          effectiveReputationScore: r.score,
          inputUsdPerMillion: r.input,
          outputUsdPerMillion: r.output,
          cachedInputUsdPerMillion: r.cache,
        },
      ],
    })),
  };
}
