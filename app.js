'use strict';
const SUPA_URL = 'https://melyfceznsqfshcldgxv.supabase.co';
const SUPA_KEY = 'sb_publishable_dRBRTVJUW-1D7yPqsX0vUw_fV6iBtEn';
const APP_URL = location.origin + location.pathname.replace(/index\.html$/, '');
const sb = supabase.createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const CACHE_KEY = 'fr_stat_v1';

// ---------- formattazione ----------
const grp = (n, dec) => { const neg = n < 0; const [i, d] = Math.abs(n).toFixed(dec).split('.'); return (neg ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d ? ',' + d : ''); };
const nf2 = { format: (v) => grp(+v || 0, 2) };
const nf0 = { format: (v) => grp(Math.round(+v || 0), 0) };
const nf1 = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const eur = (v) => '€ ' + nf2.format(v || 0);
const eur0 = (v) => '€ ' + nf0.format(v || 0);
const int = (v) => nf0.format(v || 0);
const pct = (v) => (isFinite(v) ? nf1.format(v) + '%' : '—');
const div = (a, b) => (b ? a / b : 0);
function delta(a, b) { if (!b) return null; return (a / b - 1) * 100; }
function dHtml(d, invert) {
  if (d === null || !isFinite(d)) return '<span class="flat">—</span>';
  const good = invert ? d < 0 : d >= 0;
  const cls = Math.abs(d) < 0.05 ? 'flat' : good ? 'up' : 'down';
  const g = Math.abs(d) >= 15 ? ' l' : Math.abs(d) >= 5 ? ' m' : '';
  return `<span class="badge ${cls}${g}">${d >= 0 ? '+' : ''}${nf1.format(d)}%</span>`;
}
const MESI = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const MESI3 = ['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
const GG = ['dom','lun','mar','mer','gio','ven','sab'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// ---------- stato ----------
const S = { rows: [], byDate: new Map(), mode: 'giorno', cmp: 'anno', anchor: null, trendMetric: 'ricavi', charts: {} };
const FIELDS = ['clienti','vendite','ricette','quote','ticket','libere','cassa','asl','ricavi','sconti','lordo','costo','margine','contanti','pos','bonifico','carte','carte2','assegno','credito','asl_normale','asl_esente_parz','asl_esente_tot','asl_integrativa','asl_guerra','sconti_otcsop','sconti_412','sconti_412_ric','sconti_sop','sconti_air','pz_farmaci','pz_parafarmaci','pz_otc','pz_sop','pz_omeo','val_farmaci','val_parafarmaci','val_otc','val_sop','val_omeo','costo_farmaci','costo_parafarmaci','lib_farmaci','lib_parafarmaci','lib_otc','lib_sop','dpc','servizi','sospesi'];

// ---------- dati ----------
async function loadAll(force) {
  if (!force) {
    try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); if (c && c.rows) setRows(c.rows, c.at); } catch (e) {}
  }
  const all = []; let from = 0;
  for (;;) {
    const { data, error } = await sb.from('stat_giorno').select('*').order('data').range(from, from + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) break;
    from += 1000;
  }
  const at = new Date().toISOString();
  setRows(all, at);
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ rows: all, at })); } catch (e) {}
  return all.length;
}
function setRows(rows, at) {
  S.rows = rows.map((r) => { const o = { data: r.data }; FIELDS.forEach((f) => { o[f] = +r[f] || 0; }); o.agg = r.aggiornato; return o; });
  S.byDate = new Map(S.rows.map((r) => [r.data, r]));
  S.last = S.rows.length ? S.rows[S.rows.length - 1].data : null;
  if (!S.anchor && S.last) S.anchor = parse(S.last);
  const lastD = S.last ? parse(S.last) : null;
  const lastAgg = S.rows.reduce((m, r) => (r.agg && (!m || new Date(r.agg) > new Date(m)) ? r.agg : m), null);
  const hh = lastAgg ? new Date(lastAgg) : null;
  const hm = hh ? `${String(hh.getHours()).padStart(2, '0')}:${String(hh.getMinutes()).padStart(2, '0')}` : '';
  const oggi = new Date(); const ieri = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate() - 1);
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const quando = hh ? (same(hh, oggi) ? `oggi ${hm}` : same(hh, ieri) ? `ieri ${hm}` : `${hh.getDate()} ${MESI3[hh.getMonth()]} ${hm}`) : '';
  const dati = lastD ? `dati al ${GG[lastD.getDay()]} ${lastD.getDate()} ${MESI3[lastD.getMonth()]}` : '';
  { const age = hh ? (Date.now() - hh.getTime()) / 60000 : 1e9; const u = $('#upd'); u.classList.toggle('old', age > 75 && age <= 240); u.classList.toggle('stale', age > 240); }
  $('#upd').innerHTML = lastD ? (hh ? `<b>Aggiornato ${quando}</b><span>${dati}</span>` : `<b>${dati.charAt(0).toUpperCase() + dati.slice(1)}</b>`) : 'Nessun dato';
}
function sumRange(a, b) { // a,b Date inclusive
  const o = { giorni: 0 }; FIELDS.forEach((f) => { o[f] = 0; });
  const A = iso(a), B = iso(b);
  for (const r of S.rows) { if (r.data < A) continue; if (r.data > B) break; o.giorni++; FIELDS.forEach((f) => { o[f] += r[f]; }); }
  return o;
}

// ---------- periodi ----------
function lastDataDate() { return S.last ? parse(S.last) : new Date(); }
function prevDataDay(d) { const s = iso(d); for (let i = S.rows.length - 1; i >= 0; i--) if (S.rows[i].data < s) return parse(S.rows[i].data); return addDays(d, -1); }
function nextDataDay(d) { const s = iso(d); for (const r of S.rows) if (r.data > s) return parse(r.data); return null; }
function range(mode, anchor) {
  const L = lastDataDate();
  let a, b;
  if (mode === 'giorno') { a = b = anchor; }
  else if (mode === 'settimana') { const dow = (anchor.getDay() + 6) % 7; a = addDays(anchor, -dow); b = addDays(a, 6); }
  else if (mode === 'mese') { a = new Date(anchor.getFullYear(), anchor.getMonth(), 1); b = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0); }
  else { a = new Date(anchor.getFullYear(), 0, 1); b = new Date(anchor.getFullYear(), 11, 31); }
  const parziale = b > L;
  if (parziale) b = L;
  return { a, b, parziale };
}
function cmpRange(mode, r, cmp = S.cmp) {
  if (cmp === 'anno') {
    if (mode === 'giorno' || mode === 'settimana') return { a: addDays(r.a, -364), b: addDays(r.b, -364) };
    const sh = (d) => new Date(d.getFullYear() - 1, d.getMonth(), Math.min(d.getDate(), new Date(d.getFullYear() - 1, d.getMonth() + 1, 0).getDate()));
    return { a: sh(r.a), b: sh(r.b) };
  }
  if (mode === 'giorno') { const p = prevDataDay(r.a); return { a: p, b: p }; }
  if (mode === 'settimana') return { a: addDays(r.a, -7), b: addDays(r.b, -7) };
  if (mode === 'mese') {
    const a = new Date(r.a.getFullYear(), r.a.getMonth() - 1, 1);
    const end = new Date(a.getFullYear(), a.getMonth() + 1, 0);
    const b = new Date(a.getFullYear(), a.getMonth(), Math.min(r.b.getDate(), end.getDate()));
    return { a, b };
  }
  return { a: new Date(r.a.getFullYear() - 1, 0, 1), b: new Date(r.b.getFullYear() - 1, r.b.getMonth(), r.b.getDate()) };
}
function labelFor(mode, r) {
  const a = r.a, b = r.b;
  if (mode === 'giorno') return `${GG[a.getDay()]} ${a.getDate()} ${MESI[a.getMonth()]} ${a.getFullYear()}`;
  if (mode === 'settimana') return `${a.getDate()} ${MESI3[a.getMonth()]} – ${b.getDate()} ${MESI3[b.getMonth()]} ${b.getFullYear()}`;
  if (mode === 'mese') return `${MESI[a.getMonth()]} ${a.getFullYear()}${r.parziale ? ' (fino al ' + b.getDate() + ')' : ''}`;
  return `${a.getFullYear()}${r.parziale ? ' (fino al ' + b.getDate() + ' ' + MESI3[b.getMonth()] + ')' : ''}`;
}
function shortLabel(r) {
  const f = (d) => `${d.getDate()}/${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`;
  return iso(r.a) === iso(r.b) ? f(r.a) : `${f(r.a)} – ${f(r.b)}`;
}
function move(dir) {
  const m = S.mode, d = S.anchor;
  if (m === 'giorno') { const n = dir < 0 ? prevDataDay(d) : nextDataDay(d); if (n) S.anchor = n; }
  else if (m === 'settimana') S.anchor = addDays(d, 7 * dir);
  else if (m === 'mese') S.anchor = new Date(d.getFullYear(), d.getMonth() + dir, 1);
  else S.anchor = new Date(d.getFullYear() + dir, 0, 1);
  const L = lastDataDate(); if (S.anchor > L) S.anchor = L;
  render();
}

// ---------- giornata in corso ----------
// Finche' la farmacia non ha chiuso (20:00, 19:00 il 24 e il 31 dicembre) i dati di oggi sono parziali: non si confrontano con giornate intere.
function inCorso() {
  const now = new Date(); if (S.last !== iso(now)) return false;
  const k = now.getDate() + '-' + (now.getMonth() + 1), ore = k === '24-12' || k === '31-12' ? 19 : 20;
  const chiude = new Date(now.getFullYear(), now.getMonth(), now.getDate(), ore);
  if (now - chiude > 45 * 60000) return false;
  const x = S.byDate.get(S.last), agg = x && x.agg ? new Date(x.agg) : now;
  return now < chiude || agg < chiude;
}
function ultimoIntero() { const L = lastDataDate(); return inCorso() ? addDays(L, -1) : L; }
// proiezione a fine mese: media delle sole giornate chiuse, oggi conta almeno quanto la media
function proiezione(A, f, rim) {
  if (!A.giorni) return 0;
  if (!inCorso() || A.giorni < 2) return A[f] / A.giorni * (A.giorni + rim);
  const t = S.byDate.get(S.last)[f], m = (A[f] - t) / (A.giorni - 1);
  return A[f] - t + Math.max(t, m) + m * rim;
}
const WIP = '<span class="badge wip">in corso</span>';

