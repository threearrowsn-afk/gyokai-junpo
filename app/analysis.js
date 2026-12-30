// 相場・旬の分析。画面に依存しない計算だけを置く。価格や数量は取得データ以外から作らない。
export const CATS = { 1: '青魚', 2: '白身魚', 3: '高級魚', 4: 'マグロ・カジキ類', 5: 'イカ・タコ類', 6: '貝類', 7: 'エビ・カニ類', 8: '深海魚・珍魚・地方の魚', 9: 'ウニ・魚卵・海藻・希少部位', A: '淡水魚' };
export const COOK = { 刺: '刺身', 炙: '炙り', 寿: '寿司', 塩: '塩焼き', 煮: '煮付け', 蒸: '蒸し料理', 鍋: '鍋料理', 揚: '揚げ物', 洋: '洋風料理', 熟: '熟成', 酢: '酢の物', 干: '干物', 茹: '茹で・湯引き', 締: 'しめ鯖・酢締め', 洗: '洗い', 炒: '炒め物' };
export const CAUTION = {
  A: 'アニサキス：生食は内臓を早く除き、目視確認を。中心まで−20℃で24時間以上の冷凍、または70℃以上の加熱で死滅。酢・塩・わさびでは死にません。',
  H: 'ヒスタミン：常温放置で増え、加熱しても消えません。購入後すぐ冷蔵し、舌に刺激を感じたら食べない。',
  K: '貝毒：加熱しても消えません。市場流通品は検査対象ですが、自分で採った貝は産地の貝毒情報を必ず確認。',
  N: 'ノロウイルス：「生食用」表示のないものは中心85〜90℃で90秒以上加熱。',
  D: '自然毒：都道府県の資格・認定を受けた人が処理したものだけを購入。自分でさばかないこと。',
  C: 'シガテラ毒：南方産や大型個体で注意。加熱しても消えません。産地とサイズを店に確認。',
  W: 'ワックス・多量の脂：下痢の原因。バラムツ・アブラソコムツは販売禁止。アブラボウズは少量に。',
  Q: 'クドア：生食で一過性の嘔吐・下痢の恐れ。冷凍または加熱で防げます。',
  T: '旋尾線虫：生きたままの踊り食いや内臓つきの生食は避け、加熱または適切に冷凍したものを。',
  P: '淡水の寄生虫：天然物の生食は避け、中心までしっかり加熱。',
  S: '毒棘・刺胞：棘の処理を店に頼み、素手で触らない。',
  E: '血液の毒：血に毒があるため生食不可。目や傷口に入れない。加熱で無毒化。',
  R: '唾液腺の毒（テトラミン）：加熱しても消えません。唾液腺を必ず除いてもらう。',
  G: '甲殻類アレルギーに注意。鮮度落ちが早いので当日中に。',
  M: '春先の中腸腺（ワタ）は光線過敏症の恐れがあるため食べない。',
  V: '腸炎ビブリオ：4℃以下で保存し、真水でよく洗い、早めに食べる。',
  X: 'タコは高齢者・子どもの窒息に注意。薄く切る。',
  B: 'パリトキシン様毒：内臓は食べない。種類がはっきりしないものは避ける。'
};
const ADV = {
  fish: { fresh: '目が澄んで張りがある／えらが鮮紅色／腹が硬い／体表につやとぬめりがある', meat: '切り身は透明感と角があり、血合いが鮮やかで、ドリップの少ないもの', check: '産地・天然か養殖か・水揚げ日・締め方（活け締め、神経締め）・生食できるか', form: '1〜2人なら片身や柵、鍋や煮付けもするなら丸魚で「三枚おろし、アラも」', yield: '丸魚から皮なしの柵で約35〜50%（頭の大きい魚は30%前後）', keep: '内臓とえらを除き、水気を拭いて紙とラップで包み、氷温〜チルドへ。生食は当日〜翌日が目安' },
  4: { fresh: '色が鮮やかで変色がない／ドリップが少ない', meat: '筋の間隔が均一で、脂がきめ細かいもの', check: '産地・生か解凍か・部位（赤身、中トロ、大トロ）', form: '柵がおすすめ。血合い・カマ・ほほ肉も聞く価値あり', yield: '柵で約90〜95%', keep: '紙で包んでラップし、チルドへ。解凍品は当日中' },
  5: { fresh: '体色が濃く、目が黒く澄み、触ると色が変わるもの。白濁は鮮度低下', meat: '身に透明感と張りがあるもの', check: '生か解凍か・水揚げ日・墨や内臓の処理', form: 'イカは丸ごと、タコは茹でか生かを指定', yield: 'イカ約65〜75%、生ダコは茹でると約60〜70%', keep: '内臓を除いて水気を拭き、包んで冷蔵。冷凍にも向く' },
  6: { fresh: '殻が固く閉じる、触ると動く／嫌な臭いがない', meat: '重みがあり、身に張りがあるもの', check: '生食用か加熱用か・産地・採取日', form: '殻付きが鮮度を見やすい。むき身は当日用に', yield: '殻付きから可食部は約15〜40%（種類差が大きい）', keep: '活けは濡れ紙で包み5〜10℃。二枚貝を真水に漬けない' },
  7: { fresh: '活けは動きが力強い／頭のつけ根が黒ずんでいない', meat: '持って重く、腹側が硬いもの', check: '活けか・雌雄・サイズ・茹でか生か', form: '活けまたは浜茹で。カニは身入りを確認', yield: 'エビ約45〜60%、カニ約25〜35%', keep: 'その日のうちに。残れば茹でてから冷蔵・冷凍' },
  9: { fresh: '艶と張りがあり、汁が濁っていないもの', meat: '形が崩れていないもの', check: '産地・加工日・添加物の有無・生食できるか', form: '使い切れる少量で', yield: 'ほぼ全量（白子や肝は下処理で約90%）', keep: '冷蔵で当日〜翌日。海藻は湯通しして冷凍できる' }
};
export const advice = f => ADV[f.cat] || ADV.fish;
// 漁期（代表的な産地の一般的な期間）。年・県で変わる。
export const FISHING = {
  ズワイガニ: [[11, 12, 1, 2, 3], '日本海西部の雄。例年11/6解禁、3月下旬まで'], セコガニ: [[11, 12, 1], '日本海西部の雌。例年11/6解禁、年末〜1月で終了（県で異なる）'],
  ベニズワイガニ: [[9, 10, 11, 12, 1, 2, 3, 4, 5], '兵庫・鳥取は6〜8月が禁漁の目安'], ホタルイカ: [[2, 3, 4, 5], '富山は3月解禁、兵庫は2〜5月が目安'],
  サクラエビ: [[3, 4, 5, 6, 10, 11, 12], '駿河湾の春漁・秋漁のみ'], シラエビ: [[4, 5, 6, 7, 8, 9, 10, 11], '富山湾。例年4月解禁'],
  イセエビ: [[10, 11, 12, 1, 2, 3, 4], '三重など。5〜9月は禁漁の県が多い'], アユ: [[6, 7, 8, 9, 10, 11], '河川の天然物。解禁日は川ごとに異なる'],
  イカナゴ: [[2, 3], '瀬戸内の新子漁。解禁日と終了日は毎年決定'], ハナサキガニ: [[7, 8, 9], '根室。例年7〜9月'], アマゴ: [[3, 4, 5, 6, 7, 8, 9], '河川の天然物。秋〜冬は禁漁'],
  ヤマメ: [[3, 4, 5, 6, 7, 8, 9], '河川の天然物。秋〜冬は禁漁'], イワナ: [[3, 4, 5, 6, 7, 8, 9], '河川の天然物。秋〜冬は禁漁'], エゾアワビ: [[11, 12], '岩手の開口日が目安（養殖は周年）'],
  マナマコ: [[11, 12, 1, 2, 3], '瀬戸内の冬場。県で異なる'], シシャモ: [[10, 11], '北海道。資源状況で休漁の年あり']
};
const CONSERVE = { アカメ: '絶滅が心配される種です。食用に探すことは勧めません。', アオギス: '生息地が激減した種です。', マダカアワビ: '資源が激減しています。', ニホンウナギ: '絶滅危惧種です。天然物より履歴の分かる養殖を。', クロアワビ: '資源減少が指摘されています。' };

