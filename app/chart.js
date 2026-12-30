// 価格と取扱量のグラフ。目盛りの違う2つは軸を重ねず、上下2段で時間軸をそろえる。
const T = s => new Date(s + 'T00:00').getTime(), DAY = 864e5, f0 = n => Math.round(n).toLocaleString();
const nice = m => { const p = 10 ** Math.floor(Math.log10(m || 1)), k = m / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 4 ? 4 : k <= 5 ? 5 : 10) * p; };
// pts: [{d,v,hi,lo,q}] 欠損は null のまま。ly: 前年 [{d(今年に換算),v}] base: 比較基準 buys: [{d,v}]
export function draw(box, { pts, ly = [], base = null, buys = [], from, to, gap = 12, qLabel = '取扱量 kg/日' }) {
  const W = 360, H1 = 190, H2 = 70, L = 46, R = 8, TP = 12, G = 30, H = TP + H1 + G + H2 + 22;
  const inr = a => a.filter(p => T(p.d) >= from && T(p.d) <= to), P = inr(pts), Y = inr(ly), B = inr(buys), V = P.filter(p => p.v != null);
  if (!V.length && !P.some(p => p.q)) { box.innerHTML = '<p class="nodata">この期間のデータなし</p>'; return; }
  const top = Math.max(...V.map(p => p.v), ...Y.map(p => p.v), ...B.map(p => p.v), base || 0, 1), his = V.map(p => p.hi || 0), ym = nice(Math.min(Math.max(top * 1.08, ...his), top * 1.6)), qm = nice(Math.max(1, ...P.map(p => p.q || 0)));
  const x = t => L + (t - from) / Math.max(1, to - from) * (W - L - R), y = v => TP + H1 * (1 - Math.min(v, ym) / ym), qb = TP + H1 + G + H2, qy = v => qb - H2 * v / qm;
  const path = a => a.map((p, i) => (i && (T(p.d) - T(a[i - 1].d)) / DAY <= gap ? 'L' : 'M') + x(T(p.d)).toFixed(1) + ' ' + y(p.v).toFixed(1)).join('');
  const bw = Math.max(.8, Math.min(14, (W - L - R) / Math.max(1, (to - from) / DAY / (gap > 40 ? 30 : 1)) * .7));
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="価格と取扱量の推移"><g class="ax">`;
  for (let i = 0; i <= 4; i++) { const v = ym * i / 4; s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 5}" y="${y(v) + 3.5}" text-anchor="end">${f0(v)}</text>`; }
  s += `<line x1="${L}" x2="${W - R}" y1="${qb}" y2="${qb}"/><text x="${L - 5}" y="${qb - H2 + 4}" text-anchor="end">${f0(qm)}</text><text x="${L - 5}" y="${qb + 3}" text-anchor="end">0</text><text x="${L}" y="${TP + H1 + G - 6}">${qLabel}</text>`;
  const span = (to - from) / DAY, n = 4; for (let i = 0; i <= n; i++) { const t = new Date(from + (to - from) * i / n), lab = span > 400 ? `${t.getFullYear()}/${t.getMonth() + 1}` : `${t.getMonth() + 1}/${t.getDate()}`; s += `<text x="${x(+t)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === n ? 'end' : 'middle'}">${lab}</text>`; }
  s += '</g>';
  for (const p of V) if (p.hi != null && p.lo != null && p.hi > p.lo) s += `<line class="rng" x1="${x(T(p.d))}" x2="${x(T(p.d))}" y1="${y(p.hi)}" y2="${y(p.lo)}" stroke-width="${Math.min(bw, 6)}"/>`;
  if (base) s += `<line class="base" x1="${L}" x2="${W - R}" y1="${y(base)}" y2="${y(base)}"/>`;
  if (Y.length) s += `<path class="ly" d="${path(Y)}"/>`;
  s += `<path class="pr" d="${path(V)}"/>`; if (V.length < 40) for (const p of V) s += `<circle class="pt" cx="${x(T(p.d))}" cy="${y(p.v)}" r="2.6"/>`;
  for (const b of B) { const a = x(T(b.d)), c = y(b.v); s += `<path class="buy" d="M${a} ${c - 6}l6 6-6 6-6-6z"/>`; }
  for (const p of P) if (p.q) s += `<rect class="qt" x="${x(T(p.d)) - bw / 2}" width="${bw}" y="${qy(p.q)}" height="${qb - qy(p.q)}"/>`;
  s += `<line class="cur" x1="0" x2="0" y1="${TP}" y2="${qb}" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  box.innerHTML = s + `<div class="lg"><span><i class="l1"></i>代表値</span><span><i class="l2"></i>高値〜安値</span>${Y.length ? '<span><i class="l3"></i>前年同期</span>' : ''}${base ? '<span><i class="l4"></i>比較基準</span>' : ''}${B.length ? '<span><i class="l5"></i>自分の購入</span>' : ''}</div>`;
  const svg = box.querySelector('svg'), tip = box.querySelector('.tip'), cur = box.querySelector('.cur');
  const mv = ev => {
    const r = svg.getBoundingClientRect(), t = from + ((ev.clientX - r.left) / r.width * W - L) / (W - L - R) * (to - from);
    const p = P.reduce((a, b) => Math.abs(T(b.d) - t) < Math.abs(T(a.d) - t) ? b : a), px = x(T(p.d)), pl = Y.find(q => Math.abs(T(q.d) - T(p.d)) <= 2 * DAY), b = B.find(q => q.d === p.d);
    cur.setAttribute('x1', px); cur.setAttribute('x2', px); cur.setAttribute('visibility', 'visible'); tip.hidden = false;
    tip.innerHTML = `<b>${p.d.replace(/-/g, '/')}</b><br>代表値 ${p.v != null ? f0(p.v) + '円' : 'データなし'}${p.hi != null ? `<br>高値 ${f0(p.hi)} / 安値 ${f0(p.lo)}` : ''}${pl ? `<br>前年 ${f0(pl.v)}円` : ''}${b ? `<br>購入 ${f0(b.v)}円/kg` : ''}<br>取扱量 ${p.q != null ? f0(p.q) + 'kg' : 'データなし'}`;
    tip.style.left = Math.max(0, Math.min(r.width - 150, px / W * r.width - 75)) + 'px';
  };
  svg.addEventListener('pointermove', mv); svg.addEventListener('pointerdown', mv); svg.addEventListener('pointerleave', () => { tip.hidden = true; cur.setAttribute('visibility', 'hidden'); });
}
export function spark(a, cls) {
  if (!a || a.length < 3) return ''; const lo = Math.min(...a), hi = Math.max(...a), k = hi - lo || 1;
  return `<svg class="spark ${cls || ''}" viewBox="0 0 70 24" aria-hidden="true"><path d="${a.map((v, i) => (i ? 'L' : 'M') + (2 + i / (a.length - 1) * 66).toFixed(1) + ' ' + (21 - (v - lo) / k * 18).toFixed(1)).join('')}"/></svg>`;
}
