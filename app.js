import { $, fileInput, copy, note } from "./ui.js";
import { offers, reason } from "./core.js";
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
    const dot = add("i", (r.input / max) * 100 + "%", r.score + "%");
    dot.className =
      reason(r, min, cap, $("healthy").checked) === "Pass" ? "pass" : "";
    dot.title =
      r.model +
      " · " +
      r.name +
      " · Trust " +
      r.score +
      " · $" +
      r.input +
      "/M";
  }
  graph.replaceChildren(points);
  $("missing").textContent =
    rows.length !== scored.length
      ? rows.length - scored.length + " missing price or trust"
      : "";
}
function render() {
  $("rows").replaceChildren();
  $("metrics").replaceChildren();
  $("plot").replaceChildren();
  $("missing").textContent = "";
  const min = $("trust").valueAsNumber,
    cap = $("max").value === "" ? Infinity : $("max").valueAsNumber;
  if (!(min >= 0 && min <= 100 && cap >= 0)) {
    note("Enter a minimum from 0 to 100 and a nonnegative cap.");
    return;
  }
  note("");
  let filtered = rows.filter((r) =>
    [r.id, r.model, r.name, r.route]
      .join(" ")
      .toLowerCase()
      .includes($("q").value.toLowerCase()),
  );
  let passing = filtered.filter(
    (r) => reason(r, min, cap, $("healthy").checked) === "Pass",
  );
  for (const [value, label] of [
    [new Set(filtered.map((r) => r.model)).size, "Models"],
    [new Set(filtered.map((r) => r.id)).size, "Sellers"],
    [filtered.length, "Offers"],
    [passing.length, "Passing"],
  ]) {
    const el = document.createElement("div");
    el.innerHTML =
      '<div class="big">' + value + "</div><small>" + label + "</small>";
    $("metrics").append(el);
  }
  if ($("only").checked) filtered = passing;
  filtered.sort((a, b) =>
    $("sort").value === "model"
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
    for (const v of [
      r.score?.toFixed(2),
      r.input,
      r.cache,
      r.output,
      r.health,
      reason(r, min, cap, $("healthy").checked),
    ]) {
      const td = tr.insertCell();
      td.textContent = v ?? "—";
      if (v === "Pass") td.className = "pass";
    }
    const btn = document.createElement("button");
    btn.className = "soft";
    btn.textContent = "Copy";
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
  $("source").textContent = label;
  render();
}
$("demo").onclick = () => {
  revision++;
  show(
    {
      data: ["atlas-32b", "spruce-mini", "vale-70b"].map((id, i) => ({
        id,
        type: "text",
        peers: ["Seabird", "Tern"].map((displayName, j) => ({
          displayName,
          peerId: (j ? "b" : "a").repeat(40),
          serviceId: id,
          inputUsdPerMillion: [0.8, 0.14, 1.25, 0.62, 0.1, 1.05][i + j * 3],
          outputUsdPerMillion: [2, 0.5, 4][i],
          cachedInputUsdPerMillion: j ? 0.05 : null,
          effectiveReputationScore: [
            [81, 62],
            [76, 42],
            [null, 58],
          ][i][j],
          health: {
            status:
              j && i === 2 ? "failing" : i === 1 && !j ? "unknown" : "healthy",
          },
        })),
      })),
    },
    "Sample data",
  );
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
for (const id of ["q", "sort", "only", "healthy", "max", "trust"])
  $(id).oninput = render;
$("demo").click();
