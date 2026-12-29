export function market(data) {
  if (!Array.isArray(data?.offerings) || !data.offerings.length)
    throw Error("Missing Antscan offerings");
  const capped =
    data.offerings.length >= 5000 ||
    data.totals?.activeOfferings > data.offerings.length;
  const rows = [];
  for (const p of data.offerings) {
    if (!Array.isArray(p?.protocols)) throw Error("Incomplete public catalog");
    if (
      p.hasPricedUnits ||
      !p.protocols.some((k) =>
        [
          "openai-chat-completions",
          "anthropic-messages",
          "openai-responses",
        ].includes(k),
      )
    )
      continue;
    if (
      ![p.peerId, p.provider, p.service].every(
        (k) => typeof k === "string" && k.length && !/[\s@\x00-\x1f]/.test(k),
      )
    )
      throw Error("Invalid public offer ID");
    const price = (n) => (Number.isFinite(n) && n >= 0 ? n : null);
    rows.push({
      id: p.peerId,
      provider: p.provider,
      name: String(p.sellerName || p.peerId),
      model: p.service,
      route: p.peerId + "@" + p.service + "@" + p.provider,
      market: true,
      protocols: p.protocols.filter((t) => typeof t === "string"),
      capped,
      score:
        p.sellerOnChainReputationScore <= 100
          ? price(p.sellerOnChainReputationScore)
          : null,
      input: price(p.inputUsdPerMillion),
      cache: price(p.cachedInputUsdPerMillion),
      output: price(p.outputUsdPerMillion),
      health: "unknown",
      seen: price(p.lastSeenAtMs),
    });
  }
  if (!rows.length) throw Error("No comparable public text offers");
  return rows;
}
export function estimate(r, input, cached, output) {
  if (
    ![input, cached, output].every(
      (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9,
    ) ||
    cached > input
  )
    throw Error(
      "Use whole token counts up to one billion. Cached input cannot exceed total input.",
    );
  if (
    (input > cached && r.input == null) ||
    (cached && r.cache == null) ||
    (output && r.output == null)
  )
    return null;
  return (
    ((input - cached) * r.input + cached * r.cache + output * r.output) / 1e6
  );
}
export function evidence(stars, years) {
  if (
    !stars.every((s) => Number.isSafeInteger(s) && s >= 0) ||
    !Number.isFinite(years) ||
    years < 0
  )
    throw Error("Check stars and age.");
  const eligible = years >= 0.25 ? stars.filter((n) => n >= 5) : [];
  return {
    stars: Math.min(
      40,
      eligible.reduce((sum, n) => sum + Math.log2(1 + Math.min(n, 500)), 0),
    ),
    breadth: Math.min(20, 2.5 * eligible.length),
    age: eligible.length ? Math.min(10, (10 * years) / 3) : 0,
  };
}
export function offers(data) {
  if (data?.offerings) return market(data);

  if (!Array.isArray(data?.data))
    throw Error("Expected a /v1/models catalog with a data array.");
  if (!data.data.length || data.has_more || data.truncated)
    throw Error("Incomplete catalog. The previous snapshot is unchanged.");
  const rows = [];
  for (const m of data.data) {
    if (m?.type && m.type !== "text") continue;
    if (!Array.isArray(m?.peers) || !m.peers.length)
      throw Error(
        "Incomplete peer information. The previous snapshot is unchanged.",
      );
    for (const p of m.peers) {
      if (p?.unitBillingModels || (p?.type ?? m.type) !== "text") continue;
      if (
        ![p?.peerId, p?.serviceId].every(
          (s) =>
            typeof s === "string" && s.length > 0 && !/[\s@\x00-\x1f]/.test(s),
        )
      )
        throw Error("Invalid routing ID. The previous snapshot is unchanged.");
      const price = (x) => (Number.isFinite(x) && x >= 0 ? x : null);
      const score = p.effectiveReputationScore;
      rows.push({
        seen: price(p.health?.checkedAt),
        latency: price(p.performance?.firstTokenMsP50),
        speed: price(p.performance?.tokensPerSecondP50),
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
  if (!rows.length)
    throw Error(
      "No comparable text offers. The previous snapshot is unchanged.",
    );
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
  if (Boolean(previous[0]?.market) !== Boolean(current[0]?.market))
    throw Error(
      "Use two buyer snapshots or two Antscan snapshots. Their scores and IDs differ.",
    );
  if (previous[0]?.capped || current[0]?.capped)
    throw Error("Capped public results. Comparison disabled.");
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
  if (rows[0]?.market)
    return {
      observedAt,
      totals: {
        activeOfferings: rows[0].capped ? rows.length + 1 : rows.length,
      },
      offerings: rows.map((r) => ({
        peerId: r.id,
        service: r.model,
        provider: r.provider,
        sellerName: r.name,
        protocols: r.protocols,
        sellerOnChainReputationScore: r.score,
        inputUsdPerMillion: r.input,
        cachedInputUsdPerMillion: r.cache,
        outputUsdPerMillion: r.output,
        lastSeenAtMs: r.seen,
      })),
    };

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
          health: { status: r.health, checkedAt: r.seen },
          performance: {
            firstTokenMsP50: r.latency,
            tokensPerSecondP50: r.speed,
          },
          effectiveReputationScore: r.score,
          inputUsdPerMillion: r.input,
          outputUsdPerMillion: r.output,
          cachedInputUsdPerMillion: r.cache,
        },
      ],
    })),
  };
}
