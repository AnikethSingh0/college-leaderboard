const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
const ord = y => ['1st', '2nd', '3rd', '4th'][y - 1];

let S = [], BR = [], BG = {}, M = {}, tab = 'ALL', q = '', yr = '', shown = 25;

/* ---------- CSV ---------- */
function parseCSV(t) {
  const rows = []; let r = [], f = '', inq = false;
  t = t.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inq) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else inq = false; } else f += c; }
    else if (c === '"') inq = true;
    else if (c === ',') { r.push(f); f = ''; }
    else if (c === '\n') { r.push(f); rows.push(r); r = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || r.length) { r.push(f); rows.push(r); }
  const h = rows[0].map(x => x.trim());
  return rows.slice(1).filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()])));
}

/* ---------- Scoring & ranking ---------- */
function build(d) {
  const A = d.total_assessment !== '' && !isNaN(+d.total_assessment)
    ? +d.total_assessment : [d.assessment1, d.assessment2, d.assessment3].reduce((a, v) => a + num(v), 0);
  const as = [d.assessment1, d.assessment2, d.assessment3].map(num), cm = num(d.communication_score), at = num(d.odd_sem_attendance);
  const hd = (u, re) => { const m = (u || '').match(re); return m ? decodeURIComponent(m[1]) : ''; };
  const now = new Date(), adm = 2000 + (+d.roll_no.slice(0, 2) || 24);
  const yr = Math.min(4, Math.max(1, now.getFullYear() - adm + (now.getMonth() >= 6 ? 1 : 0)));
  return {
    roll: d.roll_no, br: d.branch || 'NA', yr, A, as, cm, at, status: d.status || '-',
    lc: hd(d.leetcode, /leetcode\.com\/(?:u\/)?([^\/?#]+)/), cf: hd(d.codeforces, /codeforces\.com\/profile\/([^\/?#]+)/), cc: hd(d.codechef, /codechef\.com\/users\/([^\/?#]+)/),
    name: (d.name || '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()),
    links: [['LeetCode', d.leetcode], ['Codeforces', d.codeforces], ['CodeChef', d.codechef]].filter(l => /^https?:/.test(l[1])),
    score: Math.round(A)
  };
}
function rankList(l, key) { let p = null, r = 0; l.forEach((s, i) => { if (s.score !== p) { r = i + 1; p = s.score; } s[key] = r; }); }

function init(rows) {
  S = rows.filter(d => d.roll_no && d.name).map(build);
  S.sort((a, b) => b.score - a.score || a.roll.localeCompare(b.roll));
  rankList(S, 'or');
  BG = {}; M = {};
  S.forEach(s => { (BG[s.br] = BG[s.br] || []).push(s); M[s.roll] = s; });
  BR = Object.keys(BG).sort((a, b) => BG[b].length - BG[a].length);
  BR.forEach(b => rankList(BG[b], 'bk'));
  tab = 'ALL'; shown = 25;
  metrics(); analytics(); render();
}

/* ---------- Rendering ---------- */
const avatar = (s, c = '') => `<span class="av ${c}" style="--h:${+s.roll % 360}">${esc(s.name.split(' ').map(w => w[0]).slice(0, 2).join(''))}</span>`;
const bar = (l, v) => `<div class="bar"><span>${l}</span><i><u style="width:${Math.min(100, Math.max(0, v * 100)).toFixed(0)}%"></u></i></div>`;
const AB = { LeetCode: 'lc', Codeforces: 'cf', CodeChef: 'cc' };
const chips = s => s.links.map(k => `<a class="chip ${AB[k[0]]}" href="${esc(k[1])}" target="_blank" rel="noopener" title="${k[0]} profile">${AB[k[0]].toUpperCase()}</a>`).join('') || '<span class="mut">-</span>';
const cls = st => /debar|hold|toh/i.test(st) ? 'bad' : /warn/i.test(st) ? 'warn' : '';

function metrics() {
  const tot = S.reduce((a, s) => a + s.score, 0);
  const top = BR.map(b => [b, BG[b].reduce((a, s) => a + s.score, 0) / BG[b].length]).sort((a, b) => b[1] - a[1])[0];
  $('#metrics').innerHTML = [[S.length.toLocaleString(), 'Active students'], [BR.length, 'Branches represented'],
    [tot.toLocaleString(), 'Total assessment marks'], [top ? top[0] : '-', 'Top branch by average points']]
    .map(m => `<div class="glass"><b>${m[0]}</b><span>${m[1]}</span></div>`).join('');
}

function analytics() {
  const avg = BR.map(b => [b, BG[b].reduce((a, s) => a + s.score, 0) / BG[b].length]).sort((a, b) => b[1] - a[1]);
  const mx = avg[0] ? avg[0][1] : 1;
  $('#anB').innerHTML = avg.map(a => `<div class="hb"><span>${a[0]}</span><i><u style="width:${a[1] / mx * 100}%"></u></i><span>${a[1].toFixed(0)}</span></div>`).join('');
  const st = {}; S.forEach(s => st[s.status] = (st[s.status] || 0) + 1);
  const e = Object.entries(st).sort((a, b) => b[1] - a[1]);
  $('#anS').innerHTML = e.map(a => `<div class="hb"><span title="${esc(a[0])}" style="overflow:hidden;text-overflow:ellipsis">${esc(a[0])}</span><i><u style="width:${a[1] / e[0][1] * 100}%"></u></i><span>${a[1]}</span></div>`).join('');
}

function render() {
  $('#tabs').innerHTML = ['ALL', ...BR].map(t => `<button role="tab" class="${t === tab ? 'on' : ''}" data-t="${t}">${t === 'ALL' ? 'Overall Leaderboard' : t}</button>`).join('');
  const base = tab === 'ALL' ? S : BG[tab] || [], rk = s => tab === 'ALL' ? s.or : s.bk;

  $('#podium').innerHTML = [1, 0, 2].map(i => base[i] ? [base[i], i] : null).filter(Boolean).map(([s, i]) =>
    `<button class="pc p${i + 1}" data-r="${s.roll}"><span class="medal">${['🥇', '🥈', '🥉'][i]}</span>${avatar(s, 'big')}<b>${esc(s.name)}</b><small>${s.roll}</small><span class="tag">${s.br}</span><strong>${s.score}</strong></button>`).join('');

  let l = base.filter(s => (!yr || s.yr == yr) && (!q || (s.name + ' ' + s.roll).toLowerCase().includes(q)));

  $('#tb').innerHTML = l.slice(0, shown).map(s => {
    const r = rk(s);
    return `<tr><td class="rk ${r < 4 ? 't' + r : ''}">${['🥇', '🥈', '🥉'][r - 1] || ''} #${r}</td>
    <td><div class="who">${avatar(s)}<div><b>${esc(s.name)}</b><small>${s.roll}</small></div></div></td>
    <td><span class="tag">${s.br} • ${ord(s.yr)} Year</span></td>
    <td class="bd">${bar('Test 1', s.as[0] / 500)}${bar('Test 2', s.as[1] / 500)}${bar('Test 3', s.as[2] / 500)}</td>
    <td>${chips(s)}</td><td class="sc">${s.score}</td><td><button class="btn sm" data-r="${s.roll}">View Profile Card</button></td></tr>`;
  }).join('') || '<tr><td colspan="7" class="empty">No students match. Clear the search or year filter to see everyone.</td></tr>';

  $('#count').textContent = `Showing ${Math.min(shown, l.length)} of ${l.length}`;
  $('#more').hidden = shown >= l.length;
}

function card(s) {
  const l = BG[s.br], pct = Math.max(1, Math.ceil(s.or / S.length * 100));
  const idx = l.findIndex(x => x.score === s.score), prev = l[idx - 1];
  let gap;
  if (s.bk > 10) gap = `You are ${l[9].score - s.score} marks away from the Top 10 in ${s.br}.`;
  else if (prev) gap = `You are in the Top 10 in ${s.br}. ${prev.score - s.score} marks to move up.`;
  else gap = `You lead ${s.br}. Keep the gap wide.`;
  const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  return `<div class="profile">
    <div class="ph">${avatar(s, 'big')}<div><h3>${esc(s.name)}</h3><small>${s.roll}</small><span class="tag">${s.br} • ${ord(s.yr)} Year</span></div></div>
    <div class="stats"><div><b>#${s.or}</b><span>Overall rank</span></div><div><b>#${s.bk}</b><span>${s.br} rank</span></div><div><b>Top ${pct}%</b><span>In college</span></div></div>
    <div class="gap">${gap}</div>
    <div>${kv('Assessment score', s.score + ' / 1500')}${kv('Test 1 / 2 / 3', s.as.join(' / '))}
    ${kv('Communication', s.cm ? s.cm : 'Absent')}${kv('Attendance', s.at.toFixed(1) + '%')}${kv('Status', `<span class="st ${cls(s.status)}">${esc(s.status)}</span>`)}</div>
    <div class="cs"></div>
    ${s.links.length ? `<div class="links">${s.links.map(k => `<a class="btn sm ghost" href="${esc(k[1])}" target="_blank" rel="noopener">${k[0]}</a>`).join('')}</div>` : ''}</div>`;
}

/* ---------- Live coding stats (fetched in the browser when a profile card opens) ---------- */
const cache = {};
const memo = (k, f) => cache[k] || (cache[k] = f().catch(e => { delete cache[k]; throw e; }));
const J = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); });
const lcGet = u => memo('l' + u, () => J(`https://leetcode-stats.tashif.codes/${encodeURIComponent(u)}`)
  .catch(() => J(`https://leetcode-stats-api.herokuapp.com/${encodeURIComponent(u)}`))
  .then(d => { if (d.totalSolved == null) throw 0; return d; }));
const cfGet = u => memo('c' + u, () => Promise.all([J(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(u)}`), J(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(u)}`)])
  .then(([i, st]) => {
    const seen = new Map();
    st.result.forEach(x => { if (x.verdict === 'OK') { const k = x.problem.contestId + '/' + x.problem.index; if (!seen.has(k)) seen.set(k, x.problem.name); } });
    return { n: seen.size, u: i.result[0], recent: [...seen].slice(0, 5) };
  }));

