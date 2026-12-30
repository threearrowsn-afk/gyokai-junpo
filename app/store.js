// 個人の記録は端末内（IndexedDB）だけに保存し、外部へ送らない。
const open = () => new Promise((ok, ng) => {
  const r = indexedDB.open('gyokai-shunpo', 1);
  r.onupgradeneeded = () => { for (const s of ['records', 'reports']) r.result.createObjectStore(s, { keyPath: 'id' }); r.result.createObjectStore('photos'); r.result.createObjectStore('kv'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error);
});
let dbp; const db = () => dbp || (dbp = open());
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((ok, ng) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ng(t.error); });
}
export const all = s => tx(s, 'readonly', o => o.getAll());
export const keys = s => tx(s, 'readonly', o => o.getAllKeys());
export const get = (s, k) => tx(s, 'readonly', o => o.get(k));
export const put = (s, v, k) => tx(s, 'readwrite', o => k === undefined ? o.put(v) : o.put(v, k));
export const del = (s, k) => tx(s, 'readwrite', o => o.delete(k));
export async function kv(k, def) { const v = await get('kv', k); return v === undefined ? def : v; }
export const setKv = (k, v) => put('kv', v, k);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export async function backup() {
  const out = { app: 'gyokai-shunpo', version: 1, at: new Date().toISOString(), records: await all('records'), reports: await all('reports'), kv: {}, photos: {} };
  for (const k of await keys('kv')) out.kv[k] = await get('kv', k);
  for (const k of await keys('photos')) out.photos[k] = await get('photos', k);
  return out;
}
// 復元は「足し込み」。同じIDの記録は上書きし、ほかの記録は消さない。
export async function restore(j) {
  if (!j || j.app !== 'gyokai-shunpo' || !Array.isArray(j.records)) throw new Error('このアプリのバックアップファイルではありません');
  for (const r of j.records) await put('records', r);
  for (const r of j.reports || []) await put('reports', r);
  for (const [k, v] of Object.entries(j.photos || {})) await put('photos', v, k);
  const alb = await kv('album', []), seen = new Set(alb.map(p => p.h)); // 写真アルバムも足し込む
  for (const [k, v] of Object.entries(j.kv || {})) await put('kv', k === 'album' ? [...alb, ...v.filter(p => !seen.has(p.h))] : v, k);
  return j.records.length;
}
export const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); };
// 写真に記録された撮影日（Exif）。ないときは空。ファイルの日付は追加した日になることがあるため使わない
export async function shotDate(file) {
  try {
    const v = new DataView(await file.slice(0, 262144).arrayBuffer()); if (v.getUint16(0) !== 0xFFD8) return '';
    for (let o = 2; o + 4 < v.byteLength;) {
      const m = v.getUint16(o), len = v.getUint16(o + 2); if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) return '';
      if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = v.getUint16(t) === 0x4949, g2 = p => v.getUint16(t + p, le), g4 = p => v.getUint32(t + p, le);
        const find = (d, tag) => { for (let i = 0, n = g2(d); i < n; i++) if (g2(d + 2 + i * 12) === tag) return d + 2 + i * 12; return 0; }, at = e => { let s = ''; for (let i = 0, p = g4(e + 8); i < 10; i++) s += String.fromCharCode(v.getUint8(t + p + i)); return s; };
        const d0 = g4(4), sub = find(d0, 0x8769), e = (sub && find(g4(sub + 8), 0x9003)) || find(d0, 0x0132), r = e ? at(e).match(/^((?:19|20)\d\d):(\d\d):(\d\d)$/) : null; return r ? `${r[1]}-${r[2]}-${r[3]}` : '';
      }
      o += 2 + len;
    }
  } catch { } return '';
}
// 写真は長辺1600pxに縮小して保存
export function shrink(file, max = 1600) {
  return new Promise((ok, ng) => {
    const u = URL.createObjectURL(file), i = new Image();
    i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .82)); };
    i.onerror = () => { URL.revokeObjectURL(u); ng(new Error('画像を開けませんでした')); }; i.src = u;
  });
}
const COLS = [['date', '購入日'], ['fish', '魚介類名'], ['shop', '購入店舗'], ['origin', '産地'], ['farm', '天然養殖'], ['frozen', '生鮮冷凍'], ['weight', '重量g'], ['qty', '数量'], ['size', 'サイズ'], ['price', '金額円'], ['taxEx', '税抜'], ['unit', '単価円kg'], ['form', '購入形態'], ['process', '処理方法'], ['ate', '食べた'], ['cook', '調理方法'], ['taste', '味'], ['fat', '脂の乗り'], ['texture', '食感'], ['aroma', '香り'], ['again', 'また食べたい'], ['memo', '感想'], ['wholesale', '同時期卸売円kg'], ['wholesaleDate', '卸売価格の取引日']];
export function toCsv(rs) {
  const q = v => { v = v == null ? '' : v === true ? 'はい' : v === false ? 'いいえ' : String(v); if (/^[=+@]/.test(v)) v = "'" + v; return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return '\ufeff' + [COLS.map(c => c[1]), ...rs.map(r => COLS.map(c => q(r[c[0]])))].map(l => l.join(',')).join('\r\n');
}
export function fromCsv(t) {
  const rows = [[]]; let s = '', q = false; t = t.replace(/^\ufeff/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { s += '"'; i++; } else if (c === '"') q = false; else s += c; }
    else if (c === '"') q = true; else if (c === ',') { rows.at(-1).push(s); s = ''; }
    else if (c === '\n') { rows.at(-1).push(s); s = ''; rows.push([]); } else if (c !== '\r') s += c;
  }
  rows.at(-1).push(s);
  const h = rows.shift().map(x => x.trim()), ix = COLS.map(c => h.indexOf(c[1]));
  if (ix[0] < 0 || ix[1] < 0) throw new Error('1行目に「購入日」「魚介類名」の見出しが必要です');
  const num = new Set(['weight', 'price', 'unit', 'taste', 'fat', 'texture', 'aroma', 'wholesale']), ok = [], bad = [];
  rows.forEach((r, n) => {
    if (r.every(x => !x.trim())) return; const o = {};
    COLS.forEach((c, i) => { if (ix[i] < 0) return; let v = (r[ix[i]] || '').trim(); if (num.has(c[0])) { v = v === '' ? '' : +v.replace(/[,円]/g, ''); if (Number.isNaN(v)) v = ''; } else if (c[0] === 'ate' || c[0] === 'taxEx' || c[0] === 'again') v = /^(はい|true|1|○|yes)$/i.test(v); o[c[0]] = v; });
    const m = (o.date || '').match(/^(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})/);
    if (!m || !o.fish) return bad.push(n + 2);
    o.date = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; ok.push(o);
  });
  return { ok, bad };
}
