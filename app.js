import { $, fileInput, copy, note } from "./ui.js";
import {
  offers,
  reason,
  compare,
  snapshot,
  estimate,
  evidence,
} from "./core.js";
import before from "./before.json";
import after from "./after.json";
let baseline = null,
  observed,
  changes = [],
  baselineName = "",
  baselineRevision = 0;
const links = new Map();
function link(r) {
  const { dot, row } = links.get(r);
  document
    .querySelectorAll(".highlight")
    .forEach((e) => e.classList.remove("highlight"));
  dot?.classList.add("highlight");
  row.classList.add("highlight");
  $("inspect").textContent =
    r.model +
    " · " +
    r.name +
    " · score " +
    (r.score ?? "—") +
    " · input " +
    (r.input ?? "—") +
    " · " +
    r.health;
}
let rows = [],
  revision = 0;
function plot(rows, min, cap) {
  const graph = $("plot");
  const scored = rows.filter((r) => r.score !== null && r.input !== null);
  const max = scored.reduce((m, r) => Math.max(m, r.input), 0) || 1;
  const points = document.createDocumentFragment();
  function add(tag, left, bottom) {
    const el = document.createElement(tag);
    el.style.left = left;
    el.style.bottom = bottom;
    points.append(el);
    return el;
  }
  for (const value of [0, 50, 100])
    add("span", "-18px", value + "%").textContent = value;
  for (const x of [0, 0.5, 1])
    add("span", x * 100 + "%", "-14px").textContent =
      "$" + Number((max * x).toPrecision(3));
  for (const r of scored) {
    const dot = add("button", (r.input / max) * 100 + "%", r.score + "%");
    dot.className =
      reason(r, min, cap, $("healthy").checked) === "Matches filters"
        ? "pass"
        : "";
    dot.title =
      r.model +
      " · " +
      r.name +
      " · Score " +
      r.score +
      " · $" +
      r.input +
      "/M";
    dot.setAttribute("aria-label", dot.title);
    links.set(r, { dot });
    dot.onfocus = dot.onpointerenter = () => link(r);
    dot.onclick = () => {
      link(r);
      links.get(r).row.focus();
    };
  }
  graph.replaceChildren(points);
  $("missing").textContent =
    rows.length !== scored.length
      ? rows.length - scored.length + " missing price or score"
      : "";
}
function render() {
  links.clear();
  $("inspect").textContent = "Focus a point or row to inspect an offer.";
  $("ledger").replaceChildren();
  $("diff").hidden = !baseline;
  $("changed").disabled = !baseline;
  $("saveDiff").disabled = !baseline;
  $("clearBase").disabled = !baseline;
  try {
    changes = baseline ? compare(baseline, rows) : [];
  } catch (e) {
    changes = [];
    $("summary").textContent = e.message;
    $("saveDiff").disabled = true;
    $("changed").checked = false;
    $("changed").disabled = true;
  }
  const matches = (r) =>
    [r.id, r.model, r.name, r.route]
      .join(" ")
      .toLowerCase()
      .includes($("q").value.toLowerCase());
  const changed = new Map(changes.map((c) => [c.route, c.status]));
  if (baseline && !$("saveDiff").disabled) {
    const relevant = changes.filter(
      (c) => matches(c.after || c.before) || (c.before && matches(c.before)),
    );
    $("summary").textContent =
      "From " +
      baselineName +
      " · " +
      ["Added", "Removed", "Repriced", "Updated"]
        .map(
          (k) =>
            relevant.filter((c) => c.status === k).length +
            " " +
            k.toLowerCase(),
        )
        .join(" · ");
    for (const c of relevant.slice(0, 1000)) {
      const r = c.after || c.before,
        line = document.createElement("div");
      const detail = c.fields
        .map(
          (k) => k + " " + (c.before[k] ?? "—") + " → " + (c.after[k] ?? "—"),
        )
        .join(" · ");
      line.textContent =
        c.status +
        " · " +
        r.name +
        " · " +
        c.route +
        (detail ? " · " + detail : "");
      $("ledger").append(line);
    }
    if (relevant.length > 1000)
      $("ledger").append("Showing 1,000 changes. Export JSON for all.");
  }

  $("rows").replaceChildren();
  $("metrics").replaceChildren();
  $("plot").replaceChildren();
  $("missing").textContent = "";
  $("cheapest").textContent = "";
  try {
    const args = ["inTokens", "cached", "outTokens"].map(
      (id) => $(id).valueAsNumber,
    );
    for (const r of rows) r.cost = estimate(r, ...args);
  } catch (e) {
    note(e.message);
    return;
  }
  const min = $("trust").valueAsNumber,
    cap = $("max").value === "" ? Infinity : $("max").valueAsNumber;
  if (!(min >= 0 && min <= 100 && cap >= 0)) {
    note("Enter a minimum from 0 to 100 and a nonnegative cap.");
    return;
  }
  note("");
  let filtered = rows.filter(
    (r) => matches(r) && (!$("changed").checked || changed.has(r.route)),
  );
  let passing = filtered.filter(
    (r) => reason(r, min, cap, $("healthy").checked) === "Matches filters",
  );
  for (const [value, label] of [
    [new Set(filtered.map((r) => r.model)).size, "Models"],
    [new Set(filtered.map((r) => r.id)).size, "Sellers"],
    [filtered.length, "Offers"],
    [passing.length, "Matching"],
  ]) {
    const el = document.createElement("div");
    el.innerHTML =
      '<div class="big">' + value + "</div><small>" + label + "</small>";
    $("metrics").append(el);
  }
  if ($("only").checked) filtered = passing;
  const priced = filtered.filter((r) => r.cost !== null);
  if (priced.length)
    $("cheapest").textContent =
      "Lowest shown estimate · $" +
      priced.reduce((min, r) => Math.min(min, r.cost), Infinity).toFixed(6) +
      " · " +
      priced.length +
      " priced";
  else $("cheapest").textContent = "No complete price for these counts";
  filtered.sort((a, b) =>
    $("sort").value === "cost"
      ? (a.cost ?? Infinity) - (b.cost ?? Infinity)
      : $("sort").value === "model"
        ? a.model.localeCompare(b.model)
        : $("sort").value === "score"
          ? (b.score ?? -1) - (a.score ?? -1)
          : (a.input ?? Infinity) - (b.input ?? Infinity),
  );
  plot(filtered.slice(0, 1000), min, cap);
  for (const r of filtered.slice(0, 1000)) {
    let tr = $("rows").insertRow(),
      title = tr.insertCell();
    const b = document.createElement("b"),
      s = document.createElement("small");
    b.textContent = r.model;
    s.textContent = r.name + " · " + r.id.slice(0, 8);
    s.title = r.id;
    title.append(b, s);
    const stats = document.createElement("small");
    stats.textContent = [
      r.provider,
      r.seen && Number.isFinite(+new Date(r.seen))
        ? (r.market ? "Seen " : "Checked ") +
          new Date(r.seen).toISOString().slice(0, 16) +
          " UTC"
        : null,
      r.latency != null ? "First token " + r.latency + " ms" : null,
      r.speed != null ? r.speed + " tok/s" : null,
    ]
      .filter(Boolean)
      .join(" · ");
    if (stats.textContent) title.append(stats);
    const seller = document.createElement("button");
    seller.textContent = "Filter seller";
    seller.className = "seller";
    seller.onclick = () => {
      $("q").value = r.id;
      render();
    };
    title.append(seller);

    if (changed.has(r.route)) {
      const tag = document.createElement("small");
      tag.className = "pass";
      tag.textContent = changed.get(r.route);
      title.append(tag);
    }
    tr.tabIndex = 0;
    links.set(r, { ...links.get(r), row: tr });
    tr.onpointerenter = () => link(r);
    tr.addEventListener("focusin", () => link(r));

    for (const v of [
      r.score?.toFixed(2),
      r.cost?.toFixed(6),
      r.input,
      r.cache,
      r.output,
      r.health,
      reason(r, min, cap, $("healthy").checked),
    ]) {
      const td = tr.insertCell();
      td.textContent = v ?? "—";
      if (v === "Matches filters") td.className = "pass";
    }
    const btn = document.createElement("button");
    btn.className = "soft";
    btn.textContent = "Copy";
    if (r.market) {
      btn.textContent = "Seller link";
      btn.title = "Share public peer filter";
      btn.setAttribute("aria-label", "Copy public seller link for " + r.name);
      btn.onclick = () =>
        copy(
          "https://cmadd21mm.github.io/antscope/#seller=" +
            encodeURIComponent(r.id),
        );
      tr.insertCell().append(btn);
      continue;
    }
    btn.title = r.route;
    btn.setAttribute("aria-label", "Copy route " + r.route);
    btn.onclick = () => copy(r.route);
    tr.insertCell().append(btn);
  }
  if (!filtered.length) note("No matching text offers.");
  if (filtered.length > 1000)
    note("First 1,000 matches shown. Narrow the filter to see more.");
}
function show(data, label) {
  rows = offers(data);
  const market = !!rows[0].market;
  $("axis").textContent = $("scoreHead").textContent = market
    ? "On-chain score"
    : "Buyer trust";
  $("routeHead").textContent = market ? "Seller" : "Routing ID";
  $("healthy").disabled = market;
  if (market) $("healthy").checked = false;
  const time = data.collector?.lastPollCompletedAt ?? data.observedAt;
  $("provenance").textContent = market
    ? "Antscan · cached " +
      (time || "time unknown") +
      " · On-chain scores and advertised prices only. Buyer trust and health unavailable. Verify before routing." +
      (rows[0].capped ? " Incomplete catalog. Comparisons disabled." : "")
    : "Buyer catalog · Effective reputation per model. Missing health and timing stay unknown.";
  if (market) data = { ...data, observedAt: time };

  observed =
    typeof data.observedAt === "string" &&
    Number.isFinite(Date.parse(data.observedAt))
      ? new Date(data.observedAt).toISOString()
      : new Date().toISOString();

  $("source").textContent = label;
  render();
}
$("demo").onclick = () => {
  revision++;
  show(before, "Sample data");
};
$("open").onclick = () => $("file").click();
fileInput(async (f) => {
  const id = ++revision;
  let data;
  try {
    data = JSON.parse(await f.text());
  } catch {
    if (id === revision)
      note("Invalid JSON. The previous catalog is still shown.");
    return;
  }
  if (id === revision) show(data, "Imported · " + f.name);
});
$("refresh").onclick = async () => {
  const id = ++revision;
  note("Contacting local buyer…");
  try {
    const res = await fetch("http://127.0.0.1:8377/v1/models", {
      signal: AbortSignal.timeout(8000),
      redirect: "error",
      credentials: "omit",
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (id === revision)
      show(data, "Buyer · " + new Date().toLocaleTimeString());
  } catch {
    if (id === revision)
      note(
        "Could not read buyer. Import a snapshot using the instructions below the table. Previous data retained.",
      );
  }
};
for (const id of [
  "inTokens",
  "cached",
  "outTokens",
  "q",
  "sort",
  "only",
  "healthy",
  "max",
  "trust",
])
  $(id).oninput = render;

function pin(data, label) {
  baselineRevision++;
  baseline = data;
  baselineName = label;
  $("changed").checked = false;
  render();
}
$("pin").onclick = () => pin(rows, $("source").textContent + " · " + observed);
$("clearBase").onclick = () => pin(null, "");
$("changed").oninput = render;
$("pair").onclick = () => {
  revision++;
  $("q").value = "";
  pin(offers(before), "Earlier sample");
  show(after, "Later sample");
};
$("baseOpen").onclick = () => $("baseFile").click();
$("baseFile").onchange = async (e) => {
  const id = ++baselineRevision,
    f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    if (f.size > 25 * 1024 ** 2) throw Error();
    const data = JSON.parse(await f.text());
    if (id === baselineRevision) pin(offers(data), f.name);
  } catch {
    if (id === baselineRevision)
      note("Choose a valid baseline catalog under 25 MB.");
  }
};
function download(data, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download =
    "antscope-" + name + "-" + observed.replaceAll(":", "-") + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
$("saveCurrent").onclick = () => download(snapshot(rows, observed), "catalog");
$("saveDiff").onclick = () =>
  download({ baseline: baselineName, observed, changes }, "changes");

$("public").onclick = async () => {
  const id = ++revision;
  note("Requesting the cached public market…");
  try {
    const res = await fetch("https://antscan.co/api/marketplace?limit=5000", {
      signal: AbortSignal.timeout(25000),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
    if (!res.ok) throw Error("Antscan returned " + res.status);
    const data = await res.json();
    if (id === revision) show(data, "Public Antscan");
  } catch (e) {
    if (id === revision) note(e.message + " · Previous catalog retained.");
  }
};
function score() {
  try {
    const v = evidence(
      $("stars")
        .value.split(",")
        .map((k) => Number(k.trim())),
      $("years").valueAsNumber,
    );
    $("evidence").textContent =
      "Stars " +
      v.stars.toFixed(2) +
      " + breadth " +
      v.breadth.toFixed(2) +
      " + age " +
      v.age.toFixed(2) +
      " = " +
      (v.stars + v.breadth + v.age).toFixed(2) +
      " / 70";
  } catch (e) {
    $("evidence").textContent = e.message;
  }
}
$("stars").oninput = $("years").oninput = score;
score();
$("demo").click();
const seller = new URLSearchParams(location.hash.slice(1)).get("seller");
if (seller && /^[a-f0-9]{40}$/i.test(seller)) {
  $("q").value = seller;
  render();
  note("Choose Read public market to load this seller from Antscan.");
}