async function fill(el, s) {
  const box = el.querySelector('.cs');
  if (!box) return;
  if (!s.lc && !s.cf && !s.cc) { box.innerHTML = '<p class="mut">No recognisable coding profile links for this student.</p>'; return; }
  box.innerHTML = '<div class="pf sk">Fetching live coding stats…</div>';
  const fail = n => `<div class="pf mut"><b>${n}</b><small>Stats are unavailable right now. Use the profile link below.</small></div>`;
  const parts = await Promise.all([
    s.lc ? lcGet(s.lc).then(d => `<div class="pf"><b>LeetCode</b><span>${d.totalSolved} solved</span><small>Easy ${d.easySolved} • Medium ${d.mediumSolved} • Hard ${d.hardSolved}</small></div>`).catch(() => fail('LeetCode')) : '',
    s.cf ? cfGet(s.cf).then(d => `<div class="pf"><b>Codeforces</b><span>${d.n} solved</span><small>${d.u.rating ? 'Rating ' + d.u.rating + ' • ' + esc(d.u.rank) : 'Unrated'}</small>${d.recent.length ? '<small>Recently solved</small><ul>' + d.recent.map(([k, n]) => `<li><a href="https://codeforces.com/problemset/problem/${k}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('') + '</ul>' : ''}</div>`).catch(() => fail('Codeforces')) : '',
    s.cc ? '<div class="pf mut"><b>CodeChef</b><small>CodeChef has no public API, so open the profile link to see solved problems.</small></div>' : ''
  ]);
  box.innerHTML = parts.join('');
}

/* ---------- Events ---------- */
function setQ(v) { q = v.trim().toLowerCase(); shown = 25; $('#q').value = v; $('#hq').value = v; render(); }
const open = r => { if (M[r]) { $('#dc').innerHTML = card(M[r]); $('#dlg').showModal(); fill($('#dc'), M[r]); } };

document.addEventListener('click', e => {
  const t = e.target.closest('[data-t]'), r = e.target.closest('[data-r]'), n = e.target.closest('[data-tab]');
  if (t) { tab = t.dataset.t; shown = 25; render(); }
  if (r) open(r.dataset.r);
  if (n) { tab = n.dataset.tab === 'BRANCH' ? (BR[0] || 'ALL') : 'ALL'; shown = 25; render(); }
  if (e.target === $('#dlg')) $('#dlg').close();
});
$('#x').onclick = () => $('#dlg').close();
$('#q').oninput = e => setQ(e.target.value);
$('#hq').oninput = e => { setQ(e.target.value); if (e.target.value) $('#board').scrollIntoView(); };
$('#yr').onchange = e => { yr = e.target.value; shown = 25; render(); };
$('#more').onclick = () => { shown += 50; render(); };
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#hq').focus(); } });

$('#meForm').onsubmit = e => {
  e.preventDefault();
  const s = M[$('#me').value.trim()];
  $('#meOut').innerHTML = s ? `<div class="glass">${card(s)}</div>` : '<div class="glass err">No student found with that roll number. Check the digits and try again.</div>';
  if (s) fill($('#meOut'), s);
};

/* ---------- Data loading ---------- */
function load(text) {
  try { init(parseCSV(text)); $('#loader').hidden = true; }
  catch (e) { $('#err').textContent = 'Could not read this file. Use the students.csv export with a roll_no column.'; $('#loader').hidden = false; }
}
['#file', '#file2'].forEach(id => $(id).onchange = e => { const f = e.target.files[0]; if (f) f.text().then(load); });
fetch('students.csv').then(r => { if (!r.ok) throw 0; return r.text(); }).then(load).catch(() => { $('#loader').hidden = false; });