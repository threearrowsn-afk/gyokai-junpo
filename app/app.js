import * as A from './analysis.js';
import * as S from './store.js';
import { draw, spark } from './chart.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], main = $('#main');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const yen = n => n == null ? 'データなし' : Math.round(n).toLocaleString() + '円', n0 = n => n == null ? 'データなし' : Math.round(n).toLocaleString();
const WD = '日月火水木金土', md = s => { const d = new Date(s + 'T00:00'); return `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`; };
// 日本時間の「今日」
const jst = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Tokyo' }));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const link = n => '#/fish/' + encodeURIComponent(n), toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800); };
const G = { mk: null, fish: [], ph: {}, plan: null, st: null, set: null, recs: [], order: [], fav: {}, evs: [], R: null, loadedAt: 0 };

async function json(u) { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); }
async function loadData() {
  const [mk, txt, ph, plan, st] = await Promise.all([json('data/summary.json'), fetch('data/fish.txt', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('fish.txt'); return r.text(); }), json('data/photos.json').catch(() => ({ items: {} })), json('data/plan.json').catch(() => null), json('data/status.json').catch(() => null)]);
  mk.byKey = {}; mk.byId = {}; for (const i of mk.items) { mk.byKey[`${i.kind}:${i.name}/${i.type}`] = i; mk.byId[i.id] = i; }
  Object.assign(G, { mk, ph: ph.items, phAt: ph.checkedAt, plan, st, base: A.parseFish(txt), loadedAt: Date.now() });
}
// 図鑑の種類の決め方を変えたとき、登録済みの記録も合わせる
const tidy = r => r.fish === 'マダラ' && r.form === '白子' ? (r.fish = '真鱈の白子', r.form = '', true) : r.fish === 'ニジマス' && /白鷺サーモン/.test((r.memo || '') + (r.src || '')) ? (r.fish = 'タイセイヨウサケ', true) : false;
// 以前の版が伝票の品名を取り違えて登録した記録。伝票の品名（src）で確かめられるものだけを直し、卸売価格との比較も取り直す
const WRONG = [[/サメ[カガ]レイ/, 'メカジキ', 'サメガレイ'], [/八丈赤ムツ/, 'ムツゴロウ', 'ハチジョウアカムツ'], [/白甘(ダイ|鯛)/, 'マダイ|アカアマダイ', 'シロアマダイ'], [/^(?!.*白甘).*甘(ダイ|鯛)/, 'マダイ', 'アカアマダイ'], [/赤ハタ/, 'マハタ', 'アカハタ']];
async function fixNames() {
  const done = []; for (const r of G.recs) { const w = WRONG.find(([re, from, to]) => re.test(r.src || '') && from.split('|').includes(r.fish) && G.ev[to]); if (w) { done.push(`${r.fish}→${w[2]}`); r.fish = w[2]; await saveRec(r); } }
  if (done.length) { await loadUser(); compute(); } return done;
}
async function loadUser() {
  const s = await S.kv('settings', {}); G.set = { ...A.DEFAULTS, ...s, w: { ...A.DEFAULTS.w, ...s.w }, notify: { ...A.DEFAULTS.notify, ...s.notify } };
  G.recs = (await S.all('records')).sort((a, b) => b.date.localeCompare(a.date)); for (const r of G.recs) if (tidy(r) || r.ate !== true) { r.ate = true; await S.put('records', r); } /* 購入したものはすべて食べた扱い */ G.order = await S.kv('order', []); G.fav = await S.kv('fav', {}); G.custom = await S.kv('custom', []); G.learned = await S.kv('learned', {});
}
function compute() {
  const d = G.today = jst();
  G.fish = [...G.base, ...G.custom.map(c => ({ sci: '', alias: [], win: [], spawn: '', origins: [], rarity: 5, taste: 3, raw: 't', cook: ['煮'], caution: [], items: [], note: '', conserve: '', ...c, custom: true }))];
  G.evs = G.fish.map(f => { const e = A.evaluate(f, G.mk, d, G.set, G.recs); e.s = G.set; return e; });
  G.ev = Object.fromEntries(G.evs.map(e => [e.f.name, e])); G.R = A.rankings(G.evs, d);
}
const saveSet = async () => { await S.setKv('settings', G.set); compute(); };
const saveOrder = () => S.setKv('order', G.order).then(badge), badge = () => { const n = G.order.length; $('#ob').textContent = n || ''; $('#ob').hidden = !n; };

// ---------- 部品 ----------
const pic = (f, big) => { const p = G.ph[f.name]?.photo; return p ? `<img ${big ? '' : 'loading="lazy"'} src="${esc(p.u)}" alt="${esc(f.name)}" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'noimg',textContent:'写真なし'}))">` : '<div class="noimg">写真なし</div>'; };
const seaTag = se => `<span class="tag s-${se.st}">${A.STATE[se.st]}</span>`;
const devTag = c => c ? `<span class="tag d-${A.band(c.dev)[1]}">${A.band(c.dev)[0]} ${c.dev > 0 ? '+' : '−'}${Math.abs(Math.round(c.dev))}%</span>` : '<span class="tag d-x">価格評価なし</span>';
const KN = { fact: '事実', know: '一般知識', guess: '推測', fut: '見通し' };
const why = (l, n = 9) => `<ul class="why">${l.slice(0, n).map(r => `<li><i class="k-${r.k}">${KN[r.k]}</i>${esc(r.t)}</li>`).join('')}</ul>`;
const price = (it, c) => it ? `<b class="price">${it.last.v.toLocaleString()}<small>円/kg</small></b>` : '<b class="price none">データなし</b>';
function card(e, o = {}) {
  const it = o.it || e.it, c = o.c || e.cmp, f = e.f;
  return `<li class="card${o.lux ? ' lux' : ''}"><a href="${link(f.name)}">${o.no ? `<span class="no">${o.no}</span>` : ''}<div class="ph">${pic(f)}</div><div class="bd"><h3>${esc(f.name)}${it?.type ? `<small>${it.type}</small>` : ''}${it?.kind === 5 ? '<small>冷凍</small>' : ''}${e.eaten ? '<small class="ate">食べた</small>' : ''}</h3><div class="row">${price(it)}${it ? spark(it.spark) : ''}</div><div class="tags">${seaTag(e.se)}${devTag(c)}${o.score && e.score != null ? `<span class="tag sc">${e.full ? '' : '参考 '}${e.score}点</span>` : ''}${o.lux && c.dev < 0 ? '<span class="tag gold">高級魚の値下がり</span>' : ''}${c && c.conf === '低' ? '<span class="tag">比較精度 低</span>' : ''}${o.tag || ''}</div></div></a>${o.why || ''}<button class="add" data-add="${esc(f.name)}">注文候補に追加</button></li>`;
}
const list = (h, l, empty = '該当なし') => l.length ? `<ul class="cards">${l.map((x, i) => h(x, i)).join('')}</ul>` : `<p class="nodata">${empty}</p>`;
const chips = (l, fn) => l.length ? `<div class="chips">${l.map(e => `<a href="${link(e.f.name)}">${esc(e.f.name)}${fn ? `<small>${fn(e)}</small>` : ''}</a>`).join('')}</div>` : '<p class="nodata">該当なし</p>';
const sec = (id, t, sub, body, open) => `<details class="sec" id="${id}" ${open ? 'open' : ''}><summary><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</summary>${body}</details>`;
const topE = e => why(A.reasons(e, G.mk, G.today, G.recs), 4);

