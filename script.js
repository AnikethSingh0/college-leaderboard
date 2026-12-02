// Put your CSV in the same folder as index.html. Change the name here if yours differs.
const CSV_FILES = ["students (1).csv", "student(1).csv", "students.csv", "students__1_.csv"];
const PAGE_SIZE = 25;
const MAX_SCORE = 500; // used only to scale the little progress bars
const $ = (id) => document.getElementById(id);
const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString("en-IN");

let students = [];   // enriched records
let ranked = [];     // all students sorted by chosen metric, with college rank
let page = 1;

/* ---------- Data prep ---------- */
function enrich(row) {
  const [roll, name, branch, scores, csvTotal] = row;
  const attempted = scores.filter((s) => s !== null);
  const sum = attempted.reduce((a, b) => a + b, 0);
  return {
    roll, name, branch, scores, csvTotal: csvTotal ?? 0,
    attempted: attempted.length,
    sum,
    avg: attempted.length ? sum / attempted.length : 0,
  };
}

function metricValue(s) { return s[$("metric").value]; }

function computeRanking() {
  ranked = [...students].sort((a, b) => metricValue(b) - metricValue(a) || a.name.localeCompare(b.name));
  let prev = null, rank = 0;
  ranked.forEach((s, i) => {          // ties share the same rank
    const v = metricValue(s);
    if (v !== prev) { rank = i + 1; prev = v; }
    s.rank = rank;
  });
}

/* ---------- Rendering ---------- */
function renderStats() {
  const active = students.filter((s) => s.attempted > 0);
  const top = ranked[0];
  const avg = active.length ? active.reduce((a, s) => a + s.avg, 0) / active.length : 0;
  const items = [
    [students.length.toLocaleString("en-IN"), "Total students"],
    [active.length.toLocaleString("en-IN"), "Attempted at least one"],
    [fmt(avg), "Avg. score (attempted)"],
    [top ? fmt(metricValue(top)) : "–", "Top score"],
  ];
  $("stats").innerHTML = items.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
}

function renderPodium() {
  const order = [1, 0, 2]; // silver, gold, bronze visually
  $("podium").innerHTML = order.map((i) => {
    const s = ranked[i]; if (!s) return "";
    return `<div class="pod p${i + 1}">
      <div class="medal">${i + 1}</div>
      <h3>${s.name}</h3><small>${s.branch} · ${s.roll}</small>
      <div class="pts">${fmt(metricValue(s))}</div>
    </div>`;
  }).join("");
}

function filtered() {
  const q = $("search").value.trim().toLowerCase();
  const b = $("branch").value;
  const hide = $("onlyActive").checked;
  return ranked.filter((s) =>
    (!b || s.branch === b) &&
    (!hide || s.attempted > 0) &&
    (!q || s.name.toLowerCase().includes(q) || s.roll.includes(q)));
}

function scoreCell(v) {
  if (v === null) return `<td class="num sc"><span class="abs">ABS</span></td>`;
  const w = Math.min(100, (v / MAX_SCORE) * 100);
  return `<td class="num sc"><span>${fmt(v)}</span><div class="bar"><i style="width:${w}%"></i></div></td>`;
}

function renderTable() {
  const list = filtered();
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  page = Math.min(page, pages);
  const slice = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  $("rows").innerHTML = slice.length ? slice.map((s) => `
    <tr>
      <td class="rank ${s.rank <= 3 ? "r" + s.rank : ""}">${s.rank <= 3 ? ["🥇", "🥈", "🥉"][s.rank - 1] : "#" + s.rank}</td>
      <td class="who"><b>${s.name}</b><small>${s.roll}</small></td>
      <td><span class="tag">${s.branch}</span></td>
      ${s.scores.map(scoreCell).join("")}
      <td class="num total">${fmt(metricValue(s))}</td>
    </tr>`).join("") : `<tr><td colspan="9" class="empty">No students match your filters.</td></tr>`;

  $("pageInfo").textContent = `Page ${page} of ${pages} · ${list.length.toLocaleString("en-IN")} students`;
  $("prev").disabled = page <= 1;
  $("next").disabled = page >= pages;
}

function refresh(resetPage = true) {
  if (resetPage) page = 1;
  computeRanking();
  renderStats();
  renderPodium();
  renderTable();
}

function load(rows) {
  students = rows.map(enrich);
  const branches = [...new Set(students.map((s) => s.branch))].sort();
  $("branch").innerHTML = `<option value="">All branches</option>` + branches.map((b) => `<option>${b}</option>`).join("");
  refresh();
}

/* ---------- CSV upload (same columns as your file) ---------- */
function parseCSV(text) {
  const out = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); out.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); out.push(row); }
  return out;
}

const toNum = (x) => { const n = parseFloat(x); return isNaN(n) ? null : n; };
const titleCase = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

function csvToRows(text) {
  const [head, ...body] = parseCSV(text);
  head[0] = head[0].replace(/^\uFEFF/, "");
  const ix = (n) => head.indexOf(n);
  return body.filter((r) => r.length > 5).map((r) => {
    const a1 = r[ix("assessment1")].split("|").map((x) => toNum(x.trim()));
    const a2 = r[ix("assessment2")].split("|").map((x) => toNum(x.trim())).slice(0, 2);
    return [r[ix("roll_no")], titleCase(r[ix("name")]), r[ix("branch")], [...a1, ...a2], toNum(r[ix("total_assessment")])];
  });
}

$("csvInput").addEventListener("change", async (e) => {
  const file = e.target.files[0]; if (!file) return;
  $("notice").hidden = true;
  load(csvToRows(await file.text()));
});

/* ---------- Auto-load the CSV that sits in the same folder ---------- */
async function loadFromFolder() {
  for (const name of CSV_FILES) {
    try {
      const res = await fetch(encodeURI(name));
      if (res.ok) return load(csvToRows(await res.text()));
    } catch (_) { /* try next name */ }
  }
  const n = $("notice");
  n.hidden = false;
  n.innerHTML = `Couldn't read <b>${CSV_FILES[0]}</b>. Browsers block file loading when you double-click the HTML —
    run a local server in this folder (<code>python -m http.server</code>, then open <code>localhost:8000</code>),
    or use <b>Load CSV</b> above.`;
}

/* ---------- Events ---------- */
["search", "branch", "onlyActive"].forEach((id) => $(id).addEventListener("input", () => { page = 1; renderTable(); }));
$("metric").addEventListener("change", () => refresh());
$("prev").addEventListener("click", () => { page--; renderTable(); window.scrollTo({ top: 300, behavior: "smooth" }); });
$("next").addEventListener("click", () => { page++; renderTable(); window.scrollTo({ top: 300, behavior: "smooth" }); });

/* Theme toggle (remembers choice for this tab) */
const root = document.documentElement;
root.dataset.theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
$("themeBtn").addEventListener("click", () => { root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; });

loadFromFolder();