// ---------- mini grafico nel riquadro verde ----------
function sparkline(r) {
  const el = $('#h-spark'); if (!el) return;
  const s = iso(r.b > ultimoIntero() ? ultimoIntero() : r.b); let idx = -1;
  for (let i = S.rows.length - 1; i >= 0; i--) if (S.rows[i].data <= s) { idx = i; break; }
  const sl = idx >= 0 ? S.rows.slice(Math.max(0, idx - 13), idx + 1).map((x) => x.lordo) : [];
  if (sl.length < 3) { el.innerHTML = ''; return; }
  const mx = Math.max(...sl), mn = Math.min(...sl), W = 300, H = 44, pad = 4;
  const X = (i) => (i / (sl.length - 1)) * W, Y = (v) => H - pad - (mx === mn ? 0.5 : (v - mn) / (mx - mn)) * (H - pad * 2);
  const pts = sl.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`);
  const lx = X(sl.length - 1).toFixed(1), ly = Y(sl[sl.length - 1]).toFixed(1);
  el.innerHTML = `<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <polygon points="0,${H} ${pts.join(' ')} ${W},${H}" fill="url(#sg)"/>
    <polyline points="${pts.join(' ')}" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".9"/>
    <path d="M${lx} ${ly}h.01" stroke="#fff" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
}
// mini linee nei riquadri: ultimi 14 giorni, 12 settimane, 12 mesi o 6 anni fino al periodo scelto (il periodo in corso, incompleto, resta fuori)
function periodiPrima() {
  const m = S.mode, out = [];
  if (m === 'giorno') {
    const s = iso(S.anchor > ultimoIntero() ? ultimoIntero() : S.anchor); return S.rows.filter((x) => x.data <= s).slice(-14).map((x) => ({ ...x, giorni: 1 }));
  }
  const N = m === 'anno' ? 6 : 12, d = S.anchor;
  for (let i = N; i >= 0; i--) {
    const an = m === 'settimana' ? addDays(d, -7 * i) : m === 'mese' ? new Date(d.getFullYear(), d.getMonth() - i, 1) : new Date(d.getFullYear() - i, 0, 1);
    const q = range(m, an); if (q.parziale) continue;
    const s = sumRange(q.a, q.b); if (s.giorni) out.push(s);
  }
  return out.slice(-N);
}
function miniLine(v) {
  v = v.filter((x) => isFinite(x)); if (v.length < 3) return '';
  const mx = Math.max(...v), mn = Math.min(...v); if (mx - mn < Math.abs(mx) * 0.005) return '';
  const p = v.map((x, i) => `${(2 + i / (v.length - 1) * 56).toFixed(1)},${(19 - (x - mn) / (mx - mn) * 16).toFixed(1)}`);
  const u = p[p.length - 1].split(',');
  return `<svg class="mini" viewBox="0 0 60 22" preserveAspectRatio="none" aria-hidden="true"><polyline points="${p.join(' ')}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><path d="M${u[0]} ${u[1]}h.01" stroke="var(--accent)" stroke-width="5" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}

// ---------- obiettivo del mese ----------
const FESTE = ['1-1','6-1','25-4','1-5','2-6','15-8','1-11','8-12','25-12','26-12'];
function goalKey(L) { return 'fr_goal_' + L.getFullYear() + '_' + (L.getMonth() + 1); }
function renderGoal() {
  const L = lastDataDate();
  const a = new Date(L.getFullYear(), L.getMonth(), 1), fine = new Date(L.getFullYear(), L.getMonth() + 1, 0);
  const A = sumRange(a, L);
  const ly = sumRange(new Date(L.getFullYear() - 1, L.getMonth(), 1), new Date(L.getFullYear() - 1, L.getMonth() + 1, 0));
  let stored = 0; try { stored = +localStorage.getItem(goalKey(L)) || 0; } catch (e) {}
  const target = stored || Math.round(ly.lordo / 100) * 100;
  $('#goal-t').textContent = 'Obiettivo ' + MESI[L.getMonth()] + (stored ? '' : (target ? ' · come anno scorso' : ''));
  let rim = 0;
  for (let d = addDays(L, 1); d <= fine; d = addDays(d, 1)) if (d.getDay() !== 0 && !FESTE.includes(d.getDate() + '-' + (d.getMonth() + 1))) rim++;
  const proj = proiezione(A, 'lordo', rim);
  $('#goal-a').innerHTML = `<b>${eur0(A.lordo)}</b> lordo finora`;
  $('#goal-b').textContent = target ? 'su ' + eur0(target) : 'tocca per impostare';
  const p = target ? A.lordo / target * 100 : 0;
  $('#goal-pct').textContent = target ? nf1.format(p) + '%' : '';
  $('#goal-fill').style.width = Math.min(100, p) + '%';
  const mark = $('#goal-mark'); const passed = (A.giorni + 0) / Math.max(1, A.giorni + rim) * 100;
  mark.style.left = Math.min(99, passed) + '%'; mark.title = 'Dove dovresti essere oggi';
  const pj = $('#goal-proj');
  if (!A.giorni || !target) { pj.className = 'goal-proj empty'; pj.textContent = A.giorni ? '' : 'Nessun dato per questo mese'; return; }
  const diff = proj - target;
  pj.className = 'goal-proj' + (diff < 0 ? ' low' : '');
  pj.textContent = `Proiezione a fine mese ${eur0(proj)} · ${eur0(Math.abs(diff))} ${diff >= 0 ? "sopra l'obiettivo" : "sotto l'obiettivo"} · ${rim} giorni di apertura rimasti`;
}
function bindGoal() {
  const ask = () => {
    const L = lastDataDate(); const cur = (() => { try { return localStorage.getItem(goalKey(L)) || ''; } catch (e) { return ''; } })();
    const v = prompt('Obiettivo di ricavo lordo per ' + MESI[L.getMonth()] + ' (€). Lascia vuoto per usare l\'anno scorso:', cur);
    if (v === null) return;
    const n = parseFloat(v.replace(/\./g, '').replace(',', '.'));
    try { if (isFinite(n) && n > 0) localStorage.setItem(goalKey(L), String(Math.round(n))); else localStorage.removeItem(goalKey(L)); } catch (e) {}
    renderGoal();
  };
  const g = $('#goal'); g.addEventListener('click', ask); g.addEventListener('keydown', (e) => { if (e.key === 'Enter') ask(); });
}

// ---------- render statistiche ----------
function render() {
  if (!S.rows.length) return;
  const r = range(S.mode, S.anchor);
  // con la giornata in corso settimana, mese e anno si confrontano fino a ieri; il giorno non si confronta
  const oggiParz = inCorso() && iso(r.b) === S.last;
  let rc = r; if (oggiParz) rc = S.mode === 'giorno' || iso(r.a) === S.last ? null : { a: r.a, b: ultimoIntero() };
  const c = cmpRange(S.mode, rc || r);
  const A = sumRange(r.a, r.b), B = sumRange(c.a, c.b);
  const Ac = rc && rc !== r ? sumRange(rc.a, rc.b) : A, Bc = rc ? B : sumRange(new Date(1990, 0, 2), new Date(1990, 0, 1));
  { const l = labelFor(S.mode, r); $('#plabel').textContent = l.charAt(0).toUpperCase() + l.slice(1); }
  $('#next').disabled = r.b >= lastDataDate();
  $('#cmp-label').textContent = 'Δ vs ' + shortLabel(c);

  // hero
  $('#h-ricavi').textContent = eur(A.lordo);
  const d = delta(Ac.lordo, Bc.lordo);
  $('#h-delta').innerHTML = !rc && B.giorni ? `Giornata in corso · ${S.cmp === 'anno' ? 'anno scorso' : S.mode === 'giorno' ? 'giorno prima' : 'periodo prima'} ${eur0(B.lordo)}` : d === null ? 'nessun dato di confronto' : `${d >= 0 ? '▲' : '▼'} ${d >= 0 ? '+' : ''}${nf1.format(d)}% · ${eur0(B.lordo)} ${S.cmp === 'anno' ? "l'anno scorso" : 'nel periodo prima'}${oggiParz ? ', fino a ieri' : ''}`;
  $('#h-sub').innerHTML = `<span>Totale ricavi <b>${eur(A.ricavi)}</b></span><span>Margine <b>${eur0(A.margine)}</b> (${pct(div(A.margine, A.ricavi) * 100)})</span>${A.giorni > 1 ? `<span>${A.giorni} giorni</span>` : ''}`;
  if (!A.giorni) $('#h-sub').innerHTML = '<span>Farmacia chiusa o nessun dato per questo periodo</span>';

  renderGoal();
  sparkline(r);

  // kpi
  const k = [
    ['Clienti', int(A.clienti), delta(Ac.clienti, Bc.clienti), (o) => o.clienti],
    ['Scontrino medio', eur(div(A.ricavi, A.clienti)), delta(div(Ac.ricavi, Ac.clienti), div(B.ricavi, B.clienti)), (o) => div(o.ricavi, o.clienti)],
    ['Vendite', int(A.vendite), delta(Ac.vendite, Bc.vendite), (o) => o.vendite],
    ['Ricette', int(A.ricette), delta(Ac.ricette, Bc.ricette), (o) => o.ricette],
    ['Margine operativo', eur0(A.margine), delta(Ac.margine, Bc.margine), (o) => o.margine],
    A.giorni > 1 ? ['Media al giorno', eur0(div(A.ricavi, A.giorni)), delta(div(Ac.ricavi, Ac.giorni), div(Bc.ricavi, Bc.giorni)), (o) => div(o.ricavi, o.giorni)]
                 : ['Pezzi venduti', int(pz(A)), delta(pz(Ac), pz(Bc)), pz],
  ];
  const storia = periodiPrima();
  $('#kpis').innerHTML = k.map(([l, v, dd, f]) => `<div class="kpi"><div class="kpi-k">${l}</div><div class="kpi-v">${v}</div><div class="kpi-d">${!rc && dd === null ? WIP : dHtml(dd)}${miniLine(storia.map(f))}</div></div>`).join('');

  // riepilogo stile WinFarm
  const extra = (o) => o.dpc + o.servizi;
  const rows = [
    ['Quote', 'quote'], ['Ticket', 'ticket'], ['Vendite libere', 'libere'],
    ['Cassa', 'cassa', 'tot'], ['ASL', 'asl', 'tot'], ['Extra (DPC e servizi)', extra],
    ['Totale ricavi', 'ricavi', 'tot'], ['Totale sconti', 'sconti', null, true], ['Importo lordo', 'lordo', 'tot'],
    ['Costo prodotti', 'costo', null, true], ['Margine operativo lordo', 'margine', 'tot'],
  ];
  const val = (o, f) => (typeof f === 'function' ? f(o) : o[f]);
  let h = '<tr><th>Voce</th><th>Valore</th><th>% lordo</th></tr>';
  rows.forEach(([l, f, cls]) => {
    const a = val(A, f);
    h += `<tr class="${cls || ''}"><td>${l}</td><td>${eur(a)}</td><td>${pct(div(a, A.lordo) * 100)}</td></tr>`;
  });
  h += `<tr><td>M.O.L. sui ricavi</td><td>${pct(div(A.margine, A.ricavi) * 100)}</td><td></td></tr>`;
  h += `<tr><td>Media lorda per cliente</td><td>${eur(div(A.lordo, A.clienti))}</td><td></td></tr>`;
  h += `<tr><td>Media lorda per vendita</td><td>${eur(div(A.lordo, A.vendite))}</td><td></td></tr>`;
  h += `<tr><td>Media per ricetta</td><td>${eur(div(A.asl + A.ticket + A.quote, A.ricette))}</td><td></td></tr>`;
  $('#t-riep').innerHTML = h;

  // pagamenti
  bars('#pag', [['Contanti', A.contanti, Bc.contanti, Ac.contanti], ['POS / carte', A.pos + A.carte + A.carte2, Bc.pos + Bc.carte + Bc.carte2, Ac.pos + Ac.carte + Ac.carte2], ['Bonifico / altro', A.bonifico, Bc.bonifico, Ac.bonifico], ['Assegni', A.assegno, Bc.assegno, Ac.assegno], ['A credito', A.credito, Bc.credito, Ac.credito]], A.cassa);
  bars('#asl', [['Normale', A.asl_normale, Bc.asl_normale, Ac.asl_normale], ['Esente totale', A.asl_esente_tot, Bc.asl_esente_tot, Ac.asl_esente_tot], ['Esente parziale', A.asl_esente_parz, Bc.asl_esente_parz, Ac.asl_esente_parz], ['Integrativa', A.asl_integrativa, Bc.asl_integrativa, Ac.asl_integrativa], ['Guerra', A.asl_guerra, Bc.asl_guerra, Ac.asl_guerra]], A.asl);

  // pezzi
  const P = [['Farmaci', 'pz_farmaci'], ['OTC', 'pz_otc'], ['SOP', 'pz_sop'], ['Omeopatici', 'pz_omeo'], ['Parafarmaci', 'pz_parafarmaci']];
  const tp = pz(A);
  h = '<tr><th>Categoria</th><th>Pezzi</th><th>Pz/cliente</th><th>Incid.</th><th>Δ</th></tr>';
  P.forEach(([l, f]) => { h += `<tr><td>${l}</td><td>${int(A[f])}</td><td>${nf2.format(div(A[f], A.clienti))}</td><td>${pct(div(A[f], tp) * 100)}</td><td>${dHtml(delta(Ac[f], Bc[f]))}</td></tr>`; });
  h += `<tr class="tot"><td>Totale</td><td>${int(tp)}</td><td>${nf2.format(div(tp, A.clienti))}</td><td>100%</td><td>${dHtml(delta(pz(Ac), pz(Bc)))}</td></tr>`;
  $('#t-pezzi').innerHTML = h;

  // categorie
  const mg = (v, c) => (v ? pct((v - c) / v * 100) : '—');
  h = '<tr><th>Categoria</th><th>Venduto</th><th>Costo</th><th>Margine</th><th>Δ venduto</th></tr>';
  h += `<tr><td>Farmaci</td><td>${eur0(A.val_farmaci)}</td><td>${eur0(A.costo_farmaci)}</td><td>${mg(A.val_farmaci, A.costo_farmaci)}</td><td>${dHtml(delta(Ac.val_farmaci, Bc.val_farmaci))}</td></tr>`;
  h += `<tr class="sub"><td>di cui vendita libera</td><td>${eur0(A.lib_farmaci)}</td><td></td><td></td><td>${dHtml(delta(Ac.lib_farmaci, Bc.lib_farmaci))}</td></tr>`;
  h += `<tr><td>Parafarmaci</td><td>${eur0(A.val_parafarmaci)}</td><td>${eur0(A.costo_parafarmaci)}</td><td>${mg(A.val_parafarmaci, A.costo_parafarmaci)}</td><td>${dHtml(delta(Ac.val_parafarmaci, Bc.val_parafarmaci))}</td></tr>`;
  h += `<tr class="sub"><td>OTC</td><td>${eur0(A.val_otc)}</td><td></td><td></td><td>${dHtml(delta(Ac.val_otc, Bc.val_otc))}</td></tr>`;
  h += `<tr class="sub"><td>SOP</td><td>${eur0(A.val_sop)}</td><td></td><td></td><td>${dHtml(delta(Ac.val_sop, Bc.val_sop))}</td></tr>`;
  if (A.val_omeo || Bc.val_omeo) h += `<tr class="sub"><td>Omeopatici</td><td>${eur0(A.val_omeo)}</td><td></td><td></td><td>${dHtml(delta(Ac.val_omeo, Bc.val_omeo))}</td></tr>`;
  h += `<tr class="tot"><td>Totale</td><td>${eur0(A.val_farmaci + A.val_parafarmaci)}</td><td>${eur0(A.costo)}</td><td>${mg(A.val_farmaci + A.val_parafarmaci, A.costo)}</td><td>${dHtml(delta(Ac.val_farmaci + Ac.val_parafarmaci, Bc.val_farmaci + Bc.val_parafarmaci))}</td></tr>`;
  $('#t-cat').innerHTML = h;

  // sconti
  const SC = [['Sconti OTC e SOP', 'sconti_otcsop'], ['Sconti SOP', 'sconti_sop'], ['Sconto AIR', 'sconti_air'], ['Sconto L. 412 (ricette)', 'sconti_412_ric'], ['Sconto L. 412', 'sconti_412']];
  h = '<tr><th>Voce</th><th>Importo</th><th>Δ</th></tr>';
  SC.forEach(([l, f]) => { if (A[f] || Bc[f]) h += `<tr><td>${l}</td><td>${eur(A[f])}</td><td>${dHtml(delta(Ac[f], Bc[f]), true)}</td></tr>`; });
  h += `<tr class="tot"><td>Totale sconti</td><td>${eur(A.sconti)}</td><td>${dHtml(delta(Ac.sconti, Bc.sconti), true)}</td></tr>`;
  h += `<tr><td>Sconti sul lordo</td><td>${pct(div(A.sconti, A.lordo) * 100)}</td><td class="muted small">${(Bc.lordo ? pct(div(Bc.sconti, Bc.lordo) * 100) : '')}</td></tr>`;
  $('#t-sconti').innerHTML = h;

  drawPeriodChart(r);
  animateNumbers();
}
// ---------- animazione dei numeri ----------
const REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const NUMRE = /-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:,\d+)?/;
const PREV = new Map();
function countUp(el, key) {
  const txt = el.textContent; const m = NUMRE.exec(txt);
  if (!m) return;
  const dec = m[0].includes(',') ? m[0].split(',')[1].length : 0;
  const to = parseFloat(m[0].replace(/\./g, '').replace(',', '.'));
  const from = PREV.has(key) ? PREV.get(key) : 0;
  PREV.set(key, to);
  if (el._raf) cancelAnimationFrame(el._raf);
  if (REDUCE || from === to || !isFinite(to)) return;
  const pre = txt.slice(0, m.index), post = txt.slice(m.index + m[0].length);
  const t0 = performance.now(), dur = 700;
  const step = (t) => {
    const k = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 4);
    el.textContent = pre + grp(from + (to - from) * e, dec) + post;
    if (k < 1) el._raf = requestAnimationFrame(step); else el.textContent = txt;
  };
  el._raf = requestAnimationFrame(step);
}
function animateNumbers() {
  const jobs = [['#h-ricavi', 'hero'], ['#goal-pct', 'gp']];
  jobs.forEach(([s, k]) => { const el = $(s); if (el) countUp(el, k); });
  $$('#kpis .kpi-v').forEach((el, i) => countUp(el, 'kpi' + i));
  $$('#h-sub b').forEach((el, i) => countUp(el, 'hs' + i));
  $$('#goal-a b').forEach((el) => countUp(el, 'ga'));
}
function animateList(sel, prefix) {
  $$(sel).slice(0, 40).forEach((el, i) => countUp(el, prefix + i));
}
function animateOther() {
  animateList('#scad .scad-tot, #scad .riep-grid b, #scad .pval', 'sc');
  animateList('#view-prod .pval', 'pr');
  animateList('#o-riep .riep-grid b', 'or');
}
const pz = (o) => o.pz_farmaci + o.pz_parafarmaci + o.pz_otc + o.pz_sop + o.pz_omeo;
function bars(sel, items, tot) {
  const it = items.filter(([, a, b]) => a || b); // a = importo, b = confronto, c = importo da confrontare
  if (!it.length || !tot) { $(sel).innerHTML = '<div class="empty">Nessun importo nel periodo.</div>'; return; }
  $(sel).innerHTML = '<div class="bars">' + it.map(([l, a, b, c]) => `
    <div class="bar-row"><span>${l} ${dHtml(delta(c, b))}</span><span class="v">${eur(a)}</span>
    <div class="bar-track"><div class="bar-fill" style="width:${Math.max(0, Math.min(100, a / tot * 100))}%"></div></div>
    <span class="p">${pct(a / tot * 100)} del totale</span></div>`).join('') + '</div>';
}

// ---------- grafici ----------
function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
function baseOpts(fmtY, parz = -1) { // parz = posizione del periodo ancora in corso, senza percentuale
  const grid = css('--line'), tick = css('--muted');
  return {
    responsive: true, maintainAspectRatio: false, animation: { duration: 700, easing: 'easeOutQuart' },
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { display: (c) => c.chart.data.datasets.filter((d) => d.label !== 'Chiuso').length > 1, align: 'start',
        labels: { color: tick, boxWidth: 7, boxHeight: 7, padding: 14, usePointStyle: true, pointStyle: 'circle', filter: (i) => i.text !== 'Chiuso', sort: (a, b) => a.datasetIndex - b.datasetIndex } },
      tooltip: { itemSort: (a, b) => a.datasetIndex - b.datasetIndex, titleFont: { size: 12, weight: '600' }, bodyFont: { size: 13, weight: '600' }, usePointStyle: true, boxPadding: 5,
        callbacks: { label: (c) => `${c.dataset.label}: ${fmtY(c.parsed.y)}`,
          footer: (it) => { // differenza con l'anno prima
            const v = it.filter((c) => c.dataset.label !== 'Chiuso' && c.parsed.y).sort((a, b) => a.datasetIndex - b.datasetIndex); if (v.length !== 2) return ''; if (v[0].dataIndex === parz) return 'in corso';
            const d = (v[0].parsed.y / v[1].parsed.y - 1) * 100; return `${d >= 0 ? '▲ +' : '▼ −'}${nf1.format(Math.abs(d))}%`; } } } },
    scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: tick, maxRotation: 0, autoSkipPadding: 8 } },
      y: { grid: { color: grid, drawTicks: false }, border: { display: false, dash: [3, 4] }, ticks: { color: tick, maxTicksLimit: 5, padding: 6, callback: (v) => (Math.abs(v) >= 1000 ? nf0.format(v / 1000) + 'k' : nf0.format(v)) } } },
  };
}
if (window.Chart) { Chart.defaults.font.family = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; Chart.defaults.font.size = 11; Chart.defaults.plugins.tooltip.padding = 10; Chart.defaults.plugins.tooltip.cornerRadius = 10; Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(15,26,20,.92)'; }
function chart(id, cfg) { if (S.charts[id]) S.charts[id].destroy(); S.charts[id] = new Chart(document.getElementById(id), cfg); }
function drawPeriodChart(r) {
  const brand = css('--brand') || '#0A8F47';
  let labels = [], cur = [], prev = [], title = '', closed = [];
  if (S.mode === 'giorno' || S.mode === 'settimana' || S.mode === 'mese') {
    let a = r.a, b = r.b;
    if (S.mode === 'giorno') { // ultimi 14 giorni lavorativi fino al giorno scelto
      const s = iso(r.a); const idx = S.rows.findIndex((x) => x.data === s);
      const sl = idx >= 0 ? S.rows.slice(Math.max(0, idx - 13), idx + 1) : [];
      labels = sl.map((x) => { const d = parse(x.data); return `${GG[d.getDay()]} ${d.getDate()}`; });
      cur = sl.map((x) => x.ricavi);
      prev = sl.map((x) => { const p = S.byDate.get(iso(addDays(parse(x.data), -364))); return p ? p.ricavi : null; });
      title = 'Ultimi 14 giorni di apertura';
    } else {
      for (let d = new Date(a); d <= b; d = addDays(d, 1)) {
        const x = S.byDate.get(iso(d));
        if (!x && d.getDay() === 0) continue;
        labels.push(S.mode === 'settimana' ? `${GG[d.getDay()]} ${d.getDate()}` : `${d.getDate()}`);
        if (!x) { cur.push(null); closed.push(labels.length - 1); prev.push(null); continue; }
        cur.push(x.ricavi);
        const p = S.byDate.get(iso(addDays(d, -364))); prev.push(p ? p.ricavi : null);
      }
      title = 'Ricavi giorno per giorno';
    }
    $('#chart-title').textContent = title;
    const sel = S.mode === 'giorno' ? cur.length - 1 : -1;
    const mxv = Math.max(0, ...cur.filter((v) => v !== null));
    const ghost = cur.map((v, i) => (closed.includes(i) ? mxv * 0.08 : null));
    const opt = baseOpts(eur, inCorso() && iso(r.b) === S.last ? labels.length - 1 : -1);
    opt.plugins.tooltip.callbacks.label = (c) => (c.dataset.label === 'Chiuso' ? 'Chiuso / nessun incasso' : `${c.dataset.label}: ${eur(c.parsed.y)}`);
    opt.plugins.tooltip.filter = (c) => c.dataset.label !== 'Chiuso' || c.parsed.y !== null;
    chart('chart', { type: 'bar', data: { labels, datasets: [
      { type: 'bar', label: 'Chiuso', data: ghost, backgroundColor: '#9AA5A033', borderRadius: 6, borderSkipped: false, maxBarThickness: 28 },
      { type: 'bar', label: 'Ricavi', data: cur, backgroundColor: cur.map((_, i) => (sel < 0 || i === sel ? brand : brand + '66')), borderRadius: 6, borderSkipped: false, maxBarThickness: 28 },
      { type: 'line', label: 'Anno scorso', data: prev, borderColor: '#8E9A94', backgroundColor: '#8E9A94', borderDash: [4, 4], borderWidth: 1.5, order: -1, pointHoverRadius: 4, pointRadius: 0, tension: 0.3, spanGaps: true },
    ] }, options: opt });
  } else {
    const y = r.a.getFullYear();
    const m = (yy) => Array.from({ length: 12 }, (_, i) => { const s = sumRange(new Date(yy, i, 1), new Date(yy, i + 1, 0)); return s.giorni ? s.ricavi : null; });
    $('#chart-title').textContent = 'Ricavi mese per mese';
    chart('chart', { type: 'bar', data: { labels: MESI3, datasets: [
      { label: String(y), data: m(y), backgroundColor: brand, borderRadius: 6, borderSkipped: false, maxBarThickness: 26 },
      { type: 'line', label: String(y - 1), data: m(y - 1), borderColor: '#8E9A94', backgroundColor: '#8E9A94', borderDash: [4, 4], borderWidth: 1.5, order: -1, pointRadius: 0, pointHoverRadius: 4, tension: 0.3 },
    ] }, options: baseOpts(eur0, y === lastDataDate().getFullYear() && meseAperto() ? lastDataDate().getMonth() : -1) });
  }
}
function meseAperto() { const L = lastDataDate(); return inCorso() || giorniRimasti(L) > 0; }

// ---------- vista andamento ----------
function renderTrend() {
  if (!S.rows.length) return;
  const L = lastDataDate();
  const met = S.trendMetric;
  const fmt = met === 'clienti' ? int : eur0;
  const labels = [], cur = [], prev = [];
  for (let i = 23; i >= 0; i--) {
    const d = new Date(L.getFullYear(), L.getMonth() - i, 1);
    const s = sumRange(d, new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const p = sumRange(new Date(d.getFullYear() - 1, d.getMonth(), 1), new Date(d.getFullYear() - 1, d.getMonth() + 1, 0));
    labels.push(`${MESI3[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`);
    cur.push(s.giorni ? s[met] : null); prev.push(p.giorni ? p[met] : null);
  }
  const brand = css('--brand') || '#0A8F47';
  chart('chart-mesi', { type: 'line', data: { labels, datasets: [
    { label: 'Ultimi 24 mesi', data: cur, borderColor: brand, backgroundColor: brand + '22', fill: true, tension: 0.35, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 5, pointBackgroundColor: brand },
    { label: 'Anno prima', data: prev, borderColor: '#8E9A94', backgroundColor: '#8E9A94', borderDash: [4, 4], tension: 0.35, borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 4 },
  ] }, options: baseOpts(fmt, meseAperto() ? 23 : -1) });

  // anni
  const anni = [...new Set(S.rows.map((r) => r.data.slice(0, 4)))].filter((y) => +y >= 2019).sort().reverse();
  let h = '<tr><th>Anno</th><th>Ricavi</th><th>Δ stesso periodo</th><th>Clienti</th><th>Margine</th><th>M.O.L.</th></tr>';
  anni.forEach((y) => {
    const a = new Date(+y, 0, 1); let b = new Date(+y, 11, 31); const parz = b > L; if (parz) b = L;
    const A = sumRange(a, b); const q = b > ultimoIntero() ? ultimoIntero() : b, Q = sumRange(a, q); const B = sumRange(new Date(+y - 1, 0, 1), new Date(+y - 1, q.getMonth(), q.getDate()));
    h += `<tr><td>${y}${parz ? ' <span class="muted small">(al ' + b.getDate() + '/' + (b.getMonth() + 1) + ')</span>' : ''}</td><td>${eur0(A.ricavi)}</td><td>${dHtml(Q.giorni ? delta(Q.ricavi, B.ricavi) : null)}</td><td>${int(A.clienti)}</td><td>${eur0(A.margine)}</td><td>${pct(div(A.margine, A.ricavi) * 100)}</td></tr>`;
  });
  $('#t-anni').innerHTML = h;

  // ultimi 13 mesi
  h = '<tr><th>Mese</th><th>Ricavi</th><th>Δ anno</th><th>Cassa</th><th>ASL</th><th>Clienti</th><th>Scontr. medio</th><th>Margine</th><th>M.O.L.</th></tr>';
  for (let i = 0; i < 13; i++) {
    const d = new Date(L.getFullYear(), L.getMonth() - i, 1);
    let e = new Date(d.getFullYear(), d.getMonth() + 1, 0); if (e > L) e = L;
    const q = e > ultimoIntero() ? ultimoIntero() : e, Q = sumRange(d, q);
    const A = sumRange(d, e), B = sumRange(new Date(d.getFullYear() - 1, d.getMonth(), 1), new Date(d.getFullYear() - 1, d.getMonth(), q.getDate()));
    h += `<tr><td>${MESI3[d.getMonth()]} ${d.getFullYear()}</td><td>${eur0(A.ricavi)}</td><td>${dHtml(Q.giorni ? delta(Q.ricavi, B.ricavi) : null)}</td><td>${eur0(A.cassa)}</td><td>${eur0(A.asl)}</td><td>${int(A.clienti)}</td><td>${eur(div(A.ricavi, A.clienti))}</td><td>${eur0(A.margine)}</td><td>${pct(div(A.margine, A.ricavi) * 100)}</td></tr>`;
  }
  $('#t-mesi').innerHTML = h;
}

// ---------- UI ----------
// ---------- pagamenti fornitori (scadenziario WinFarm) ----------
const SC = { rows: null, at: 0, mese: null, open: false };
async function loadScad(force) {
  if (!force && SC.rows && Date.now() - SC.at < 5 * 60 * 1000) return;
  const da = new Date(); da.setMonth(da.getMonth() - 3, 1);
  const out = []; let from = 0;
  for (;;) {
    const { data, error } = await sb.from('scadenze').select('fornitore,tipo_doc,num_doc,scadenza,importo,pagato,modo,caricato').gte('scadenza', iso(da)).order('scadenza').range(from, from + 999);
    if (error) throw error;
    out.push(...data); if (data.length < 1000) break; from += 1000;
  }
  SC.rows = out; SC.at = Date.now();
}
async function renderScad(force) {
  const box = $('#scad'); if (!box) return;
  if (!SC.mese) { const t = new Date(); SC.mese = new Date(t.getFullYear(), t.getMonth(), 1); }
  try { await loadScad(force); } catch (e) { box.innerHTML = '<div class="empty">Scadenze non disponibili.</div>'; return; }
  const m = SC.mese, y = m.getFullYear(), mo = m.getMonth();
  $('#s-label').textContent = MESI[mo] + ' ' + y;
  if (!SC.rows.length) { box.innerHTML = '<div class="empty">Lo scadenziario non è ancora stato caricato.</div>'; return; }
  const key = (s) => s.slice(0, 7), mk = `${y}-${String(mo + 1).padStart(2, '0')}`;
  const R = SC.rows.filter((r) => key(r.scadenza) === mk);
  const oggi = iso(new Date());
  const tot = R.reduce((s, r) => s + +r.importo, 0);
  const pag = R.filter((r) => r.pagato).reduce((s, r) => s + +r.importo, 0);
  const scad = R.filter((r) => !r.pagato && r.scadenza < oggi).reduce((s, r) => s + +r.importo, 0);
  const dap = tot - pag;
  const inc = sumRange(new Date(y, mo, 1), new Date(y, mo + 1, 0));
  const forn = new Map();
  R.forEach((r) => { const f = forn.get(r.fornitore) || { tot: 0, date: new Set(), aperto: 0 }; f.tot += +r.importo; if (!r.pagato) f.aperto += +r.importo; f.date.add(r.scadenza); forn.set(r.fornitore, f); });
  const fl = [...forn.entries()].sort((a, b) => b[1].tot - a[1].tot);
  const gg = (s) => { const d = parse(s); return `${d.getDate()} ${MESI3[d.getMonth()]}`; };
  // prossimi mesi
  const next = [1, 2, 3].map((k) => { const d = new Date(y, mo + k, 1); const kk = iso(d).slice(0, 7); return { l: MESI3[d.getMonth()], v: SC.rows.filter((r) => key(r.scadenza) === kk).reduce((s, r) => s + +r.importo, 0) }; });
  const maxN = Math.max(...next.map((n) => n.v), 1);
  let h = `<div class="kpi-k">Totale scadenze del mese</div><div class="scad-tot">${eur(tot)}</div>`;
  h += `<div class="riep-grid"><div><b class="down">${eur0(dap)}</b><span class="muted small">da pagare</span></div><div><b>${eur0(pag)}</b><span class="muted small">già pagato</span></div><div><b>${inc.giorni ? eur0(inc.ricavi) : '—'}</b><span class="muted small">incassi del mese</span></div></div>`;
  if (scad > 0.005) h += `<p class="small scad-warn">⚠ ${eur(scad)} scaduti e non segnati come pagati: controlla se le RiBa sono già uscite.</p>`;
  if (fl.length) {
    const vis = SC.open ? fl : fl.slice(0, 6);
    h += '<h3 class="small muted">PER FORNITORE</h3>' + vis.map(([n, f]) => `<div class="pitem"><div class="pname" style="grid-column:1/3">${esc(n)}</div><div class="pval">${eur(f.tot)}</div><div class="psub" style="grid-column:1/3">${[...f.date].sort().map(gg).join(' · ')}</div><div class="psub2 ${f.aperto > 0.005 ? '' : 'up'}">${f.aperto > 0.005 ? 'da pagare' : 'pagato'}</div></div>`).join('');
    if (fl.length > 6) h += `<button class="link" id="s-more">${SC.open ? 'Mostra meno' : `Mostra tutti (${fl.length})`}</button>`;
  } else h += '<div class="empty">Nessuna scadenza in questo mese.</div>';
  h += '<h3 class="small muted">MESI SUCCESSIVI</h3><div class="bars">' + next.map((n) => `<div class="bar-row"><span>${n.l}</span><span class="v">${eur0(n.v)}</span><div class="bar-track"><div class="bar-fill" style="width:${(n.v / maxN) * 100}%"></div></div></div>`).join('') + '</div>';
  h += '<p class="muted small">Le fatture dei mesi prossimi arrivano man mano: le cifre future cresceranno.';
  const car = SC.rows.reduce((m2, r) => (r.caricato > m2 ? r.caricato : m2), '');
  if (car) { const c = new Date(car); h += ` Scadenziario letto il ${c.getDate()} ${MESI3[c.getMonth()]} alle ${String(c.getHours()).padStart(2, '0')}:${String(c.getMinutes()).padStart(2, '0')}.`; }
  box.innerHTML = h + '</p>';
  const more = $('#s-more'); if (more) more.onclick = () => { SC.open = !SC.open; renderScad(); };
  animateOther();
}
function bindScad() {
  $('#s-prev').addEventListener('click', () => { SC.mese = new Date(SC.mese.getFullYear(), SC.mese.getMonth() - 1, 1); SC.open = false; renderScad(); });
  $('#s-next').addEventListener('click', () => { SC.mese = new Date(SC.mese.getFullYear(), SC.mese.getMonth() + 1, 1); SC.open = false; renderScad(); });
}
function bindFold() {
  $$('.fold').forEach((c) => {
    c.classList.toggle('closed', c.dataset.open !== '1');
    const h = c.querySelector('.card-h'); h.setAttribute('role', 'button'); h.tabIndex = 0;
    const t = () => c.classList.toggle('closed');
    h.addEventListener('click', (e) => { if (e.target.closest('button,.period,.seg')) return; t(); }); h.addEventListener('keydown', (e) => { if (e.key === 'Enter') t(); });
  });
}
function bindUI() {
  bindFold();
  $$('#mode button').forEach((b) => b.addEventListener('click', () => {
    $$('#mode button').forEach((x) => x.classList.toggle('on', x === b)); S.mode = b.dataset.mode; render();
  }));
  $$('#cmp .chip').forEach((b) => b.addEventListener('click', () => {
    $$('#cmp .chip').forEach((x) => x.classList.toggle('on', x === b)); S.cmp = b.dataset.cmp; render();
  }));
  bindScad();
  $$('#u-mode button').forEach((b) => b.addEventListener('click', () => { U.mode = b.dataset.mode; U.anchor = U.anchor || lastDataDate(); renderUtile(); }));
  $('#u-prev').addEventListener('click', () => moveU(-1));
  $('#u-next').addEventListener('click', () => moveU(1));
  $('#prev').addEventListener('click', () => move(-1));
  $('#next').addEventListener('click', () => move(1));
  $$('.view-btn').forEach((b) => b.addEventListener('click', () => {
    $$('.view-btn').forEach((x) => x.classList.toggle('on', x === b));
    const v = b.dataset.view;
    const ORDER = ['stat', 'prod', 'ord', 'trend', 'utile', 'mag'];
    const cur = ORDER.find((x) => !$('#view-' + x).hidden);
    if (cur === v) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    ORDER.forEach((x) => { $('#view-' + x).hidden = v !== x; });
    { const sec = $('#view-' + v); sec.classList.remove('in-l', 'in-r'); void sec.offsetWidth; sec.classList.add(ORDER.indexOf(v) > ORDER.indexOf(cur) ? 'in-r' : 'in-l'); }
    if (v === 'trend') renderTrend(); else if (v === 'utile') renderUtile(); else if (v === 'mag') renderMag(); else if (v === 'prod') renderProd(); else if (v === 'ord') renderOrd(); else render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  $$('#trend-metric button').forEach((b) => b.addEventListener('click', () => {
    $$('#trend-metric button').forEach((x) => x.classList.toggle('on', x === b)); S.trendMetric = b.dataset.m; renderTrend();
  }));
  $('#refresh').addEventListener('click', async () => {
    const btn = $('#refresh'); btn.classList.add('spin');
    try { await loadAll(true); S.anchor = lastDataDate(); U.anchor = S.anchor; render(); if (!$('#view-trend').hidden) renderTrend(); if (!$('#view-utile').hidden) renderUtile(); if (!$('#view-mag').hidden) renderMag(); } catch (e) { alert('Aggiornamento non riuscito: ' + e.message); }
    btn.classList.remove('spin');
  });
  $('#logout').addEventListener('click', async () => { await sb.auth.signOut(); localStorage.removeItem(CACHE_KEY); location.reload(); });
  // swipe sinistra/destra per cambiare periodo
  let x0 = null;
  $('#view-stat').addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  $('#view-stat').addEventListener('touchend', (e) => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 80 && !e.target.closest('.tbl-wrap')) move(dx > 0 ? -1 : 1);
  }, { passive: true });
  let xu = null;
  $('#view-utile').addEventListener('touchstart', (e) => { xu = e.touches[0].clientX; }, { passive: true });
  $('#view-utile').addEventListener('touchend', (e) => {
    if (xu === null) return; const dx = e.changedTouches[0].clientX - xu; xu = null;
    if (Math.abs(dx) > 80 && !e.target.closest('.tbl-wrap')) moveU(dx > 0 ? -1 : 1);
  }, { passive: true });
}

// ---------- login ----------
let signup = false;
function loginMsg(t, cls) { const m = $('#login-msg'); m.textContent = t; m.className = 'login-msg ' + (cls || ''); }
function bindLogin() {
  $('#toggle-signup').addEventListener('click', () => {
    signup = !signup;
    $('#login-btn').textContent = signup ? 'Crea account' : 'Entra';
    $('#login-sub').textContent = signup ? 'Scegli una password di almeno 8 caratteri.' : 'Entra con la tua email e la tua password.';
    $('#toggle-signup').textContent = signup ? 'Hai già un account? Entra' : 'Primo accesso? Crea il tuo account';
    $('#password').autocomplete = signup ? 'new-password' : 'current-password';
    loginMsg('');
  });
  $('#forgot').addEventListener('click', async () => {
    const email = $('#email').value.trim(); if (!email) { loginMsg('Scrivi prima la tua email.', 'err'); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: APP_URL });
    loginMsg(error ? error.message : 'Ti ho mandato una mail per reimpostare la password.', error ? 'err' : 'ok');
  });
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#email').value.trim(), password = $('#password').value;
    $('#login-btn').disabled = true; loginMsg('Un momento…');
    try {
      if (signup) {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: APP_URL } });
        if (error) throw error;
        if (!data.session) { loginMsg('Account creato. Apri la mail di conferma che ti è arrivata, poi torna qui ed entra.', 'ok'); return; }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      await start();
    } catch (err) {
      const t = /Invalid login/i.test(err.message) ? 'Email o password non corrette.' : /confirm/i.test(err.message) ? 'Devi prima confermare la mail che ti è arrivata.' : err.message;
      loginMsg(t, 'err');
    } finally { $('#login-btn').disabled = false; }
  });
  sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') { const p = prompt('Scrivi la nuova password (almeno 8 caratteri):'); if (p) sb.auth.updateUser({ password: p }).then(({ error }) => alert(error ? error.message : 'Password aggiornata.')); } });
}

async function start() {
  const { data: { session } } = await sb.auth.getSession();
  { const sp = $('#splash'); sp.classList.add('out'); setTimeout(() => { sp.hidden = true; }, 450); }
  if (!session) { $('#login').hidden = false; $('#app').hidden = true; return; }
  const { data: ok } = await sb.from('utenti_autorizzati').select('email').limit(1);
  if (!ok || !ok.length) {
    $('#login').hidden = false; $('#app').hidden = true;
    loginMsg(`Account ${session.user.email} non ancora abilitato. Chiedi a Claude di abilitarlo, poi riapri l'app.`, 'err');
    $('#login-form').hidden = true;
    $('#toggle-signup').textContent = 'Esci e usa un altro account';
    $('#toggle-signup').onclick = async () => { await sb.auth.signOut(); location.reload(); };
    return;
  }
  $('#login').hidden = true; $('#app').hidden = false;
  try { await loadAll(false); } catch (e) { if (!S.rows.length) { alert('Impossibile caricare i dati: ' + e.message); return; } updErr(e); }
  S.anchor = lastDataDate();
  render();
  renderScad();
  S.loadedAt = Date.now();
  // aggiornamento automatico: quando l'app torna in primo piano e ogni 5 minuti mentre e aperta
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') autoRefresh(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) autoRefresh(); });
  setInterval(() => { if (document.visibilityState === 'visible') autoRefresh(); }, 5 * 60 * 1000);
}
async function autoRefresh() {
  if (S.refreshing || Date.now() - (S.loadedAt || 0) < 60 * 1000) return;
  S.refreshing = true;
  const prevLast = S.last, wasOnLast = S.anchor && S.last && iso(S.anchor) === S.last;
  try {
    await loadAll(true); S.loadedAt = Date.now();
    if (wasOnLast || S.last !== prevLast) S.anchor = lastDataDate();
    if (!$('#view-trend').hidden) renderTrend();
    else if (!$('#view-prod').hidden) { P.mesi = null; renderProd(); }
    else if (!$('#view-ord').hidden) renderOrd();
    else { render(); renderScad(true); }
  } catch (e) { updErr(e); }
  S.refreshing = false;
}
function updErr(e) {
  const el = $('#upd'); if (!el) return;
  const sp = document.createElement('span'); sp.className = 'upd-err';
  sp.textContent = 'Aggiornamento non riuscito: ' + (e && e.message ? e.message : 'errore');
  el.appendChild(sp);
}


// ---------- prodotti ----------
const P = { per: 1, grp: '', ord: 'importo', mesi: null };
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const meseLbl = (m) => { const [y, mm] = m.split('-'); return `${MESI3[+mm - 1]} ${y}`; };
const shiftM = (m, n) => { const [y, mm] = m.split('-').map(Number); const d = new Date(y, mm - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
async function mesiDisponibili() {
  if (P.mesi) return P.mesi;
  const { data, error } = await sb.rpc('mesi_vendite'); if (error) throw error;
  P.mesi = data.map((r) => r.mese); return P.mesi;
}
function periodi(mesi) {
  // solo mesi CHIUSI: il mese in corso è parziale e falserebbe il confronto con l'anno scorso
  const n = new Date(), cur = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
  const chiusi = mesi.filter((m) => m < cur);
  const a = (chiusi.length ? chiusi : mesi)[(chiusi.length ? chiusi : mesi).length - 1], da = shiftM(a, -(P.per - 1));
  const has = (x, y) => { for (let m = x; m <= y; m = shiftM(m, 1)) if (!mesi.includes(m)) return false; return true; };
  let pda = shiftM(da, -12), pa = shiftM(a, -12), tipo = "l'anno scorso";
  if (!has(pda, pa)) { pda = shiftM(da, -P.per); pa = shiftM(a, -P.per); tipo = 'il periodo prima'; if (!has(pda, pa)) { pda = pa = '0000-00'; tipo = ''; } }
  return { da, a, pda, pa, tipo };
}
function pRow(i, r, extra) {
  return `<div class="pitem"><div class="prank">${i}</div><div class="pname">${esc(r.descrizione)}</div><div class="pval">${extra.v}</div>
    <div class="psub">${extra.s}</div><div class="psub2">${extra.d}</div></div>`;
}
async function renderProd() {
  $('#p-top').innerHTML = '<div class="empty">Caricamento…</div>';
  try {
    const mesi = await mesiDisponibili();
    if (!mesi.length) { $('#p-top').innerHTML = '<div class="empty">Nessun dato di vendita.</div>'; return; }
    const pr = periodi(mesi);
    $('#p-label').textContent = (pr.da === pr.a ? meseLbl(pr.a) : `${meseLbl(pr.da)} – ${meseLbl(pr.a)}`) + (pr.tipo ? ` · Δ vs ${pr.tipo}` : '');
    const g = P.grp || null;
    const [top, calo] = await Promise.all([
      sb.rpc('top_vendite', { p_da: pr.da, p_a: pr.a, p_prev_da: pr.pda, p_prev_a: pr.pa, p_gruppo: g, p_ordina: P.ord, p_limit: 40 }),
      sb.rpc('in_calo', { p_da: pr.da, p_a: pr.a, p_prev_da: pr.pda, p_prev_a: pr.pa, p_gruppo: g, p_limit: 15 }),
    ]);
    if (top.error) throw top.error;
    $('#p-top').innerHTML = top.data.map((r, i) => pRow(i + 1, r, {
      v: P.ord === 'pezzi' ? int(r.pezzi) + ' pz' : eur0(r.importo),
      s: `${P.ord === 'pezzi' ? eur0(r.importo) : int(r.pezzi) + ' pz'} · giac. ${r.giacenza ?? '—'}${r.margine_pct ? ' · marg. ' + pct(+r.margine_pct) : ''}${!P.grp ? ' · ' + esc(r.gruppo) : ''}`,
      d: pr.tipo ? dHtml(delta(+(P.ord === 'pezzi' ? r.pezzi : r.importo), +(P.ord === 'pezzi' ? r.pezzi_prec : r.importo_prec))) : '',
    })).join('') || '<div class="empty">Nessun prodotto.</div>';
    animateOther();
    if (!pr.tipo || calo.error) { $('#p-calo').innerHTML = '<div class="empty">Serve un periodo di confronto: scegli "Ultimo mese".</div>'; return; }
    $('#p-calo').innerHTML = calo.data.map((r, i) => pRow(i + 1, r, {
      v: eur0(r.importo), s: `prima ${eur0(r.importo_prec)} · ${int(r.pezzi)} pz (prima ${int(r.pezzi_prec)}) · giac. ${r.giacenza ?? '—'}`,
      d: dHtml(delta(+r.importo, +r.importo_prec)),
    })).join('') || '<div class="empty">Nessun prodotto in forte calo. Bene!</div>';
    animateOther();
  } catch (e) { $('#p-top').innerHTML = `<div class="empty">Errore: ${esc(e.message)}</div>`; }
}


// ---------- utile (margine meno costi fissi) ----------
const U = { costi: null };
async function loadCosti() {
  if (U.costi) return U.costi;
  const { data, error } = await sb.from('costi_fissi').select('*').eq('attivo', true).order('ordine');
  if (error) throw error;
  U.costi = data; return data;
}
function giorniApertura(y, m) {
  let n = 0; const fine = new Date(y, m + 1, 0).getDate();
  for (let d = 1; d <= fine; d++) { const dt = new Date(y, m, d); if (dt.getDay() !== 0 && !FESTE.includes(d + '-' + (m + 1))) n++; }
  return n;
}
function giorniRimasti(L) {
  const fine = new Date(L.getFullYear(), L.getMonth() + 1, 0); let n = 0;
  for (let d = addDays(L, 1); d <= fine; d = addDays(d, 1)) if (d.getDay() !== 0 && !FESTE.includes(d.getDate() + '-' + (d.getMonth() + 1))) n++;
  return n;
}
const sgn = (v) => (v < 0 ? '−' : '') + eur0(Math.abs(v));
U.mode = 'mese'; U.anchor = null;
const isOpenDay = (d) => (d.getDay() !== 0 && !FESTE.includes(d.getDate() + '-' + (d.getMonth() + 1))) || (S.byDate.get(iso(d)) && +S.byDate.get(iso(d)).ricavi > 0);
// costi fissi del periodo: mese e anno = un costo mensile intero per ogni mese con dati; giorno e settimana = costo mensile diviso i giorni di apertura, per ogni giorno aperto
function costiPeriodo(C, a, b, mode) {
  if (mode === 'mese' || mode === 'anno') {
    const mesi = new Set(); const A = iso(a), B = iso(b);
    for (const r of S.rows) { if (r.data < A) continue; if (r.data > B) break; mesi.add(r.data.slice(0, 7)); }
    return C * mesi.size;
  }
  let n = 0; const tot = {};
  for (let d = new Date(a); d <= b; d = addDays(d, 1)) {
    if (!isOpenDay(d)) continue;
    const k = d.getFullYear() * 12 + d.getMonth(); if (tot[k] === undefined) tot[k] = giorniApertura(d.getFullYear(), d.getMonth());
    n += C / tot[k];
  }
  return n;
}
function giorniAperti(a, b) { let n = 0; for (let d = new Date(a); d <= b; d = addDays(d, 1)) if (isOpenDay(d)) n++; return n; }
function utileDi(C, a, b, mode) { const s = sumRange(a, b); s.costi = costiPeriodo(C, a, b, mode); s.utile = s.margine - s.costi; return s; }
function moveU(dir) {
  const m = U.mode, d = U.anchor;
  if (m === 'giorno') { const n = dir < 0 ? prevDataDay(d) : nextDataDay(d); if (n) U.anchor = n; }
  else if (m === 'settimana') U.anchor = addDays(d, 7 * dir);
  else if (m === 'mese') U.anchor = new Date(d.getFullYear(), d.getMonth() + dir, 1);
  else U.anchor = new Date(d.getFullYear() + dir, 0, 1);
  const L = lastDataDate(); if (U.anchor > L) U.anchor = L;
  renderUtile();
}
const U_TIT = { giorno: ['Utile giorno per giorno', 'Ultimi 14 giorni'], settimana: ['Utile settimana per settimana', 'Ultime 12 settimane'], mese: ['Utile mese per mese', 'Ultimi 12 mesi'], anno: ['Utile anno per anno', 'Anni'] };
async function renderUtile() {
  if (!S.rows.length) return;
  let costi;
  try { costi = await loadCosti(); } catch (e) { $('#u-sub').textContent = 'Costi non disponibili: ' + e.message; return; }
  const C = costi.reduce((s, x) => s + +x.importo_mensile, 0);
  const L = lastDataDate(); if (!U.anchor) U.anchor = L; if (U.anchor > L) U.anchor = L;
  const mode = U.mode, r = range(mode, U.anchor);
  $$('#u-mode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  $('#u-label').textContent = labelFor(mode, r);
  $('#u-next').disabled = r.b >= L;
  const A = utileDi(C, r.a, r.b, mode);
  const kk = { giorno: 'giorno', settimana: 'settimana', mese: MESI[r.a.getMonth()], anno: String(r.a.getFullYear()) }[mode];
  $('#u-k').textContent = 'Utile stimato · ' + kk;
  $('#u-utile').textContent = sgn(A.utile);
  // confronto con il periodo prima
  const parzOggi = inCorso() && iso(r.b) === S.last, solo = parzOggi && (mode === 'giorno' || iso(r.a) === S.last);
  const rc = parzOggi && !solo ? { a: r.a, b: ultimoIntero() } : r;
  const cr = cmpRange(mode, rc, 'prec'); const B = utileDi(C, cr.a, cr.b, mode), Ac = rc === r ? A : utileDi(C, rc.a, rc.b, mode);
  const rimasti = mode === 'mese' && r.parziale ? giorniRimasti(L) : 0;
  if (!A.giorni) $('#u-delta').textContent = 'farmacia chiusa o nessun dato per questo periodo';
  else if (solo) $('#u-delta').textContent = 'Giornata in corso' + (B.giorni ? ` · ${mode === 'giorno' ? 'giorno prima' : 'periodo prima'} ${sgn(B.utile)}` : '');
  else if (B.giorni) { const d = Ac.utile - B.utile; $('#u-delta').innerHTML = `${d >= 0 ? '▲ +' : '▼ '}${sgn(d)} rispetto ${mode === 'giorno' ? 'al giorno prima' : mode === 'settimana' ? 'alla settimana prima' : mode === 'mese' ? 'al mese prima' : "all'anno scorso"}${parzOggi ? ', fino a ieri' : ''}`; }
  else $('#u-delta').textContent = 'nessun dato di confronto';
  const mProj = proiezione(A, 'margine', rimasti);
  const Cmese = C; const uProj = mProj - Cmese;
  $('#u-sub').innerHTML = `<span>Margine <b>${eur0(A.margine)}</b></span><span>Costi fissi <b>${eur0(A.costi)}</b></span>` + (rimasti ? `<span>Proiezione fine mese <b>${sgn(uProj)}</b></span>` : '');
  // copertura costi
  const cop = A.costi ? A.margine / A.costi * 100 : 0;
  $('#be-pct').textContent = nf1.format(cop) + '%';
  $('#be-fill').style.width = Math.min(100, cop) + '%';
  $('#be-a').innerHTML = `<b>${eur0(A.margine)}</b> di margine`;
  $('#be-b').textContent = 'su ' + eur0(A.costi) + ' di costi';
  const bp = $('#be-proj');
  if (cop >= 100) { bp.className = 'goal-proj'; bp.textContent = `Costi coperti: ${sgn(A.utile)} di utile ${mode === 'giorno' ? 'in questa giornata' : 'in questo periodo'}.`; }
  else { bp.className = 'goal-proj low'; bp.textContent = `Mancano ${eur0(A.costi - A.margine)} di margine per coprire i costi${rimasti ? ' · ' + rimasti + ' giorni di apertura rimasti' : ''}`; }
  // tabella pareggio
  const mgPct = A.ricavi ? A.margine / A.ricavi : 0;
  const target = A.costi;
  let cum = 0, ggPar = null;
  for (const x of S.rows) { if (x.data < iso(r.a)) continue; if (x.data > iso(r.b)) break; cum += x.margine; if (cum >= target && !ggPar) { const d = parse(x.data); ggPar = `${GG[d.getDay()]} ${d.getDate()} ${MESI3[d.getMonth()]}`; } }
  let h = '<tr><th>Voce</th><th>Valore</th></tr>';
  h += `<tr><td>Costi fissi al giorno di apertura</td><td>${eur0(div(C, giorniApertura(r.b.getFullYear(), r.b.getMonth())))}</td></tr>`;
  h += `<tr><td>Margine medio al giorno</td><td>${eur0(div(A.margine, A.giorni))}</td></tr>`;
  h += `<tr><td>Utile medio al giorno</td><td class="${A.utile >= 0 ? 'u-pos' : 'u-neg'}">${sgn(div(A.utile, A.giorni))}</td></tr>`;
  h += `<tr><td>Ricavi per pareggiare</td><td>${mgPct ? eur0(target / mgPct) : '—'}</td></tr>`;
  h += `<tr><td>Ricavi fatti</td><td>${eur0(A.ricavi)}</td></tr>`;
  if (mode !== 'giorno') h += `<tr><td>Giorno del pareggio</td><td>${ggPar || 'non ancora raggiunto'}</td></tr>`;
  h += `<tr><td>Giorni di apertura (fatti${mode === 'mese' ? ' / totali' : ''})</td><td>${A.giorni}${mode === 'mese' ? ' / ' + giorniApertura(r.a.getFullYear(), r.a.getMonth()) : ''}</td></tr>`;
  $('#t-be').innerHTML = h;
  // serie: ultimi periodi che finiscono con quello scelto
  const per = [];
  if (mode === 'giorno') {
    const ds = S.rows.filter((x) => x.data <= iso(r.b)).slice(-14);
    ds.forEach((x) => { const d = parse(x.data); per.push({ a: d, b: d, lab: `${GG[d.getDay()]} ${d.getDate()}`, tab: `${GG[d.getDay()]} ${d.getDate()} ${MESI3[d.getMonth()]}`, parz: false }); });
  } else {
    const N = mode === 'settimana' ? 12 : mode === 'mese' ? 12 : 5;
    for (let i = N - 1; i >= 0; i--) {
      const an = mode === 'settimana' ? addDays(U.anchor, -7 * i) : mode === 'mese' ? new Date(U.anchor.getFullYear(), U.anchor.getMonth() - i, 1) : new Date(U.anchor.getFullYear() - i, 0, 1);
      const q = range(mode, an);
      const lab = mode === 'settimana' ? `${q.a.getDate()}/${q.a.getMonth() + 1}` : mode === 'mese' ? `${MESI3[q.a.getMonth()]} ${String(q.a.getFullYear()).slice(2)}` : String(q.a.getFullYear());
      const tab = mode === 'settimana' ? `${q.a.getDate()} ${MESI3[q.a.getMonth()]} – ${q.b.getDate()} ${MESI3[q.b.getMonth()]}` : mode === 'mese' ? `${MESI3[q.a.getMonth()]} ${q.a.getFullYear()}` : String(q.a.getFullYear());
      per.push({ a: q.a, b: q.b, lab, tab, parz: q.parziale });
    }
  }
  const labels = [], vals = [], cols = []; const righe = [];
  per.forEach((p) => {
    const s = utileDi(C, p.a, p.b, mode); if (!s.giorni) return;
    labels.push(p.lab); vals.push(Math.round(s.utile));
    cols.push(s.utile >= 0 ? (p.parz ? css('--brand') + '88' : css('--brand')) : css('--down'));
    righe.push(`<tr><td>${p.tab}${p.parz ? ' <span class="muted small">(in corso)</span>' : ''}</td><td>${eur0(s.margine)}</td><td>${eur0(s.costi)}</td><td class="${s.utile >= 0 ? 'u-pos' : 'u-neg'}">${sgn(s.utile)}</td></tr>`);
  });
  $('#u-chart-t').textContent = U_TIT[mode][0];
  $('#u-tab-t').textContent = U_TIT[mode][1];
  $('#t-utile').innerHTML = '<tr><th>Periodo</th><th>Margine</th><th>Costi</th><th>Utile</th></tr>' + righe.reverse().join('');
  if (window.Chart) chart('chart-utile', { type: 'bar', data: { labels, datasets: [{ label: 'Utile stimato', data: vals, backgroundColor: cols, borderRadius: 6, borderSkipped: false, maxBarThickness: 28 }] }, options: baseOpts(eur0) });
  // costi
  $('#u-costi-tot').textContent = eur0(C) + ' al mese';
  $('#u-costi').innerHTML = costi.map((x) => `<div class="pitem"><div class="pname" style="grid-column:1/3">${esc(x.voce)}</div><div class="pval">${eur(+x.importo_mensile)}</div>${x.nota ? `<div class="psub" style="grid-column:1/-1">${esc(x.nota)}</div>` : ''}</div>`).join('');
  countUp($('#u-utile'), 'u0'); $$('#u-sub b').forEach((el, i) => countUp(el, 'us' + i)); countUp($('#be-pct'), 'ube');
}

// ---------- magazzino ----------
async function renderMag() {
  const { data: d, error } = await sb.rpc('magazzino_riepilogo');
  if (error || !d) { $('#m-sub').textContent = 'Magazzino non disponibile: ' + (error ? error.message : ''); return; }
  $('#m-val').textContent = eur0(d.tot.val_costo);
  $('#m-sub').innerHTML = `<span>A prezzo di vendita <b>${eur0(d.tot.val_vendita)}</b></span><span><b>${int(d.tot.n)}</b> prodotti</span>`;
  const ag = d.aggiornato ? new Date(d.aggiornato) : null;
  if (ag) { const hm = `${String(ag.getHours()).padStart(2, '0')}:${String(ag.getMinutes()).padStart(2, '0')}`; const oggi = new Date(); const stesso = ag.toDateString() === oggi.toDateString(); $('#m-agg').textContent = `Giacenze lette ${stesso ? 'oggi' : ag.getDate() + ' ' + MESI3[ag.getMonth()]} alle ${hm}`; }
  const F = { da6a12: ['Fermi da 6 a 12 mesi'], oltre12: ['Fermi da oltre 12 mesi'], mai: ['Mai venduti'] };
  $('#m-fermi').innerHTML = ['oltre12', 'da6a12', 'mai'].map((k) => { const f = (d.fermi || []).find((x) => x.fascia === k) || { n: 0, val: 0 }; return `<div class="kpi"><div class="kpi-k">${F[k][0]}</div><div class="kpi-v">${eur0(f.val)}</div><div class="kpi-d"><span class="muted small">${int(f.n)} prodotti</span></div></div>`; }).join('');
  const es = d.esaurimento || [];
  $('#m-n-es').textContent = es.length ? es.length + ' prodotti' : '';
  $('#m-esaur').innerHTML = es.map((r) => `<div class="pitem"><div class="prank">${int(r.da_ordinare)}</div><div class="pname">${esc(r.descrizione)}</div><div class="pval">${int(r.giac)} pz</div>
    <div class="psub">${nf1.format(+r.vgg)}/giorno${r.cop !== null && r.cop !== undefined ? ' · scorta per ' + nf1.format(+r.cop) + ' gg' : ''} · ${esc(r.ditta || '')}</div><div class="psub2"><span class="stato ${+r.giac === 0 ? 'URGENTE' : 'nuova'}">${+r.giac === 0 ? 'esaurito' : 'sotto 3 giorni'}</span></div></div>`).join('') || '<div class="empty">Nessun prodotto in esaurimento.</div>';
  const ft = d.fermi_top || [];
  $('#m-fermi-top').innerHTML = ft.map((r, i) => `<div class="pitem"><div class="prank">${i + 1}</div><div class="pname">${esc(r.descrizione)}</div><div class="pval">${eur0(r.val)}</div>
    <div class="psub">${int(r.giac)} pz · costo ${eur(+r.costo)} · prezzo ${eur(+r.prezzo)} · ${r.ult_vendita ? 'ultima vendita ' + r.ult_vendita.split('-').reverse().join('/') : 'mai venduto'}</div><div class="psub2">${esc(r.ditta || '')}</div></div>`).join('') || '<div class="empty">Nessun prodotto fermo.</div>';
  countUp($('#m-val'), 'mv'); $$('#m-sub b').forEach((el, i) => countUp(el, 'ms' + i)); $$('#m-fermi .kpi-v').forEach((el, i) => countUp(el, 'mf' + i));
}

// ---------- ordini e richieste ----------
const R = { scelto: null, pezzi: 1, t: null };
const quando = (t) => { const d = new Date(t); return `${GG[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1} alle ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const STATI = { nuova: 'in attesa del prossimo ordine', prenotata: 'messa in ordine', problema: 'da controllare', annullata: 'annullata' };
async function renderOrd() {
  loadRichieste();
  const { data, error } = await sb.from('ordini_controllo').select('*').order('quando', { ascending: false }).limit(1);
  if (error || !data.length) { $('#o-lista').innerHTML = '<div class="empty">Nessun controllo pubblicato.</div>'; return; }
  const o = data[0], d = o.dati || {};
  $('#o-titolo').textContent = o.turno === 'sera' ? 'Ordine della sera' : 'Ordine delle 13';
  $('#o-quando').textContent = quando(o.quando);
  const rp = d.riepilogo;
  let h = '';
  if (rp) {
    h += `<div class="riep-grid"><div><b>${rp.totale_righe ?? '—'}</b><span class="muted small">prodotti</span></div><div><b>${rp.totale_pezzi ?? '—'}</b><span class="muted small">pezzi</span></div><div><b>${rp.costo ? eur0(rp.costo) : '—'}</b><span class="muted small">costo</span></div></div>`;
    if (rp.stato) h += `<p class="small"><b>Stato:</b> ${esc(rp.stato)}</p>`;
    (rp.note || []).forEach((n) => { h += `<p class="small">• ${esc(n)}</p>`; });
    if (rp.righe && rp.righe.length) h += '<h3 class="small muted">IN ORDINE</h3>' + rp.righe.map((r) => `<div class="pitem"><div class="prank">${esc(r.pezzi)}</div><div class="pname">${esc(r.prodotto)}</div><div class="psub2">${esc(r.grossista || '')}</div><div class="psub">${esc(r.nota || '')}</div><div></div></div>`).join('');
    if (rp.tolti && rp.tolti.length) h += '<h3 class="small muted">TOLTI DALLA PROPOSTA</h3>' + rp.tolti.map((t) => `<p class="small">• ${esc(typeof t === 'string' ? t : (t.prodotto + ' – ' + (t.motivo || '')))}</p>`).join('');
    if (rp.mancanti && rp.mancanti.length) h += '<h3 class="small muted">MANCANTI</h3>' + rp.mancanti.map((t) => `<p class="small">• ${esc(typeof t === 'string' ? t : t.prodotto)}</p>`).join('');
  }
  $('#o-riep').innerHTML = h;
  animateOther();
  const g = d.giacenze || [];
  $('#o-lista').innerHTML = (g.length ? '<h3 class="small muted">CONTROLLO GIACENZE</h3>' : '') + g.map((r) => `<div class="pitem"><div class="prank">${int(r.da_ordinare)}</div><div class="pname">${esc(r.prodotto)}</div><div><span class="stato ${r.stato === 'URGENTE' ? 'URGENTE' : 'nuova'}">${esc(r.stato)}</span></div>
     <div class="psub">giac. ${int(r.giacenza)} · ${nf1.format(r.vendite_giorno)}/giorno${r.nota ? ' · ' + esc(r.nota) : ''}</div><div></div></div>`).join('');
}
async function loadRichieste() {
  const { data, error } = await sb.from('richieste_ordine').select('*').order('creata', { ascending: false }).limit(30);
  if (error) { $('#r-lista').innerHTML = `<div class="empty">${esc(error.message)}</div>`; return; }
  $('#r-lista').innerHTML = data.map((r) => `<div class="pitem"><div class="prank">${r.pezzi}</div><div class="pname">${esc(r.prodotto)}</div>
    <div><span class="stato ${r.stato}">${STATI[r.stato] || r.stato}</span></div>
    <div class="psub">${quando(r.creata)}${r.nota ? ' · ' + esc(r.nota) : ''}${r.esito ? ' · ' + esc(r.esito) : ''}</div>
    <div class="psub2">${r.stato === 'nuova' ? `<button class="mini-btn" data-annulla="${r.id}">Annulla</button>` : ''}</div></div>`).join('') || '<div class="empty">Nessuna richiesta.</div>';
  $$('[data-annulla]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Annullare questa richiesta?')) return;
    const { error: e } = await sb.from('richieste_ordine').update({ stato: 'annullata' }).eq('id', +b.dataset.annulla);
    if (e) alert(e.message); loadRichieste();
  }));
}
async function cerca(q) {
  q = q.trim(); if (q.length < 3) { $('#r-risultati').innerHTML = ''; return; }
  const isCode = /^\d{6,10}$/.test(q);
  let req = sb.from('prodotti').select('minsan,descrizione,ditta,prezzo,giacenza,classe').limit(15);
  req = isCode ? req.like('minsan', q.padStart(9, '0') + '%') : req.ilike('descrizione', '%' + q.replace(/[%_]/g, '') + '%');
  const { data, error } = await req.order('giacenza', { ascending: false });
  if (error) { $('#r-risultati').innerHTML = `<div class="empty">${esc(error.message)}</div>`; return; }
  $('#r-risultati').innerHTML = data.map((p, i) => `<div class="pitem pick" data-i="${i}"><div class="prank">${p.classe || '·'}</div><div class="pname">${esc(p.descrizione)}</div><div class="pval">${eur(p.prezzo)}</div>
    <div class="psub">${esc(p.minsan)} · ${esc(p.ditta || '')}</div><div class="psub2">giac. <b>${int(p.giacenza)}</b></div></div>`).join('') || '<div class="empty">Nessun prodotto trovato.</div>';
  $$('#r-risultati .pick').forEach((el) => el.addEventListener('click', () => scegli(data[+el.dataset.i])));
}
function scegli(p) {
  R.scelto = p; R.pezzi = 1; $('#r-pezzi').textContent = '1';
  $('#r-nome').textContent = p.descrizione;
  $('#r-info').textContent = `MINSAN ${p.minsan} · ${eur(p.prezzo)} · in giacenza ${int(p.giacenza)}`;
  $('#r-scelto').hidden = false; $('#r-risultati').innerHTML = ''; $('#r-msg').textContent = '';
}
function bindOrd() {
  $('#r-cerca').addEventListener('input', (e) => { clearTimeout(R.t); R.t = setTimeout(() => cerca(e.target.value), 300); });
  const chiudi = () => { $('#r-scelto').hidden = true; R.scelto = null; $('#r-nota').value = ''; $('#r-msg').textContent = 'Nessun prodotto messo in ordine.'; $('#r-msg').className = 'login-msg'; $('#r-cerca').focus(); };
  $('#r-annulla').addEventListener('click', chiudi);
  $('#r-x').addEventListener('click', chiudi);
  $('#r-meno').addEventListener('click', () => { R.pezzi = Math.max(1, R.pezzi - 1); $('#r-pezzi').textContent = R.pezzi; });
  $('#r-piu').addEventListener('click', () => { R.pezzi = Math.min(50, R.pezzi + 1); $('#r-pezzi').textContent = R.pezzi; });
  $('#r-invia').addEventListener('click', async () => {
    if (!R.scelto) return;
    $('#r-invia').disabled = true;
    const { data: { session } } = await sb.auth.getSession();
    const { error } = await sb.from('richieste_ordine').insert({ minsan: R.scelto.minsan, prodotto: R.scelto.descrizione, pezzi: R.pezzi, nota: $('#r-nota').value.trim() || null, utente: session.user.email });
    $('#r-invia').disabled = false;
    if (error) { $('#r-msg').textContent = error.message; $('#r-msg').className = 'login-msg err'; return; }
    $('#r-msg').textContent = `Fatto: ${R.pezzi} × ${R.scelto.descrizione} sarà messo nel prossimo ordine.`; $('#r-msg').className = 'login-msg ok';
    $('#r-scelto').hidden = true; $('#r-cerca').value = ''; $('#r-nota').value = ''; R.scelto = null;
    loadRichieste();
  });
  const chips = (sel, key, attr) => $$(sel + ' button').forEach((b) => b.addEventListener('click', () => {
    $$(sel + ' button').forEach((x) => x.classList.toggle('on', x === b)); P[key] = attr(b); renderProd();
  }));
  chips('#p-per', 'per', (b) => +b.dataset.p); chips('#p-grp', 'grp', (b) => b.dataset.g); chips('#p-ord', 'ord', (b) => b.dataset.o);
}

if ('serviceWorker' in navigator) {
  // nuova versione dell'app: ricarica una volta sola appena e pronta
  const hadCtrl = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
bindUI(); bindOrd(); bindGoal(); bindLogin(); start();

// ---------- schermo intero ----------
// A Fold aperto Android lascia la barra di sistema grigia: al primo tocco l'app installata passa a schermo intero (il browser lo permette solo dopo un tocco).
(() => {
  const mm = (m) => window.matchMedia && matchMedia(`(display-mode: ${m})`).matches;
  if (!document.documentElement.requestFullscreen) return;
  document.addEventListener('click', (e) => {
    if (document.fullscreenElement || mm('fullscreen') || !(mm('standalone') || mm('minimal-ui'))) return;
    if (e.target.closest && e.target.closest('input,textarea,select,#goal')) return; // non disturbare la tastiera e la finestra dell'obiettivo
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  });
})();
