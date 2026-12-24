export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function parseISO(iso) { if (!iso) return null; const [y, m, d] = iso.split('-').map(Number); return { y, m, d, w: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; }
export function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function weekdayRe(name) { return `[${name[0].toUpperCase()}${name[0]}]${esc(name.slice(1))}`; }
function dateRules(origIso, newIso) {
  const o = parseISO(origIso), n = parseISO(newIso);
  const W = DIAS[o.w], D = o.d, M = MESES[o.m - 1], Y = o.y;
  const nW = DIAS[n.w], nD = n.d, nM = MESES[n.m - 1], nY = n.y;
  const keepCase = (src, word) => (src[0] === src[0].toUpperCase() ? cap(word) : word);
  const nb = '(?<![0-9])';
  return [
    { re: new RegExp(`${nb}(${weekdayRe(W)}) ${D} de ${esc(M)} de ${Y}(?![0-9])`, 'g'), to: (m, w) => `${keepCase(w, nW)} ${nD} de ${nM} de ${nY}` },
    { re: new RegExp(`${nb}(${weekdayRe(W)}) ${D} de ${esc(M)}(?! de [0-9])`, 'g'), to: (m, w) => `${keepCase(w, nW)} ${nD} de ${nM}` },
    { re: new RegExp(`${nb}${D} de ${esc(M)} de ${Y}(?![0-9])`, 'g'), to: () => `${nD} de ${nM} de ${nY}` },
    { re: new RegExp(`${nb}${D} de ${esc(M)}(?! de [0-9])`, 'g'), to: () => `${nD} de ${nM}` },
  ];
}
function shiftTime(h, m, delta) { let t = h * 60 + m + delta; t = ((t % 1440) + 1440) % 1440; return [Math.floor(t / 60), t % 60]; }
export function minutes(hhmm) { if (!hhmm) return null; const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; }
export function replaceInText(text, event) {
  let count = 0; const marks = []; let out = text;
  for (const d of event.dates || []) {
    if (!d.orig || !d.cur || d.orig === d.cur) continue;
    for (const r of dateRules(d.orig, d.cur)) out = out.replace(r.re, (...a) => { count++; marks.push(r.to(...a)); return `\u0000${marks.length - 1}\u0000`; });
  }
  const delta = (minutes(event.time_cur) ?? 0) - (minutes(event.time_orig) ?? 0);
  if (event.time_orig && event.time_cur && delta !== 0) {
    out = out.replace(/(?<![0-9:])([0-2]?[0-9]):([0-5][0-9])(?![0-9])/g, (m, hh, mm) => { const [h2, m2] = shiftTime(Number(hh), Number(mm), delta); count++; const hs = hh.length === 2 && hh[0] === '0' ? String(h2).padStart(2, '0') : String(h2); return `${hs}:${String(m2).padStart(2, '0')}`; });
  }
  out = out.replace(/\u0000(\d+)\u0000/g, (m, i) => marks[Number(i)]);
  return [out, count];
}
export function replaceInDocxXml(xml, event) {
  let total = 0;
  const out = xml.replace(/(<w:t(?:\s[^>]*)?>)([^<]*)(<\/w:t>)/g, (m, a, body, c) => { const [t, n] = replaceInText(body, event); total += n; if (n && !/xml:space=/.test(a)) a = a.replace('<w:t', '<w:t xml:space="preserve"'); return a + t + c; });
  return [out, total];
}
