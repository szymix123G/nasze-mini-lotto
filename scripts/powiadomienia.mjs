// Wysyła powiadomienia push po losowaniu: wygrana / brak wygranej, kwota wygranej, kończące się środki.
// Dodaje też kolejny kupon, gdy włączone jest "Gramy codziennie", a nikt nie otworzył aplikacji.
// Uruchamiany przez GitHub Actions po pobraniu wyników. Wymaga sekretu FIREBASE_SERVICE_ACCOUNT.
import fs from 'node:fs';
import admin from 'firebase-admin';

const LIVE_FILE = 'wyniki-biezace.json';
const DAY_MS = 864e5;

// --- daty w czasie polskim ---
const addDay = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function warsawNow() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = t => p.find(x => x.type === t).value;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, mins: +g('hour') * 60 + +g('minute') };
}
const NOW = warsawNow();
const drawn = d => d < NOW.date || (d === NOW.date && NOW.mins >= 22 * 60);
const nextDraw = () => (NOW.mins < 22 * 60 ? NOW.date : addDay(NOW.date, 1));
const fd = d => `${+d.slice(8, 10)}.${d.slice(5, 7)}`;
const zl = n => (Math.round(n * 100) / 100).toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł';
const hw = h => (h === 1 ? 'trafienie' : h >= 2 && h <= 4 ? 'trafienia' : 'trafień');

// --- format zapisu aplikacji: tablice w tablicach są opakowane jako {_a:[...]} ---
const enc = x => Array.isArray(x) ? x.map(i => Array.isArray(i) ? { _a: enc(i) } : enc(i)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, enc(v)])) : x;
const dec = x => Array.isArray(x) ? x.map(dec) : x && typeof x === 'object' ? (Object.keys(x).length === 1 && Array.isArray(x._a) ? x._a.map(dec) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, dec(v)]))) : x;
const cleanNums = a => [...new Set((Array.isArray(a) ? a : []).map(Number))].filter(n => Number.isInteger(n) && n >= 1 && n <= 42).sort((a, b) => a - b);

export function compute({ cfg, coupons, deposits, draws }) {
  const bets5 = (cfg.bets || []).map(cleanNums).filter(b => b.length === 5);
  const price = Number(cfg.price) || 2, perCoupon = Math.round(Number(cfg.perCoupon) || 10), remind = Math.round(Number(cfg.remind ?? 3));
  let dep = 0, out = 0, spent = 0, res = 0, won = 0;
  const future = new Set(), perDate = {};
  for (const d of deposits) { const a = Number(d.amount) || 0; if (d.kind === 'out') out += a; else dep += a; }
  for (const k of coupons) {
    const bets = (k.bets || []).map(cleanNums).filter(b => b.length === 5), kc = bets.length * (Number(k.price) || 0);
    for (let i = 0; i < (k.count || 0); i++) {
      const dt = addDay(k.start, i);
      if (drawn(dt)) spent += kc; else { res += kc; future.add(dt); }
      const r = draws[dt]; if (!r) continue;
      const e = perDate[dt] || (perDate[dt] = { numbers: r.numbers, lines: [], wins: [] });
      bets.forEach((b, bi) => {
        const h = b.filter(n => r.numbers.includes(n)).length;
        e.lines.push({ bet: e.lines.length + 1, hits: h });
        if (h >= 3) { const p = r.prizes[h]; if (p != null) won += p; e.wins.push({ bet: e.lines.length, hits: h, prize: p }); }
      });
    }
  }
  const saldo = dep - out + won - spent, free = saldo - res, perDraw = bets5.length * price;
  return { saldo, free, res, perDraw, next: perDraw * perCoupon, perCoupon, remind, future: [...future].sort(), perDate };
}