export function parseFish(txt) {
  return txt.split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => {
    const c = l.split('|');
    return {
      name: c[0], sci: c[1], cat: c[2], alias: c[3] ? c[3].split(',') : [],
      win: c[4] === '*' ? [] : c[4].split(';').map(w => { const [s, p, e] = w.split(','), [a, b] = p.split('-'); return { s: +s, p1: +a, p2: +b, e: +e }; }),
      spawn: c[5], origins: c[6] ? c[6].split(',') : [], rarity: +c[7], taste: +c[8], raw: c[9], cook: [...c[10]], caution: [...c[11]],
      items: c[12] ? c[12].split(',').map(r => ({ approx: r[0] === '~', ref: r.replace('~', '') })) : [], note: c[13] || '', conserve: CONSERVE[c[0]] || ''
    };
  });
}
export const banned = f => !f.custom && (!f.cook.length || (f.taste <= 2 && f.rarity >= 5) || f.name === 'アカメ' || f.name === 'アオギス');

const next = m => m % 12 + 1;
export function monthState(f, m) {
  let best = f.win.length || f.custom ? 'off' : 'all'; const rank = { off: 0, end: 1, start: 2, peak: 3 };
  for (const w of f.win) {
    let st = 'start';
    for (let x = w.s, i = 0; i < 12; i++, x = next(x)) {
      if (x === w.p1) st = 'peak';
      if (x === m && rank[st] > rank[best]) best = st;
      if (x === w.e) break;
      if (x === w.p2) st = 'end';
    }
  }
  return best;
}
export const STATE = { peak: '最盛期', start: '旬の始まり', end: '旬の終盤', off: '旬の外', all: '通年' };
const endOf = (d, m) => { const y = d.getFullYear() + (m < d.getMonth() + 1 ? 1 : 0); return new Date(y, m, 0); };
export function season(f, d) {
  const m = d.getMonth() + 1, st = monthState(f, m), r = { st, left: null, wait: null };
  if (st === 'off') { for (let i = 1, x = next(m); i <= 12; i++, x = next(x)) if (monthState(f, x) !== 'off') { r.wait = i; r.nextM = x; break; } }
  else if (st !== 'all') {
    let x = m; for (let i = 0; i < 12 && !['off'].includes(monthState(f, next(x))); i++) x = next(x);
    r.left = Math.round((endOf(d, x) - d) / 864e5); r.endM = x;
  }
  return r;
}
export const seasonText = f => f.win.length ? f.win.map(w => `${w.s}月〜${w.e}月（最盛 ${w.p1 === w.p2 ? w.p1 : w.p1 + '〜' + w.p2}月）`).join('、') : (f.custom ? '未登録' : '通年（はっきりした旬なし）');