// ---------- ホーム ----------
function notices() {
  const n = G.set.notify, o = [], R = G.R;
  if (n.luxury) for (const x of R.B.filter(x => x.lux && x.c.dev <= -15 && x.c.conf !== '低').slice(0, 2)) o.push(['good', `${x.e.f.name}${x.it.type}が比較基準より${Math.abs(Math.round(x.c.dev))}%安い`, x.e.f.name]);
  for (const [k, v] of Object.entries(G.fav)) {
    const e = G.ev[k]; if (!e) continue;
    if (n.target && v.target && e.it && e.it.last.v <= v.target) o.push(['good', `${k}が希望価格${yen(v.target)}/kgを下回った（卸売 ${yen(e.it.last.v)}/kg）`, k]);
    if (n.fav && ['peak', 'start'].includes(e.se.st)) o.push(['gold', `お気に入りの${k}が旬（${A.STATE[e.se.st]}）`, k]);
  }
  if (n.ending) for (const e of R.F.filter(e => !e.eaten && e.se.left <= 15).slice(0, 2)) o.push(['gold', `${e.f.name}の旬は${e.se.endM}月末ごろまで`, e.f.name]);
  if (n.rare) for (const e of R.E1.filter(e => e.f.rarity >= 4).slice(0, 2)) o.push(['info', `珍しい${e.f.name}の入荷を確認（${md(e.it.last.date)}）`, e.f.name]);
  if (n.untried) for (const e of R.untried.filter(e => e.it && e.se.st === 'peak').slice(0, 1)) o.push(['info', `未経験の${e.f.name}が最盛期`, e.f.name]);
  return o;
}
function verdict() {
  const live = G.evs.filter(e => e.cmp && !e.it.group === !e.it.group && e.it.kind === 4), up = live.filter(e => e.cmp.dev >= 5).length, dn = live.filter(e => e.cmp.dev <= -5).length;
  const avg = live.map(e => e.cmp.dev).sort((a, b) => a - b)[live.length >> 1] || 0, pk = G.evs.filter(e => e.se.st === 'peak' && !A.banned(e.f)).length;
  const w = avg <= -5 ? '全体に割安な週' : avg >= 5 ? '全体に割高な週' : '全体は平年並みの週';
  return { w, t: `価格を評価できた生鮮${live.length}種のうち、割安${dn}種・割高${up}種。中央値は基準比${avg > 0 ? '+' : ''}${Math.round(avg)}%。旬の最盛期は${pk}種。` };
}
function home() {
  const d = G.today, R = G.R, mk = G.mk, v = verdict(), thu = d.getDay() === 4, late = (d - new Date(mk.latest + 'T00:00')) / 864e5, no = notices(), un = R.untried.slice(0, 16);
  const thuMsg = thu ? (mk.latest === iso(d) ? '本日（木）の市場データを反映済みです。' : `本日（木）の市場データは未公表です。${md(mk.latest)}の確定データで表示しています。`) : '';
  main.innerHTML = `<section class="hero"><p class="date">${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）</p><h1>${v.w}</h1><p>${v.t}</p>
  <dl><div><dt>最新の取引日</dt><dd>${md(mk.latest)}</dd></div><div><dt>データ取得</dt><dd>${esc(mk.fetchedAt.slice(5, 16).replace('T', ' ').replace('-', '/'))}</dd></div></dl>
  ${thuMsg ? `<p class="thu">${thuMsg}</p>` : ''}${late > 5 ? `<p class="warn">最新の取引日から${Math.floor(late)}日たっています。休市または未取得の可能性があります。</p>` : ''}${G.st?.errors?.length ? '<p class="warn">一部のデータを取得できませんでした。<a href="#/settings">詳細</a></p>' : ''}
  <button id="upd">最新データに更新</button></section>
  ${no.length ? `<ul class="notes">${no.map(x => `<li class="${x[0]}"><a href="${link(x[2])}">${esc(x[1])}</a></li>`).join('')}</ul>` : ''}
  <nav class="jump">${[['A', '食べたい'], ['B', 'お買い得'], ['C', '今が旬'], ['H', '割高'], ['D', '見送り'], ['E', '珍しい'], ['F', '旬終了間近'], ['Gs', 'これから'], ['U', '未経験'], ['P', '予定数量']].map(x => `<button data-j="${x[0]}">${x[1]}</button>`).join('')}</nav>
  ${sec('A', '今週、絶対に食べたい TOP10', '旬・価格・希少性・入荷を総合評価。市場価格を確認できた魚だけが対象', list((e, i) => card(e, { no: i + 1, score: 1, why: topE(e) }), R.A), true)}
  ${sec('B', '今週のお買い得 TOP10', '同じ魚の過去の同時期・直近30日と比べて安いもの', list((x, i) => card(x.e, { ...x, no: i + 1 }), R.B, '基準より5%以上安い魚はありません'), true)}
  ${sec('C', '価格に関係なく今食べるべき TOP10', '最盛期・旬の短さ・食味で選定（一般知識に基づく）', list((e, i) => card(e, { no: i + 1, why: topE(e) }), R.C))}
  ${sec('H', '今週の割高', '基準より15%以上高いもの。旬なら買う価値がある場合もあります', list(x => card(x.e, x), R.high))}
  ${sec('D', '購入を見送った方がよい魚介類', '理由が2つ以上重なったものだけを表示', list(x => card(x.e, { why: `<ul class="why">${x.w.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` }), R.D))}
  ${sec('E', '珍しい・未経験の魚介類', '', `<h4>入荷を確認できたもの（公式日報）</h4>${list(e => card(e, { tag: '<span class="tag ok">入荷確認済み</span>' }), R.E1)}<h4>旬から入荷が期待されるもの（入荷は未確認）</h4>${chips(R.E2)}`)}
  ${sec('F', '今食べないと旬を逃す', '45日以内に旬が終わるもの', chips(R.F, e => `${e.se.endM}月末ごろまで`), true)}
  ${sec('Gs', 'これから旬を迎える', '来月から旬に入るもの', chips(R.G, e => `${e.se.nextM}月から`))}
  ${sec('U', '旬の未経験の魚介類', '購入の記録がないもの', chips(un))}
  ${sec('P', '卸売予定数量', G.plan ? `${esc(G.plan.company)}・${md(G.plan.date)}分` : '', planTable())}
  ${sec('O', '注文リスト', `${G.order.length}件`, `<p>${G.order.map(o => esc(o.fish)).join('、') || 'まだありません'}</p><a class="btn" href="#/order">注文文を作る</a>`)}`;
}
const planTable = () => { const p = G.plan; if (!p) return '<p class="nodata">データなし</p>'; const l = p.rows.filter(r => r.qty > 0); return `<table><tr><th>品目</th><th>主要産地</th><th>予定数量</th></tr>${l.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.origin || '―')}</td><td class="r">${n0(r.qty)}${r.unit}</td></tr>`).join('')}</table><p class="src">${esc(p.asOf)}時点の予定で、確定した入荷ではありません。株式会社うおいちの分は自動取得できないため、<a href="https://shijyou-yotei.city.osaka.jp/" target="_blank" rel="noopener">公表ページ</a>で確認してください。<br>出典：<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.file)}</a>（取得 ${esc(p.fetchedAt.slice(0, 16).replace('T', ' '))}）</p>`; };

// ---------- 相場・検索 ----------
const Q = { q: '', cat: '', sea: '', dev: '', rare: '', farm: '', ate: '', cook: '', stock: '', org: '', pmin: '', pmax: '', sort: 'score' };
function market() {
  const sel = (k, l, o) => `<label>${l}<select data-q="${k}"><option value="">すべて</option>${o.map(([v, t]) => `<option value="${v}" ${Q[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const orgs = [...new Set(G.fish.flatMap(f => f.origins))].sort();
  main.innerHTML = `<h1 class="pg">相場・検索</h1><input id="q" type="search" placeholder="魚の名前・地方名・別名" value="${esc(Q.q)}" autocomplete="off"><details class="flt"><summary>絞り込み・並べ替え</summary><div class="fg">
  ${sel('cat', '分類', Object.entries(A.CATS))}${sel('sea', '現在の旬', [['on', '旬のもの'], ['peak', '最盛期'], ['start', '旬の始まり'], ['ending', 'もうすぐ終わる'], ['off', '旬の外']])}${sel('dev', 'お買い得度', [['g', '割安'], ['gg', 'お買い得（15%以上安い）'], ['n', '通常'], ['r', '割高']])}${sel('stock', '入荷状況', [['y', '直近7日に掲載あり'], ['n', '掲載なし・不明']])}${sel('rare', '希少性', [['4', '4以上'], ['3', '3以上'], ['c', 'よく見かける']])}${sel('farm', '天然・養殖', [['天然', '天然'], ['養殖', '養殖'], ['冷凍', '冷凍'], ['生鮮', '生鮮']])}${sel('ate', '経験', [['n', '未経験'], ['y', '食べた'], ['fav', 'お気に入り']])}${sel('cook', '調理方法', Object.entries(A.COOK))}${sel('org', '産地', orgs.map(o => [o, o]))}
  <label>卸売の下限<input data-q="pmin" type="number" inputmode="numeric" value="${Q.pmin}" placeholder="円/kg"></label><label>卸売の上限<input data-q="pmax" type="number" inputmode="numeric" value="${Q.pmax}" placeholder="円/kg"></label>
  <label>並べ替え<select data-q="sort">${[['score', '評価が高い順'], ['cheap', '割安な順'], ['price', '価格が安い順'], ['name', '名前順']].map(([v, t]) => `<option value="${v}" ${Q.sort === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div></details><div id="res"></div>`;
  results();
}
function results() {
  const q = Q; let l = G.evs.filter(e => {
    const f = e.f, st = e.se.st, dv = e.cmp?.dev;
    return A.matches(f, q.q) && (!q.cat || f.cat === q.cat) && (!q.sea || (q.sea === 'on' ? !['off', 'all'].includes(st) : q.sea === 'ending' ? e.se.left != null && e.se.left <= 45 : st === q.sea))
      && (!q.dev || (dv != null && ({ g: dv <= -5, gg: dv <= -15, n: Math.abs(dv) < 5, r: dv >= 5 })[q.dev])) && (!q.stock || (q.stock === 'y') === !!e.it) && (!q.rare || (q.rare === 'c' ? f.rarity <= 2 : f.rarity >= +q.rare))
      && (!q.farm || e.all.some(x => q.farm === '冷凍' ? x.it.kind === 5 : q.farm === '生鮮' ? x.it.kind === 4 : x.it.type === q.farm)) && (!q.ate || (q.ate === 'fav' ? !!G.fav[f.name] : (q.ate === 'y') === e.eaten)) && (!q.cook || f.cook.includes(q.cook)) && (!q.org || f.origins.includes(q.org) || e.it?.origins.some(o => o[0] === q.org))
      && (!q.pmin || (e.it && e.it.last.v >= +q.pmin)) && (!q.pmax || (e.it && e.it.last.v <= +q.pmax));
  });
  const inf = (v, d) => v == null ? d : v, K = { score: (a, b) => (b.full - a.full) || inf(b.score, -1) - inf(a.score, -1), cheap: (a, b) => inf(a.cmp?.dev, 1e9) - inf(b.cmp?.dev, 1e9), price: (a, b) => inf(a.it?.last.v, 1e9) - inf(b.it?.last.v, 1e9), name: (a, b) => a.f.name.localeCompare(b.f.name, 'ja') };
  l = q.q ? l.sort((a, b) => A.hitRank(a.f, q.q) - A.hitRank(b.f, q.q) || K[q.sort](a, b)) : l.sort(K[q.sort]);
  const used = new Set(G.fish.flatMap(f => f.items.filter(i => !i.approx).map(i => i.ref))), n = A.norm(q.q);
  const its = G.mk.items.filter(i => (n ? A.norm(i.name).includes(n) : !['cat', 'sea', 'dev', 'rare', 'ate', 'cook', 'org', 'farm', 'stock'].some(k => q[k])) && !used.has(`${i.kind}:${i.name}/${i.type}`));
  $('#res').innerHTML = `<p class="cnt">${l.length}種</p>${list(e => card(e, { score: 1 }), l.slice(0, results.n = results.n || 40))}${l.length > results.n ? '<button class="btn wide" id="more">さらに表示</button>' : ''}
  ${!l.length && q.q ? unknown(q.q) : ''}${its.length ? `<h2 class="sub">公式日報のその他の品目（加工品・類全体など）</h2><ul class="lines">${its.map(i => { const c = A.isFresh(i, G.mk) && A.compare(i, G.set); return `<li><a href="#/item/${i.id}"><span>${esc(i.name)}${i.type ? ' ' + i.type : ''}</span><b>${i.last ? yen(i.last.v) : 'データなし'}</b>${c ? devTag(c) : `<span class="tag d-x">${i.last ? md(i.last.date) : ''}</span>`}</a></li>`; }).join('')}</ul>` : ''}`;
}
const ext = n => { const q = encodeURIComponent(n); return `<div class="exts"><a target="_blank" rel="noopener" href="https://www.google.com/search?q=${q}+site%3Azukan-bouz.com">ぼうずコンニャク図鑑で探す</a><a target="_blank" rel="noopener" href="https://ja.wikipedia.org/w/index.php?search=${q}">Wikipediaで探す</a><a target="_blank" rel="noopener" href="https://www.google.com/search?q=${q}+%E6%97%AC+site%3Ago.jp">水産庁・農水省などで探す</a></div>`; };
const unknown = n => `<div class="box"><h3>「${esc(n)}」は図鑑にありません</h3><p>外部の図鑑で調べ、分かったことを図鑑に登録できます。市場価格は公式日報に品目がないため「データなし」になります。</p>${ext(n)}<button class="btn" data-new="${esc(n)}">図鑑に登録する</button></div>`;

// ---------- 詳細 ----------
const SRC = '一般的な水産知識をもとに編集（2026-12-27）。文献との個別照合は未実施';
async function detail(name) {
  const e = G.ev[name]; if (!e) { main.innerHTML = unknown(name); return; }
  const f = e.f, ad = A.advice(f), se = e.se, ph = G.ph[f.name]?.photo, rs = A.reasons(e, G.mk, G.today, G.recs), my = G.recs.filter(r => r.fish === f.name), ban = A.banned(f), fv = G.fav[f.name], its = e.all, fz = A.FISHING[f.name];
  const pl = G.plan?.rows.filter(r => { const n = A.norm(r.name.replace(/（.*/, '')); return f.items.some(i => !i.approx && A.norm(i.ref.split(':')[1].split('/')[0]) === n) || [f.name, ...f.alias].some(a => A.norm(a) === n); }) || [];
  const N = { season: '旬・食味', price: 'お買い得度', rare: '希少性', supply: '入荷状況', origin: '産地情報' };
  main.innerHTML = `<article class="dt"><div class="big">${pic(f, 1)}</div>${ph ? `<p class="cr">写真：${esc(ph.a || '作者不明')} / <a target="_blank" rel="noopener" href="${esc(ph.p)}">${esc(ph.l)}</a>（Wikimedia Commons）</p>` : ''}
  <h1>${esc(f.name)}</h1><p class="al">${esc(f.alias.join('・'))}</p><div class="tags">${seaTag(se)}${devTag(e.cmp)}${e.eaten ? '<span class="tag ok">食べた</span>' : '<span class="tag">未経験</span>'}</div>
  ${ban ? '<p class="warn">この種は、販売禁止・毒・資源保護・食味などの理由から、おすすめの対象外です。</p>' : ''}${f.conserve ? `<p class="warn">${f.conserve}</p>` : ''}
  <div class="acts"><button class="btn" data-add="${esc(f.name)}">注文候補に追加</button><button class="btn sub" data-rec="${esc(f.name)}">記録する</button><button class="btn sub" id="fav">${fv ? '★ お気に入り' : '☆ お気に入り'}</button></div>
  ${fv ? `<label class="tgt">希望価格（卸売 円/kg）を下回ったら知らせる<input id="tg" type="number" inputmode="numeric" value="${fv.target || ''}"></label>` : ''}
  ${ban ? '' : `<section><h2>評価</h2>${e.score == null ? '<p class="nodata">評価できる情報がありません</p>' : `<p class="score"><b>${e.score}</b>点${e.full ? `　${A.grade(e.score)}` : '（参考値：一部の項目だけで計算）'}</p>`}<div class="parts">${Object.keys(N).map(k => `<div><span>${N[k]}</span><i><u style="width:${e.part[k] == null ? 0 : e.part[k] / (G.set.w[k] || 1) * 100}%"></u></i><b>${e.part[k] == null ? '未評価' : Math.round(e.part[k]) + '/' + G.set.w[k]}</b></div>`).join('')}</div><p class="src">情報の信頼度：${e.conf}。未評価の項目は点数に含めていません。</p>${why(rs)}</section>`}
  <section><h2>価格</h2>${its.length ? `<div class="seg" id="is">${its.map((x, i) => `<button data-i="${i}">${x.approx ? '参考：' : ''}${x.it.name}${x.it.type ? ' ' + x.it.type : ''}</button>`).join('')}</div><div id="pv"></div>` : '<p class="nodata">データなし</p><p class="src">大阪市の公式日報に、この魚の個別品目がありません。「その他魚」などに含まれるため相場は分かりません。入荷がないという意味ではありません。</p>'}
  <h3>${esc(G.set.shop)}での購入参考価格</h3>${shopRef(e, my)}</section>
  <section><h2>入荷</h2>${pl.length ? `<table>${pl.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.origin || '―')}</td><td class="r">${r.qty ? n0(r.qty) + r.unit : '予定なし'}</td></tr>`).join('')}</table><p class="src">卸売予定数量：大水 ${md(G.plan.date)}分（確定ではありません）</p>` : '<p class="nodata">卸売予定数量：データなし</p>'}<p>期待できる産地：${esc(f.origins.join('、') || 'データなし')}</p>${outlook(e)}</section>
  <section><h2>旬</h2>${calRow(f)}<dl class="kv"><dt>食味の旬</dt><dd>${A.seasonText(f)}</dd><dt>現在</dt><dd>${A.STATE[se.st]}${se.left != null ? `（残り約${se.left}日）` : ''}${se.wait ? `（次は${se.nextM}月ごろから）` : ''}</dd><dt>脂がのる時期</dt><dd>${f.win.length ? '最盛期が目安' : 'データなし'}</dd><dt>産卵期</dt><dd>${esc(f.spawn || 'データなし')}</dd><dt>漁期・解禁</dt><dd>${fz ? esc(fz[1]) + '。最新の公示を確認してください' : 'データなし'}</dd></dl>${mqBar(its.find(x => !x.approx))}<p class="src">旬は産地で前後します（南ほど早い傾向）。${SRC}</p></section>
  <section><h2>特徴</h2><p>${esc(f.note || 'データなし')}</p><dl class="kv"><dt>学名</dt><dd>${f.sci ? `<i>${esc(f.sci)}</i>${G.ph[f.name]?.v ? `（${G.ph[f.name].v}で照合済み）` : '（未照合）'}` : 'データなし'}</dd><dt>分類</dt><dd>${A.CATS[f.cat]}</dd><dt>流通</dt><dd>${[...new Set(its.filter(x => !x.approx).map(x => ({ 4: '生鮮', 5: '冷凍', 6: '加工' })[x.it.kind] + (x.it.type ? '・' + x.it.type : '')))].join('、') || 'データなし'}</dd><dt>希少性</dt><dd>${'●'.repeat(f.rarity)}${'○'.repeat(5 - f.rarity)}</dd><dt>食味</dt><dd>${'●'.repeat(f.taste)}${'○'.repeat(5 - f.taste)}</dd></dl></section>
  <section><h2>買うときのアドバイス</h2><dl class="kv"><dt>産地</dt><dd>${esc(f.origins.slice(0, 4).join('、') || 'データなし')}</dd><dt>サイズ</dt><dd>個別データなし。同じ種なら中〜大型の方が脂がのりやすい傾向</dd><dt>天然・養殖</dt><dd>${its.some(x => x.it.type === '養殖') ? '養殖は脂と価格が安定、天然は旬の香りと身の締まりが持ち味' : 'データなし'}</dd><dt>鮮度</dt><dd>${ad.fresh}</dd><dt>身質</dt><dd>${ad.meat}</dd><dt>店で確認</dt><dd>${ad.check}</dd><dt>買い方</dt><dd>${ad.form}</dd><dt>歩留まり</dt><dd>${ad.yield}（分類ごとの目安）</dd><dt>保存</dt><dd>${ad.keep}</dd></dl></section>
  <section><h2>料理</h2>${ban ? '<p class="nodata">食用の案内はしていません</p>' : `<p class="best">いちばんのおすすめ：<b>${A.COOK[f.cook[0]] || '―'}</b></p><p>${f.cook.slice(1).map(c => A.COOK[c]).join('、')}</p><p><b>生食：</b>${{ o: '生食用と確認できた新鮮なものなら可', t: '寄生虫・鮮度・処理の条件がそろう場合だけ。店で「生食できるか」を必ず確認', x: '生食しない。加熱して食べる' }[f.raw]}</p><p><b>熟成：</b>${f.cook.includes('熟') ? '向くとされるが、温度管理と衛生知識が必要。店で熟成済みを買うのが安全' : f.raw === 'o' ? '家庭での長期熟成は勧めません。寝かせる日数は店に相談を' : '勧めません'}</p>`}
  ${f.caution.length ? `<ul class="caut">${f.caution.map(c => `<li>${A.CAUTION[c] || ''}</li>`).join('')}</ul>` : ''}</section>
  <section><h2>自分の記録</h2>${my.length ? recList(my) : '<p class="nodata">まだ記録がありません</p>'}</section><section><h2>さらに調べる</h2>${ext(f.name)}</section>
  ${f.custom ? `<button class="btn sub wide" data-delc="${esc(f.name)}">図鑑から削除</button>` : ''}</article>`;
  if (its.length) { const go = i => { $$('#is button').forEach((b, k) => b.classList.toggle('on', k === i)); itemView($('#pv'), its[i].it, my, its[i].approx); }; $('#is').onclick = ev => ev.target.dataset.i && go(+ev.target.dataset.i); go(Math.max(0, its.findIndex(x => x.it === e.it))); }
}
function outlook(e) {
  const s = e.sup, it = e.it; if (!it) return '<p>入荷の見通し：<span class="tag k-fut">見通し</span> 市場データがないため判断できません。</p>';
  const m = G.today.getMonth(), a = it.mq[m], b = it.mq[(m + 1) % 12], t = a && b ? (b > a * 1.15 ? '来月は例年、入荷が増える時期です' : b < a * .85 ? '来月は例年、入荷が減る時期です' : '来月も例年、同程度の入荷です') : 'データ不足';
  return `<p>直近7日の平均 ${n0(s?.q)}kg/日、前週 ${n0(s?.prev)}kg/日、前年同時期 ${n0(s?.ly)}kg/日</p><p><i class="k-fut kk">見通し</i>${t}（2024年以降の月別実績からの推定）。</p>`;
}
const mqBar = x => { if (!x) return ''; const m = Math.max(...x.it.mq.map(v => v || 0)); if (!m) return ''; return `<h3>入荷の多い時期（本場の実績）</h3><div class="mq">${x.it.mq.map((v, i) => `<div title="${i + 1}月 ${n0(v)}kg/日"><u style="height:${Math.max(1, (v || 0) / m * 48)}px"></u><span>${i + 1}</span></div>`).join('')}</div><p class="src">${esc(x.it.name)}${x.it.type}の月別平均取扱量（最大 ${n0(m)}kg/日）。食味の旬とは別の指標です。</p>`; };
// 購入参考価格。天然と養殖は相場が違うので、比率も掛ける相手の相場も区分ごとに分ける。
function shopRef(e, my) {
  const all = my.filter(r => r.unit && r.shop === G.set.shop), kind = e.it?.kind, live = e.all.filter(x => !x.approx && A.isFresh(x.it, G.mk) && x.it.kind === kind).map(x => x.it), both = new Set(e.all.filter(x => !x.approx).map(x => x.it.type)), split = both.has('天然') && both.has('養殖');
  const one = (it, rs) => {
    const w = rs.filter(r => !r.form || r.form === '丸魚'), p = w.length ? w : rs, k = p.map(r => r.unit / r.wholesale).sort((a, b) => a - b), r = k[k.length >> 1];
    return `${split ? `<p>${it.type}</p>` : ''}<p class="score"><b>${yen(Math.round(it.last.v * r / 10) * 10)}</b>/kg 前後</p><p class="src">購入実績${k.length}件の「購入単価÷卸売価格」の中央値 ${r.toFixed(2)}倍で推定${k.length < 5 ? '。<b>実績が少なく精度は低い</b>' : ''}。どちらも税込で比較。${w.length ? '' : '<b>腹・貝柱など部位の実績だけから計算しているため、丸魚には当てはまりません。</b>'}加工費・歩留まり・品質差を含みます。</p>`;
  };
  const h = (split ? live : live.slice(0, 1)).map(it => [it, all.filter(r => r.wholesale && (!split || r.farm === it.type))]).filter(x => x[1].length).map(x => one(...x)).join('');
  return h || `<p class="nodata">データなし</p><p class="src">${all.length ? `購入実績 ${all.length}件（直近 ${yen(all[0].unit)}/kg）。直近または購入時期の卸売価格がないか、天然・養殖が未入力のため算出できません。` : '売渡伝票から購入を登録すると、卸売価格との比率から算出します。'}</p>`;
}const SC = {}; const series = async id => SC[id] || (SC[id] = json(`data/series/${id}.json`).catch(x => { delete SC[id]; throw x; }));
async function itemView(box, it, my = [], approx) {
  const c = A.compare(it, G.set), fr = A.isFresh(it, G.mk), a = (x, n = 1) => x && x[1] >= n ? `${yen(x[0])} <small>${x[1]}日分</small>` : 'データなし', ago = d => { const p = new Date(it.last.date + 'T00:00'); p.setDate(p.getDate() - d); return iso(p); };
  const pr = it.prev ? (it.last.v / it.prev[1] - 1) * 100 : null, wk = it.week[1] ? (it.last.v / it.week[0] - 1) * 100 : null, sg = x => x == null ? 'データなし' : `${x > 0 ? '+' : ''}${x.toFixed(1)}%`;
  box.innerHTML = `${approx ? '<p class="warn">この魚だけの価格ではなく、近い種類をまとめた公式品目の価格です。評価には使っていません。</p>' : ''}${it.last ? `<p class="lead">${price(it)} ${fr && !approx ? devTag(c) : ''}</p><p class="src">${md(it.last.date)}・本場・${it.method}の代表値${fr ? '' : '（<b>直近7日の掲載なし。過去の価格です</b>）'}</p>` : '<p class="nodata">データなし</p>'}
  <div class="seg" id="rg">${[['7日', 7], ['30日', 30], ['90日', 90], ['1年', 365], ['3年', 1095], ['5年', 1826]].map(x => `<button data-d="${x[1]}">${x[0]}</button>`).join('')}</div><div class="chart" id="ch"></div>
  <table class="pt"><tr><th>前回取引日比</th><td>${sg(pr)}</td></tr><tr><th>前週比</th><td>${sg(wk)}</td></tr><tr><th>過去30日平均</th><td>${a(it.a30)}</td></tr><tr><th>過去90日平均</th><td>${a(it.a90)}</td></tr>${[1, 2, 3, 4, 5].map(y => { const p = it.past.find(p => it.last && p[0] === +it.last.date.slice(0, 4) - y); return y > 3 && !p ? '' : `<tr><th>${y}年前の同時期</th><td>${p ? `${yen(p[1])} <small>${p[2]}日分</small>` : 'データなし'}</td></tr>`; }).join('')}<tr><th>評価に使う価格</th><td>${c ? `${yen(c.now)} <small>直近${c.used}回の中央値</small>` : 'データなし'}</td></tr><tr><th>比較基準</th><td>${c ? yen(c.base) : 'データなし'}</td></tr></table>${c ? `<p class="src">比較基準：${c.desc}。サンプル計${c.n}日。価格乖離率＝（評価に使う価格÷比較基準−1）×100＝${c.dev > 0 ? '+' : ''}${c.dev.toFixed(1)}%。比較精度：${c.conf}（産地・サイズ・品質の違いは補正できていません）。</p>` : '<p class="src">比較に必要な5日分以上のデータがないため、割安・割高は判定しません。</p>'}
  <h3>${md(it.lastDate)}の産地別価格（円）</h3>${oTable(it.origins)}<p class="src">取扱量 ${it.qty == null ? 'データなし' : n0(it.qty) + 'kg'}（品目合計）。公式の定義では、中値は「最も総販売量の多い販売価格」、安値は「中値未満で総販売量の多い販売価格」で、いずれも税込です。代表値は掲載産地の中値の中央値（中値がない産地は高値と安値の平均）で、本アプリが加工した値です。せりと相対は混ぜていません。<br>出典：<a target="_blank" rel="noopener" href="https://www.shijou.city.osaka.jp/sikyomap/sikyo/">大阪市中央卸売市場 市況情報</a>を加工して作成（取得 ${esc(G.mk.fetchedAt.slice(0, 16).replace('T', ' '))}）</p><details><summary>グラフの数値を表で見る</summary><div id="tb"></div></details>`;
  let D; try { D = await series(it.id); } catch { $('#ch', box).innerHTML = '<p class="nodata">推移データを読み込めませんでした</p>'; return; }
  const go = n => {
    $$('#rg button', box).forEach(b => b.classList.toggle('on', +b.dataset.d === n)); const to = new Date(G.mk.latest + 'T00:00').getTime(), from = to - n * 864e5, buys = my.filter(r => r.unit).map(r => ({ d: r.date, v: r.unit })); let pts, ly = [];
    if (n > 1100) pts = D.months.map(m => ({ d: m[0] + '-15', v: m[2], q: m[1] })); else {
      pts = D.rows.map(r => ({ d: r[0], v: r[2], q: r[1], hi: r[3], lo: r[4] }));
      if (n <= 365) ly = D.rows.filter(r => r[2] != null).map(r => { const d = new Date(r[0] + 'T00:00'); d.setFullYear(d.getFullYear() + 1); return { d: iso(d), v: r[2] }; });
    }
    draw($('#ch', box), { pts, ly, base: n <= 1100 && c ? c.base : null, buys, from, to: to + (n < 40 ? 3e7 : 0), gap: n > 1100 ? 45 : 12, qLabel: n > 1100 ? '月間取扱量 kg' : '取扱量 kg/日' });
    if (n > 1100) $('#ch', box).insertAdjacentHTML('beforeend', '<p class="src">5年表示は公式月報の「平均価格」（金額÷数量）です。日報の代表値とは定義が違うため直接比べられません。月報は2022年1月から取得しています。</p>');
    const s = pts.filter(p => new Date(p.d + 'T00:00') >= from).reverse(); $('#tb', box).innerHTML = `<div class="scr"><table><tr><th>日付</th><th>代表値</th><th>高値</th><th>安値</th><th>数量kg</th></tr>${s.slice(0, 400).map(p => `<tr><td>${n > 1100 ? p.d.slice(0, 7) : p.d}</td><td class="r">${p.v == null ? '―' : n0(p.v)}</td><td class="r">${p.hi == null ? '―' : n0(p.hi)}</td><td class="r">${p.lo == null ? '―' : n0(p.lo)}</td><td class="r">${p.q == null ? '―' : n0(p.q)}</td></tr>`).join('')}</table></div>`;
  };
  $('#rg', box).onclick = ev => ev.target.dataset.d && go(+ev.target.dataset.d); go(90);
}
const oTable = o => o.length ? `<div class="scr"><table class="ot"><tr><th rowspan="2">産地</th><th rowspan="2">単位</th><th colspan="3">せり</th><th colspan="3">相対</th></tr><tr>${'<th>高</th><th>中</th><th>安</th>'.repeat(2)}</tr>${o.map(x => `<tr><td>${esc(x[0])}</td><td>${x[1]}${esc(x[2])}</td>${x.slice(3).map(v => `<td class="r">${v == null ? '―' : v.toLocaleString()}</td>`).join('')}</tr>`).join('')}</table></div>` : '<p class="nodata">データなし</p>';
function itemPage(id) { const it = G.mk.byId[id]; if (!it) return main.innerHTML = '<p class="nodata">品目が見つかりません</p>'; main.innerHTML = `<article class="dt"><h1>${esc(it.name)}${it.type ? ' ' + it.type : ''}</h1><p class="al">公式日報の品目：${esc(it.official)}</p><section id="pv"></section></article>`; itemView($('#pv'), it); }

// ---------- 旬カレンダー ----------
const C = { m: 0, cat: '', un: false };
const calRow = f => { const z = A.FISHING[f.name], now = G.today.getMonth() + 1; return `<div class="cal">${Array.from({ length: 12 }, (_, i) => { const m = i + 1; return `<div class="c-${A.monthState(f, m)}${m === now ? ' now' : ''}"><span>${m}</span>${z ? `<u class="${z[0].includes(m) ? 'fi' : 'cl'}"></u>` : ''}</div>`; }).join('')}</div>`; };
function calendar() {
  C.m ||= G.today.getMonth() + 1; const st = f => A.monthState(f, C.m), rk = { peak: 0, start: 1, end: 2 };
  const l = G.evs.filter(e => !A.banned(e.f) && st(e.f) in rk && (!C.cat || e.f.cat === C.cat) && (!C.un || !e.eaten)).sort((a, b) => rk[st(a.f)] - rk[st(b.f)] || b.f.taste - a.f.taste);
  main.innerHTML = `<h1 class="pg">旬カレンダー</h1><div class="mon">${Array.from({ length: 12 }, (_, i) => `<button data-m="${i + 1}" class="${C.m === i + 1 ? 'on' : ''}">${i + 1}月</button>`).join('')}</div>
  <div class="fg two"><label>分類<select id="cc"><option value="">すべて</option>${Object.entries(A.CATS).map(([k, v]) => `<option value="${k}" ${C.cat === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label class="ck"><input type="checkbox" id="cu" ${C.un ? 'checked' : ''}>まだ食べていないものだけ</label></div>
  <p class="lgd"><i class="c-start"></i>始まり<i class="c-peak"></i>最盛期<i class="c-end"></i>終盤<i class="c-off"></i>旬以外<i class="fi"></i>漁期<i class="cl"></i>禁漁の目安</p><p class="cnt">${C.m}月が旬：${l.length}種</p>
  <ul class="cl-l">${l.map(e => `<li><a href="${link(e.f.name)}"><b>${esc(e.f.name)}</b>${e.eaten ? '<small class="ate">食べた</small>' : ''}${calRow(e.f)}</a></li>`).join('')}</ul><p class="src">${SRC}。漁期は代表的な産地の例で、年・県により変わります。帯の表示がない魚は漁期データなしです。</p>`;
}

// ---------- 食べた魚図鑑・記録 ----------
const recList = l => `<ul class="recs">${l.map(r => `<li><a href="#/record/${r.id}"><b>${esc(r.fish)}</b><span>${r.date.replace(/-/g, '/')}　${esc([r.origin, r.farm].filter(Boolean).join('・'))}</span><span>${r.price ? yen(r.price) : ''}${r.qty ? `／${esc(r.qty)}` : ''}${r.unit ? `（${yen(r.unit)}/kg）` : ''}${r.wholesale && r.unit ? ` 卸売の${(r.unit / r.wholesale).toFixed(2)}倍` : ''}</span>${r.taste ? `<em>${'★'.repeat(r.taste)}</em>` : ''}</a></li>`).join('')}</ul>`;
// 全期間・年・月の切り替え。金額は税抜の記録に8%を足し、税込にそろえて合計する
const PER = { m: 'all', y: '', ym: '' };
const paid = r => r.price ? Math.round(r.price * (r.taxEx ? 1.08 : 1)) : 0, sumPaid = l => l.reduce((a, r) => a + paid(r), 0), kinds = l => new Set(l.map(r => r.fish)).size;
function periodBox() {
  const now = iso(G.today), first = G.recs.at(-1)?.date || now, last = G.recs[0]?.date > now ? G.recs[0].date : now; PER.y ||= now.slice(0, 4); PER.ym ||= now.slice(0, 7);
  const key = PER.m === 'all' ? '' : PER.m === 'y' ? PER.y : PER.ym, l = G.recs.filter(r => r.date.startsWith(key)), n = key.length, jm = k => k.length > 4 ? `${k.slice(0, 4)}年${+k.slice(5)}月` : k ? `${k}年` : '全期間';
  const no = l.filter(r => !r.price).length, by = {}, sub = {}; for (const r of l) { (by[r.fish] ||= []).push(r); if (PER.m !== 'm') (sub[r.date.slice(0, PER.m === 'y' ? 7 : 4)] ||= []).push(r); }
  $('#pb').innerHTML = `<div class="seg per">${[['all', '全期間'], ['y', '年'], ['m', '月']].map(([k, v]) => `<button data-pm="${k}" class="${PER.m === k ? 'on' : ''}" aria-pressed="${PER.m === k}">${v}</button>`).join('')}</div>
  ${key ? `<div class="pnav"><button data-ps="-1" aria-label="前へ" ${key <= first.slice(0, n) ? 'disabled' : ''}>‹</button><b>${jm(key)}</b><button data-ps="1" aria-label="次へ" ${key >= last.slice(0, n) ? 'disabled' : ''}>›</button></div>` : ''}
  <div class="stats"><div><b>${kinds(l)}</b>種類</div><div><b>${l.length}</b>件</div><div class="yen"><b>${sumPaid(l).toLocaleString()}</b>円（税込）</div></div>
  <p class="src">伝票どおりの金額の合計は${yen(l.reduce((a, r) => a + (+r.price || 0), 0))}です。${l.some(r => r.price && r.taxEx) ? '税抜の記録に8%を足して税込にしているため、伝票の税込額と数円ずれることがあります。' : ''}${no ? `金額のない${no}件は含みません。` : ''}</p>
  ${Object.keys(sub).length ? `<table class="pt2"><tr><th>${PER.m === 'y' ? '月' : '年'}</th><th>種類</th><th>件数</th><th>金額（税込）</th></tr>${Object.entries(sub).sort((a, b) => b[0].localeCompare(a[0])).map(([k, v]) => `<tr><td><button class="lk" data-pk="${k}">${PER.m === 'y' ? `${+k.slice(5)}月` : `${k}年`}</button></td><td>${kinds(v)}</td><td>${v.length}</td><td>${yen(sumPaid(v))}</td></tr>`).join('')}</table>` : ''}
  <details><summary>${jm(key)}に食べた魚（${Object.keys(by).length}種類）</summary>${l.length ? `<table class="pt2"><tr><th>魚</th><th>回数</th><th>金額（税込）</th></tr>${Object.entries(by).sort((a, b) => sumPaid(b[1]) - sumPaid(a[1])).map(([k, v]) => `<tr><td><a href="${link(k)}">${esc(k)}</a></td><td>${v.length}</td><td>${sumPaid(v) ? yen(sumPaid(v)) : '−'}</td></tr>`).join('')}</table>` : '<p class="nodata">この期間の記録はありません</p>'}</details>`;
  $('#prs').innerHTML = `<h2>${key ? `${jm(key)}の記録` : 'すべての記録'}（${l.length}件）</h2>${l.length ? recList(l) : '<p class="nodata">まだ記録がありません</p>'}`;
}
function stepPeriod(d) {
  if (PER.m === 'y') PER.y = String(+PER.y + d); else { const [y, m] = PER.ym.split('-').map(Number), x = new Date(y, m - 1 + d, 1); PER.ym = iso(x).slice(0, 7); }
}
// ---------- 写真アルバム ----------
// 魚の写真だけを入れる。伝票の写真（金額や氏名が写る）は決して混ぜない。
const album = () => S.kv('album', []), byDate = l => [...l].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
// 撮影日に買った魚。なければ直前3日以内の購入日の魚
function haul(d) {
  if (!d) return null; const r = G.recs.find(r => r.date <= d); if (!r || (new Date(d) - new Date(r.date)) / 864e5 > 3) return null;
  return { date: r.date, fish: [...new Set(G.recs.filter(x => x.date === r.date).map(x => x.fish))] };
}
const capt = p => { const h = haul(p.date), dd = s => s.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1年$2月$3日'); return `<b>${p.date ? dd(p.date) : '日付なし'}</b>${p.memo ? `<p>${esc(p.memo)}</p>` : ''}${h ? `<p>${h.date === p.date ? 'この日' : dd(h.date)}に買った魚：${h.fish.map(esc).join('、')}</p>` : ''}`; };
async function albumPage() {
  const l = byDate(await album());
  main.innerHTML = `<h1 class="pg">魚の写真</h1><label class="btn wide fbtn">写真を追加<input type="file" id="af" accept="image/*" multiple></label><p class="src">写真を押すと大きく表示し、左右に動かして次の写真を見られます。購入金額は表示しません。写真はこの端末の中だけに保存します。</p>
  ${l.length ? `<div class="alb">${l.map((p, i) => `<button data-av="${i}"><img src="${p.th}" loading="lazy" alt="${esc(p.date || '日付なし')}の写真"><span>${p.date ? p.date.replace(/-0?/g, '/') : '日付なし'}</span></button>`).join('')}</div>` : '<p class="nodata">まだ写真がありません。「写真を追加」を押すと、iPhoneの写真から何枚でもまとめて選べます。</p>'}`;
  $('#af').onchange = async ev => {
    const fs = [...ev.target.files]; if (!fs.length) return; ev.target.disabled = true; let n = 0, dup = 0, ng = 0;
    for (const [i, f] of fs.entries()) {
      toast(`写真を追加しています（${i + 1}／${fs.length}枚）`);
      try {
        const u = await S.shrink(f), h = S.hash(u), now = await album(); if (now.some(p => p.h === h)) { dup++; continue; }
        const id = S.uid(); await S.put('photos', u, id); await S.setKv('album', [...now, { id, h, date: await S.shotDate(f), memo: '', th: await S.shrink(f, 420) }]); n++;
      } catch { ng++; }
    }
    await albumPage(); toast(`${n}枚を追加しました${dup ? `（追加済みの${dup}枚は除外）` : ''}${ng ? `。${ng}枚は追加できませんでした` : ''}`);
  };
  $$('[data-av]').forEach(b => b.onclick = () => viewer(l, +b.dataset.av));
}
function viewer(l, at) {
  const d = document.createElement('dialog'); d.className = 'vw'; d.setAttribute('aria-label', '写真');
  d.innerHTML = `<div class="vt"><button data-x>閉じる</button><span></span><a>日付・説明を直す</a></div><div class="vs">${l.map(p => `<figure><img src="${p.th}" alt="魚の写真"><figcaption>${capt(p)}</figcaption></figure>`).join('')}</div>`;
  document.body.append(d); d.showModal(); const s = $('.vs', d), full = new Set();
  const go = () => {
    const i = Math.max(0, Math.min(l.length - 1, Math.round(s.scrollLeft / s.clientWidth))); $('.vt span', d).textContent = `${i + 1}／${l.length}`; $('.vt a', d).href = '#/photo/' + l[i].id;
    for (const k of [i, i + 1, i - 1]) if (l[k] && !full.has(k)) { full.add(k); S.get('photos', l[k].id).then(u => { if (u) $$('img', s)[k].src = u; }); }
  };
  s.scrollLeft = at * s.clientWidth; go(); s.onscroll = go; d.onclose = () => d.remove(); $('[data-x]', d).onclick = () => d.close(); $('.vt a', d).onclick = () => d.close();
  d.onkeydown = ev => { const k = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (k) { ev.preventDefault(); s.scrollBy({ left: k * s.clientWidth, behavior: 'smooth' }); } };
}
async function photoForm(id) {
  const p = (await album()).find(x => x.id === id); if (!p) return main.innerHTML = '<p class="nodata">写真が見つかりません</p>';
  main.innerHTML = `<h1 class="pg">写真の日付・説明</h1><img class="slip" src="${p.th}" alt="魚の写真"><form id="af2" class="fg"><label class="full">撮影日<input type="date" name="date" value="${esc(p.date)}"></label><label class="full">説明（友人に見せる画面に出ます）<textarea name="memo" rows="3">${esc(p.memo)}</textarea></label><button class="btn full">保存する</button><button type="button" class="btn sub full" id="ad">この写真をアルバムから削除</button></form><p class="src">削除しても、iPhoneの写真アプリの写真は消えません。</p>`;
  $('#af2').onsubmit = async ev => { ev.preventDefault(); const f = new FormData(ev.target); await S.setKv('album', (await album()).map(x => x.id === id ? { ...x, date: f.get('date'), memo: f.get('memo').trim() } : x)); toast('保存しました'); location.hash = '#/album'; };
  $('#ad').onclick = async () => { if (!confirm('この写真をアルバムから削除しますか？iPhoneの写真アプリの写真は残ります。')) return; await S.setKv('album', (await album()).filter(x => x.id !== id)); await S.del('photos', id); location.hash = '#/album'; };
}
function logPage() {
  const ate = G.recs.filter(r => r.ate), set = l => new Set(l.map(r => r.fish)), S1 = set(ate), tgt = G.fish.filter(f => !A.banned(f));
  const best = [...ate].filter(r => r.taste).sort((a, b) => b.taste - a.taste || (b.fat || 0) - (a.fat || 0)).slice(0, 5), val = G.recs.filter(r => r.unit && r.wholesale).sort((a, b) => a.unit / a.wholesale - b.unit / b.wholesale).slice(0, 5), ag = [...set(ate.filter(r => r.again))];
  main.innerHTML = `<h1 class="pg">食べた魚図鑑</h1><section id="pb"></section>
  ${(n => n ? `<section><h2>重なっている記録があります</h2><p>${n}件が二重に入っています。整理すると、記録は${G.recs.length - n}件になります。</p><button class="btn wide" id="dd">重なりを整理する</button></section>` : '')(extras().length)}
  <div class="acts col"><a class="btn navy" href="#/album">魚の写真を見る・追加する</a><a class="btn" href="#/scan">売渡伝票から登録</a><a class="btn sub" href="#/record/new">1件ずつ登録</a><button class="btn sub" id="csvin">CSVで一括登録</button></div>
  <section><h2>分類別の達成率（全期間）</h2><div class="parts">${Object.entries(A.CATS).map(([k, v]) => { const t = tgt.filter(f => f.cat === k), n = t.filter(f => S1.has(f.name)).length; return `<div><span>${v}</span><i><u style="width:${n / t.length * 100}%"></u></i><b>${n}/${t.length}</b></div>`; }).join('')}</div></section>
  ${best.length ? `<section><h2>最もおいしかった</h2>${recList(best)}</section>` : ''}${val.length ? `<section><h2>最もお買い得だった</h2><p class="src">購入単価÷同時期の卸売価格が低い順</p>${recList(val)}</section>` : ''}${ag.length ? `<section><h2>もう一度食べたい</h2>${chips(ag.map(n => G.ev[n]).filter(Boolean))}</section>` : ''}
  <section><h2>図鑑</h2><div class="dex">${tgt.map(f => `<a href="${link(f.name)}" class="${S1.has(f.name) ? 'got' : ''}">${S1.has(f.name) ? pic(f) : '<div class="noimg">？</div>'}<span>${esc(f.name)}</span></a>`).join('')}</div></section>
  <section id="prs"></section>`;
  periodBox();
  $('#pb').onclick = ev => {
    const d = ev.target.closest('button')?.dataset; if (!d) return;
    if (d.pm) PER.m = d.pm; else if (d.ps) stepPeriod(+d.ps); else if (d.pk) { if (d.pk.length > 4) { PER.m = 'm'; PER.ym = d.pk; } else { PER.m = 'y'; PER.y = d.pk; } } else return;
    const op = $('#pb details').open; periodBox(); $('#pb details').open = op;
  };
}
// 購入日（なければ直前7日以内の取引日）の卸売代表値
async function wholesale(name, date, farm) {
  const e = G.ev[name]; if (!e) return null; const x = e.all.filter(x => !x.approx); if (!x.length) return null;
  const k = x[0].it.kind, c = x.filter(y => y.it.kind === k), h = c.length > 1 ? c.find(y => y.it.type && y.it.type === farm) : !farm || !c[0].it.type || c[0].it.type === farm ? c[0] : null; if (!h) return null; // 天然と養殖の両方があり、どちらか不明なら比べない
  try { const r = (await series(h.it.id)).rows.filter(r => r[0] <= date && r[2] != null).at(-1); return r && (new Date(date) - new Date(r[0])) / 864e5 <= 7 ? { v: r[2], d: r[0] } : null; } catch { return null; }
}
async function saveRec(r) {
  r.id ||= S.uid(); r.ate = true; r.unit = r.price && r.weight ? Math.round(r.price * (r.taxEx ? 1.08 : 1) / r.weight * 1000) : (r.unit || ''); const w = r.form === '白子' || r.frozen === '冷凍' ? null : await wholesale(r.fish, r.date, r.farm); /* 白子や冷凍は生の魚の相場と比べない */ r.wholesale = w?.v || ''; r.wholesaleDate = w?.d || ''; await S.put('records', r);
}
const fishList = () => `<datalist id="fl">${G.fish.map(f => `<option value="${esc(f.name)}">`).join('')}</datalist>`;
const FORMS = ['丸魚', '片身', '柵', '切り身', '刺身', '腹', '背', '半身', '貝柱', 'カマ', '頭', 'むき身', '殻付き', '活け', '白子'];
async function recForm(id, preset) {
  const r = id === 'new' ? { date: iso(G.today), shop: G.set.shop, fish: preset || '', ate: true, photos: [] } : await S.get('records', id); if (!r) return main.innerHTML = '<p class="nodata">記録が見つかりません</p>';
  const inp = (k, l, t = 'text', a = '') => `<label>${l}<input name="${k}" type="${t}" value="${esc(r[k])}" ${a}></label>`, sl = (k, l, o) => `<label>${l}<select name="${k}"><option value=""></option>${o.map(v => `<option ${String(r[k]) === String(v) ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`, st = (k, l) => sl(k, l, [5, 4, 3, 2, 1]);
  const ph = await Promise.all((r.photos || []).map(async p => [p, await S.get('photos', p)]));
  main.innerHTML = `<h1 class="pg">${id === 'new' ? '購入・食事を記録' : '記録を編集'}</h1><form id="rf" class="fg">${inp('fish', '魚介類名', 'text', 'required list="fl"')}${fishList()}${inp('date', '購入日', 'date', 'required')}${inp('shop', '購入店舗')}${inp('origin', '産地')}${sl('farm', '天然・養殖', ['天然', '養殖'])}${sl('frozen', '生鮮・冷凍', ['生鮮', '冷凍'])}${inp('weight', '重量（g）', 'number', 'min="0" step="any" inputmode="decimal"')}${inp('qty', '数量')}${inp('size', 'サイズ')}${inp('price', '金額（円）', 'number', 'min="0" inputmode="numeric"')}${sl('form', '購入形態', FORMS)}${inp('process', '処理方法')}
  <label class="ck full"><input type="checkbox" name="taxEx" ${r.taxEx ? 'checked' : ''}>金額は税抜（8%）</label>${inp('cook', '調理方法')}${st('taste', '味（5が最高）')}${st('fat', '脂の乗り')}${st('texture', '食感')}${st('aroma', '香り')}<label class="ck"><input type="checkbox" name="again" ${r.again ? 'checked' : ''}>また食べたい</label><label class="full">感想<textarea name="memo" rows="3">${esc(r.memo)}</textarea></label>
  <label class="full">写真を追加（購入時・料理後）<input type="file" id="pf" accept="image/*" multiple></label><div class="full thumbs" id="th">${ph.filter(p => p[1]).map(p => `<figure><img src="${p[1]}" alt="記録写真"><button type="button" data-rp="${p[0]}">外す</button></figure>`).join('')}</div>${r.unit ? `<p class="full src">kg換算（税込） ${yen(r.unit)}/kg　同時期の卸売 ${r.wholesale ? yen(r.wholesale) + '/kg（' + r.wholesaleDate + '）差 ' + yen(r.unit - r.wholesale) : 'データなし'}</p>` : ''}
  <button class="btn full">保存する</button>${id === 'new' ? '' : '<button type="button" class="btn sub full" id="rd">この記録を削除</button>'}</form>`;
  r.photos ||= []; const fresh = [];
  $('#th').onclick = ev => { const p = ev.target.dataset.rp; if (p) { r.photos = r.photos.filter(x => x !== p); ev.target.parentNode.remove(); } };
  $('#pf').onchange = async ev => { for (const f of ev.target.files) try { const u = await S.shrink(f), k = S.uid(); fresh.push([k, u]); r.photos.push(k); $('#th').insertAdjacentHTML('beforeend', `<figure><img src="${u}" alt="追加する写真"><button type="button" data-rp="${k}">外す</button></figure>`); } catch (x) { toast(x.message); } ev.target.value = ''; };
  $('#rf').onsubmit = async ev => {
    ev.preventDefault(); const d = new FormData(ev.target); for (const k of ['fish', 'date', 'shop', 'origin', 'farm', 'frozen', 'qty', 'size', 'form', 'process', 'cook', 'memo']) r[k] = (d.get(k) || '').trim();
    for (const k of ['weight', 'price', 'taste', 'fat', 'texture', 'aroma']) r[k] = d.get(k) ? +d.get(k) : ''; r.taxEx = !!d.get('taxEx'); r.again = !!d.get('again'); if (!r.weight) r.unit = '';
    const f = A.findFish(G.fish, r.fish); if (f) r.fish = f.name; else if (!confirm(`「${r.fish}」は図鑑にありません。このまま記録しますか？（後で図鑑に登録できます）`)) return;
    for (const [k, u] of fresh) if (r.photos.includes(k)) await S.put('photos', u, k); await saveRec(r); await loadUser(); compute(); toast('保存しました'); location.hash = '#/log';
  };
  if ($('#rd')) $('#rd').onclick = async () => { if (!confirm('この記録を削除しますか？元に戻せません。')) return; await S.del('records', r.id); for (const p of r.photos) if (!G.recs.some(x => x.id !== r.id && x.photos?.includes(p))) await S.del('photos', p); await loadUser(); compute(); location.hash = '#/log'; };
}

// ---------- 売渡伝票の取り込み ----------
// 伝票は手書きのため端末内の文字認識では正しく読めない（実物で確認済み）。写真を見ながら伝票と同じ並びで入力し、合計で照合する。
const ASK = '添付した売渡伝票（手書き）を読み取り、1品を1行で次の形だけを、コピーしやすいよう1つのコードブロックに出力してください。説明や表の罫線は不要です。\n年-月-日 産地 品名 数量 単価 金額\n例：2026-12-12 和歌山 タイ 1.12 1000 1120\n例：2026-12-12 兵庫 マナガツオ 1匹 - 1000\n・数量は、kgなら数字だけ、匹・枚・gなら「2匹」「500g」のように単位を付ける。空欄なら「-」\n・「P/C」は「1パック」、「コ」は「30個」のように書く\n・産地が2つ書かれていれば細かい方だけにする（例：東京 父島 → 父島）\n・伝票が複数枚あれば、日付の古い順に全部を1つにまとめる\n・数量の欄に「腹」「片身」などの部位があれば、品名のすぐ後ろに付ける\n・単価が空欄なら「-」。年が空欄なら、今日より前で一番近い年\n・「〃」は上の行と同じ産地に置き換える\n・単価がある行は数量×単価＝金額になるか検算し、合わない行や読めない字のある行だけ、行末に「?」を付ける';
function scan() {
  const photos = [], blank = o => ({ origin: o || '', name: '', kg: '', unit: '', price: '', farm: '' }); let rows = Array.from({ length: 6 }, () => blank()), date = iso(jst());
  main.innerHTML = `<h1 class="pg">売渡伝票を登録</h1><section><div class="step"><b>1</b><div><label class="btn wide">伝票を撮影・選択<input type="file" id="sf" accept="image/*" multiple hidden></label><div id="sp"></div><button class="lk" id="sx" hidden>写真を消す</button></div></div>
  <div class="step"><b>2</b><div><button class="btn wide" id="sc" disabled>Claudeに送って読み取る</button><p class="src">開いた一覧から「Claude」を選び、そのまま送信します。指示文が入っていないときは、入力欄を長押しして「ペースト」してください。写真はClaudeに送信されます。</p></div></div>
  <div class="step"><b>3</b><div><button class="btn wide" id="sv">読み取り結果を貼り付ける</button><p class="src">Claudeの返事をコピーしてから、この画面に戻って押します。「ペースト」と出たら、それも押してください。</p></div></div>
  <details><summary>うまくいかないとき（手で貼り付ける）</summary><button class="btn sub wide" id="sq">Claude用の指示文をコピー</button><textarea id="st" rows="6" placeholder="Claudeの返事をここに貼り付け"></textarea><button class="btn sub wide" id="sg">この文字で入力表を埋める</button></details></section>
  <section><div class="fg"><label>伝票の日付<input id="sd" type="date" value="${date}"></label><label>店舗<input id="sh" value="${esc(G.set.shop)}"></label></div><div id="sr"></div><button class="lk" id="sn1">行を追加</button><div id="sum"></div><label class="ck"><input type="checkbox" id="tx" checked>単価と金額は税抜（軽減税率8%）</label><button class="btn wide" id="ss">購入履歴に登録</button><p class="src">登録した写真は端末の中だけに保存します。</p></section>${fishList()}`;
  const used = r => r.name.trim() || r.kg || r.unit || r.price, res = r => A.resolveName(r.name, G.fish, G.learned);
  const calc = r => { const v = parseFloat(r.kg) * +r.unit; return v ? Math.round(v) : 0; }, bad = r => used(r) && calc(r) && +r.price && Math.abs(calc(r) - +r.price) > Math.max(2, calc(r) * .003);
  const two = n => (G.ev[n]?.all || []).filter(x => !x.approx && x.it.kind === 4 && x.it.type).length > 1;
  const hint = r => { if (!r.name.trim()) return ''; const x = res(r); return x.fish ? `→ ${esc(x.fish)}${x.part ? `（${esc(x.part)}）` : ''}${two(x.fish) ? `　<select data-k="farm" aria-label="天然・養殖">${[['', '天然か養殖か不明（相場と比べない）'], ['天然', '天然'], ['養殖', '養殖']].map(o => `<option value="${o[0]}" ${o[0] === r.farm ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>` : ''}` : '図鑑に該当なし。名前を確認'; };
  // 日付の違う伝票をまとめて貼り付けたときは、行ごとに日付を持つ
  const days = () => [...new Set(rows.filter(used).map(r => r.date || ''))], multi = () => days().length > 1;
  const status = () => {
    $$('#sr .sl').forEach((e, i) => { const r = rows[i]; $('.hn', e).innerHTML = bad(r) ? `<b class="ng">数量×単価は${calc(r).toLocaleString()}円。伝票を確認</b>` : (r.doubt ? '<b class="ng">読み取りに自信がない行です。伝票を確認</b> ' : '') + hint(r); e.classList.toggle('chk', !!(bad(r) || r.doubt || (r.name.trim() && !res(r).fish))); });
    if (multi()) { const sm = l => l.reduce((a, r) => a + (+r.price || 0), 0); $('#sum').innerHTML = `<table class="pt"><tr><th>日付</th><td>商品代計</td></tr>${days().map(d => `<tr><th>${md(d)}（${rows.filter(r => used(r) && r.date === d).length}品）</th><td>${yen(sm(rows.filter(r => r.date === d)))}</td></tr>`).join('')}<tr><th>すべて</th><td><b>${yen(sm(rows))}</b></td></tr></table><p class="src">日付ごとに、伝票の商品代計（税を足す前の合計）と一致するか確認してください。</p>`; return; }
    const s = rows.reduce((a, r) => a + (+r.price || 0), 0), t = $('#tx').checked, tax = Math.floor(s * .08); $('#sum').innerHTML = s ? `<table class="pt"><tr><th>商品代計</th><td>${yen(s)}</td></tr>${t ? `<tr><th>消費税 8%</th><td>${yen(tax)}</td></tr><tr><th>合計</th><td><b>${yen(s + tax)}</b></td></tr>` : ''}</table><p class="src">伝票の合計と一致するか確認してください（同じ日の伝票が2枚なら続けて入力）。</p>` : '';
  };
  const show = () => { $('#sr').innerHTML = `<div class="sh"><span>産地</span><span>品名</span><span>数量(kg)</span><span>単価</span><span>金額</span></div>${rows.map((r, i) => `${multi() && r.date && r.date !== rows[i - 1]?.date ? `<label class="dg">伝票の日付<input type="date" data-g="${r.date}" value="${r.date}"></label>` : ''}<div class="sl" data-r="${i}"><input data-k="origin" aria-label="産地" value="${esc(r.origin)}"><input data-k="name" aria-label="品名" value="${esc(r.name)}"><input data-k="kg" aria-label="数量（kg。匹などは単位つき）" inputmode="${isNaN(+r.kg) ? 'text' : 'decimal'}" value="${esc(r.kg)}"><input data-k="unit" aria-label="単価" inputmode="numeric" value="${esc(r.unit)}"><input data-k="price" aria-label="金額" inputmode="numeric" value="${esc(r.price)}"><p class="hn"></p></div>`).join('')}`; $('#sd').parentNode.hidden = multi(); status(); };
  show();
  $('#sr').onchange = ev => { const g = ev.target.dataset.g, v = ev.target.value; if (!g || !v) return; rows.forEach(r => { if (r.date === g) r.date = v; }); if (!multi()) $('#sd').value = v; show(); };
  // 撮影した写真は登録するまで端末に仮置きする（Claudeアプリへ移った間に画面が閉じても残すため）
  const addPhoto = u => { photos.push(u); if (!$('#sp')) return; $('#sp').insertAdjacentHTML('beforeend', `<img class="slip" src="${u}" alt="伝票${photos.length}">`); $('#sc').disabled = false; $('#sx').hidden = false; };
  S.kv('slip', []).then(l => l.forEach(addPhoto));
  $('#sx').onclick = async () => { photos.length = 0; await S.setKv('slip', []); $('#sp').innerHTML = ''; $('#sc').disabled = $('#sx').hidden = true; };
  const toFile = (u, i) => new File([Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0))], `slip${i + 1}.jpg`, { type: 'image/jpeg' });
  $('#sc').onclick = async () => {
    const files = photos.map(toFile); if (!navigator.canShare?.({ files })) return toast('この端末では写真を送れません。Claudeアプリで写真を選んでください');
    navigator.clipboard?.writeText(ASK).catch(() => { }); // 共有で指示文が渡らない場合の控え。待つと共有が拒否されるため待たない
    try { await navigator.share({ files, text: ASK }); } catch (x) { if (x.name !== 'AbortError') toast('送れませんでした。もう一度押してください'); }
  };
  const fill = txt => {
    if (txt.includes('添付した売渡伝票')) return toast('まだ指示文のままです。Claudeの返事をコピーしてください');
    const cl = txt.replace(/，/g, ',').split(/\r?\n/).map(x => x.trim()), cr = cl.filter(x => /^\d{4}-\d{1,2}-\d{1,2},/.test(x)); // エクセルなどから作った一覧。見出しが抜けても重さと金額を取り違えない
    if (cr.length) return importCsv({ text: async () => [cl.find(x => /購入日,/.test(x))?.replace(/^.*?購入日,/, '購入日,') || '購入日,魚介類名,購入店舗,産地,天然養殖,重量g,数量,金額円,税抜,購入形態,感想', ...cr].join('\n') }, '#/log');
    const l = A.parseText(txt, G.fish, iso(jst()), G.learned); if (!l.length) return toast('品目を見つけられませんでした。Claudeの返事をコピーしてください');
    const old = rows.filter(used); if (!multi()) old.forEach(r => { r.date = $('#sd').value; });
    const key = r => [r.date, r.origin, r.name, r.kg, r.unit, r.price].join('|'), have = new Set(old.map(key));
    const add = l.map(r => ({ date: r.date, origin: r.origin, name: r.name || r.fish, kg: r.weight ? r.weight / 1000 : r.qty, unit: r.unit, price: r.price, farm: r.farm, doubt: /[?？]\s*$/.test(r.src) })).filter(r => !have.has(key(r)));
    dirty = true; rows = [...old, ...add].sort((a, b) => a.date.localeCompare(b.date)); if (!multi()) $('#sd').value = l[0].date; show(); toast(add.length ? `${add.length}行を入力しました。伝票と見比べてください` : 'すでに入力済みです'); if (add.length) $('#sr').scrollIntoView({ block: 'center' });
  };
  $('#sv').onclick = async () => { let x = ''; try { x = await navigator.clipboard.readText(); } catch { $('#st').closest('details').open = true; $('#st').focus(); return toast('下の欄を長押しして貼り付けてください'); } fill(x); };
  $('#sf').onchange = async ev => { for (const f of ev.target.files) try { const u = await S.shrink(f, 1600); addPhoto(u); } catch (x) { toast(x.message); } ev.target.value = ''; await S.setKv('slip', photos); };
  $('#sq').onclick = async () => { try { await navigator.clipboard.writeText(ASK); toast('指示文をコピーしました'); } catch { $('#st').value = ASK; toast('コピーできないため欄に表示しました'); } };
  $('#sg').onclick = () => fill($('#st').value);
  $('#sn1').onclick = () => { rows.push({ ...blank(rows.at(-1)?.origin), date: rows.at(-1)?.date }); show(); }; $('#tx').onchange = status;
  $('#sr').oninput = ev => {
    const k = ev.target.dataset.k; if (!k) return; const e = ev.target.closest('.sl'), r = rows[+e.dataset.r]; r.doubt = false; r[k] = ev.target.value.normalize('NFKC').replace(['origin', 'name', 'farm'].includes(k) ? /$^/ : k === 'kg' ? /[^\d.尾匹枚個本杯パック]/g : /[^\d.]/g, '');
    if (k === 'origin' && /^[〃″"'々]+$/.test(r.origin)) { r.origin = rows[+e.dataset.r - 1]?.origin || ''; ev.target.value = r.origin; }
    if ((k === 'kg' || k === 'unit') && calc(r)) { r.price = calc(r); $('[data-k=price]', e).value = r.price; } status();
  };
  $('#ss').onclick = async ev => {
    const l = rows.filter(used), many = multi(), d0 = $('#sd').value; if (!l.length) return toast('品目を入力してください'); if (many ? l.some(r => !r.date) : !d0) return toast('日付を入れてください'); if (l.some(r => !r.name.trim())) return toast('品名のない行があります');
    if (l.some(bad) && !confirm('数量×単価と金額が合わない行があります。このまま登録しますか？')) return; const un = l.filter(r => !res(r).fish); if (un.length && !confirm(`図鑑にない品名があります：${un.map(r => r.name).join('、')}。このまま登録しますか？`)) return;
    ev.target.disabled = true; const ids = []; let n = 0, dup = 0; const shop = $('#sh').value.trim(), taxEx = $('#tx').checked;
    for (const r of l) {
      const d = many ? r.date : d0, x = res(r), fish = x.fish || r.name.trim(), price = +r.price || '', count = isNaN(+r.kg), weight = r.kg && !count ? Math.round(+r.kg * 1000) : '', qty = count ? r.kg : '';
      if (G.recs.some(q => q.fish === fish && q.date === d && (q.price || '') === price && (q.weight || '') === weight && (q.qty || '') === qty)) { dup++; continue; }
      if (!ids.length) for (const u of photos) { const k = S.uid(); await S.put('photos', u, k); ids.push(k); }
      const og = G.fish.flatMap(f => f.origins).find(o => r.origin && o.startsWith(r.origin)) || A.portOf(r.origin) || r.origin;
      await saveRec({ frozen: /冷凍/.test(r.name) ? '冷凍' : '', fish, date: d, shop, origin: og, farm: r.farm, weight, qty, price, taxEx, form: x.part || '', photos: [...ids], src: r.name }); n++;
    }
    await S.setKv('slip', []); await loadUser(); compute(); toast(`${n}件を登録しました${dup ? `（登録済みの${dup}件は除外）` : ''}`); location.hash = '#/log';
  };
}
// ---------- 注文リスト ----------
const TAIL = 'その他、今週特においしい魚や、普段より安くなっている高級魚、珍しい魚介類があれば教えてください。';
function orderPage() {
  const F = [['qty', '数量', '例：1尾'], ['weight', '重量', '例：1kg'], ['size', 'サイズ', '例：2kg'], ['origin', '産地', '例：長崎県'], ['price', '予算', '例：3,000円'], ['process', '処理', '例：三枚おろし、アラも']];
  main.innerHTML = `<h1 class="pg">注文リスト</h1>${G.order.length ? G.order.map((o, i) => `<section class="od" data-o="${i}"><h2>${esc(o.fish)}<button class="lk" data-od="${i}">外す</button></h2>${(e => e ? `<p class="src">${e.it ? `卸売 ${yen(e.it.last.v)}/kg（${md(e.it.last.date)}）` : '市場価格：データなし'}　${A.STATE[e.se.st]}</p>` : '')(G.ev[o.fish])}<div class="fg">${F.map(([k, l, p]) => `<label>${l}<input data-f="${k}" value="${esc(o[k])}" placeholder="${p}"></label>`).join('')}<label>購入形態<select data-f="form"><option value="">おまかせ</option>${FORMS.map(v => `<option ${o.form === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>受取予定日<input data-f="date" type="date" value="${o.date || ''}"></label><label class="full">その他の希望<input data-f="memo" value="${esc(o.memo)}" placeholder="例：脂の乗った良いものがあればお願いします。"></label></div></section>`).join('') : '<p class="nodata">まだありません。ホームや魚の画面で「注文候補に追加」を押してください。</p>'}
  <div class="acts"><input id="on" list="fl" placeholder="魚の名前を直接入力"><button class="btn sub" id="oa">追加</button></div>${fishList()}
  ${G.order.length ? `<section><h2>${esc(G.set.shop)}へのLINE文</h2><textarea id="ot" rows="16"></textarea><div class="acts"><button class="btn" id="oc">文章をコピー</button><button class="btn sub" id="os">共有（LINEを選ぶ）</button></div><p class="src">自動では送信しません。共有先で内容を確認してから送ってください。</p><button class="lk" id="ox">注文リストを空にする</button></section>` : ''}`;
  const gen = () => { if ($('#ot')) $('#ot').value = A.lineText(G.order, TAIL); }; gen();
  $$('.od').forEach(s => s.oninput = ev => { const k = ev.target.dataset.f; if (k) { G.order[+s.dataset.o][k] = ev.target.value; saveOrder(); gen(); } });
}
function addOrder(n) { if (G.order.some(o => o.fish === n)) return toast(`${n}は追加済みです`); G.order.push({ fish: n }); saveOrder(); toast(`${n}を注文候補に追加しました`); }

// ---------- 設定 ----------
async function settings() {
  const s = G.set, W = { season: '旬・食味', price: 'お買い得度', rare: '希少性', supply: '入荷状況', origin: '産地・品質' }, NN = { report: '木曜の週間レポート', luxury: '高級魚の大幅な値下がり', fav: 'お気に入りが旬', ending: '旬の終了が近い', rare: '珍しい魚の入荷', untried: '未経験の魚が最盛期', target: '希望価格を下回った' }, reps = (await S.all('reports')).sort((a, b) => b.id.localeCompare(a.id));
  main.innerHTML = `<h1 class="pg">設定</h1><section><h2>データの状態</h2><dl class="kv"><dt>最新の取引日</dt><dd>${md(G.mk.latest)}</dd><dt>公式日報</dt><dd>${G.mk.first.replace(/-/g, '/')}から${G.mk.marketDays}開場日分・${G.mk.items.length}品目</dd><dt>最終確認</dt><dd>${esc(G.st?.checkedAt?.slice(0, 16).replace('T', ' ') || '不明')}</dd><dt>図鑑</dt><dd>${G.fish.length}種</dd></dl>${G.st?.errors?.length ? `<ul class="caut">${G.st.errors.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<button class="btn" id="upd">最新データに更新</button></section>
  <section><h2>週間レポート</h2><p class="src">木曜に指定時刻を過ぎてアプリを開いたとき、その時点の内容を保存します。市場データの確認は曜日を問わず行います。</p><div class="fg two">${s.times.map((t, i) => `<label>${i + 1}回目<input type="time" data-t="${i}" value="${t}"></label>`).join('')}</div>${reps.length ? `<ul class="recs">${reps.map(r => `<li><a href="#/report/${r.id}"><b>${esc(r.title)}</b><span>${esc(r.sub)}</span></a></li>`).join('')}</ul>` : '<p class="nodata">保存されたレポートはまだありません</p>'}<button class="btn sub" id="rs">今の内容を保存する</button></section>
  <section><h2>お知らせ</h2>${Object.entries(NN).map(([k, v]) => `<label class="ck"><input type="checkbox" data-n="${k}" ${s.notify[k] ? 'checked' : ''}>${v}</label>`).join('')}<p class="src">ホーム画面の上部に表示します。アプリを閉じている間に届く通知には未対応です。</p></section>
  <section><h2>評価の配点</h2><div class="fg">${Object.entries(W).map(([k, v]) => `<label>${v}<input type="number" min="0" max="100" data-w="${k}" value="${s.w[k]}"></label>`).join('')}<label>過去の同時期を重視する割合（%）<input type="number" min="0" max="100" data-pw value="${s.pastWeight}"></label><label>割安・割高の判定に使う価格<select data-sm><option value="5" ${s.smooth === 5 ? 'selected' : ''}>直近5回の中央値</option><option value="1" ${s.smooth === 1 ? 'selected' : ''}>最新の取引日だけ</option></select></label></div><button class="lk" id="wr">初期値に戻す</button></section>
  <section><h2>店舗名</h2><input id="sn" value="${esc(s.shop)}"></section>
  <section><h2>データ管理</h2><p class="src">記録・写真・設定はこの端末の中だけに保存しています。機種変更や故障に備え、定期的にバックアップしてください。</p><div class="acts col"><button class="btn" id="bk">バックアップを書き出す</button><button class="btn sub" id="bi">バックアップから復元</button><button class="btn sub" id="ce">記録をCSVで書き出す</button><button class="btn sub" id="csvin">CSVから一括登録</button></div></section>
  <section><h2>出典と利用条件</h2><ul class="srcs"><li><a target="_blank" rel="noopener" href="https://www.shijou.city.osaka.jp/sikyomap/sikyo/">大阪市中央卸売市場 市況情報</a>：本場の日報・月報を加工して作成。大阪市の<a target="_blank" rel="noopener" href="https://www.city.osaka.lg.jp/main/site_policy/0000000160.html">掲載データの利用条件</a>に従い出典を表示。東部市場・豊洲市場のデータは使っていません。</li><li>卸売予定数量：<a target="_blank" rel="noopener" href="https://www.daisui.co.jp/about/market-info/">株式会社大水</a>の公表PDF。</li><li>旬・食味・産地・料理：${SRC}。</li><li>学名：<a target="_blank" rel="noopener" href="https://www.wikidata.org/">Wikidata</a>（CC0）と<a target="_blank" rel="noopener" href="https://www.gbif.org/">GBIF</a>で照合（${esc(G.phAt || '')}）。</li><li>写真：Wikimedia Commons。作者とライセンスは各魚の画面に表示。</li><li>GD Freak!：公式データの二次加工のため、公式を直接使い、データは取り込んでいません。</li><li>ぼうずコンニャクの市場魚貝類図鑑：自動取得を断っているため、内容は転載せず検索リンクのみ。</li></ul></section>`;
}
const file = (name, data, type) => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([data], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
const pick = acc => new Promise(ok => { const i = Object.assign(document.createElement('input'), { type: 'file', accept: acc }); i.onchange = () => ok(i.files[0]); i.click(); });
// 同じ内容で二重に入った記録と、金額を読み違えた記録のうち、正しい記録が別に残るものだけを返す
const isBroken = r => /^,.*,/.test(r.src || '');
function extras() {
  const good = G.recs.filter(r => !isBroken(r)), rich = r => ['taste', 'fat', 'texture', 'aroma', 'again', 'cook', 'memo', 'farm', 'origin'].filter(k => r[k]).length + (r.photos?.length || 0) * 10, by = {};
  for (const r of good) (by[[r.fish, r.date, r.price || '', r.weight || '', r.qty || '', r.shop || ''].join('|')] ||= []).push(r);
  const dup = Object.values(by).flatMap(l => [...l].sort((a, b) => rich(b) - rich(a)).slice(1)), has = new Set(good.map(r => r.date + r.fish));
  return [...dup, ...G.recs.filter(r => { if (!isBroken(r)) return false; const o = { fish: r.src.split(',')[1], src: r.src, memo: '', form: '' }; tidy(o); return has.has(r.date + o.fish); })];
}
async function clean() {
  const x = extras(); if (!x.length || !confirm(`重なっている${x.length}件を消し、${G.recs.length - x.length}件にします。同じ内容の記録は1件ずつ残ります。よろしいですか？`)) return;
  for (const r of x) await S.del('records', r.id); await loadUser(); compute(); route(); toast(`${x.length}件を整理しました。残りは${G.recs.length}件です`);
}
let importing = false;
async function importCsv(f, to) {
  if (importing) return toast('登録しています。少しお待ちください');
  importing = true;
  try {
    await loadUser();
    const { ok, bad } = S.fromCsv(await f.text()); if (!ok.length) return toast('登録できる行がありません');
    for (const o of ok) { const x = A.findFish(G.fish, o.fish); if (x) o.fish = x.name; tidy(o); }
    const broken = G.recs.filter(isBroken); // 一覧を伝票として読み違えて登録した記録。入れ替える
    const ky = r => [r.fish, r.date, r.price || '', r.weight || ''].join('|'), have = new Set(G.recs.filter(r => !broken.includes(r)).map(ky)), nw = ok.filter(o => !have.has(ky(o)) && have.add(ky(o)));
    if (!nw.length && !broken.length) return toast('すべて登録済みです'); if (!confirm(`${nw.length}件（金額の合計 ${yen(nw.reduce((a, o) => a + (+o.price || 0), 0))}）を登録します。${broken.length ? `前に間違った金額で入った${broken.length}件は消して入れ替えます。` : ''}${ok.length - nw.length ? `重複${ok.length - nw.length}件は除外。` : ''}${bad.length ? `読み取れない行：${bad.slice(0, 8).join('、')}行目。` : ''}よろしいですか？`)) return;
    toast('登録しています。少しお待ちください'); for (const r of broken) await S.del('records', r.id); for (const o of nw) await saveRec({ photos: [], ...o }); await loadUser(); compute(); if (to) location.hash = to; else route(); toast(`${nw.length}件を登録しました`);
  } catch (x) { toast(x.message); } finally { importing = false; }
}
const reportOf = () => { const p = e => ({ n: e.f.name, v: e.it?.last.v ?? null, dev: e.cmp ? Math.round(e.cmp.dev) : null, s: e.score }), R = G.R; return { latest: G.mk.latest, A: R.A.map(p), B: R.B.map(x => ({ n: x.e.f.name + x.it.type, v: x.it.last.v, dev: Math.round(x.c.dev) })), C: R.C.map(p), D: R.D.map(x => ({ n: x.e.f.name, w: x.w.join('、') })), F: R.F.map(e => ({ n: e.f.name, left: e.se.left })), verdict: verdict() }; };
async function saveReport(slot) { const d = jst(), id = iso(d) + '-' + slot, r = { id, title: `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）${slot === 'm' ? '手動保存' : G.set.times[slot] + '版'}`, sub: `取引日 ${md(G.mk.latest)}・${verdict().w}`, ...reportOf() }; await S.put('reports', r); return r; }
async function autoReport() {
  const d = jst(); if (d.getDay() !== 4) return; const hm = d.toTimeString().slice(0, 5);
  for (let i = G.set.times.length - 1; i >= 0; i--) if (hm >= G.set.times[i]) { if (!await S.get('reports', iso(d) + '-' + i)) { await saveReport(i); if (G.set.notify.report) toast('今週のレポートを保存しました'); } break; }
}
async function reportPage(id) {
  const r = await S.get('reports', id); if (!r) return main.innerHTML = '<p class="nodata">レポートが見つかりません</p>';
  const t = (h, l, f) => `<section><h2>${h}</h2>${l.length ? `<ol>${l.map(x => `<li>${f(x)}</li>`).join('')}</ol>` : '<p class="nodata">該当なし</p>'}</section>`, f = x => `<b>${esc(x.n)}</b> ${x.v == null ? '価格データなし' : yen(x.v) + '/kg'}${x.dev == null ? '' : `（基準比${x.dev > 0 ? '+' : ''}${x.dev}%）`}`;
  main.innerHTML = `<h1 class="pg">${esc(r.title)}</h1><p>${esc(r.sub)}。${esc(r.verdict.t)}</p>${t('絶対に食べたい', r.A, f)}${t('お買い得', r.B, f)}${t('今食べるべき', r.C, f)}${t('見送り候補', r.D, x => `<b>${esc(x.n)}</b> ${esc(x.w)}`)}${t('旬の終了が近い', r.F, x => `<b>${esc(x.n)}</b> 残り約${x.left}日`)}<p class="src">保存時点の内容です。現在の相場ではありません。</p>`;
}
function newFish(n) {
  main.innerHTML = `<h1 class="pg">図鑑に登録</h1>${ext(n)}<form id="nf" class="fg"><label>名前<input name="name" required value="${esc(n)}"></label><label>別名（読点区切り）<input name="alias"></label><label>学名<input name="sci"></label><label>分類<select name="cat">${Object.entries(A.CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>${[['s', '旬の始まり'], ['p1', '最盛期の始め'], ['p2', '最盛期の終わり'], ['e', '旬の終わり']].map(([k, l]) => `<label>${l}<select name="${k}"><option value="">不明</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}月</option>`).join('')}</select></label>`).join('')}<label class="full">産地（読点区切り）<input name="origins"></label><label class="full">特徴・食べ方・調べた出典<textarea name="note" rows="4"></textarea></label><button class="btn full">登録する</button></form>`;
  $('#nf').onsubmit = async ev => {
    ev.preventDefault(); const d = Object.fromEntries(new FormData(ev.target)), sp = s => s.split(/[、,]/).map(x => x.trim()).filter(Boolean), dup = A.findFish(G.fish, d.name); if (dup) return toast(`「${dup.name}」として登録済みです`);
    const w = [d.s, d.p1, d.p2, d.e].map(Number); G.custom.push({ name: d.name.trim(), alias: sp(d.alias), sci: d.sci, cat: d.cat, origins: sp(d.origins), note: d.note, win: w.every(Boolean) ? [{ s: w[0], p1: w[1], p2: w[2], e: w[3] }] : [] });
    await S.setKv('custom', G.custom); compute(); toast('登録しました'); location.hash = link(d.name.trim());
  };
}

// ---------- 更新・画面遷移 ----------
async function refresh(btn) {
  const old = G.mk.latest, at = G.mk.fetchedAt; if (btn) { btn.disabled = true; btn.textContent = '確認中…'; } let msg = '';
  try {
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { const r = await fetch('api/update', { method: 'POST' }).catch(() => null); if (r && !r.ok) msg = '公式サイトからの取得に失敗しました。保存済みのデータを表示します'; }
    if (!(await fetch('data/status.json?live=' + Date.now(), { cache: 'no-store' })).ok) throw 0; // 圏外で保存分を「最新」と表示しない
    await loadData(); for (const k in SC) delete SC[k]; compute(); route(); toast(msg || (G.mk.latest !== old ? `${md(G.mk.latest)}のデータに更新しました` : G.mk.fetchedAt !== at ? '新しいデータを反映しました' : `最新です（取引日 ${md(old)}）`));
  } catch { toast('更新できませんでした。通信状態を確認してください'); if (btn) { btn.disabled = false; btn.textContent = '最新データに更新'; } }
}
async function route() {
  const [p, a] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent), pg = p || 'home';
  await ({ home, market, cal: calendar, log: logPage, order: orderPage, settings, scan, album: albumPage, photo: () => photoForm(a), fish: () => detail(a), item: () => itemPage(a), record: () => recForm(a, route.preset), report: () => reportPage(a), new: () => newFish(a || '') }[pg] || home)(); route.preset = null;
  $$('#tabs a').forEach(t => t.classList.toggle('on', t.dataset.p === ({ fish: 'market', item: 'market', new: 'market', record: 'log', scan: 'log', album: 'log', photo: 'log' }[pg] || pg))); $('#back').hidden = ['home', 'market', 'cal', 'log', 'order'].includes(pg);
}
addEventListener('hashchange', async () => { results.n = 40; await route(); scrollTo(0, 0); });
document.addEventListener('click', async ev => {
  const t = ev.target.closest('button,a'); if (!t) return; const d = t.dataset;
  if (d.add) addOrder(d.add); else if (d.rec) { route.preset = d.rec; location.hash = '#/record/new'; } else if (d.new) location.hash = '#/new/' + encodeURIComponent(d.new); else if (d.j) { const e = $('#' + d.j); e.open = true; e.scrollIntoView(); }
  else if (d.m) { C.m = +d.m; calendar(); } else if (d.od) { G.order.splice(+d.od, 1); saveOrder(); orderPage(); }
  else if (d.delc) { if (confirm(`${d.delc}を図鑑から削除しますか？購入・食事の記録は残ります。`)) { G.custom = G.custom.filter(c => c.name !== d.delc); await S.setKv('custom', G.custom); compute(); location.hash = '#/market'; } }
  else switch (t.id) {
    case 'upd': refresh(t); break; case 'back': history.length > 1 ? history.back() : location.hash = '#/home'; break; case 'more': results.n += 60; results(); break;
    case 'fav': { const n = decodeURIComponent(location.hash.split('/')[2]); if (G.fav[n]) delete G.fav[n]; else G.fav[n] = {}; await S.setKv('fav', G.fav); route(); break; }
    case 'oa': { const v = $('#on').value.trim(); if (v) { const f = A.findFish(G.fish, v); addOrder(f ? f.name : v); orderPage(); } break; }
    case 'oc': try { await navigator.clipboard.writeText($('#ot').value); } catch { $('#ot').select(); document.execCommand('copy'); } toast('コピーしました'); break;
    case 'os': if (navigator.share) navigator.share({ text: $('#ot').value }).catch(() => { }); else open('https://line.me/R/share?text=' + encodeURIComponent($('#ot').value), '_blank', 'noopener'); break;
    case 'ox': if (confirm('注文リストを空にしますか？')) { G.order = []; saveOrder(); orderPage(); } break;
    case 'rs': await saveReport('m'); toast('保存しました'); settings(); break; case 'wr': G.set.w = { ...A.DEFAULTS.w }; G.set.pastWeight = A.DEFAULTS.pastWeight; await saveSet(); settings(); break;
    case 'bk': file(`gyokai-backup-${iso(jst())}.json`, JSON.stringify(await S.backup()), 'application/json'); break; case 'ce': file(`gyokai-records-${iso(jst())}.csv`, S.toCsv(G.recs), 'text/csv'); break;
    case 'bi': { const f = await pick('.json,application/json'); if (f) try { const j = JSON.parse(await f.text()); if (!confirm(`${j.records?.length ?? 0}件の記録を復元します。同じ記録と設定は上書きされます。よろしいですか？`)) break; const n = await S.restore(j); await loadUser(); compute(); badge(); settings(); toast(`${n}件を復元しました`); } catch (x) { toast(x instanceof SyntaxError ? 'ファイルを読み取れませんでした' : x.message); } break; }
    case 'dd': clean(); break;
    case 'csvin': { const f = await pick('.csv,text/csv'); if (f) importCsv(f); break; }
  }
});
document.addEventListener('input', ev => { const t = ev.target; if (t.id === 'q') { Q.q = t.value; results.n = 40; results(); } else if (t.dataset.q) { Q[t.dataset.q] = t.value; results.n = 40; results(); } });
document.addEventListener('change', async ev => {
  const t = ev.target, d = t.dataset;
  if (t.id === 'cc') { C.cat = t.value; calendar(); } else if (t.id === 'cu') { C.un = t.checked; calendar(); }
  else if (t.id === 'tg') { G.fav[decodeURIComponent(location.hash.split('/')[2])].target = +t.value || null; await S.setKv('fav', G.fav); toast('希望価格を保存しました'); }
  else if (d.n) { G.set.notify[d.n] = t.checked ? 1 : 0; saveSet(); } else if (d.w) { G.set.w[d.w] = Math.max(0, +t.value || 0); saveSet(); } else if ('sm' in d) { G.set.smooth = +t.value; saveSet(); } else if ('pw' in d) { G.set.pastWeight = Math.max(0, Math.min(100, +t.value || 0)); saveSet(); }
  else if (d.t && t.type === 'time') { G.set.times = [...G.set.times]; G.set.times[+d.t] = t.value; saveSet(); } else if (t.id === 'sn') { G.set.shop = t.value.trim() || A.DEFAULTS.shop; saveSet(); toast('保存しました'); }
});
// ---------- 修正の依頼 ----------
// 見ていた画面の名前と依頼文をまとめてコピーする。入力途中の画面を崩さないよう、画面遷移はしない。
const fixText = () => `魚貝旬報の修正をお願いします。\n\n【見ていた画面】${$('#fd').dataset.at}\n【変更したい内容】\n${$('#ft').value.trim()}`;
$('#fix').onclick = () => { const at = /^#?$|home/.test(location.hash) ? 'ホーム' : $('#main h1')?.textContent.trim() || 'ホーム'; $('#fd').dataset.at = `${at}（データ ${G.mk?.latest || '不明'}）`; $('#fw').textContent = `見ていた画面：${at}`; $('#ft').value = localStorage.getItem('fix') || ''; $('#fn').hidden = true; $('#fd').showModal(); };
$('#ft').oninput = () => { localStorage.setItem('fix', $('#ft').value); $('#fn').hidden = true; };
$('#fc').onclick = async () => {
  if (!$('#ft').value.trim()) { $('#ft').placeholder = '変更したい内容を書いてください'; $('#ft').focus(); return; }
  let ok = true; try { await navigator.clipboard.writeText(fixText()); } catch { const t = $('#ft'), v = t.value; t.value = fixText(); t.select(); ok = document.execCommand('copy'); if (ok) t.value = v; }
  if (ok) { $('#fn').hidden = false; localStorage.removeItem('fix'); } else $('#fw').textContent = 'コピーできませんでした。下の文を長押ししてコピーしてください';
};
$('#fx').onclick = () => $('#fd').close();
// アプリの画面が更新されていたら読み直す。入力中の画面では消えないよう、離れるまで待つ。
let dirty = false; addEventListener('input', () => { dirty = true; }, true); addEventListener('hashchange', () => { dirty = false; }); // 入力の途中では読み込み直さない
const EDITING = /record|scan|order|new|album|photo/, ver = () => fetch('app.js?live=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : null).catch(() => null);
let mine = ver(), stale = false; const renew = () => { if (stale && !(dirty && EDITING.test(location.hash)) && !$('#fd').open) location.reload(); };
document.addEventListener('visibilitychange', async () => { if (document.hidden) return; const a = await mine, b = await ver(); if (!a) mine = Promise.resolve(b); else if (b && a !== b) { stale = true; renew(); } });
addEventListener('hashchange', renew);
// 開き直したとき、30分以上たっていれば読み直す
document.addEventListener('visibilitychange', async () => { if (document.hidden || !G.mk || Date.now() - G.loadedAt < 18e5) return; const o = G.mk.fetchedAt; try { await loadData(); compute(); if (G.mk.fetchedAt !== o && !EDITING.test(location.hash)) route(); await autoReport(); } catch { } });

(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  try { await Promise.all([loadData(), loadUser()]); compute(); const fx = await fixNames(); badge(); await route(); if (fx.length) toast(`魚の名前を直しました：${fx.join('、')}`); await autoReport(); navigator.storage?.persist?.(); }
  catch (x) { console.error(x); main.innerHTML = '<div class="box"><h2>データを読み込めませんでした</h2><p>通信状態を確認して、もう一度開いてください。</p><button class="btn" onclick="location.reload()">再読み込み</button></div>'; }
})();