export function buildMessages(st, state) {
  const msgs = [];
  state.sent = state.sent || {};
  const recent = addDay(NOW.date, -2);
  for (const [d, e] of Object.entries(st.perDate).sort()) {
    if (d < recent) continue;
    const s = state.sent[d];
    const nums = e.numbers.join(', ');
    if (!s) {
      if (e.wins.length) {
        const known = e.wins.every(w => w.prize != null), total = e.wins.reduce((a, w) => a + (w.prize || 0), 0);
        const parts = e.wins.map(w => `zakład ${w.bet}: ${w.hits} ${hw(w.hits)}${w.prize != null ? ` (${zl(w.prize)})` : ''}`).join(', ');
        msgs.push({ tag: 'wynik-' + d, title: `Wygrana w Mini Lotto! ${fd(d)}`, body: `Wylosowano ${nums}. ${parts[0].toUpperCase() + parts.slice(1)}.${known ? ` Razem ${zl(total)} — dopisane do budżetu.` : ' Kwota wygranej pojawi się wkrótce.'}` });
        state.sent[d] = { at: Date.now(), win: true, prizeKnown: known };
      } else {
        const parts = e.lines.map(l => `zakład ${l.bet}: ${l.hits} ${hw(l.hits)}`).join(', ');
        msgs.push({ tag: 'wynik-' + d, title: `Losowanie ${fd(d)}: bez wygranej`, body: `Wylosowano ${nums}. ${parts[0].toUpperCase() + parts.slice(1)}.` });
        state.sent[d] = { at: Date.now(), win: false };
      }
    } else if (s.win && !s.prizeKnown && e.wins.every(w => w.prize != null)) {
      const total = e.wins.reduce((a, w) => a + w.prize, 0);
      msgs.push({ tag: 'wynik-' + d, title: `Kwota wygranej z ${fd(d)}`, body: `Wygraliście ${zl(total)}. Dopisane do budżetu gry.` });
      s.prizeKnown = true;
    }
  }
  // porządek: trzymamy tylko ostatnie 30 dni znaczników
  for (const d of Object.keys(state.sent)) if (d < addDay(NOW.date, -30)) delete state.sent[d];

  const rem = st.future.length, short = st.next - st.free;
  if (st.perDraw > 0 && short > 0.004 && (rem <= st.remind || st.free < 0) && state.funds !== NOW.date) {
    const half = short / 2;
    const lw = n => n === 1 ? '1 losowanie' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? `${n} losowania` : `${n} losowań`;
    const end = rem ? `Pozostało na kuponie: ${lw(rem)}.` : 'Kupon się skończył.';
    msgs.push({ tag: 'srodki', title: st.free < 0 ? 'Budżet gry na minusie' : 'Kończą się środki na grę', body: `${end} Na kolejny kupon (${st.perCoupon} losowań = ${zl(st.next)}) brakuje ${zl(short)} — po ${zl(half)} na osobę.` });
    state.funds = NOW.date;
  }
  return msgs;
}

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) { console.log('Brak sekretu FIREBASE_SERVICE_ACCOUNT — pomijam powiadomienia.'); return; }
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
  const db = admin.firestore();
  const one = async p => { const s = await db.doc(p).get(); return s.exists ? dec(s.data()) : null; };
  const all = async c => (await db.collection(c).get()).docs.map(d => ({ id: d.id, ...dec(d.data()) }));

  const cfg = await one('config/main');
  if (!cfg) { console.log('Brak ustawień w aplikacji (config/main) — pomijam.'); return; }
  let coupons = (await all('coupons')).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k.start || ''));
  const deposits = await all('deposits');

  // wyniki: plik z automatu + ręczne wpisy z aplikacji (ręczne mają pierwszeństwo)
  const draws = {};
  let live = []; try { live = JSON.parse(fs.readFileSync(LIVE_FILE, 'utf8')); } catch { }
  for (const x of Array.isArray(live) ? live : []) { const n = cleanNums(x.n); if (n.length === 5) draws[x.d] = { numbers: n, prizes: { 3: x.p3 ?? null, 4: x.p4 ?? null, 5: x.p5 ?? null } }; }
  for (const r of await all('draws')) { const n = cleanNums(r.numbers); if (n.length === 5) draws[r.id] = { numbers: n, prizes: { 3: r.prizes?.['3'] ?? null, 4: r.prizes?.['4'] ?? null, 5: r.prizes?.['5'] ?? null } }; }

  // "Gramy codziennie": dopisz kupon, jeśli następne losowanie nie jest pokryte (tak jak robi aplikacja)
  const bets5 = (cfg.bets || []).map(cleanNums).filter(b => b.length === 5);
  if (cfg.auto !== false && bets5.length) {
    const nd = nextDraw(), per = Math.round(Number(cfg.perCoupon) || 10);
    const covers = d => coupons.some(k => { for (let i = 0; i < k.count; i++) if (addDay(k.start, i) === d) return true; return false; });
    if (!covers(nd)) {
      const ends = coupons.map(k => addDay(k.start, k.count - 1)).sort();
      let st = ends.length && ends[ends.length - 1] < nd ? addDay(ends[ends.length - 1], 1) : nd, n = 0;
      while (st <= nd && n < 40) {
        const k = { start: st, count: per, bets: bets5, price: Number(cfg.price) || 2, created: Date.now(), auto: true };
        await db.doc('coupons/auto-' + st).set(enc(k));
        coupons.push({ id: 'auto-' + st, ...k });
        console.log('Dodano kupon od ' + st);
        st = addDay(st, per); n++;
      }
    }
  }

  const stateRef = db.doc('system/powiadomienia');
  const state = (await stateRef.get()).data() || {};
  const st = compute({ cfg, coupons, deposits, draws });
  console.log(`Saldo ${zl(st.saldo)}, wolne ${zl(st.free)}, rezerwacja ${zl(st.res)}, losowań na kuponie: ${st.future.length}`);
  const msgs = buildMessages(st, state);
  if (!msgs.length) { console.log('Nic nowego do wysłania.'); await stateRef.set(state); return; }

  const devs = (await db.collection('push').get()).docs.map(d => ({ id: d.id, token: d.data().token })).filter(d => d.token);
  if (!devs.length) { console.log('Nikt nie włączył powiadomień — nie wysyłam. Wiadomości: ' + msgs.map(m => m.title).join(' | ')); await stateRef.set(state); return; }
  const dead = new Set();
  for (const m of msgs) {
    const r = await admin.messaging().sendEachForMulticast({
      tokens: devs.map(d => d.token),
      data: { title: m.title, body: m.body, tag: m.tag, url: './' },
      webpush: { headers: { Urgency: 'high', TTL: String(2 * 86400) } }
    });
    console.log(`„${m.title}” → wysłano ${r.successCount}/${devs.length}`);
    r.responses.forEach((x, i) => { const c = x.error?.code || ''; if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(c)) dead.add(devs[i].id); });
  }
  for (const id of dead) { await db.doc('push/' + id).delete(); console.log('Usunięto nieaktywne urządzenie ' + id); }
  await stateRef.set(state);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