// ---- 相場 ----
export const DEFAULTS = { w: { season: 40, price: 30, rare: 15, supply: 10, origin: 5 }, pastWeight: 60, smooth: 5, notify: { report: 1, luxury: 1, fav: 1, ending: 1, rare: 1, untried: 1, target: 1 }, times: ['08:00', '15:00'], shop: '細井商店' };
const days = (a, b) => (new Date(b) - new Date(a)) / 864e5;
export const isFresh = (it, mk) => !!it.last && days(it.last.date, mk.latest) <= 7;

// 比較基準 = 過去の同時期(前後10日) と 直近30日平均 の加重平均。片方しかなければその片方。
export function compare(it, s) {
  if (!it.last) return null;
  const [pa, pn] = it.pastAll, [ra, rn] = it.a30[1] >= 5 ? it.a30 : it.a90, rl = it.a30[1] >= 5 ? '直近30日' : '直近90日';
  const P = pn >= 5, R = rn >= 5; if (!P && !R) return null;
  const w = s.pastWeight / 100, base = P && R ? pa * w + ra * (1 - w) : P ? pa : ra;
  const yrs = it.past.map(p => p[0]).join('・');
  const l5 = it.spark.slice(-s.smooth).sort((a, b) => a - b), k5 = l5.length >> 1, now = l5.length % 2 ? l5[k5] : (l5[k5 - 1] + l5[k5]) / 2; // 1日だけの産地の入れ替わりに振り回されないよう中央値を使う
  const dev = (now / base - 1) * 100, jump = Math.abs(it.last.v / now - 1) > .3;
  // 直近20回の値ぶれ（四分位範囲÷中央値）。大きい品目は産地やサイズの入れ替わりで動くため、割安・割高の判定精度を下げる
  const v = [...it.spark].sort((a, b) => a - b), q = p => v[Math.floor((v.length - 1) * p)], wild = v.length >= 5 && (q(.75) - q(.25)) / q(.5) > .4;
  const conf = !wild && P && R && it.past.length >= 2 && pn >= 20 && rn >= 10 ? '中' : '低';
  return { base: Math.round(base), dev, conf, wild, now: Math.round(now), jump, used: l5.length, n: (P ? pn : 0) + (R ? rn : 0), desc: [P && `過去の同時期（${yrs}年の前後10日・${pn}日分）平均${pa.toLocaleString()}円`, R && `${rl}（${rn}日分）平均${ra.toLocaleString()}円`].filter(Boolean).join(' と ') + (P && R ? `を${s.pastWeight}:${100 - s.pastWeight}で加重` : '') };
}
export function band(dev) {
  if (dev <= -30) return ['非常にお買い得', 'g3']; if (dev <= -15) return ['お買い得', 'g2']; if (dev <= -5) return ['やや割安', 'g1'];
  if (dev < 5) return ['通常価格', 'n']; if (dev < 15) return ['やや割高', 'r1']; if (dev < 30) return ['割高', 'r2']; return ['非常に割高', 'r3'];
}
export function supply(it) {
  const [q, n] = it.q7, [l, ln] = it.qly; if (!n || q == null) return null;
  return { q, prev: it.qp7[0], ly: ln >= 5 ? l : null, ratio: ln >= 5 && l ? q / l : null, wk: it.qp7[1] && it.qp7[0] ? q / it.qp7[0] : null };
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const SPM = { 春: [3, 4, 5], 初夏: [5, 6], 夏: [6, 7, 8], 秋: [9, 10, 11], 冬: [12, 1, 2] };
export function spawnMonths(t) {
  if (!t || /周年|不明|南|沖/.test(t)) return [];
  const p = t.split(/[〜と]/), o = ['春', '初夏', '夏', '秋', '冬']; let r = [];
  if (t.includes('〜') && SPM[p[0]] && SPM[p[1]]) { for (let i = o.indexOf(p[0]), k = 0; k < 5; k++, i = (i + 1) % 5) { r.push(...SPM[o[i]]); if (o[i] === p[1]) break; } }
  else p.forEach(x => r.push(...(SPM[x] || [])));
  return [...new Set(r)];
}

export function evaluate(f, mk, d, s, records = []) {
  const all = f.items.map(r => ({ ...r, it: mk.byKey[r.ref] })).filter(x => x.it), exact = all.filter(x => !x.approx);
  const kind = exact.length ? exact[0].it.kind : null;
  const live = exact.filter(x => x.it.kind === kind && isFresh(x.it, mk)).map(x => x.it);
  const it = live[0] || null, cmp = it && compare(it, s), sup = it && supply(it), se = season(f, d);
  const W = s.w, part = {};
  part.season = W.season * ({ peak: 1, start: .75, end: .65, all: .6, off: .2 })[se.st] * (.6 + .08 * f.taste);
  part.price = cmp ? W.price * clamp(.5 - cmp.dev / 60, 0, 1) : null;
  const span = f.win.length ? Array.from({ length: 12 }, (_, i) => monthState(f, i + 1)).filter(x => x !== 'off').length : 12;
  part.rare = W.rare * clamp((f.rarity - 1) / 5 + (span <= 4 && se.st !== 'off' ? .2 : 0), 0, 1);
  part.supply = sup && sup.ratio != null ? W.supply * clamp(.5 + (sup.ratio - 1), 0, 1) : null;
  const og = it ? it.origins.map(o => o[0]) : [], hit = og.filter(o => f.origins.includes(o));
  part.origin = it ? W.origin * (hit.length ? 1 : .4) : null;
  if (f.custom && !f.win.length) part.season = null;
  const ks = Object.keys(part).filter(k => part[k] != null), max = ks.reduce((a, k) => a + W[k], 0), tot = Object.values(W).reduce((a, b) => a + b, 0);
  const got = ks.reduce((a, k) => a + part[k], 0), cover = max / tot;
  const eaten = records.some(r => r.fish === f.name && r.ate);
  return { f, it, live, all, cmp, sup, se, part, score: max ? Math.round(got / max * 100) : null, cover, full: cover >= .7, eaten, hit, span, spec: exact.length > 0, conf: cover >= .95 && cmp.conf === '中' ? '中' : '低' };
}
export const grade = n => n >= 90 ? '今週の最優先候補' : n >= 80 ? '非常におすすめ' : n >= 70 ? 'おすすめ' : n >= 60 ? '条件次第' : '見送りも検討';

const yen = n => n.toLocaleString() + '円', pct = x => Math.abs(Math.round(x)) + '%';
const jd = s => { const [, m, d] = s.split('-'); return `${+m}/${+d}`; };
// 理由文。k: fact=確認済みの事実 know=一般的な専門知識 guess=推測 fut=見通し
export function reasons(e, mk, d, records = []) {
  const r = [], { f, it, cmp, sup, se } = e, m = d.getMonth() + 1, add = (k, t) => r.push({ k, t });
  if (se.st === 'peak') add('know', `旬の最盛期。${f.note}`);
  else if (se.st === 'start') add('know', `旬に入ったところ。${f.note}`);
  else if (se.st === 'end') add('know', `旬の終盤（目安は${se.endM}月末まで、残り約${se.left}日）。`);
  else if (se.st === 'off') add('know', `一般的な旬の外。次の旬は${se.nextM}月ごろから。`);
  else add('know', `季節差が小さく通年楽しめる。${f.note}`);
  if (it) {
    add('fact', `${jd(it.last.date)}の本場${it.type || ''}${it.kind === 5 ? '（冷凍）' : ''}${it.method}の代表値は${yen(it.last.v)}/kg。`);
    if (cmp && cmp.used > 1) add('fact', `直近${cmp.used}回の取引日の中央値は${yen(cmp.now)}/kg。${cmp.jump ? '最新日はここから大きく外れており、産地やサイズの入れ替わりの可能性がある。' : ''}`);
    if (cmp) add('fact', `${cmp.used > 1 ? '中央値は' : ''}比較基準${yen(cmp.base)}より${pct(cmp.dev)}${cmp.dev < 0 ? '安い' : '高い'}（${band(cmp.dev)[0]}）。`);
    if (cmp && cmp.wild) add('fact', '最近の値動きが大きい品目。産地やサイズの違いが価格差の原因かもしれない。');
    if (sup && sup.ratio != null) {
      const p = (sup.ratio - 1) * 100;
      if (Math.abs(p) >= 10) add('fact', `直近7日の平均取扱量は前年同時期より${pct(p)}${p > 0 ? '多い' : '少ない'}。`);
      if (cmp && cmp.dev <= -10 && p >= 10) add('guess', '入荷増が値下がりの一因と考えられる。');
      if (cmp && cmp.dev >= 10 && p <= -10) add('guess', '入荷減が値上がりの一因と考えられる。');
    }
    if (cmp && cmp.dev >= 10 && (m === 12 && d.getDate() >= 18)) add('guess', '年末の需要増で上がっている可能性がある。年明けに落ち着くかを待つ選択肢もある。');
  } else if (e.spec) add('fact', '直近7日の公式日報に価格の掲載がない（入荷がないとは限らない）。');
  else add('fact', '公式日報に個別の品目がないため市場相場は不明。入荷と価格は店に確認する価値がある。');
  if (se.st === 'peak' && cmp && cmp.dev >= 15 && e.span <= 5) add('guess', '割高だが、旬が短いので少量でも食べる価値がある。');
  if (se.st === 'off' && se.wait <= 2) add('fut', `${se.wait}か月ほど待てば旬に入る見込み。`);
  const best = records.filter(x => x.fish === f.name && x.taste >= 4 && x.origin).sort((a, b) => b.taste - a.taste)[0];
  if (best) add('fact', `あなたは${best.origin}産を${best.taste}点と高く評価している（${best.date}）。`);
  return r;
}
export function rankings(evs, d) {
  const m = d.getMonth() + 1, ok = evs.filter(e => !banned(e.f)), by = f => (a, b) => f(b) - f(a), on = e => e.se.st !== 'off';
  const A = ok.filter(e => e.full && on(e) && e.cmp).sort(by(e => e.score)).slice(0, 10);
  const deals = [], high = [];
  for (const e of ok) for (const it of e.live) {
    const c = it === e.it ? e.cmp : compare(it, e.s); if (!c) continue;
    const lux = e.f.cat === '3' || c.base >= 4000;
    if (c.dev <= -5) deals.push({ e, it, c, lux }); if (c.dev >= 15) high.push({ e, it, c, lux });
  }
  const k = x => Math.max(-60, x.c.dev) - (x.lux ? 8 : 0) + (x.c.conf === '低' ? 25 : 0); // 精度の低いものは下げる
  deals.sort((a, b) => k(a) - k(b)); high.sort((a, b) => b.c.dev - a.c.dev);
  const now = e => (e.se.st === 'peak' ? 3 : e.se.st === 'start' ? 1 : 1.5) + e.f.taste + (e.span <= 4 ? 1.5 : e.span <= 6 ? .7 : 0) + e.f.rarity * .15 + (e.it ? .6 : 0);
  const C = ok.filter(e => on(e) && e.f.taste >= 4 && e.se.st !== 'all').sort(by(now)).slice(0, 10);
  const D = [];
  for (const e of ok) {
    if (!e.it) continue; const w = [], sp = spawnMonths(e.f.spawn), pm = (m + 10) % 12 + 1;
    if (e.cmp && e.cmp.dev >= 30) w.push(`比較基準より${pct(e.cmp.dev)}高い（著しく割高）`); else if (e.cmp && e.cmp.dev >= 15) w.push(`比較基準より${pct(e.cmp.dev)}高い`);
    if (e.se.st === 'off') { w.push(`旬の外（次は${e.se.nextM}月ごろから）`); if (sp.includes(m) || sp.includes(pm)) w.push('産卵期の前後にあたり、身質の低下が懸念される（一般知識）'); }
    if (e.sup && e.sup.ratio != null && e.sup.ratio < .5) w.push(`入荷が前年同時期の${Math.round(e.sup.ratio * 100)}%に減少`);
    if (e.cmp && e.cmp.dev >= 15 && e.se.st !== 'off') w.push('');
    const real = w.filter(Boolean); if (real.length >= 2) D.push({ e, w: real, k: real.length * 20 + (e.cmp ? e.cmp.dev : 0) });
  }
  D.sort((a, b) => b.k - a.k);
  const E1 = ok.filter(e => e.f.rarity >= 3 && e.it).sort(by(e => e.f.rarity * 2 + e.f.taste + (on(e) ? 3 : 0)));
  const E2 = ok.filter(e => e.f.rarity >= 4 && !e.it && ['peak', 'start'].includes(e.se.st)).sort(by(e => e.f.taste * 2 + e.f.rarity + (e.se.st === 'peak' ? 2 : 0)));
  const F = ok.filter(e => e.se.left != null && e.se.left <= 45 && e.f.taste >= 4).sort((a, b) => a.se.left - b.se.left || b.f.taste - a.f.taste);
  const G = ok.filter(e => e.se.st === 'off' && e.se.wait === 1 && e.f.taste >= 4).sort(by(e => e.f.taste * 2 + (e.it ? 1 : 0)));
  return { A, B: deals.slice(0, 10), high: high.slice(0, 10), C, D: D.slice(0, 8), E1: E1.slice(0, 8), E2: E2.slice(0, 12), F, G: G.slice(0, 12), untried: ok.filter(e => !e.eaten && ['peak', 'start'].includes(e.se.st)).sort(by(e => e.f.taste * 2 + (e.it ? 2 : 0) + (e.se.st === 'peak' ? 1 : 0))) };
}

// 名前の正規化と検索（ひらがな・カタカナ・全半角を同一視）
export const norm = s => (s || '').normalize('NFKC').toLowerCase().replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/[\s・（）()]/g, '');
export const matches = (f, q) => { const n = norm(q); return !n || [f.name, f.sci, ...f.alias].some(x => norm(x).includes(n)); };
// 一致の強さ：標準和名 → 別名（ガシラ＝カサゴ など）→ 部分一致
export const hitRank = (f, q) => { const n = norm(q); return norm(f.name) === n ? 0 : f.alias.some(x => norm(x) === n) ? 1 : 2; };
export function findFish(list, name) { const n = norm(name); return list.find(f => norm(f.name) === n) || list.find(f => f.alias.some(a => norm(a) === n)); }
const PREF = '北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知 三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄 ノルウェー ロシア 韓国 中国 台湾 カナダ アメリカ チリ'.split(' ');
// 伝票の産地には港や島の名前も書かれる。登録時は「兵庫県（明石）」の形にそろえる
const PORT = { 明石: '兵庫県', 淡路: '兵庫県', 香住: '兵庫県', 氷見: '富山県', 父島: '東京都', 小笠原: '東京都', 八丈島: '東京都', 泉州: '大阪府', 岸和田: '大阪府', 舞鶴: '京都府', 境港: '鳥取県', 下関: '山口県', 萩: '山口県', 対馬: '長崎県', 五島: '長崎県', 壱岐: '長崎県', 勝浦: '和歌山県', 串本: '和歌山県', 焼津: '静岡県', 下田: '静岡県', 函館: '北海道', 羅臼: '北海道', 根室: '北海道', 大間: '青森県', 気仙沼: '宮城県' };
export const portOf = o => PORT[o] ? `${PORT[o]}（${o}）` : '';
// 明細書の写真（文字認識後）や LINE の文字から登録候補を作る。必ず利用者の確認を経て登録する。
// learned: 過去に利用者が直した「読み取った品名 → 魚介類名」の対応
export const itemLabel = line => norm(line.normalize('NFKC').replace(/[\d.,¥\\円@×x*%|/:\-]+/gi, ' ').replace(/(kg|キロ|グラム|尾|匹|枚|個|本|パック)/gi, ' '));
// 伝票の品名 → 魚介類名と部位（例：カンパチ腹 → カンパチ・腹、ホタテ柱 → ホタテガイ・貝柱）
// 伝票では「ヤナギタコ」「ズワイカニ」のように濁点が付かないことがあるため、照合時だけ濁点の有無をそろえる
const fold = s => norm(s).replace(/赤/g, 'アカ').replace(/白(?!子|身)/g, 'シロ').replace(/黒/g, 'クロ').replace(/青/g, 'アオ').replace(/鯛/g, 'タイ').replace(/石(?=[タダ]イ)/g, 'イシ').replace(/金目/g, 'キンメ').replace(/貝/g, 'カイ').replace(/甘(?=[タダ]イ)/g, 'アマ').replace(/ダコ/g, 'タコ').replace(/ガニ/g, 'カニ').replace(/ガレイ/g, 'カレイ').replace(/ダイ/g, 'タイ').replace(/ガイ/g, 'カイ').replace(/ザメ/g, 'サメ').replace(/ガツオ/g, 'カツオ');
let NC = [null, null];
const nameIndex = list => { if (NC[0] !== list) NC = [list, list.flatMap(f => [f.name, ...f.alias].map((a, i) => [fold(a), f.name, i ? 1 : 0])).filter(x => x[0].length >= 2 && !/^(アカ|シロ|クロ|アオ)$/.test(x[0])).sort((a, b) => b[0].length - a[0].length || a[2] - b[2])]; return NC[1]; };
export function resolveName(s, list, learned = {}) {
  const n = norm(s); if (!n) return { fish: '', part: '' }; if (learned[n]) return { fish: learned[n], part: '' };
  const m = fold(s), h = nameIndex(list).find(x => m.includes(x[0])), rest = h ? m.replace(h[0], '') : n, p = rest.match(/(腹|背|半身|片身|柵|カマ|頭|柱|切身|白子)/);
  return { fish: h ? h[1] : '', part: p ? ({ 柱: '貝柱', 切身: '切り身' })[p[1]] || p[1] : '' };
}
export function parseText(txt, list, today, learned = {}) {
  const t = txt.normalize('NFKC').replace(/(\d)\s*([,.])\s*(?=\d)/g, '$1$2'); let date = today; const out = [];
  const names = nameIndex(list); let po = '';
  const p2 = x => String(x).padStart(2, '0');
  for (const line of t.split(/\n/)) {
    let m, isDate = false;
    if ((m = line.match(/(20\d{2})\s*[\/年.\-]\s*(\d{1,2})\s*[\/月.\-]\s*(\d{1,2})/))) { date = `${m[1]}-${p2(m[2])}-${p2(m[3])}`; isDate = true; }
    else if ((m = line.match(/(?:令和|R)\s*(\d{1,2})\s*[年.\/]\s*(\d{1,2})\s*[月.\/]\s*(\d{1,2})/i))) { date = `${2018 + +m[1]}-${p2(m[2])}-${p2(m[3])}`; isDate = true; }
    else if ((m = line.match(/(?:^|\D)(\d{1,2})\s*[\/月]\s*(\d{1,2})\s*日?/)) && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31) { date = `${today.slice(0, 4)}-${p2(m[1])}-${p2(m[2])}`; if (date > today) date = `${+today.slice(0, 4) - 1}${date.slice(4)}`; isDate = true; }
    const n = norm(line), lb = itemLabel(line), hit = (learned[lb] && [lb, learned[lb]]) || names.find(x => fold(line).includes(x[0]));
    const body = isDate ? line.replace(m[0], ' ') : line, slip = isDate && /[ァ-ヶ一-龠ぁ-ん]{2,}.*\d{3,}/.test(body); // 日付から始まる品目の行。図鑑にない名前でも捨てない
    if (!hit && ((isDate && !slip) || /計|税|釣|預|電話|TEL|〒|登録番号|御中|様/i.test(line))) continue;
    const wm = body.match(/([\d.]+)\s*(kg|キロ|g(?![a-z])|グラム)/i), pm = body.match(/¥\s*([\d,]{2,})|([\d,]{2,})\s*円/);
    let weight = wm ? (/^(k|キ)/i.test(wm[2]) ? +wm[1] * 1000 : +wm[1]) : '', price = pm ? +(pm[1] || pm[2]).replace(/,/g, '') : '', unit = '', sure = false;
    const cnt = body.match(/(\d+(?:\.\d+)?)\s*(尾|匹|枚|個|本|杯|パック)/), qty = cnt ? cnt[1] + cnt[2] : '', bare = !wm && !cnt && body.match(/(\d+(?:\.\d+)?)\s+-\s+\d/); if (bare && +bare[1] < 100) weight = Math.round(+bare[1] * 1000); // 単価が空欄の行
    const nums = ((wm ? body.replace(wm[0], ` ${weight / 1000} `) : body).match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => +x.replace(/,/g, '')).filter(x => x > 0);
    // 「重量 × 単価 ＝ 金額」が成り立つ3つの数字を探す（端数処理と消費税8%を許容）
    search: for (let i = 0; i < nums.length; i++) for (let j = 0; j < nums.length; j++) for (let k = 0; k < nums.length; k++) {
      if (i === j || j === k || i === k || nums[j] < 100 || nums[i] >= 100 || (nums[i] === 1 && nums.length > 3) || nums[k] < 100) continue;
      const v = nums[i] * nums[j]; if (Math.abs(v - nums[k]) <= Math.max(2, v * .004) || Math.abs(v * 1.08 - nums[k]) <= 2) {
        price = nums[k]; unit = nums[j]; if (!cnt || wm) weight = Math.round(nums[i] * 1000); sure = true; break search;
      }
    }
    if (!sure && price === '' && nums.length) { const big = Math.max(...nums); if (big >= 100) price = big; }
    if (!hit && !(sure || pm || slip)) continue;
    const o = /[〃″々]|^\s*["']+\s/.test(line.replace(/^[\d\-\/.\s]+(?=\S)/, '')) ? po : PREF.find(x => line.replace(/\s/g, '').includes(x)) || Object.keys(PORT).find(x => body.trim().startsWith(x)) || ''; po = o;
    const nm = body.replace(o, ' ').replace(/[〃″々"'?？|]/g, ' ').trim().split(/\s*\d/)[0].replace(/[\s\-]/g, '');
    out.push({ name: nm, fish: hit ? hit[1] : '', date, price, weight, qty, unit, origin: o || '', farm: /養殖/.test(n) ? '養殖' : /天然|(^|\s)天(タイ|ダイ|鯛|ブリ|ヒラメ|カンパチ|トラ|フグ|シマアジ|ウナギ)/.test(body.normalize('NFKC')) ? '天然' : '', src: line.trim(), label: lb, sure });
  }
  return out;
}
const CIR = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
export function lineText(items, tail) {
  const b = items.map((o, i) => {
    const w = [o.origin && `${o.origin}産`, o.size && `${o.size}くらい`, o.weight, o.qty].filter(Boolean).join('、'), l = [];
    if (w) l.push(`${w}を希望です。`);
    if (o.price) l.push(`ご予算は${o.price}くらいで考えています。`);
    if (o.form || o.process) l.push(`${[o.form, o.process].filter(Boolean).join('、')}でお願いします。`);
    if (o.memo) l.push(o.memo);
    if (!l.length) l.push('良いものがあれば、産地とサイズ、価格を教えてください。');
    return `${CIR[i] || i + 1 + '.'} ${o.fish}\n${l.join('\n')}`;
  }).join('\n\n');
  const dt = items.map(o => o.date).filter(Boolean).sort()[0], w = dt && new Date(dt + 'T00:00');
  return `お世話になります。\n\n今週は以下の魚介類を考えています。\n\n${b}\n\n${w ? `受取は${w.getMonth() + 1}月${w.getDate()}日（${'日月火水木金土'[w.getDay()]}）を予定しています。\n\n` : ''}${tail}\n\nよろしくお願いします。`;
}
