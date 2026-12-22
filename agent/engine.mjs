// engine.mjs — CrossTab Studio をブラウザなし（Node.js だけ）で動かす。
//   画面用のプログラム（js/*.js）と R のコード（R/*.R.txt）はアプリと同じファイルをそのまま読み込み、
//   画面の部品（DOM）、文字の幅の計測、SVG から PNG への変換だけを Node 用の部品で代わりに用意する。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));

// アプリの一式がある場所：環境変数 CTS_APP、リポジトリの最上位（agent/ の 1 つ上）、agent/ の中または隣の app/ の順に探す
export function appDir() {
  const c = [process.env.CTS_APP, path.join(HERE, '..'), path.join(HERE, 'app'), path.join(HERE, '../app')].filter(Boolean);
  const hit = c.find(d => fs.existsSync(path.join(d, 'js/agent.js')) && fs.existsSync(path.join(d, 'webr/R.wasm')));
  if (!hit) throw new Error('アプリの一式（js/agent.js と webr/R.wasm）が見つかりません。探した場所: ' + c.join(' , '));
  return path.resolve(hit);
}

export async function start({ lang = 'ja' } = {}) {
  const APP = appDir(), G = globalThis, read = f => fs.readFileSync(path.join(APP, f));
  const [{ JSDOM }, resvg, webr] = await Promise.all([import('./lib/jsdom.mjs'), import('./lib/resvg.mjs'), import('./lib/webr.mjs')]);
  const html = read('index.html').toString('utf8').replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<link\b[^>]*>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true }), W = dom.window;
  W.localStorage.setItem('cts-lang', lang);

  // ---- 画面の部品をグローバルに置く（window とグローバルを同じものにする）
  const def = (k, v) => Object.defineProperty(G, k, { value: v, writable: true, configurable: true, enumerable: true });
  def('window', G); def('self', G);
  for (const k of ['document', 'localStorage', 'sessionStorage', 'location', 'navigator', 'DOMParser', 'XMLSerializer', 'Node', 'Element', 'HTMLElement', 'SVGElement', 'NodeList',
    'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'getComputedStyle', 'history', 'screen']) { let v = W[k]; if (k === 'getComputedStyle') v = v.bind(W); def(k, v); }
  for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent']) def(k, W[k].bind(W));
  def('requestAnimationFrame', f => setTimeout(() => f(Date.now()), 0)); def('cancelAnimationFrame', clearTimeout);
  def('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  def('scrollTo', () => {}); def('alert', () => {}); def('confirm', () => true);
  class Obs { observe() {} unobserve() {} disconnect() {} } def('ResizeObserver', Obs); def('IntersectionObserver', Obs);
  for (const m of ['scrollIntoView', 'scrollTo']) if (!W.Element.prototype[m]) W.Element.prototype[m] = () => {};
  def('CTS_NO_SW', true);

  // ---- ファイルの読み込み（アプリの fetch はすべてこの一式の中のファイル）
  def('fetch', async url => {
    const rel = decodeURIComponent(new URL(typeof url === 'string' ? url : url.url, 'http://localhost/').pathname).replace(/^\/+/, ''), p = path.join(APP, rel);
    if (!p.startsWith(APP) || !fs.existsSync(p)) return new Response('not found', { status: 404 });
    return new Response(fs.readFileSync(p), { status: 200 });
  });
  const run = (f, fix) => { let s = read(f).toString('utf8'); if (fix) s = fix(s); vm.runInThisContext(s, { filename: f }); };
  // <script src> を足して読み込む書き方（pdf-lib など）は、その場で読み込む
  const ap = W.Node.prototype.appendChild;
  W.Node.prototype.appendChild = function (el) {
    if (el && el.tagName === 'SCRIPT' && el.getAttribute('src')) { const s = el.getAttribute('src'); setTimeout(() => { try { run(s.replace(/^http:\/\/localhost\//, '')); el.onload && el.onload(); } catch (e) { el.onerror && el.onerror(e); } }, 0); return el; }
    return ap.call(this, el);
  };

  // ---- 文字の幅：アプリに付いている字体（BIZ UDPゴシック、BIZ UD明朝、Tinos）で測る
  run('vendor/fontkit.umd.min.js');
  const fk = {}, FILE = { g: 'BIZUDPGothic-Regular', gb: 'BIZUDPGothic-Bold', m: 'BIZUDMincho-Regular', t: 'Tinos-Regular', tb: 'Tinos-Bold' };
  const font = k => fk[k] || (fk[k] = G.fontkit.create(new Uint8Array(read('fonts/' + FILE[k] + '.ttf'))));
  const cache = new Map();
  function width(s, css) {
    s = String(s); const key = css + '\u0000' + s; if (cache.has(key)) return cache.get(key);
    const size = parseFloat((css.match(/([\d.]+)px/) || [0, 10])[1]), bold = /bold|[6-9]00/.test(css.split('px')[0]), serif = /Mincho|Times|明朝|Tinos/i.test(css);
    const L = serif ? font(bold ? 'tb' : 't') : font(bold ? 'gb' : 'g'), J = serif ? font('m') : L; let w = 0;
    for (const ch of s) { const cp = ch.codePointAt(0), f = cp < 0x3000 && L.hasGlyphForCodePoint(cp) ? L : J; w += (f.hasGlyphForCodePoint(cp) ? f.glyphForCodePoint(cp).advanceWidth / f.unitsPerEm : 1) * size; }
    cache.set(key, w); return w;
  }

  // ---- SVG → PNG（resvg。字体はアプリに付いているもの）
  await resvg.initWasm(fs.readFileSync(path.join(HERE, 'lib/resvg.wasm')));
  const fontBufs = () => Object.values(FILE).map(f => new Uint8Array(read('fonts/' + f + '.ttf')));
  let fb = null;
  function rasterize(svg, w) {
    // 図の字体名（Arial、MS ゴシックなど）は、この環境にないので、付いている字体に読み替える
    svg = svg.replace(/font-family\s*[:=]\s*("[^"]*"|'[^']*'|[^;"]*)/g, m => { const f = /Mincho|Times|明朝/i.test(m) ? 'Tinos, BIZ UDMincho' : 'BIZ UDPGothic'; return /=/.test(m) ? 'font-family="' + f + '"' : 'font-family:' + f; });
    const r = new resvg.Resvg(svg, { fitTo: { mode: 'width', value: w }, font: { fontBuffers: fb || (fb = fontBufs()), loadSystemFonts: false, defaultFontFamily: 'BIZ UDPGothic', sansSerifFamily: 'BIZ UDPGothic', serifFamily: 'Tinos' } });
    const png = r.render().asPng(); r.free(); return png;
  }
  const urls = new Map(); let un = 0;
  URL.createObjectURL = b => { const u = 'blob:cts/' + (++un); urls.set(u, b); return u; }; URL.revokeObjectURL = u => { urls.delete(u); };
  def('Image', class { set src(u) { const b = urls.get(u); b.text().then(t => { this.svg = t; const g = n => parseFloat((t.match(new RegExp('<svg[^>]*\\s' + n + '="([\\d.]+)')) || [0, 0])[1]); this.width = g('width'); this.height = g('height'); this.onload && this.onload(); }).catch(e => this.onerror && this.onerror(e)); } });
  W.HTMLCanvasElement.prototype.getContext = function () { const c = this; return this._ctx || (this._ctx = { font: '10px sans-serif', measureText(s) { return { width: width(s, this.font) }; }, scale() {}, drawImage(img) { c._img = img; } }); };
  W.HTMLCanvasElement.prototype.toBlob = function (cb) { try { cb(new Blob([rasterize(this._img.svg, this.width)], { type: 'image/png' })); } catch (e) { console.error(e); cb(null); } };
  def('FontFace', class { constructor(f) { this.family = f; } async load() { return this; } });
  Object.defineProperty(W.document, 'fonts', { value: { add() {}, ready: Promise.resolve(), load: async () => [], check: () => true }, configurable: true });

  // ---- R（webR の Node 版）
  def('__ctsWebR', async () => ({ ChannelType: webr.ChannelType, WebR: class extends webr.WebR { constructor(o) { super({ ...o, channelType: webr.ChannelType.SharedArrayBuffer, baseUrl: path.join(APP, 'webr') + path.sep }); G.__webR = this; } } }));
  const NEED = "await import(new URL('webr/webr.js', document.baseURI).href)";
  const list = [...read('index.html').toString('utf8').matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);
  for (const f of list) run(f, f !== 'js/bridge.js' ? null : s => { if (!s.includes(NEED)) throw new Error('bridge.js の R の読み込み方が変わりました。engine.mjs を合わせてください。'); return s.replace(NEED, 'await window.__ctsWebR()'); });
  await G.CTS_BOOT.ready;
  await G.CTS.ready();
  return { CTS: G.CTS, App: G.App, version: G.CTS_CHANGES[0].v, close() { try { G.__webR.close(); } catch {} } };
}
