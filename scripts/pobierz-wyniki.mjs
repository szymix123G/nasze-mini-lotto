// Pobiera wyniki Mini Lotto (liczby + kwoty wygranych) i dopisuje je do wyniki-biezace.json.
// Uruchamiany przez GitHub Actions (.github/workflows/wyniki.yml). Wymaga Node 20+.
import fs from 'node:fs';

const FILE = 'wyniki-biezace.json';
const START = process.env.START_DATE || '2026-12-31'; // od tego dnia aplikacja korzysta z pliku
const MAX_PER_RUN = 40;

const addDay = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function warsawNow() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = t => p.find(x => x.type === t).value;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, mins: +g('hour') * 60 + +g('minute') };
}
const plNum = s => Number(String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'));

function toText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(td|th)>/gi, ' | ').replace(/<\/tr>/gi, '\n').replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;|&#xa0;/gi, ' ').replace(/&amp;/g, '&').replace(/&#8239;|&#x202f;/gi, ' ')
    .replace(/[ \t\u00a0\u202f]+/g, ' ');
}

export function parse(html, date) {
  const [y, m, d] = date.split('-');
  const dpl = `${d}\\.${m}\\.${y}`;
  const text = toText(html);
  const raw = html.replace(/&nbsp;/g, ' ');
  // np. "Wynik losowania Mini Lotto z dnia 30.12.2026: 19, 20, 28, 30, 38"
  const re = new RegExp(`z\\s+(?:dnia|dn\\.)\\s*${dpl}\\s*(?:r\\.)?\\s*:\\s*((?:\\d{1,2}\\s*,\\s*){4}\\d{1,2})`, 'i');
  // zapasowo: nagłówek "Losowanie nr 7549 godz. 22:00 z dn. 30.12.2026 r." i zaraz po nim 5 kul
  const re2 = new RegExp(`z\\s+dn\\.\\s*${dpl}\\s*r\\.\\s*((?:\\d{1,2}\\s+){4}\\d{1,2})(?!\\d)`, 'i');
  const hit = raw.match(re) || text.match(re) || text.match(re2);
  if (!hit) throw new Error('nie znalazłem liczb dla ' + date);
  const n = [...new Set(hit[1].split(/[\s,]+/).filter(Boolean).map(Number))].sort((a, b) => a - b);
  if (n.length !== 5 || n.some(x => !Number.isInteger(x) || x < 1 || x > 42)) throw new Error('złe liczby: ' + hit[1]);
  const out = { d: date, n };
  // wiersze tabeli: "III | 9 135 | 33,70 zł"
  const tiers = { I: 'p5', II: 'p4', III: 'p3' };
  for (const [t, key] of Object.entries(tiers)) {
    const r = new RegExp(`(?:^|\\n|\\|)\\s*${t}\\s*\\|\\s*([\\d\\s]+?)\\s*\\|\\s*([\\d\\s]+(?:,\\d{1,2})?)\\s*zł`, 'm');
    const mm = text.match(r);
    if (mm) { const winners = plNum(mm[1]), prize = plNum(mm[2]); if (Number.isFinite(prize) && prize > 0 && winners > 0) out[key] = Math.round(prize * 100) / 100; }
  }
  return out;
}

async function fetchDraw(date) {
  const url = `https://pewniaki.pl/wyniki/mini-lotto/${date}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; nasze-mini-lotto/1.0; GitHub Actions)', 'Accept-Language': 'pl-PL,pl;q=0.9' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} dla ${url}`);
  return parse(await res.text(), date);
}

export async function main() {
  const now = warsawNow();
  const lastDrawn = now.mins >= 22 * 60 + 15 ? now.date : addDay(now.date, -1);
  let data = [];
  try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { }
  if (!Array.isArray(data)) data = [];
  const by = new Map(data.map(x => [x.d, x]));
  const recent = addDay(lastDrawn, -7);
  const todo = [];
  for (let d = START; d <= lastDrawn; d = addDay(d, 1)) {
    const x = by.get(d);
    if (!x || (x.p3 == null && d >= recent)) todo.push(d);
  }
  console.log(`Ostatnie losowanie: ${lastDrawn}. Do sprawdzenia: ${todo.length ? todo.join(', ') : 'nic'}`);
  let changed = 0;
  for (const d of todo.slice(0, MAX_PER_RUN)) {
    try {
      const r = await fetchDraw(d);
      const old = by.get(d);
      if (JSON.stringify(old) !== JSON.stringify(r)) { by.set(d, { ...old, ...r }); changed++; }
      console.log(`✓ ${d}: ${r.n.join(' ')}  trójka: ${r.p3 ?? '—'} zł, czwórka: ${r.p4 ?? '—'} zł`);
    } catch (e) { console.log(`✗ ${d}: ${e.message}`); }
    await new Promise(r => setTimeout(r, 1500));
  }
  if (changed) {
    const out = [...by.values()].sort((a, b) => a.d < b.d ? -1 : 1);
    fs.writeFileSync(FILE, '[\n' + out.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
    console.log(`Zapisano ${changed} zmian.`);
  } else console.log('Brak zmian.');
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
