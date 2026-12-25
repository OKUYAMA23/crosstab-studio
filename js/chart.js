// chart.js ― R が計算した集計結果から、図（SVG）を画面側で描く。
// 文字・線・目盛り・凡例・配色・大きさを変えても R を呼び直さないので、古いパソコンでも軽い。
// 図の中に題名（キャプション）は入れない。
(function () {
  'use strict';
  var mctx = document.createElement('canvas').getContext('2d'), uid = 0;
  var JA_ALIAS = { 'MS Gothic': 'ＭＳ ゴシック', 'MS PGothic': 'ＭＳ Ｐゴシック', 'MS Mincho': 'ＭＳ 明朝', 'Yu Gothic': '游ゴシック', 'Yu Mincho': '游明朝', 'Meiryo': 'メイリオ', 'BIZ UDGothic': 'BIZ UDゴシック', 'BIZ UDMincho': 'BIZ UD明朝' };
  var KIND_NAMES = { stack100: _k('帯グラフ'), group: _k('集合棒'), stack: _k('積み上げ棒'), heat: _k('色分けの表'), bar: _k('棒グラフ'), line: _k('折れ線グラフ'), pie: _k('円グラフ'), mean: _k('平均と信頼区間'), coef: _k('係数と信頼区間'), box: _k('箱ひげ図'), scatter: _k('散布図'), hist: _k('ヒストグラム'), map: _k('布置図'), cloud: _k('ワードクラウド'), wbar: _k('頻出語の棒グラフ'), net: _k('共起ネットワーク') };
  // 配色。ramp＝濃淡（濃い色→淡い色の段階）、div＝2 方向（低い側→中央→高い側）、cat＝多色、pat＝白黒の模様。hide＝一覧に出さない（古いプロジェクトのため残す）
  //   濃淡と 2 方向は ColorBrewer、viridis 系は matplotlib の知覚的に均等な配色、多色は論文誌でよく使われる配色（ggsci）と Paul Tol・Okabe-Ito の色覚に配慮した配色を元にした
  var PALETTES = {
    std: { name: _k('標準'), tip: _k('はっきり見分けられる落ち着いた色。段階のある回答は青から赤へ並べ、「わからない」「該当しない」などは灰色にする'), group: _k('多色'), smart: true,
      cat: ['#2F6AA8', '#E0873A', '#45A08F', '#C8553D', '#8172B3', '#DDB53C', '#86B8DE', '#8C6D58', '#A9B94F', '#D592B0', '#56677A', '#A3D0C2'] },
    gray: { name: _k('グレー'), group: _k('濃淡'), ramp: ['#1A1A1A', '#525252', '#969696', '#D9D9D9', '#F7F7F7'] },
    blue: { name: _k('青'), group: _k('濃淡'), ramp: ['#08306B', '#2171B5', '#6BAED6', '#C6DBEF', '#F7FBFF'] },
    green: { name: _k('緑'), group: _k('濃淡'), ramp: ['#00441B', '#238B45', '#74C476', '#C7E9C0', '#F7FCF5'] },
    teal: { name: _k('青緑'), group: _k('濃淡'), ramp: ['#014636', '#02818A', '#67A9CF', '#D0D1E6', '#FFF7FB'] },
    purple: { name: _k('紫'), group: _k('濃淡'), ramp: ['#3F007D', '#6A51A3', '#9E9AC8', '#DADAEB', '#FCFBFD'] },
    red: { name: _k('赤'), group: _k('濃淡'), ramp: ['#67000D', '#CB181D', '#FB6A4A', '#FCBBA1', '#FFF5F0'] },
    orange: { name: _k('橙'), group: _k('濃淡'), ramp: ['#7F2704', '#D94801', '#FD8D3C', '#FDD0A2', '#FFF5EB'] },
    brown: { name: _k('茶'), group: _k('濃淡'), ramp: ['#662506', '#CC4C02', '#FE9929', '#FEE391', '#FFFFE5'] },
    viridis: { name: 'viridis', tip: _k('紫から黄へ。明るさが一様に変わり、白黒で印刷しても順序が読める'), group: _k('濃淡'), ramp: ['#440154', '#3B528B', '#21918C', '#5EC962', '#FDE725'], full: true },
    cividis: { name: 'cividis', tip: _k('紺から黄へ。色覚の違いがあっても同じように見える'), group: _k('濃淡'), ramp: ['#00204D', '#414D6B', '#7C7B78', '#BCAF6F', '#FFEA46'], full: true },
    magma: { name: 'magma', tip: _k('濃い紫から淡い黄へ'), group: _k('濃淡'), ramp: ['#2C115F', '#721F81', '#B73779', '#F1605D', '#FEB078', '#FCFDBF'], full: true },
    rdbu: { name: _k('青—赤'), group: _k('2 方向'), div: ['#2166AC', '#67A9CF', '#F7F7F7', '#EF8A62', '#B2182B'] },
    prgn: { name: _k('紫—緑'), group: _k('2 方向'), div: ['#762A83', '#AF8DC3', '#F7F7F7', '#7FBF7B', '#1B7837'] },
    brbg: { name: _k('茶—青緑'), group: _k('2 方向'), div: ['#8C510A', '#D8B365', '#F5F5F5', '#5AB4AC', '#01665E'] },
    puor: { name: _k('橙—紫'), group: _k('2 方向'), div: ['#B35806', '#F1A340', '#F7F7F7', '#998EC3', '#542788'] },
    vivid: { name: _k('あざやか'), tip: _k('はっきりした色で発表のスライドやポスターで目立つ'), group: _k('多色'), cat: ['#E53935', '#1E88E5', '#FDD835', '#43A047', '#8E24AA', '#FB8C00', '#00ACC1', '#D81B60'] },
    pop: { name: _k('ポップ'), tip: _k('明るく軽い色合い'), group: _k('多色'), cat: ['#FF5A5F', '#00B8D4', '#FFC93C', '#7B61FF', '#3DDC97', '#FF8A3D', '#2D7FF9', '#FF6FB5'] },
    rainbow: { name: _k('虹色'), tip: _k('赤から紫へ並ぶ。段階のある回答にも使える'), group: _k('多色'), cat: ['#E53935', '#FB8C00', '#FDD835', '#7CB342', '#00ACC1', '#1E88E5', '#5E35B1', '#D81B60'] },
    cud: { name: 'Okabe-Ito', tip: _k('色覚の違いがあっても見分けやすい 8 色'), group: _k('多色'), cat: ['#0072B2', '#E69F00', '#009E73', '#D55E00', '#56B4E9', '#CC79A7', '#F0E442', '#000000'] },
    muted: { name: 'Paul Tol', tip: _k('落ち着いた色合いで色覚の違いがあっても見分けやすい'), group: _k('多色'), cat: ['#332288', '#88CCEE', '#44AA99', '#117733', '#999933', '#DDCC77', '#CC6677', '#882255'] },
    npg: { name: _k('Nature 風'), tip: _k('Nature 誌の図でよく見る配色'), group: _k('多色'), cat: ['#E64B35', '#4DBBD5', '#00A087', '#3C5488', '#F39B7F', '#8491B4', '#91D1C2', '#7E6148'] },
    aaas: { name: _k('Science 風'), tip: _k('Science 誌の図でよく見る配色'), group: _k('多色'), cat: ['#3B4992', '#EE0000', '#008B45', '#631879', '#008280', '#BB0021', '#5F559B', '#A20056'] },
    nejm: { name: _k('NEJM 風'), tip: _k('NEJM 誌の図でよく見る配色'), group: _k('多色'), cat: ['#BC3C29', '#0072B5', '#E18727', '#20854E', '#7876B1', '#6F99AD', '#FFDC91', '#EE4C97'] },
    lancet: { name: _k('Lancet 風'), tip: _k('Lancet 誌の図でよく見る配色'), group: _k('多色'), cat: ['#00468B', '#ED0000', '#42B540', '#0099B4', '#925E9F', '#FDAF91', '#AD002A', '#ADB6B6'] },
    tableau: { name: 'Tableau', group: _k('多色'), cat: ['#4E79A7', '#F28E2B', '#E15759', '#76B7B2', '#59A14F', '#EDC948', '#B07AA1', '#9C755F'] },
    dark2: { name: _k('濃い色'), group: _k('多色'), cat: ['#1B9E77', '#D95F02', '#7570B3', '#E7298A', '#66A61E', '#E6AB02', '#A6761D', '#666666'] },
    paired: { name: _k('対の色'), group: _k('多色'), cat: ['#A6CEE3', '#1F78B4', '#B2DF8A', '#33A02C', '#FB9A99', '#E31A1C', '#FDBF6F', '#FF7F00'] },
    office: { name: 'Office', group: _k('多色'), hide: true, cat: ['#4472C4', '#ED7D31', '#A5A5A5', '#FFC000', '#5B9BD5', '#70AD47'] },
    set2: { name: _k('淡い色'), group: _k('多色'), cat: ['#66C2A5', '#FC8D62', '#8DA0CB', '#E78AC3', '#A6D854', '#FFD92F', '#E5C494', '#B3B3B3'] },
    mono: { name: _k('白黒の模様'), group: _k('白黒'), pat: ['solid', 'white', 'diag', 'dots', 'back', 'cross', 'horiz', 'gray'] }
  };
  // 標準の配色で、段階のある回答に使う色（上の段階から順に。4・6 段階など真ん中のない回答では中間の色を使わない）
  var ORD = { 1: ['#2F6AA8'], 2: ['#2F6AA8', '#D9704A'], 3: ['#2F6AA8', '#EDE3C4', '#C8553D'], 4: ['#2F6AA8', '#93BEE0', '#F3B988', '#C8553D'], 5: ['#2F6AA8', '#93BEE0', '#EDE3C4', '#F3B07A', '#C8553D'],
    6: ['#2F6AA8', '#74A9D6', '#BBD7EC', '#F7D3AC', '#EE9C62', '#C8553D'], 7: ['#2F6AA8', '#74A9D6', '#BBD7EC', '#EDE3C4', '#F7CB9E', '#EE9C62', '#C8553D'] };
  var OUTSIDE = /わからない|分からない|判断できない|該当しない|当てはまるものはない|回答したくない|答えたくない|回答しない|無回答|覚えていない|don't know|do not know|not sure|unsure|prefer not|rather not|no answer|not applicable|^n\/?a$/i;
  function smartColors(p, labels, isOrd) {
    var out = [], inn = [], sp = [];
    labels.forEach(function (l, i) { (labels.length > 1 && OUTSIDE.test(String(l)) ? sp : inn).push(i); });
    if (!inn.length) { inn = sp; sp = []; }
    var k = inn.length, use = isOrd && k > 1 ? (ORD[k] || inn.map(function (_, i) { return rampAt(ORD[7], i / (k - 1)); })) : p.cat;
    inn.forEach(function (i, j) { out[i] = use[j] || '#BBBBBB'; });
    sp.forEach(function (i, j) { out[i] = ['#B3B3B3', '#D4D4D4', '#8C8C8C'][j % 3]; });
    return out;
  }
  // 図で色を分けている名前が、段階のある回答か
  function serIsOrd(m0, k) {
    if (!m0) return false;
    if (m0.type === 'xtab') return k === 'dotcmp' ? !!m0.rowOrd : !!m0.serOrd;
    if (m0.type === 'items') return !FLIP[k] && !!m0.serOrd && m0.choices.length <= 8;   // 選択肢の違う質問を並べたときは段階として扱わない
    return m0.type === 'freq' && !!PIEISH[k] && !!m0.rowOrd;
  }
  function defaults() {
    return { kind: null, orient: 'h', value: 'pct', w: 560, h: 340, fit: true, fontJa: 'MS Gothic', fontEn: 'Arial',
      fsAxis: 12, fsTick: 12, fsLegend: 12, fsLabel: 11, lwAxis: 1, lwBar: 0.75, lwGrid: 0.5, labels: true, labelDec: 1, showN: true,
      legend: 'right', legFrame: false, legShape: 'square', legTitle: false, tickDir: 'out', tickLen: 4, grid: 'solid', gridColor: '#B3B3B3', frame: 'L',
      transparent: false, palette: 'std', auto: true, colorMode: null, colors: {}, min: null, max: null, step: null, vTitle: null, cTitle: null, barW: 70,
      heatBy: 'row', bar: 'right', barShape: 'smooth', seed: 1, legX: null, legY: null, legBg: null, legNames: {}, labelWhat: 'value', styles: {}, cells: {}, ord: null, sig: false, heads: {}, labelOut: true, byCat: false };
  }
  function fam(st) { var a = JA_ALIAS[st.fontJa]; return "'" + st.fontEn + "', '" + st.fontJa + "'" + (a ? ", '" + a + "'" : '') + ', sans-serif'; }
  function tw(s, size, st, bold) { mctx.font = (bold ? 'bold ' : '') + size + 'px ' + fam(st).replace(/'/g, '"'); return mctx.measureText(s).width; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // 語や文節の切れ目で折り返す（phrase.js）
  function wrap(s, maxW, size, st) { return window.Phrase.wrap(s, maxW, function (t) { return tw(t, size, st); }); }
  function minW(s, size, st) { return window.Phrase.minWidth(s, function (t) { return tw(t, size, st); }); }
  // 軸の題に使う質問文から、答え方の指示（複数回答可、選んでください など）と文末の「。」を除く
  function cleanTitle(s) {
    var t = String(s || '').replace(/\s+/g, ' ').replace(/[（(][^（）()]*\d\s*[：:＝=][^（）()]*\d\s*[：:＝=][^（）()]*[）)]/g, '').replace(/[ 　]*[（(](複数回答可?|複数選択可?|あてはまるものすべて|当てはまるものすべて|任意|必須|単一回答)[）)]/g, '').replace(/([ぁ-んァ-ヶ一-龠、。])\s+(?=[ぁ-んァ-ヶ一-龠])/g, '$1').replace(/[。．]+\s*$/, '').trim();
    return t || String(s || '');
  }
  // 行数を制限し、あふれた分は「…」にする（文字どうしが重ならないようにするため）
  function clampLines(lines, maxN, maxW, size, st) {
    if (lines.length <= maxN) return lines;
    var out = lines.slice(0, Math.max(1, maxN)), last = out[out.length - 1];
    while (last.length > 1 && tw(last + '…', size, st) > maxW) last = last.slice(0, -1);
    out[out.length - 1] = last + '…'; return out;
  }
  function fitText0(s, maxW, size, st) { s = String(s); if (tw(s, size, st) <= maxW) return s; while (s.length > 1 && tw(s + '…', size, st) > maxW) s = s.slice(0, -1); return s + '…'; }
  function hex2rgb(h) { h = h.replace('#', ''); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  function rgb2hex(c) { return '#' + c.map(function (v) { v = Math.round(Math.max(0, Math.min(255, v))); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase(); }
  function lerp(a, b, t) { var x = hex2rgb(a), y = hex2rgb(b); return rgb2hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]); }
  function lum(h) { var c = hex2rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function inkOn(h) { return /^#/.test(h) ? (lum(h) > 0.36 ? '#000000' : '#FFFFFF') : '#000000'; }
  function div3(d, t) { return t < 0.5 ? lerp(d[0], d[1], t * 2) : lerp(d[1], d[2], (t - 0.5) * 2); }
  function rampAt(st, t) { t = Math.max(0, Math.min(1, t)); var k = st.length - 1, i = Math.min(k - 1, Math.floor(t * k)); return lerp(st[i], st[i + 1], t * k - i); }
  // 系列に使う範囲：単色の濃淡は白に近い端を使わない。viridis などは全体を使う
  function rampSeries(p, t) { return rampAt(p.ramp, p.full ? t * 0.92 : 0.05 + t * 0.68); }
  function divSeries(p, t) { var d = p.div.slice(); d[2] = lerp(d[2], '#BDBDBD', 0.6); return rampAt(d, t); }
  // 系列の色（模様のときは 'pat:名前'）。個別に指定した色は、系列の名前にひも付けて保つ
  // 色の決め方：palette＝配色の一覧から選んだ色を順に使う、series＝系列ごとに選んだ色を使う（選んでいない系列は配色の色）
  //   古いプロジェクト（決め方の項目がない）は、色を個別に選んでいれば「系列ごと」とみなす
  function colorMode(st) { return st.colorMode === 'series' || st.colorMode === 'palette' ? st.colorMode : (st.colors && Object.keys(st.colors).length ? 'series' : 'palette'); }
  // 模様。色の書き方：'#RRGGBB'（塗りつぶし）、'pat:名前'（白地に黒の模様。白黒の配色）、'pat:名前|地の色|線の色|大きさ'（色と組み合わせた模様）
  var PATTERNS = { diag: _k('右上がりの斜線'), back: _k('左上がりの斜線'), horiz: _k('横線'), vert: _k('縦線'), cross: _k('格子'), xhatch: _k('斜めの格子'), dots: _k('点'), bigdots: _k('大きな点'), dash: _k('破線'), wave: _k('波線'), check: _k('市松'), brick: _k('れんが') };
  function parsePat(c) { if (!/^pat:/.test(c)) return null; var a = c.slice(4).split('|'); return { k: a[0], g: a[1] || '#FFFFFF', i: a[2] || '#000000', s: +a[3] || 8 }; }
  function solidOf(c) { var q = parsePat(c); if (!q) return c; return q.k === 'solid' ? '#000000' : q.k === 'gray' ? '#9E9E9E' : q.g; }   // 模様の地の色
  // 模様 1 枚分の中身（一辺 s）。PDF にも同じ形で描けるように、線・円・四角だけで作る
  function patBody(k, s, ink) {
    var f = s / 8, sw = ' stroke="' + ink + '" stroke-width="' + Math.round(1.2 * f * 100) / 100 + '"', n = function (v) { return Math.round(v * f * 100) / 100; };
    function L() { var a = arguments, d = ''; for (var i = 0; i < a.length; i += 4) d += 'M' + n(a[i]) + ' ' + n(a[i + 1]) + 'L' + n(a[i + 2]) + ' ' + n(a[i + 3]); return '<path d="' + d + '"' + sw + ' fill="none"/>'; }
    function C(x, y, q) { return '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(q) + '" fill="' + ink + '"/>'; }
    function R(x, y, w, h) { return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" fill="' + ink + '"/>'; }
    return { diag: function () { return L(-1, 9, 9, -1, -1, 1, 1, -1, 7, 9, 9, 7); }, back: function () { return L(-1, -1, 9, 9, 7, -1, 9, 1, -1, 7, 1, 9); }, horiz: function () { return L(0, 2, 8, 2, 0, 6, 8, 6); }, vert: function () { return L(2, 0, 2, 8, 6, 0, 6, 8); },
      cross: function () { return L(0, 4, 8, 4, 4, 0, 4, 8); }, xhatch: function () { return L(-1, 9, 9, -1, -1, -1, 9, 9); }, dots: function () { return C(2, 2, 1.1) + C(6, 6, 1.1); }, bigdots: function () { return C(4, 4, 2.4); },
      dash: function () { return L(0, 2, 4, 2, 4, 6, 8, 6); }, wave: function () { return L(0, 5, 2, 3, 2, 3, 4, 5, 4, 5, 6, 3, 6, 3, 8, 5); }, check: function () { return R(0, 0, 4, 4) + R(4, 4, 4, 4); }, brick: function () { return L(0, 0.6, 8, 0.6, 0, 4.6, 8, 4.6, 2, 0.6, 2, 4.6, 6, 4.6, 6, 8.6); } }[k]();
  }
  // 白黒の配色「白黒の模様」の形（前の版と同じ見た目のまま残す）
  var PAT_MONO = { diag: '<path d="M-1 7L7 -1M3 9L9 3M-1 1L1 -1" stroke="#000" stroke-width="1.2"/>', back: '<path d="M-1 1L7 9M-1 -5L9 5M5 -1L9 3" stroke="#000" stroke-width="1.2"/>',
    cross: '<path d="M0 4H8M4 0V8" stroke="#000" stroke-width="1"/>', horiz: '<path d="M0 2H8M0 6H8" stroke="#000" stroke-width="1.2"/>', dots: '<circle cx="2" cy="2" r="1.1" fill="#000"/><circle cx="6" cy="6" r="1.1" fill="#000"/>' };
  function patInk(g) { return lum(g) > 0.3 ? '#000000' : '#FFFFFF'; }
  // 書式 o（pat・ink・ps）を地の色 g に重ねた色の書き方にする
  function styled(g, o) { if (!o || !o.pat || o.pat === 'none' || !PATTERNS[o.pat]) return g; return 'pat:' + o.pat + '|' + g + '|' + (o.ink || patInk(g)) + '|' + (+o.ps || 8); }
  var SEP = '\u001f';                                                            // 棒 1 本ごとの書式のキー：分類の名前＋SEP＋系列の名前
  // 図の並べ替え（見た目だけ。得点や計算には影響しない）。st.ord = { cats: [名前…], series: […], items: […], choices: […] }
  function permOf(names, ord) {
    if (!ord || !ord.length || !names) return null;
    var used = {}, out = [];
    ord.forEach(function (o) { for (var i = 0; i < names.length; i++) if (!used[i] && names[i] === o) { used[i] = 1; out.push(i); break; } });
    if (!out.length) return null;
    names.forEach(function (_, i) { if (!used[i]) out.push(i); });
    return out.every(function (v, i) { return v === i; }) ? null : out;
  }
  function pick(a, q) { return q.map(function (i) { return a[i]; }); }
  function ordered(m, st) {
    var o = st && st.ord; if (!m || !o) return m;
    var n = Object.assign({}, m, { src: m.src || m }), q;
    function rows(q) { ['count', 'pct', 'resid'].forEach(function (k) { if (n[k]) n[k] = pick(n[k], q); }); }
    function cols(q) { ['count', 'pct', 'resid'].forEach(function (k) { if (n[k]) n[k] = n[k].map(function (r) { return pick(r, q); }); }); }
    if (m.type === 'prof') { if ((q = permOf(m.cats, o.cats))) { n.cats = pick(m.cats, q); ['mean', 'half', 'n', 'catp'].forEach(function (k) { if (n[k]) n[k] = pick(n[k], q); }); } if ((q = permOf(m.series, o.series))) { n.series = pick(m.series, q); ['mean', 'half', 'n'].forEach(function (k) { n[k] = n[k].map(function (r) { return pick(r, q); }); }); } return n; }
    if (m.type === 'items') { if ((q = permOf(m.items, o.items))) { n.items = pick(m.items, q); rows(q); } if ((q = permOf(m.choices, o.choices))) { n.choices = pick(m.choices, q); cols(q); } return n; }
    if (m.type === 'xtab' || m.type === 'multi' || m.type === 'freq') { if (!m.time && (q = permOf(m.cats, o.cats))) { n.cats = pick(m.cats, q); rows(q); if (n.catp) n.catp = pick(n.catp, q); } if ((q = permOf(m.series, o.series))) { n.series = pick(m.series, q); cols(q); } return n; }
    if (m.type === 'box' && (q = permOf(m.cats, o.cats))) { n.cats = pick(m.cats, q); n.box = pick(m.box, q); if (m.pairs) n.pairs = m.pairs.map(function (z) { return { a: q.indexOf(z.a), b: q.indexOf(z.b), p: z.p }; }); return n; }
    if (m.type === 'hist') {
      if ((q = permOf(m.series, o.series))) { n.series = pick(m.series, q); n.counts = m.counts.map(function (r) { return pick(r, q); }); }
      if (m.boxCats && (q = permOf(m.boxCats, o.series || o.cats))) { n.boxCats = pick(m.boxCats, q); n.box = pick(m.box, q); }
      return n;
    }
    return m;
  }
  // いまの図で、分類の軸と系列が、並べ替えのどの名前（cats・series・items・choices）に当たるか。並べ替えられないときは null
  function dimsOf(m, st) {
    var k = kindOf(m, st); if (!m) return {};
    if (m.type === 'items') return FLIP[k] ? { cat: 'choices', ser: 'items' } : { cat: 'items', ser: 'choices' };
    if (m.type === 'freq') return k === 'pareto' ? {} : PIEISH[k] ? { cat: null, ser: m.time ? null : 'cats' } : { cat: m.time ? null : 'cats', ser: (m.series || []).length > 1 ? 'series' : null };
    if (m.type === 'prof') return { cat: 'cats', ser: 'series' };
    if (m.type === 'xtab' || m.type === 'multi') return k === 'scatter' || k === 'flow' ? {} : k === 'dotcmp' && m.type === 'xtab' ? { cat: 'series', ser: 'cats' } : { cat: 'cats', ser: 'series' };
    if (m.type === 'box') return k === 'slope' || k === 'diffhist' ? {} : { cat: 'cats', ser: null };
    if (m.type === 'hist') return BASE[k] === 'box' || k === 'box' ? { cat: 'series', ser: null } : { cat: null, ser: (m.series || []).length > 1 ? 'series' : null };
    return {};
  }
  function dimNames(m, dim) { return m[dim] || []; }
  // 名前の並び labels の色。orig（元の並び）を渡すと、並べ替えても系列の色が変わらない
  function seriesColors(labels, st, orig) {
    var sty = st.styles || {}, base = seriesBase(orig && orig.length === labels.length ? orig : labels, st), used = {};
    return labels.map(function (lab, i) {
      var c = base[i];
      if (orig && orig.length === labels.length) for (var j = 0; j < orig.length; j++) if (!used[j] && orig[j] === lab) { used[j] = 1; c = base[j]; break; }
      var o = sty[lab]; if (!o || !o.pat) return c;
      return o.pat === 'none' ? solidOf(c) : styled(solidOf(c), o);
    });
  }
  function seriesBase(labels, st) {
    var p = PALETTES[st.palette] || PALETTES.gray, n = labels.length, own = colorMode(st) === 'series' && st.colors, sm = p.smart ? smartColors(p, labels, st.serIsOrd) : null;
    return labels.map(function (lab, i) {
      if (own && own[lab]) return own[lab];
      if (sm) return sm[i];
      if (p.cat) return i < p.cat.length ? p.cat[i] : '#BBBBBB';
      if (p.pat) return 'pat:' + p.pat[i % p.pat.length];
      if (p.div) return n === 1 ? p.div[0] : divSeries(p, i / (n - 1));
      return n === 1 ? rampSeries(p, p.full ? 0.3 : 0.4) : rampSeries(p, i / (n - 1));
    });
  }
  function swatches(key, n, seed) { return seriesColors(new Array(n || 4).fill(0).map(function (_, i) { return 's' + i; }), { palette: key, colors: {}, seed: seed || 1 }); }
  // 色分けの表の色（t：0〜1。残差は 0.5 が中央）。小さい値ほど淡く、大きい値ほど濃い
  function heatColor(st, by, t) {
    var p = PALETTES[st.palette] || PALETTES.gray;
    if (by === 'resid') return rampAt((p.div || PALETTES.rdbu.div), t);
    if (p.ramp) { var r = p.ramp.slice().reverse(); return p.full ? rampAt(r, t) : rampAt(r, t * 0.92); }
    if (p.div) return rampAt(p.div.slice(Math.floor(p.div.length / 2)), t);
    if (p.cat) return lerp('#FFFFFF', p.cat[0], t * 0.92);                       // 多色の配色では、その配色の最初の色を濃淡にする
    return lerp('#FFFFFF', '#2B2B2B', t * 0.85);
  }
  function nice(lo, hi, n) {
    if (!(hi > lo)) hi = lo + 1;
    var raw = (hi - lo) / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    var step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
    return { min: Math.floor(lo / step + 1e-9) * step, max: Math.ceil(hi / step - 1e-9) * step, step: step };
  }
  function isNum(v) { return v !== null && v !== undefined && v !== '' && isFinite(+v); }
  function scaleFor(st, lo, hi, fixed) {
    var s = fixed || nice(lo, hi, 5), mn = isNum(st.min) ? +st.min : s.min, mx = isNum(st.max) ? +st.max : s.max;
    if (!(mx > mn)) mx = mn + 1;
    var step = isNum(st.step) && +st.step > 0 ? +st.step : (isNum(st.min) || isNum(st.max) ? nice(mn, mx, 5).step : s.step);
    if ((mx - mn) / step > 50) step = (mx - mn) / 50;
    var ticks = [];
    for (var v = Math.ceil(mn / step - 1e-9) * step; v <= mx + step * 1e-6; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
    return { min: mn, max: mx, step: step, ticks: ticks };
  }
  // 目盛りの数値：1,000 以上は 3 桁ごとにコンマを入れる（小数はそのまま）
  function fmtTick(v) {
    var s = String(Math.round(v * 1000) / 1000), neg = s.charAt(0) === '-', p = (neg ? s.slice(1) : s).split('.');
    if (/e/i.test(s)) return s;
    return (neg ? '-' : '') + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (p[1] ? '.' + p[1] : '');
  }
  function sum(a) { return a.reduce(function (s, v) { return s + (v || 0); }, 0); }
  function maxOf(a) { return a.length ? Math.max.apply(null, a) : 0; }

  // R の結果から図のもとになるデータを取り出す
  function model(res) {
    if (!res || !res.ok) return null;
    var f = res.fig || {};
    if (f.type === 'xtab' && res.xtab) return { type: 'xtab', cats: res.xtab.rows, series: res.xtab.cols, count: res.xtab.count, resid: res.xtab.resid || null, catTitle: res.xtab.rowLabel, seriesTitle: res.xtab.colLabel, prefer: f.prefer, sc: f.sc ? model({ ok: true, fig: f.sc }) : null, rowOrd: !!f.rowOrd, serOrd: !!f.serOrd, paired: !!f.paired, crit: res.xtab.crit };
    if (f.type === 'items' && res.xtab) return { type: 'items', items: res.xtab.rows, choices: res.xtab.cols, count: res.xtab.count, prefer: f.prefer, serOrd: !!f.serOrd, heads: f.heads || null, disp: f.disp || null };
    if (f.type === 'freq') return { type: 'freq', cats: f.cats, series: f.time ? ['回答数'] : f.series, count: f.count, base: f.base, catTitle: f.catTitle, rowOrd: !!f.rowOrd, multi: !!f.multi, time: !!f.time, prefer: f.prefer };
    if (f.type === 'multi') return { type: 'multi', cats: f.cats, series: f.series, count: f.count, pct: f.pct, catTitle: f.catTitle, seriesTitle: f.seriesTitle, catp: f.catp || null, alpha: res.alpha };
    if (f.type === 'prof') return { type: 'prof', cats: f.cats, series: f.series, mean: f.mean, half: f.half, n: f.n, catp: f.pa || null, alpha: res.alpha, range: f.range || null, catTitle: f.catTitle, seriesTitle: f.seriesTitle, valueTitle: f.valueTitle };
    if (f.type === 'box') return { type: 'box', cats: f.cats, box: f.box, catTitle: f.catTitle, valueTitle: f.valueTitle, series: [], prefer: f.prefer, coef: f.coef || null, ref: f.ref, paired: !!f.paired, pairs: f.pairs || null, alpha: res.alpha };
    if (f.type === 'scatter') return { type: 'scatter', x: f.x, y: f.y, xTitle: f.xTitle, yTitle: f.yTitle, series: [], cats: [], fit: f.fit || null, band: f.band || null, xLev: f.xLev || null, yLev: f.yLev || null };
    if (f.type === 'hist') return { type: 'hist', edges: f.edges, counts: f.counts, series: f.series, xTitle: f.xTitle, seriesTitle: f.seriesTitle, intBins: !!f.intBins, box: f.box, boxCats: f.boxCats, catTitle: f.catTitle, cats: [] };
    if (f.type === 'scale') return { type: 'scale', names: f.names, corr: f.corr, eig: f.eig, facs: f.facs || [], load: f.load || null, prefer: f.prefer, series: [], cats: [] };
    if (f.type === 'words') return { type: 'words', words: f.words, n: f.n, base: f.base, net: f.net, prefer: f.prefer || 'wbar', series: [], cats: [] };
    if (f.type === 'map') return { type: 'map', pts: f.pts, series: f.pts.map(function (p) { return p.name; }), xTitle: f.xTitle, yTitle: f.yTitle, cats: [] };
    return null;
  }
  // その解析で選べる図。先頭（または prefer）が既定。順番を変えると既定の図が変わるので、足すときは後ろに足す
  function kinds(m) {
    if (!m) return [];
    var raw = m.box && m.box.length && m.box.every(function (b) { return b.raw && b.raw.length > 1; }), b0;
    if (m.type === 'freq') return m.time ? ['line', 'bar', 'cum'] : m.multi ? ['bar', 'lollipop'] : ['bar', 'pie', 'strip', 'donut', 'lollipop', 'pareto'];   // 複数回答は合計が 100% を超えるので円グラフにしない。日時の推移は折れ線
    if (m.type === 'box' && m.coef) return ['coef', 'coefbar'];          // 回帰係数の図（点と 95% 信頼区間）
    if (m.type === 'box') {                                              // 平均の比較（t 検定・分散分析）は平均と信頼区間
      b0 = m.box && m.box.length && m.box[0].mean !== undefined && m.prefer === 'mean' ? ['mean', 'box'] : ['box'];
      return b0.concat(b0.length > 1 ? ['meanbar'] : [], raw ? ['boxpt', 'violin'] : [], m.paired && raw && m.box[0].raw.length === m.box[1].raw.length ? ['slope', 'diffhist'] : []);
    }
    if (m.type === 'xtab') {
      b0 = ['stack100', 'group', 'stack', 'heat'].concat(m.sc ? ['scatter'] : ['pie'], ['dotcmp', 'panels', 'mosaic'], m.sc ? [] : ['donut']);   // 順序のある回答 × 値の種類が少ない数値（スピアマン）：散布図も選べる
      return b0.concat(m.serOrd && m.series.length > 1 ? ['diverge'] : [], m.rowOrd && m.cats.length > 2 ? ['xline'] : [], m.resid ? ['residbar'] : [], m.paired ? ['flow'] : []);
    }
    if (m.type === 'items') return ['stack100', 'group', 'heat', 'pie', 'dotcmp', 'panels', 'donut'].concat(m.serOrd && m.choices.length > 1 ? ['diverge'] : []);
    if (m.type === 'prof') return ['profdot', 'profline'].concat(m.range && m.cats.length > 2 && m.cats.length <= 12 ? ['radar'] : []);
    if (m.type === 'multi') return ['group', 'dotcmp', 'panels'].concat(m.cats.length > 2 && m.cats.length <= 12 ? ['radar'] : []);
    if (m.type === 'scatter') return ['scatter'].concat(m.band ? ['scatband'] : [], ['bubble']);
    if (m.type === 'hist') return ['hist', 'box'].concat(raw && m.box.length === m.series.length ? ['density', 'boxpt', 'violin', 'ecdf', 'qq'] : []);
    if (m.type === 'scale') return (m.load ? ['loadbar'] : []).concat(['corr'], m.eig && m.eig.length ? ['scree'] : []);
    return { map: ['map'], words: ['wbar', 'cloud', 'net'] }[m.type] || [];
  }
  // 種類どうしの関係：描き方を元の図と共有する種類（BASE）、円のように分類ごとに色を分ける種類（PIEISH）、行と列を入れ替えて描く種類（FLIP）
  var BASE = { strip: 'stack100', donut: 'pie', lollipop: 'bar', pareto: 'bar', cum: 'line', xline: 'line', meanbar: 'mean', coefbar: 'coef', violin: 'box', boxpt: 'box', diffhist: 'hist', scatband: 'scatter', bubble: 'scatter' };
  var PIEISH = { pie: 1, donut: 1, strip: 1 }, FLIP = { group: 1, dotcmp: 1 }, EXK = function (k) { return (window.Chart.EX || {})[k]; };
  function flip(m) { return { type: 'xtab', cats: m.series, series: m.cats, count: m.series.map(function (_, j) { return m.count.map(function (r) { return r[j]; }); }), pctCol: true, catTitle: m.seriesTitle, seriesTitle: m.catTitle }; }
  // その図で色を分けている系列の名前（凡例の並び）。図の種類によって変わる
  function seriesFor(m, st) { m = ordered(m, st); var k = kindOf(m, st); if (m.type === 'items') return FLIP[k] ? m.items : m.choices; if (PIEISH[k] && m.type === 'freq') return m.cats; if (k === 'scatter') return []; if (k === 'dotcmp' && m.type === 'xtab') return m.cats; if (m.type === 'hist' && (k === 'box' || BASE[k] === 'box')) return []; return m.series || []; }
  // 色を選べる系列の名前（色の個別指定のキー）。系列が 1 つの図は、図の中で使う名前（box・mean・pt・回答数）にする
  function colorKeys(m, st) {
    var k = kindOf(m, st); if (k === 'heat' || k === 'cloud' || k === 'net') return [];
    var ser = seriesFor(m, st); if (ser.length) return ser;
    if (k === 'loadbar') return m.facs;
    return { box: ['box'], violin: ['box'], boxpt: ['box'], mean: ['mean'], meanbar: ['mean'], coef: ['mean'], coefbar: ['mean'], scatter: ['pt'], scatband: ['pt'], bubble: ['pt'], slope: ['pt'], scree: ['pt'], diffhist: ['diff'], wbar: ['回答数'] }[k] || [];
  }
  // colorKeys の並びの色（並べ替えても、系列の色は元のまま）
  function colorsFor(m, st) { var keys = colorKeys(m, st), o = colorKeys(m, Object.assign({}, st, { ord: null })); return seriesColors(keys, Object.assign({}, st, { serIsOrd: serIsOrd(m, kindOf(m, st)) }), o); }
  function kindOf(m, st) { var k = kinds(m); return k.indexOf(st.kind) >= 0 ? st.kind : (m.prefer && k.indexOf(m.prefer) >= 0 ? m.prefer : autoKind(m, st, k)); }
  // 種類を選んでいないとき：段階のない選択肢が 9 個以上あると帯の色を見分けられないので、選択肢を縦に並べて点で比べる図にする
  function autoKind(m, st, k) { return st.auto && m.type === 'xtab' && !m.serOrd && m.series.length > 8 && k.indexOf('dotcmp') >= 0 ? 'dotcmp' : k[0]; }

  // 自動の調整：文字の大きさは、図を同じ幅に縮めて貼ったときにそろうよう、図の幅に合わせて決める（自分で決めた図は変えない）
  function render(m, st0, lang) {
    var a = Object.assign(defaults(), st0 || {}); if (!a.auto) return draw(m, a, lang);
    var own = a.fsSet || a.fsTick !== 12 || a.fsAxis !== 12 || a.fsLegend !== 12 || a.fsLabel !== 11, r, k = 1, i;
    function at(q) { return Object.assign({}, a, own ? {} : { fsTick: r5(12 * q), fsAxis: r5(12 * q), fsLegend: r5(12 * q), fsLabel: r5(11 * q) }); }
    function r5(v) { return Math.round(v * 2) / 2; }
    function kOf(w) { return Math.max(0.75, Math.min(1.8, w / 560)); }
    k = own ? 1 : kOf(+a.w || 560); r = draw(m, at(k), lang);
    for (i = 0; !own && i < 2 && kOf(r.w) > k * 1.06; i++) { k = kOf(r.w); r = draw(m, at(k), lang); }
    return r;
  }
  function draw(m, st0, lang) {
    var st = Object.assign(defaults(), st0 || {}); lang = lang || 'ja';
    var W = Math.max(160, +st.w || 560), H = Math.max(120, +st.h || 340), F = fam(st), o = [], defs = [], kind = kindOf(m, st), id = 'c' + (++uid), m0 = m, kx = kind, ext = EXK(kind);
    st.serIsOrd = serIsOrd(m0, kx);
    if (st.auto) { m = Object.assign({}, m); ['catTitle', 'seriesTitle', 'xTitle', 'yTitle', 'valueTitle'].forEach(function (k) { if (m[k]) m[k] = cleanTitle(m[k]); }); }
    m = ordered(m, st); kind = BASE[kind] || kind;                       // kx：選んだ種類、kind：描き方。新しい種類の多くは、元の図の描き方に手を加えて描く
    if (kx === 'pareto') { st.orient = 'v'; st.value = 'pct'; } if (kx === 'strip') { st.orient = 'h'; if (H === 340) H = 170; }
    var L = lang === 'en' ? { pct: 'Percentage (%)', mpct: 'Percentage choosing each option (within each group, %)', count: 'Count', n: 'n = ', row: 'Row %', col: 'Column %', resid: 'Adjusted residual' } : { pct: '割合 (%)', mpct: '選んだ人の割合（グループごと, %）', count: '人数（人）', n: 'n = ', row: '行の割合 (%)', col: '列の割合 (%)', resid: '調整済み標準化残差' };
    var dec = Math.max(0, Math.min(2, isNum(st.labelDec) ? +st.labelDec : 1));
    if (kind === 'scatter' && m.sc) m = m.sc;                          // 帯グラフを既定にした散布図のデータ
    var omitted = 0, outside = 0, valRange = null;                    // valRange：数値の軸の範囲（箱ひげ図の外れ値を範囲で切るのに使う）                                     // outside：軸の範囲の外にあって描かなかった点の数                                                  // 場所が足りずに書かなかった値のラベルの数（作業ウィンドウで知らせる）
    // 積み上げた棒・円グラフは図の中に空きがないので、凡例を「図の中」にしたときは右に出す（棒や文字と重ねない）
    if ((kind === 'stack100' || kind === 'stack' || kind === 'pie' || (ext && ext.out)) && (st.legend === 'inTR' || st.legend === 'inTL')) st.legend = 'right';
    // 複数の設問の単純集計：集合棒は「横軸＝回答、色＝設問」、それ以外は「行＝設問、色＝回答」にする
    if (m.type === 'items') {
      if (FLIP[kind]) m = { type: 'xtab', cats: m.choices, series: m.items, count: m.choices.map(function (_, j) { return m.items.map(function (_, i) { return m.count[i][j]; }); }), pctCol: true, catTitle: lang === 'en' ? 'Response' : '回答', seriesTitle: lang === 'en' ? 'Item' : '設問' };
      else m = { type: 'xtab', cats: m.items, series: m.choices, count: m.count, catTitle: st.auto ? '' : lang === 'en' ? 'Item' : '設問', seriesTitle: lang === 'en' ? 'Response' : '回答' };
    }
    if (kx === 'dotcmp' && m0.type === 'xtab') m = flip(m);
    if (kx === 'strip') m = { type: 'xtab', cats: [''], series: m.cats, count: [m.count.map(function (r) { return r[0]; })], catTitle: '', seriesTitle: m.catTitle };
    if (kx === 'pareto') { var qp0 = m.cats.map(function (_, i) { return i; }).sort(function (a, b) { return m.count[b][0] - m.count[a][0] || a - b; }); m = Object.assign({}, m, { cats: pick(m.cats, qp0), count: pick(m.count, qp0) }); }
    if (kx === 'cum') { var ac0 = 0; m = Object.assign({}, m, { count: m.count.map(function (r) { ac0 += r[0]; return [ac0]; }), base: sum(m.count.map(function (r) { return r[0]; })) }); }
    if (kx === 'diffhist') m = window.Chart.diffModel(m, lang);
    // 頻出語の棒グラフは、複数回答の単純集計と同じ形にして描く
    if (m.type === 'words' && kind === 'wbar') { var nW = Math.min(m.words.length, Math.max(5, +st.topWords || 20)); m = { type: 'freq', cats: m.words.slice(0, nW), series: ['回答数'], count: m.n.slice(0, nW).map(function (v) { return [v]; }), base: m.base, catTitle: lang === 'en' ? 'Word' : '語', multi: true }; kind = 'bar'; }
    if (m.type === 'words' && kind === 'net') m = { type: 'net', nodes: m.net.nodes, edges: m.net.edges, series: [], cats: [] };
    // ヒストグラムの図を箱ひげ図に切り替えたとき
    if (m.type === 'hist' && kind === 'box') m = { type: 'box', cats: m.boxCats, box: m.box, catTitle: m.catTitle, valueTitle: m.xTitle, series: [] };
    // 円グラフ：単純集計は 1 つの円、クロス集計は行（グループ・設問）ごとに円を並べる。色は回答ごと
    if (kind === 'pie') {
      var pies = m.type === 'freq' ? [{ title: '', n: m.base || sum(m.count.map(function (r) { return r[0]; })), v: m.count.map(function (r) { return r[0]; }) }]
        : m.cats.map(function (c, i) { return { title: c, n: sum(m.count[i]), v: m.count[i] }; });
      m = { type: 'pie', pies: pies, series: m.type === 'freq' ? m.cats : m.series, seriesTitle: m.type === 'freq' ? m.catTitle : m.seriesTitle };
    }
    // 並べ替える前の系列の並び（配色の色を、並べ替えても変えないために使う）
    var origS = PIEISH[kx] && m0.type === 'freq' ? m0.cats : kx === 'dotcmp' && m0.type === 'xtab' ? m0.cats : kx === 'diffhist' ? null : m0.type === 'items' ? (FLIP[kind] ? m0.items : m0.choices) : m0.type === 'words' ? null : m0.series;
    // 凡例に出す系列の名前（作業ウィンドウや凡例のダブルクリックで変えた名前）。色は元の名前にひも付けたまま
    var names = st.legNames || {}, dispS = (m.series || []).map(function (s) { return names[s] ? names[s] : st.auto && m0.type === 'items' && FLIP[kind] ? cleanTitle(s) : s; });
    // 値のラベルに書く内容：value＝軸と同じ値、pct＝割合、n＝人数（件数）、both＝割合と人数の両方
    function labelParts(cnt, pc, countAxis) {
      var w = st.labelWhat || 'value', ps = pc.toFixed(dec) + '%', ns = String(cnt);
      if (w === 'value') w = countAxis ? 'n' : 'pct';
      if (w === 'pct') return [ps]; if (w === 'n') return [ns];
      return countAxis ? [ns, '(' + ps + ')'] : [ps, '(' + ns + ')'];
    }
    function labelText(cnt, pc, countAxis) { return labelParts(cnt, pc, countAxis).join(' '); }
    function r1(v) { return Math.round(v * 10) / 10; }
    function T(x, y, s, a) {
      a = a || {};
      o.push('<text x="' + r1(x) + '" y="' + r1(y) + '" font-family="' + F + '" font-size="' + (a.size || st.fsTick) + '"' + (a.bold ? ' font-weight="bold"' : '') +
        ' text-anchor="' + (a.anchor || 'start') + '" fill="' + (a.fill || '#000000') + '"' + (a.halo ? ' stroke="#FFFFFF" stroke-width="' + (a.halo === true ? 3 : a.halo) + '" paint-order="stroke" stroke-linejoin="round"' : '') +
        (a.rot ? ' transform="rotate(' + a.rot + ' ' + r1(x) + ' ' + r1(y) + ')"' : '') + (a.el ? ' data-el="' + a.el + '"' : '') + (a.full ? ' data-full="' + esc(a.full) + '"' : '') + (a.tip ? ' data-tip="' + esc(a.tip) + '"' : '') + (a.at || '') + '>' + esc(s) + '</text>');
    }
    var lhA = st.fsAxis * 1.25;
    // 軸の名前は「…」で省略せず、幅に合わせて折り返す（最大 5 行）
    function aLines(text, width) { return text ? clampLines(wrap(text, Math.max(60, width), st.fsAxis, st), 5, Math.max(60, width), st.fsAxis, st) : []; }
    function aRes(lines) { return lines.length ? lines.length * lhA + st.fsAxis * 0.35 : 0; }
    function drawBottomTitle(lines, cx, el, full) { var yT = H - bottom - aRes(lines); lines.forEach(function (l, k) { T(cx, yT + st.fsAxis * 0.95 + k * lhA, l, { size: st.fsAxis, anchor: 'middle', el: el, full: full }); }); }
    function drawTopTitle(lines, cx, yT, el, full) { lines.forEach(function (l, k) { T(cx, yT + st.fsAxis * 0.95 + k * lhA, l, { size: st.fsAxis, anchor: 'middle', el: el, full: full }); }); }
    function drawSideTitle(lines, cy, el, full) { lines.forEach(function (l, k) { T(left + st.fsAxis * 0.9 + k * lhA, cy, l, { size: st.fsAxis, anchor: 'middle', rot: -90, el: el, full: full }); }); }
    function TL(x, y, lines, a) { var lh = (a.size || st.fsTick) * 1.25; lines.forEach(function (l, i) { T(x, y + i * lh, l, a); }); }
    function line(x1, y1, x2, y2, w, color, dash) { if (w > 0) o.push('<line x1="' + r1(x1) + '" y1="' + r1(y1) + '" x2="' + r1(x2) + '" y2="' + r1(y2) + '" stroke="' + (color || '#000000') + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'); }
    function fillOf(c) {                                                          // 模様は <defs> に登録して参照する
      if (!/^pat:/.test(c)) return c;
      var q = parsePat(c), k = q.k;
      if (k === 'solid') return '#000000'; if (k === 'white') return '#FFFFFF'; if (k === 'gray') return '#9E9E9E';
      if (!PATTERNS[k]) return q.g;
      var pid = id + k + (c.indexOf('|') > 0 ? (q.g + q.i + q.s).replace(/[^0-9A-Za-z]/g, '') : '');
      if (!defs.some(function (d) { return d.indexOf('id="' + pid + '"') >= 0; }))
        defs.push('<pattern id="' + pid + '" width="' + q.s + '" height="' + q.s + '" patternUnits="userSpaceOnUse"><rect width="' + q.s + '" height="' + q.s + '" fill="' + q.g + '"/>' + (c.indexOf('|') < 0 && PAT_MONO[k] || patBody(k, q.s, q.i)) + '</pattern>');
      return 'url(#' + pid + ')';
    }
    // 系列 sk（と分類 ck）の書式：棒 1 本ごとの指定 → 系列の指定 → 配色 の順に使う。at は、図の上で選ぶための印
    // 「項目ごとに色を変える」：系列が 1 つの図（箱ひげ図、1 つの設問の棒など）で、分類の並び順に配色の色を使う
    var CC = null; if (st.byCat) { var dc0 = dimsOf(m, st); if (dc0.cat && !dc0.ser) { var nm0 = dimNames(m, dc0.cat), col0 = seriesColors(nm0, Object.assign({}, st, { colorMode: 'palette', colors: null, styles: {} })); CC = {}; nm0.forEach(function (n, i) { CC[n] = col0[i]; }); } }
    function PS(sk, ck, base) {
      if (CC && ck !== null && ck !== undefined && CC[ck]) base = CC[ck];
      var a = (st.styles || {})[sk] || {}, b = ck !== null && ck !== undefined && (st.cells || {})[ck + SEP + sk] || {}, f = base;
      if (b.c || b.pat) f = styled(b.c || solidOf(base), b.pat ? b : (a.pat ? a : null));
      function g(k) { return b[k] !== undefined && b[k] !== null ? b[k] : a[k]; }
      return { fill: f, bc: g('bc'), bw: g('bw'), lw: g('lw'), dash: g('dash'), mk: g('mk'), ms: g('ms'), op: g('op'), at: ' data-sk="' + esc(sk) + '"' + (ck !== null && ck !== undefined ? ' data-ck="' + esc(ck) + '"' : '') };
    }
    var EDGE = (PALETTES[st.palette] || {}).smart && st.auto && (kind === 'stack100' || kind === 'stack' || kind === 'pie' || kind === 'group' || kind === 'bar' || kind === 'hist' || kx === 'diverge' || kx === 'mosaic' || kx === 'panels') ? '#FFFFFF' : '#000000';   // 標準の配色では、棒の区切りを白い細線にする
    function edge(q, dw, dc) { var w = q && isNum(q.bw) ? +q.bw : dw; return w > 0 ? ' stroke="' + (q && q.bc || dc || EDGE) + '" stroke-width="' + w + '"' : ''; }
    // 点の形。r は円の半径
    function mark(shape, x, y, r, attr) {
      if (shape === 'none') return;
      if (shape === 'square') o.push('<rect x="' + r1(x - r * 0.9) + '" y="' + r1(y - r * 0.9) + '" width="' + r1(r * 1.8) + '" height="' + r1(r * 1.8) + '"' + attr + '/>');
      else if (shape === 'tri') o.push('<path d="M' + r1(x) + ' ' + r1(y - r * 1.2) + 'L' + r1(x + r * 1.1) + ' ' + r1(y + r * 0.85) + 'L' + r1(x - r * 1.1) + ' ' + r1(y + r * 0.85) + 'Z"' + attr + '/>');
      else if (shape === 'diamond') o.push('<path d="M' + r1(x) + ' ' + r1(y - r * 1.25) + 'L' + r1(x + r * 1.25) + ' ' + r1(y) + 'L' + r1(x) + ' ' + r1(y + r * 1.25) + 'L' + r1(x - r * 1.25) + ' ' + r1(y) + 'Z"' + attr + '/>');
      else o.push('<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '"' + attr + '/>');
    }
    var DASH = { dash: '6 4', dot: '1.5 3', dashdot: '7 3 1.5 3' };
    function rect(x, y, w, h, fill, tip, extra, q) { o.push('<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(Math.max(0, w)) + '" height="' + r1(Math.max(0, h)) + '" fill="' + fillOf(fill) + '"' + edge(q, st.lwBar) + (tip ? ' data-tip="' + esc(tip) + '"' : '') + (extra || '') + '/>'); }
    var gridDash = st.grid === 'dash' ? '4 3' : st.grid === 'dot' ? '1 3' : null, gridOn = st.grid && st.grid !== 'none';
    function tick(x, y, horizAxis) {                                              // 軸の上の目盛り。horizAxis：横軸の目盛りか
      if (st.tickDir === 'none' || !(st.lwAxis > 0)) return;
      var len = (+st.tickLen || 4) * (st.tickDir === 'in' ? -1 : 1);
      if (horizAxis) line(x, y, x, y + len, st.lwAxis); else line(x - len, y, x, y, st.lwAxis);
    }
    var tickPad = (st.tickDir === 'out' ? (+st.tickLen || 4) : 0) + 3;

    // 縦の棒で分類の名前が語の途中で切れるか 4 行以上になるとき、棒が込み合うときは横向きの棒にする（向きを自分で選んだ図は変えない）
    if (st.auto && !st.orientSet && st.orient === 'v' && !ext && kx !== 'pareto' && ['stack100', 'stack', 'group', 'bar', 'mean', 'box', 'coef'].indexOf(kind) >= 0 && m.cats && m.cats.length > 1 && !m.time) {
      var nv = m.cats.length, sv = Math.max(1, (m.series || []).length), gv = kind === 'group' || kind === 'bar' ? sv : 1, avV = (W - 70 - (sv > 1 && st.legend === 'right' ? Math.min(W * 0.32, maxOf(m.series.map(function (z) { return tw(z, st.fsLegend, st); }))) + 40 : 0)) / nv;
      var stV = maxOf(m.cats.map(function (c) { return minW(c, st.fsTick, st); })), lnV = maxOf(m.cats.map(function (c) { return wrap(c, Math.max(avV - 6, stV), st.fsTick, st).length; }));
      if (stV > avV - 4 || lnV > 3 || (gv > 1 && avV * 0.7 / gv < 9)) st.orient = 'h';
    }
    // 選択肢が多いときは、文字や棒が重ならない大きさまで広げる（「自動で広げる」がオンのとき）
    if (st.fit !== false && !(st.auto && m.time) && m.cats && m.cats.length && kind !== 'scatter' && (kind !== 'line' || kx === 'line') && (!ext || ext.rows)) {
      var nC = m.cats.length, nS = Math.max(1, (m.series || []).length), lhF = st.fsTick * 1.25, extraN = (st.showN && m.type === 'xtab' && kind !== 'heat') ? 1 : 0;
      var grp = (kind === 'group' || kind === 'bar' || (ext && ext.grp)) ? nS : 1, bw = Math.max(10, Math.min(100, +st.barW || 70)) / 100;
      var chrome = 22 + (st.fsTick + 8) + st.fsAxis * 1.5 + ((st.legend === 'top' || st.legend === 'bottom') && nS > 1 ? st.fsLegend * 1.25 + 12 : 0);
      if (kind === 'heat') {
        var cwH = Math.min(W * 0.28, maxOf(m.cats.map(function (c) { return tw(c, st.fsTick, st); })) + 2);
        var rowMin = maxOf(m.cats.map(function (c) { return wrap(c, cwH, st.fsTick, st).length * lhF + 6; }).concat([st.labels ? st.fsLabel * 2.6 + 6 : 18]));
        H = Math.max(H, Math.ceil(chrome + 3 * lhF + nC * rowMin + (st.bar === 'bottom' ? 44 : 0)));
      } else if (st.orient !== 'v' || ext) {
        var cwB = Math.min(W * 0.30, maxOf(m.cats.map(function (c) { return tw(c, st.fsTick, st); })) + 2);
        var labMax = maxOf(m.cats.map(function (c) { return (wrap(c, cwB, st.fsTick, st).length + extraN) * lhF + 8; }));
        var nHd = kx === 'strip' || kind === 'box' || kind === 'mean' ? 0 : m.cats.filter(function (c) { return (Object.keys(st.heads || {}).length ? st.heads : (m0.heads || {}))[c]; }).length;
        H = Math.max(H, Math.ceil(chrome + nHd * (st.fsTick * 1.25 + 13) + nC * Math.max(labMax, (grp * (st.labels ? st.fsLabel + 3 : 8)) / bw, 22)));
      } else {
        var perBar = st.labels ? Math.max(st.fsLabel + 4, grp > 1 ? 14 : 30) : 8;
        var phr = st.auto ? Math.min(150, maxOf(m.cats.map(function (c) { return minW(c, st.fsTick, st); })) + 8) : 34;
        W = Math.max(W, Math.ceil(70 + (nS > 1 && st.legend === 'right' ? W * 0.25 : 0) + nC * Math.max(grp * perBar / bw, 34, phr)));
        // 積み上げた棒で、区切りが狭くて棒の右へ引き出す数値があるときは、その場所の分だけ広げる（元の幅の 1.7 倍まで）
        if ((kind === 'stack100' || kind === 'stack') && st.labels && st.labelOut !== false) {
          var rtW = m.count.map(function (r) { return sum(r); }), mxT = kind === 'stack' ? maxOf(rtW) : 0, wmW = 0, nar = false;
          m.count.forEach(function (r, i) { r.forEach(function (v) { if (!v) return; wmW = Math.max(wmW, tw(labelText(v, rtW[i] ? v / rtW[i] * 100 : 0, kind === 'stack'), st.fsLabel, st)); if (v / (mxT || rtW[i]) * H * 0.68 <= st.fsLabel + 3) nar = true; }); });
          if (nar) W = Math.max(W, Math.min(W * 1.7, Math.ceil(76 + (nS > 1 && st.legend === 'right' ? 30 + st.fsLegend + Math.min(W * 0.32, maxOf((m.series || []).map(function (z) { return tw(z, st.fsLegend, st); }))) : 0) + nC * (2 * wmW + 25))));
        }
      }
    }
    var top = 12, bottom = 10, left = 10, right = 14;
    // 有意差の印（st.sig）：2 群の間のかっこ（平均・箱ひげ）か、分類の名前に付ける *（項目ごとの検定）。基準の説明を図の下に書く
    var sigP = st.sig && m.pairs && (kind === 'mean' || kind === 'box') && !m.coef ? m.pairs.filter(function (z) { return isNum(z.p) && z.p < (m.alpha || 0.05); }) : [], sigC = !!(st.sig && m.catp), sigL = st.sig && (m.pairs && (kind === 'mean' || kind === 'box') || m.catp), sigA = m.alpha || 0.05, lhS = st.fsLabel + 9;
    sigP = sigP.slice().sort(function (a, b) { return Math.abs(a.b - a.a) - Math.abs(b.b - b.a) || Math.min(a.a, a.b) - Math.min(b.a, b.b); }); var sigLv = 0;
    sigP.forEach(function (z) { var a = Math.min(z.a, z.b), b = Math.max(z.a, z.b), k = 0; while (sigP.some(function (y) { return y !== z && y.lv === k && Math.min(y.a, y.b) < b && Math.max(y.a, y.b) > a; })) k++; z.lv = k; sigLv = Math.max(sigLv, k + 1); });
    function stars(p) { return !isNum(p) || p >= sigA ? '' : p < 0.001 ? '***' : p < 0.01 ? '**' : '*'; }
    if (sigL) { var sT = (sigA > 0.01 ? '* p < ' + sigA + ', ' : '') + '** p < 0.01, *** p < 0.001'; bottom += st.fsLabel + 6; }
    if (sigP.length) { if (st.orient !== 'v') right += sigLv * (st.fsLabel + 12) + 4; else top += sigLv * lhS + 2; }
    if (ext && ext.size && st.fit !== false) H = Math.max(H, ext.size(envOf(true)) || 0);
    if (!st.transparent) o.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#FFFFFF"/>');
    if (sigL) T(left, H - bottom + st.fsLabel + 5, sT, { size: st.fsLabel });

    // ---- 凡例の大きさを先に決める
    var colors = seriesColors(m.series || [], st, origS), lg = null, sw = st.fsLegend, gap = 6, lhL = st.fsLegend * 1.25;
    var swW = st.legShape === 'wide' ? sw * 1.8 : sw, legFill = st.legBg && st.legBg !== 'none' ? st.legBg : null, legInk = legFill ? inkOn(legFill) : '#000000', padL = st.legFrame || legFill ? 7 : 0;
    function layoutLegend() {
      lg = null;
    if ((m.series || []).length > 1 && kind !== 'heat' && !(ext && ext.noLegend) && st.legend !== 'none') {
        var ttl = st.legTitle && m.seriesTitle ? m.seriesTitle : '';
        if (st.legend === 'top' || st.legend === 'bottom') {
          var rows = [[]], x = 0, avail = W - 30 - padL * 2;
          dispS.forEach(function (s, i) {
            var lines = wrap(s, avail - swW - gap, st.fsLegend, st), iw = swW + gap + maxOf(lines.map(function (l) { return tw(l, st.fsLegend, st); })) + 16;
            if (x + iw > avail && rows[rows.length - 1].length) { rows.push([]); x = 0; }
            rows[rows.length - 1].push({ i: i, w: iw, lines: lines }); x += iw;
          });
          var tl = ttl ? wrap(ttl, avail, st.fsLegend, st) : [];
          lg = { flow: true, rows: rows, title: tl, w: Math.min(avail, maxOf(rows.map(function (r) { return sum(r.map(function (it) { return it.w; })); }))) + padL * 2,
            h: rows.reduce(function (s, r) { return s + maxOf(r.map(function (it) { return it.lines.length; })) * lhL + 4; }, 0) + tl.length * lhL + padL * 2 };
          if (st.legend === 'top') { lg.y = top; top += lg.h + 8; } else { bottom += lg.h + 4; lg.y = H - bottom + 6; }
          lg.x = (W - lg.w) / 2;
        } else {
          var maxw = Math.min(W * (st.legend === 'right' ? 0.32 : 0.42), maxOf(dispS.map(function (s) { return tw(s, st.fsLegend, st); })) + 2);
          var items = dispS.map(function (s) { return wrap(s, maxw, st.fsLegend, st); }), tl2 = ttl ? wrap(ttl, maxw + swW + gap, st.fsLegend, st) : [];
          lg = { flow: false, items: items, title: tl2, w: Math.max(swW + gap + maxOf(items.map(function (ls) { return maxOf(ls.map(function (l) { return tw(l, st.fsLegend, st); })); })), maxOf(tl2.map(function (l) { return tw(l, st.fsLegend, st, true); }))) + padL * 2,
            h: items.reduce(function (s, ls) { return s + Math.max(ls.length * lhL, sw) + 6; }, 0) - 6 + tl2.length * lhL + (tl2.length ? 3 : 0) + padL * 2 };
          if (st.legend === 'right') { right += lg.w + 14; lg.x = W - right + 14; lg.y = top + 2; }
        }
      }
    }
    layoutLegend();
    // 凡例を図の中に置くと棒や数値に重なるときは、右に出す（割合の軸を 100% より先へ伸ばさない）
    if (lg && !lg.flow && (st.legend === 'inTR' || st.legend === 'inTL') && (kind === 'group' || kind === 'bar')) {
      var hzL = st.orient !== 'v', lenL = hzL ? W - left - right - Math.min(W * 0.30, maxOf(m.cats.map(function (c) { return tw(c, st.fsTick, st); }))) - 34 : H - top - bottom - (st.fsTick * 2.5 + 10) - st.fsAxis * 1.5;
      var pctMode = st.value !== 'count', rtL = m.count.map(function (r) { return sum(r); }), hiL = 0;
      m.count.forEach(function (r, i) { r.forEach(function (c, j) { hiL = Math.max(hiL, !pctMode ? c : m.type === 'multi' ? m.pct[i][j] * 100 : m.type === 'freq' ? (m.base ? c / m.base * 100 : 0) : (rtL[i] ? c / rtL[i] * 100 : 0)); }); });
      var needL = (hzL ? lg.w : lg.h) + 16 + (st.labels ? 40 : 0), facL = lenL - needL > 60 ? lenL / (lenL - needL) : 99;
      if (facL > 1.45 || (pctMode && hiL <= 100 && hiL * facL > 100)) { st.legend = 'right'; layoutLegend(); }
    }
    function swatch(x, y, c, i) {
      var q = PS(m.series[i], null, c), ex = ' data-el="legend:' + i + '"' + q.at;
      if ((kind === 'line' || (ext && window.Chart.LINEK[kx])) && (q.dash || q.mk || q.lw)) {                          // 折れ線で線や点の形を変えたときは、凡例にも線と点を描く
        var lc = solidOf(q.fill); line(x, y + sw / 2, x + swW, y + sw / 2, Math.min(4, +q.lw || 1.5), lc, DASH[q.dash]);
        mark(q.mk, x + swW / 2, y + sw / 2, sw * 0.28, ' fill="' + lc + '"' + ex); o.push('<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(swW) + '" height="' + r1(sw) + '" fill="#FFFFFF" fill-opacity="0"' + ex + '/>'); return;
      }
      if (window.Chart.MARKK[kx] && (kx === 'dotcmp' || kx === 'qq' || q.mk)) {      // 点で描く図は、凡例も同じ形の点にする（丸と四角で系列を分けたときに見分けられるように）
        mark(q.mk || (kx === 'map' && i ? 'tri' : 'circle'), x + swW / 2, y + sw / 2, sw * 0.42, ' fill="' + fillOf(solidOf(q.fill)) + '"' + edge(q, Math.min(1, st.lwBar)) + ex);
        o.push('<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(swW) + '" height="' + r1(sw) + '" fill="#FFFFFF" fill-opacity="0"' + ex + '/>'); return;
      }
      if (st.legShape === 'circle') o.push('<circle cx="' + r1(x + sw / 2) + '" cy="' + r1(y + sw / 2) + '" r="' + r1(sw / 2) + '" fill="' + fillOf(c) + '"' + edge(q, st.lwBar) + ex + '/>');
      else if (st.legShape === 'wide') rect(x, y + sw * 0.2, swW, sw * 0.6, c, null, ex, q);
      else rect(x, y, sw, sw, c, null, ex, q);
    }
    function drawLegend(plot) {
      if (!lg) return;
      if (st.legend === 'inTR') { lg.x = plot.x1 - lg.w - 8; lg.y = plot.y0 + 8; } else if (st.legend === 'inTL') { lg.x = plot.x0 + 8; lg.y = plot.y0 + 8; }
      else if (st.legend === 'free') { lg.x = Math.max(0, Math.min(W - lg.w, isNum(st.legX) ? +st.legX : W - lg.w - 12)); lg.y = Math.max(0, Math.min(H - lg.h, isNum(st.legY) ? +st.legY : top + 4)); }
      var inside = st.legend === 'inTR' || st.legend === 'inTL' || st.legend === 'free';
      o.push('<g data-legend="1" data-box="' + [r1(lg.x), r1(lg.y), r1(lg.w), r1(lg.h)].join(',') + _t('" data-tip="系列の名前を上下にドラッグすると順番を、凡例の外までドラッグすると凡例の場所を変えられます。クリックで系列を選び、名前はダブルクリックで変えられます。">'));
      o.push('<rect x="' + r1(lg.x - 4) + '" y="' + r1(lg.y - 4) + '" width="' + r1(lg.w + 8) + '" height="' + r1(lg.h + 8) + '" fill="#FFFFFF" fill-opacity="0"/>');   // つかむための透明な面
      // 背景：自動（図の中に置くときだけ白を薄く敷く）・塗りなし・指定の色
      var bgFill = legFill || (st.legBg === 'none' || !inside ? null : '#FFFFFF'), padded = !!(st.legFrame || legFill), ex4 = padded ? 0 : 4;
      if (st.legFrame || bgFill) o.push('<rect x="' + r1(lg.x - ex4) + '" y="' + r1(lg.y - ex4) + '" width="' + r1(lg.w + ex4 * 2) + '" height="' + r1(lg.h + ex4 * 2) + '" fill="' + (bgFill || 'none') + '"' + (bgFill && !legFill ? ' fill-opacity="0.9"' : '') + (st.legFrame ? ' stroke="#000000" stroke-width="' + Math.max(0.5, st.lwAxis) + '"' : '') + '/>');
      var x = lg.x + padL, y = lg.y + padL;
      lg.title.forEach(function (l) { T(lg.flow ? lg.x + lg.w / 2 : x, y + st.fsLegend * 0.86, l, { size: st.fsLegend, bold: true, anchor: lg.flow ? 'middle' : 'start', fill: legInk }); y += lhL; });
      if (lg.title.length && !lg.flow) y += 3;
      if (lg.flow) lg.rows.forEach(function (row) {
        var tot = sum(row.map(function (it) { return it.w; })), xx = lg.x + (lg.w - tot) / 2 + 8, rh = maxOf(row.map(function (it) { return it.lines.length; })) * lhL + 4;
        row.forEach(function (it) { swatch(xx, y + 1, colors[it.i], it.i); TL(xx + swW + gap, y + 1 + sw * 0.86, it.lines, { size: st.fsLegend, el: 'legname:' + it.i, at: ' data-sk="' + esc(m.series[it.i]) + '"', fill: legInk }); xx += it.w; });
        y += rh;
      });
      else lg.items.forEach(function (ls, i) { swatch(x, y, colors[i], i); TL(x + swW + gap, y + sw * 0.86, ls, { size: st.fsLegend, el: 'legname:' + i, at: ' data-sk="' + esc(m.series[i]) + '"', fill: legInk }); y += Math.max(ls.length * lhL, sw) + 6; });
      o.push('</g>');
    }
    var cTitle, vTitle, plot;
    // 分類の見出し：heads は「この分類の上に置く見出し」。設定（st.heads）が空のときは、解析が付けた見出し（m.heads）を使う
    function headsOf(m, on) {
      var own = st.heads || {}, src = Object.keys(own).length ? own : (m0.heads || {}), t = [], off = [], n = 0, use = on && m.cats.some(function (c) { return src[c]; });
      m.cats.forEach(function (c, i) { t[i] = use && src[c] ? String(src[c]) : ''; if (t[i]) n++; off[i] = n; });
      return { t: t, off: off, n: n, name: function (c) { var i = m.cats.indexOf(c), s = use && m0.disp && m0.disp[c] ? m0.disp[c] : String(c); return sigC && i >= 0 && m.catp && stars(m.catp[i]) ? s + ' ' + stars(m.catp[i]) : s; } };
    }
    if (ext) ext.draw(envOf()); else if (kind === 'heat') drawHeat(); else if (kind === 'scatter') drawScatter(); else if (kind === 'pie') drawPie(); else if (kind === 'hist') drawHist(); else if (kind === 'map') drawMap(); else if (kind === 'cloud') drawCloud(); else if (kind === 'net') drawNet(); else drawAxes();
    drawLegend(plot);
    return { svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' + (defs.length ? '<defs>' + defs.join('') + '</defs>' : '') + o.join('') + '</svg>', w: W, h: H, kind: BASE[kx] || ext ? kx : kind, omitted: omitted, outside: outside, orient: st.orient };

    // 新しい図（chart2.js）に渡す道具
    function envOf(sizing) {
      return { m: m, st: st, L: L, en: lang === 'en', W: W, H: H, top: top, bottom: bottom, left: left, right: right, o: o, colors: colors, dispS: dispS, dec: dec, tickPad: tickPad, gridOn: gridOn, gridDash: gridDash, sizing: !!sizing, range: valRange, DASH: DASH,
        barW: Math.max(10, Math.min(100, +st.barW || 70)) / 100, T: T, TL: TL, line: line, rect: rect, mark: mark, PS: PS, edge: edge, fillOf: fillOf, tick: tick, aLines: aLines, aRes: aRes, drawBottomTitle: drawBottomTitle, drawSideTitle: drawSideTitle, frameAndAxes: frameAndAxes, thin: thin,
        r1: r1, esc: esc, maxOf: maxOf, isNum: isNum, pullOut: pullOut, headsOf: headsOf, sigC: sigC, stars: stars, nice: nice, scaleFor: scaleFor, fmtTick: fmtTick, labelText: labelText, seriesColors: function (a) { return seriesColors(a, st); }, isPat: function (c) { return /^pat:/.test(c) && !/pat:(solid|white|gray)/.test(c); },
        tw: function (s) { return tw(String(s), st.fsTick, st); }, twL: function (s) { return tw(s, st.fsLabel, st); }, wrap: function (s, w) { return wrap(s, w, st.fsTick, st); }, clamp: function (l, n, w) { return clampLines(l, n, w, st.fsTick, st); },
        tip: function (c, s, n, p) { return (c ? c + ' / ' : '') + s + _t('：{0}人（{1}%）', n, p.toFixed(1)); }, omit: function () { omitted++; }, outside: function () { outside++; }, setPlot: function (p) { plot = p; } };
    }
    function frameAndAxes(x0, y0, x1, y1) {
      if (st.frame === 'box') { line(x0, y0, x1, y0, st.lwAxis); line(x1, y0, x1, y1, st.lwAxis); }
      line(x0, y0, x0, y1, st.lwAxis); line(x0, y1, x1, y1, st.lwAxis);
    }
    // 横軸の数値ラベルが重なるときは、間引く
    function thin(ticks, pxPer, widthOf) { var need = maxOf(ticks.map(widthOf)) + 8, k = Math.max(1, Math.ceil(need / Math.max(1, pxPer))); return function (i) { return i % k === 0; }; }

    // 棒の外へ引き出す値のラベル。list：{ p: 区切りの中央, s, w }。edge は棒の上の端（横向き）か右の端（縦向き）、rg は置いてよい範囲。重なるときは端へずらす
    function pullOut(list, horiz, edgeAt, rg, fs) {
      var sz = function (z) { return horiz ? z.w + 5 : fs + 2; }, i;
      list.sort(function (a, b) { return a.p - b.p; }); list.forEach(function (z) { z.c = z.p; });
      if (sum(list.map(sz)) > rg[1] - rg[0]) { omitted += list.length; return; }
      for (i = 0; i < list.length; i++) list[i].c = Math.max(list[i].c, (i ? list[i - 1].c + sz(list[i - 1]) / 2 : rg[0]) + sz(list[i]) / 2);
      for (i = list.length - 1; i >= 0; i--) list[i].c = Math.min(list[i].c, (i < list.length - 1 ? list[i + 1].c - sz(list[i + 1]) / 2 : rg[1]) - sz(list[i]) / 2);
      // 右（下）へ寄りすぎないように、かたまりの中心を元の位置の中心へ戻す
      var g = []; list.forEach(function (z) { var k = g[g.length - 1], l = k && k[k.length - 1]; if (l && z.c - sz(z) / 2 <= l.c + sz(l) / 2 + 0.01) k.push(z); else g.push([z]); });
      g.forEach(function (k, gi) { var d = sum(k.map(function (z) { return z.p - z.c; })) / k.length, lo = gi ? g[gi - 1][g[gi - 1].length - 1] : null, first = k[0], room = first.c - sz(first) / 2 - (lo ? lo.c + sz(lo) / 2 : rg[0]); if (d < 0) { d = Math.max(d, -room); k.forEach(function (z) { z.c += d; }); } });
      list.forEach(function (z) {
        if (horiz) { line(z.p, edgeAt + 1, z.c, edgeAt - 3, 0.6, '#595959'); T(z.c, edgeAt - 4, z.s, { size: fs, anchor: 'middle', tip: z.tip, at: z.at }); }
        else { line(edgeAt - 1, z.p, edgeAt + 5, z.c, 0.6, '#595959'); T(edgeAt + 6, z.c + fs * 0.35, z.s, { size: fs, tip: z.tip, at: z.at }); }
      });
    }
    // ---- 円グラフ（12 時の位置から時計回り。入りきらない値は書かない）
    function drawPie() {
      var x0 = left, x1 = W - right, y0 = top, y1 = H - bottom, n = m.pies.length, lhT = st.fsTick * 1.25, best = null;
      plot = { x0: x0, y0: y0, x1: x1, y1: y1 };
      for (var c = 1; c <= n; c++) {                                                // 円がいちばん大きくなる並べ方（列の数）を選ぶ
        var rows = Math.ceil(n / c), cw = (x1 - x0) / c, ch = (y1 - y0) / rows;
        var tl = m.pies.map(function (p) { var l = p.title ? clampLines(wrap(p.title, Math.max(40, cw - 8), st.fsTick, st), 3, Math.max(40, cw - 8), st.fsTick, st) : []; if (st.showN && n > 1) l.push('(' + L.n + p.n + ')'); return l; });
        var th = maxOf(tl.map(function (l) { return l.length; })) * lhT + (n > 1 ? 4 : 0), r = Math.min(cw - 10, ch - th - 10) / 2;
        if (!best || r > best.r) best = { c: c, rows: rows, cw: cw, ch: ch, tl: tl, th: th, r: r };
      }
      var R = Math.max(8, best.r), sw = st.lwBar > 0 ? st.lwBar : 1, sc = st.lwBar > 0 ? EDGE : '#FFFFFF', outB = [];
      m.pies.forEach(function (p, k) {
        var col = k % best.c, row = Math.floor(k / best.c), cx = x0 + best.cw * (col + 0.5), cyTop = y0 + best.ch * row, cy = cyTop + best.th + (best.ch - best.th) / 2;
        best.tl[k].forEach(function (l, j) { T(cx, cyTop + st.fsTick + j * lhT, l, { anchor: 'middle', bold: j < best.tl[k].length - (st.showN && n > 1 ? 1 : 0), at: n > 1 ? ' data-cl="' + esc(p.title) + '"' : '' }); });
        var tot = sum(p.v), a = -Math.PI / 2, outL = [];
        if (!tot) { o.push('<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(R) + '" fill="none" stroke="#999999"/>'); return; }
        p.v.forEach(function (v, j) {
          if (!v) return;
          var ang = v / tot * Math.PI * 2, b = a + ang, pc = v / tot * 100, q = PS(m.series[j], n > 1 ? p.title : '', colors[j]), pf = q.fill, ed = isNum(q.bw) || q.bc ? edge(q, sw, sc) : ' stroke="' + sc + '" stroke-width="' + sw + '"', tip = (p.title ? p.title + ' / ' : '') + dispS[j] + _t('：{0}人（{1}%）', v, pc.toFixed(1));
          var hole = kx === 'donut' ? R * 0.56 : 0;
          if (hole && ang < Math.PI * 2 - 1e-9) o.push('<path d="M' + r1(cx + hole * Math.cos(a)) + ' ' + r1(cy + hole * Math.sin(a)) + 'L' + r1(cx + R * Math.cos(a)) + ' ' + r1(cy + R * Math.sin(a)) + 'A' + r1(R) + ' ' + r1(R) + ' 0 ' + (ang > Math.PI ? 1 : 0) + ' 1 ' + r1(cx + R * Math.cos(b)) + ' ' + r1(cy + R * Math.sin(b)) + 'L' + r1(cx + hole * Math.cos(b)) + ' ' + r1(cy + hole * Math.sin(b)) + 'A' + r1(hole) + ' ' + r1(hole) + ' 0 ' + (ang > Math.PI ? 1 : 0) + ' 0 ' + r1(cx + hole * Math.cos(a)) + ' ' + r1(cy + hole * Math.sin(a)) + 'Z" fill="' + fillOf(pf) + '"' + ed + ' stroke-linejoin="round"' + q.at + ' data-tip="' + esc(tip) + '"/>');
          else if (ang >= Math.PI * 2 - 1e-9) o.push('<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(R) + '" fill="' + fillOf(pf) + '"' + ed + q.at + ' data-tip="' + esc(tip) + '"/>');
          else o.push('<path d="M' + r1(cx) + ' ' + r1(cy) + 'L' + r1(cx + R * Math.cos(a)) + ' ' + r1(cy + R * Math.sin(a)) + 'A' + r1(R) + ' ' + r1(R) + ' 0 ' + (ang > Math.PI ? 1 : 0) + ' 1 ' + r1(cx + R * Math.cos(b)) + ' ' + r1(cy + R * Math.sin(b)) + 'Z" fill="' + fillOf(pf) + '"' + ed + ' stroke-linejoin="round"' + q.at + ' data-tip="' + esc(tip) + '"/>');
          if (st.labels) {
            // 割合と人数の両方を出すときは 2 行にする
            var parts = labelParts(v, pc, st.value === 'count'), mid = a + ang / 2, lr = R * (hole ? 0.78 : parts.length > 1 ? 0.6 : 0.64), isPat = /^pat:/.test(pf) && !/pat:(solid|white|gray)/.test(pf);
            var lwP = maxOf(parts.map(function (t) { return tw(t, st.fsLabel, st); })), lhP = st.fsLabel * 1.15, hP = parts.length * lhP;
            if (R >= 24 && ang * lr >= lwP + 6 && ang * lr >= hP + 2 && lr + hP / 2 < R + 2 && (!hole || R - hole > (Math.abs(Math.cos(mid)) > 0.7 ? lwP : hP) + 2)) {
              var ly = cy + lr * Math.sin(mid) - (parts.length - 1) * lhP / 2 + st.fsLabel * 0.35;
              parts.forEach(function (t, z) { T(cx + lr * Math.cos(mid), ly + z * lhP, t, { size: st.fsLabel, anchor: 'middle', fill: pf === 'pat:solid' ? '#FFFFFF' : inkOn(pf), halo: isPat ? 6 : false, tip: tip, at: q.at }); });
            } else outL.push({ mid: mid, t: parts.join(' '), tip: tip, at: q.at });
          }
          a = b;
        });
        outL.forEach(function (z) {
          var c0 = Math.cos(z.mid), s0 = Math.sin(z.mid), sd = c0 >= 0 ? 1 : -1, w = tw(z.t, st.fsLabel, st), h = st.fsLabel, top0 = cyTop + best.th + h * 0.6, bot0 = cyTop + best.ch - h * 0.6, ok = false;
          for (var k9 = 0; k9 < 7 && !ok; k9++) {                                  // ほかの引き出しと重なるときは、上下にずらして空きを探す
            var y9 = Math.max(top0, Math.min(bot0, cy + (R + 10) * s0 + (k9 % 2 ? -1 : 1) * Math.ceil(k9 / 2) * h * 1.15)), dy9 = Math.max(0, Math.abs(y9 - cy) - h * 0.6), x9 = cx + sd * (Math.sqrt(Math.max(0, (R + 7) * (R + 7) - dy9 * dy9)) + 5), b9 = sd > 0 ? [x9, y9 - h * 0.6, x9 + w, y9 + h * 0.6] : [x9 - w, y9 - h * 0.6, x9, y9 + h * 0.6];
            if (b9[0] < cx - best.cw / 2 - (col ? 0 : x0 - 2) || b9[2] > cx + best.cw / 2 + (lg && !lg.flow && st.legend === 'right' ? 4 : 8) || Math.abs(y9 - (cy + (R + 10) * s0)) > h * (n > 1 ? 1.3 : 3.6) || [0.35, 0.65, 1].some(function (t9) { var lx = c0 * R + (x9 - sd * 2 - cx - c0 * R) * t9, ly9 = s0 * R + (y9 - cy - s0 * R) * t9; return lx * lx + ly9 * ly9 < (R - 0.5) * (R - 0.5); }) || outB.some(function (q9) { return b9[0] < q9[2] && b9[2] > q9[0] && b9[1] < q9[3] && b9[3] > q9[1]; })) continue;
            ok = true; outB.push(b9); line(cx + (R - 2) * c0, cy + (R - 2) * s0, x9 - sd * 2, y9, 0.75, '#595959'); T(x9 + sd * 2, y9 + h * 0.35, z.t, { size: h, anchor: sd > 0 ? 'start' : 'end', tip: z.tip, at: z.at });
          }
          if (!ok) omitted++;
        });
        if (kx === 'donut') { if (sum(p.v.map(function (v) { return v ? 1 : 0; })) === 1) o.push('<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(R * 0.56) + '" fill="#FFFFFF" stroke="' + sc + '" stroke-width="' + sw + '"/>'); if (st.showN && (n === 1 || R > 30)) T(cx, cy + st.fsTick * 0.35, n === 1 ? L.n + p.n : String(p.n), { anchor: 'middle' }); }
      });
    }
    // ---- 棒グラフ・箱ひげ図（分類の軸と数値の軸を持つ図）
    function drawAxes() {
      var nc = m.cats.length, ns = Math.max(1, (m.series || []).length), isBox = kind === 'box' || kind === 'mean' || kind === 'coef', isLine = kind === 'line', lines = [];
      var rowTot = isBox ? [] : m.count.map(function (r) { return sum(r); });
      var mode = kind === 'stack100' ? 'pct' : kind === 'stack' ? 'count' : (st.value === 'count' ? 'count' : 'pct');
      var colTot = isBox ? [] : (m.series || []).map(function (_, j) { return sum(m.count.map(function (r) { return r[j]; })); });
      var HD = headsOf(m, st.orient !== 'v' && !isLine && !isBox && kx !== 'strip'), hdH = Math.round(st.fsTick * 1.25 + 13), dn = st.auto && m0.type === 'items' && !FLIP[kind] ? function (c) { return cleanTitle(HD.name(c)); } : HD.name;
      function pctOf(i, j) { return m.type === 'multi' ? m.pct[i][j] * 100 : m.type === 'freq' ? (m.base ? m.count[i][j] / m.base * 100 : 0) : m.pctCol ? (colTot[j] ? m.count[i][j] / colTot[j] * 100 : 0) : (rowTot[i] ? m.count[i][j] / rowTot[i] * 100 : 0); }
      function val(i, j) { return mode === 'count' ? m.count[i][j] : pctOf(i, j); }
      var stacked = kind === 'stack100' || kind === 'stack', hi = 0, sc, vAuto;
      if (isBox) {
        var all = isNum(m.ref) ? [m.ref] : []; m.box.forEach(function (b) { all = kind !== 'box' ? all.concat([b.mean, b.lo, b.hi].filter(isNum)) : all.concat(b.stats, b.out || []); }); if (kx === 'meanbar') all.push(0); if ((kx === 'meanbar' || kx === 'coefbar') && st.labels) { var pd0 = (Math.max.apply(null, all) - Math.min.apply(null, all)) * 0.1; if (Math.min.apply(null, all) < (isNum(m.ref) ? +m.ref : 0)) all.push(Math.min.apply(null, all) - pd0); all.push(Math.max.apply(null, all) + pd0); }
        sc = scaleFor(st, Math.min.apply(null, all), Math.max.apply(null, all), nice(Math.min.apply(null, all), Math.max.apply(null, all), 5)); vAuto = m.valueTitle || '';
      } else {
        var lwMax = 0;
        for (var i = 0; i < nc; i++) for (var j = 0; j < ns; j++) { hi = Math.max(hi, stacked ? (kind === 'stack' ? rowTot[i] : 100) : val(i, j)); if (st.labels && !stacked) lwMax = Math.max(lwMax, tw(labelText(m.count[i][j], pctOf(i, j), mode === 'count'), st.fsLabel, st)); }
        // 棒の先に書く数値と、図の中に置く凡例が、棒や枠と重ならないだけの余白を数値の軸に取る
        var hz = st.orient !== 'v' && !isLine, estLen = hz ? W - left - right - Math.min(W * 0.30, maxOf(m.cats.map(function (c) { return tw(c, st.fsTick, st); }))) - 34 : H - top - bottom - (st.fsTick * 2.5 + 10) - st.fsAxis * 1.5, extra = 0;
        if (lwMax) { if (hz) extra = lwMax + 8; else { var ttE = (W - left - right - 50) / nc * Math.max(10, Math.min(100, +st.barW || 70)) / 100 / ns; extra = (ttE >= lwMax + 1 ? st.fsLabel : lwMax) + 8; } }
        if (lg && !lg.flow && !stacked && (st.legend === 'inTR' || st.legend === 'inTL')) extra += (hz ? lg.w : lg.h) + 16;
        var headroom = stacked ? 1 : (estLen > extra + 40 ? estLen / (estLen - extra) : 1.8);
        // 割合の軸は 100% を超えて伸ばさない（入りきらない値のラベルは棒の中に書く）
        var fixedSc = kind === 'stack100' || kx === 'pareto' ? { min: 0, max: 100, step: 20 } : null;
        if (!fixedSc && mode === 'pct' && hi <= 100 && nice(0, hi * headroom, 5).max > 100) fixedSc = { min: 0, max: 100, step: 20 };
        sc = scaleFor(st, 0, hi * headroom, fixedSc); vAuto = mode === 'pct' ? (m.type === 'multi' ? L.mpct : L.pct) : L.count; if (kx === 'cum') vAuto = mode === 'pct' ? (lang === 'en' ? 'Cumulative percentage (%)' : '累積の割合 (%)') : (lang === 'en' ? 'Cumulative count' : '累計（人）');
      }
      vTitle = st.vTitle === null || st.vTitle === undefined ? vAuto : st.vTitle;
      cTitle = st.cTitle === null || st.cTitle === undefined ? (m.catTitle || '') : st.cTitle;
      var showN = st.showN && m.type === 'xtab' && !m.pctCol, horiz = st.orient !== 'v' && !isLine, lhT = st.fsTick * 1.25, x0, x1, y0, y1, labs, cw;
      if (horiz) {
        cw = Math.min(W * 0.30, maxOf(m.cats.map(function (c) { return tw(dn(c), st.fsTick, st); })) + 2);
        var bL = aLines(vTitle, W - left - right - 40), sL;
        y0 = top; y1 = H - bottom - (st.fsTick + tickPad + 4) - aRes(bL); if (y1 - y0 < 30) y1 = y0 + 30;
        sL = aLines(cTitle, y1 - y0 + 10);
        var bandH = (y1 - y0 - HD.n * hdH) / nc, maxL = Math.max(1, Math.floor((bandH - 2) / lhT));
        labs = m.cats.map(function (c, i) { var l = wrap(dn(c), cw, st.fsTick, st), nl = showN && l.length + 1 <= maxL ? ['(' + L.n + rowTot[i] + ')'] : []; return clampLines(l, maxL - nl.length, cw, st.fsTick, st).concat(nl); });
        var lw = maxOf(labs.map(function (l) { return maxOf(l.map(function (s) { return tw(s, st.fsTick, st); })); }));
        x0 = left + aRes(sL) + lw + tickPad + 4; x1 = W - right - tw(fmtTick(sc.max), st.fsTick, st) / 2;
      } else {
        var tickW = maxOf(sc.ticks.map(function (t) { return tw(fmtTick(t), st.fsTick, st); }));
        var sL = aLines(vTitle, H - top - bottom - 60), bL = aLines(cTitle, W - left - right - 40);
        x0 = left + aRes(sL) + tickW + tickPad + 4; x1 = W - right; if (x1 - x0 < 30) x1 = x0 + 30;
        if (isLine && nc) { var over = tw(String(m.cats[nc - 1]), st.fsTick, st) / 2 - (x1 - x0) / nc / 2; if (over > 0 && x1 - over - x0 > 60) x1 -= over; }   // 折れ線の右端の名前（日付など）が図の外に切れないようにする
        var band0 = (x1 - x0) / nc;
        labs = m.cats.map(function (c, i) { if (isLine) return [String(c)]; var l = clampLines(wrap(dn(c), Math.max(band0 - 6, st.fsTick), st.fsTick, st), 4, Math.max(band0 - 6, st.fsTick), st.fsTick, st); if (showN && band0 > tw('(' + L.n + rowTot[i] + ')', st.fsTick, st)) l.push('(' + L.n + rowTot[i] + ')'); return l; });
        y0 = top + st.fsTick * 0.5; y1 = H - bottom - (maxOf(labs.map(function (l) { return l.length; })) * lhT + tickPad + 4) - aRes(bL);
      }
      if (x1 - x0 < 30) x1 = x0 + 30; if (y1 - y0 < 30) y1 = y0 + 30;
      plot = { x0: x0, y0: y0, x1: x1, y1: y1 };
      var len = horiz ? x1 - x0 : y1 - y0;
      function pos(v) { var t = (v - sc.min) / (sc.max - sc.min); t = Math.max(0, Math.min(1, t)); return horiz ? x0 + t * len : y1 - t * len; }
      valRange = sc;
      var pxPer = len / Math.max(1, sc.ticks.length - 1), show = horiz ? thin(sc.ticks, pxPer, function (t) { return tw(fmtTick(t), st.fsTick, st); }) : thin(sc.ticks, pxPer, function () { return st.fsTick; });
      sc.ticks.forEach(function (t, i) {
        var p = pos(t);
        if (horiz) { if (gridOn && t > sc.min) line(p, y0, p, y1, st.lwGrid, st.gridColor, gridDash); tick(p, y1, true); if (show(i)) T(p, y1 + tickPad + st.fsTick * 0.85, fmtTick(t), { anchor: 'middle' }); }
        else { if (gridOn && t > sc.min) line(x0, p, x1, p, st.lwGrid, st.gridColor, gridDash); tick(x0, p, false); if (show(i)) T(x0 - tickPad, p + st.fsTick * 0.35, fmtTick(t), { anchor: 'end' }); }
      });
      if (isBox && isNum(m.ref) && m.ref > sc.min && m.ref < sc.max) { var pr = pos(m.ref); if (horiz) line(pr, y0, pr, y1, Math.max(0.75, st.lwAxis), '#000000', '4 3'); else line(x0, pr, x1, pr, Math.max(0.75, st.lwAxis), '#000000', '4 3'); }   // 回帰係数の図の基準線（β = 0、オッズ比 = 1）
      var band = (horiz ? y1 - y0 - HD.n * hdH : x1 - x0) / nc, thick = band * Math.max(10, Math.min(100, +st.barW || 70)) / 100; if (kx === 'strip') thick = Math.min(thick, 90);
      var skipK = horiz ? Math.max(1, Math.ceil(lhT / Math.max(1, band))) : isLine ? Math.max(1, Math.ceil((maxOf(labs.map(function (l) { return tw(l[0], st.fsTick, st); })) + 8) / Math.max(1, band))) : Math.max(1, Math.ceil(st.fsTick * 1.3 / Math.max(1, band)));   // 折れ線の日付は折り返さずに間引く       // 帯が細すぎるときは名前を間引く
      // 縦の棒の値のラベルの向きは、図全体で 1 つに決める：すべて横書きで置いて重ならなければ横書き、どこかで重なれば全部を縦書きにする
      function clAt(c) { return m.time ? '' : ' data-cl="' + esc(m.cats[c]) + '"'; }                                // 分類の名前の印（ドラッグで並べ替えるため）
      var uprightAll = true;
      if (!horiz && !stacked && !isBox && !isLine && st.labels) {
        var bx = [];
        for (var c9 = 0; c9 < nc; c9++) {
          var bb0 = x0 + band * c9 + (band - thick) / 2, tt9 = thick / ns;
          for (var s9 = 0; s9 < ns; s9++) {
            var lab9 = labelText(m.count[c9][s9], pctOf(c9, s9), mode === 'count'), lw9 = tw(lab9, st.fsLabel, st), t09 = bb0 + tt9 * s9;
            var a9 = pos(Math.max(sc.min, 0)), b9 = pos(val(c9, s9)), seg9 = Math.abs(b9 - a9), need9 = st.fsLabel + 6, cx9 = t09 + tt9 / 2;
            if (b9 - y0 >= need9 || seg9 < need9 + 2) bx.push({ l: cx9 - lw9 / 2, r: cx9 + lw9 / 2, t: b9 - 4 - st.fsLabel, b: b9 - 4 });
            else if (lw9 > tt9 - 1) { uprightAll = false; break; }            // 棒の中に書くのに幅が足りない
            else bx.push({ l: cx9 - lw9 / 2, r: cx9 + lw9 / 2, t: b9 + 2, b: b9 + st.fsLabel + 2 });
          }
          if (!uprightAll) break;
        }
        for (var p9 = 0; uprightAll && p9 < bx.length; p9++) for (var q9 = p9 + 1; q9 < bx.length; q9++) {
          var A9 = bx[p9], B9 = bx[q9];
          if (A9.l < B9.r - 0.5 && B9.l < A9.r - 0.5 && A9.t < B9.b && B9.t < A9.b) { uprightAll = false; break; }
        }
      }
      // 積み上げた棒の値のラベル：縦向きは、いちばん長い数値が棒の幅に入る大きさまで文字を小さくする（下限は 75%）。
      //   それでも区切りが狭くて入らない数値は、棒の外（横向きは上、縦向きは右）へ線で引き出す。その分だけ棒を細くする
      var fsS = st.fsLabel, outOn = false, shiftB = 0;
      if (stacked && st.labels && st.labelOut !== false) {
        var segs = []; m.count.forEach(function (r, i) { r.forEach(function (v, j) { if (v) segs.push({ len: val(i, j) / (sc.max - sc.min) * len, s: labelText(v, pctOf(i, j), mode === 'count') }); }); });
        var wMax = function (fs) { return maxOf(segs.map(function (z) { return tw(z.s, fs, st); })); };
        if (!horiz) while (fsS > st.fsLabel * 0.75 && wMax(fsS) + 2 >= thick) fsS -= 0.5;
        var need = horiz ? fsS + 7 : wMax(fsS) + 12, any = segs.some(function (z) { return horiz ? z.len <= tw(z.s, fsS, st) + 4 : z.len <= fsS + 3; });
        var tNew = Math.min(thick, band - need - (horiz ? 0 : 7)); if (any && tNew > (horiz ? fsS + 3 : wMax(fsS) + 2)) { outOn = true; var slack = (band - tNew) / 2; shiftB = horiz ? Math.min(slack, need / 2 - 1) : -Math.max(0, Math.min(slack - 7, need / 2)); thick = tNew; }
      }
      for (var c = 0; c < nc; c++) {
        var b0 = (horiz ? y0 + HD.off[c] * hdH : x0) + band * c + (band - thick) / 2 + shiftB, outL = [], mid = b0 + thick / 2;
        if (HD.t[c]) T(x0 - tickPad - 1 - Math.min(maxOf(labs.map(function (l) { return maxOf(l.map(function (s) { return tw(s, st.fsTick, st); })); })), cw + 20), b0 - (band - thick) / 2 - hdH + st.fsTick + 4, HD.t[c], { bold: true, halo: true, at: ' data-head="' + esc(m.cats[c]) + '"' });
        if (c % skipK === 0) { if (horiz) TL(x0 - tickPad - 1, mid - (labs[c].length - 1) * lhT / 2 + st.fsTick * 0.35, labs[c], { anchor: 'end', at: clAt(c) }); else TL(mid, y1 + tickPad + st.fsTick * 0.9, labs[c], { anchor: 'middle', at: clAt(c) }); }
        if (isBox && kx === 'violin') { var bv = m.box[c]; window.Chart.violin(envOf(), bv, mid, thick / 2, pos, horiz, PS('box', m.cats[c], boxCol()), m.cats[c] + _t('：中央値 {0}（第1四分位 {1}、第3四分位 {2}、n = {3}）', bv.stats[2], bv.stats[1], bv.stats[3], bv.n)); continue; }
        if (isBox) { (kind !== 'box' ? drawMean : drawBox)(m.box[c], b0, thick, mid, pos, horiz, m.cats[c]); continue; }
        if (isLine) { for (var s0 = 0; s0 < ns; s0++) { (lines[s0] = lines[s0] || []).push([mid, pos(val(c, s0)), m.cats[c] + (ns > 1 ? ' / ' + dispS[s0] : '') + _t('：') + m.count[c][s0] + (mode === 'count' ? '' : _t('（{0}%）', pctOf(c, s0).toFixed(1)))]); } continue; }
        var acc = 0;
        for (var s = 0; s < ns; s++) {
          var v = val(c, s), cnt = m.count[c][s], pc = pctOf(c, s), q = PS(m.series[s], m.cats[c], colors[s]), cf = q.fill, isPat = /^pat:/.test(cf) && !/pat:(solid|white|gray)/.test(cf);
          var tip = m.cats[c] + (ns > 1 ? ' / ' + dispS[s] : '') + _t('：{0}人（{1}%）', cnt, pc.toFixed(1));
          var lab = labelText(cnt, pc, mode === 'count'), lwid = tw(lab, st.fsLabel, st), a, b2, t0, tt;
          if (stacked) { a = pos(acc); b2 = pos(acc + v); acc += v; t0 = b0; tt = thick; } else { a = pos(Math.max(sc.min, 0)); b2 = pos(v); tt = thick / ns; t0 = b0 + tt * s; }
          var segLen = Math.abs(b2 - a), ink = cf === 'pat:solid' ? '#FFFFFF' : inkOn(cf);
          if (kx === 'lollipop') {                                                // 点と線
            var lc1 = solidOf(cf), my = t0 + tt / 2, rd = q.ms ? q.ms / 2 : 5.5; if (horiz) line(a, my, b2, my, +q.lw || 2, lc1); else line(my, a, my, b2, +q.lw || 2, lc1);
            mark(q.mk, horiz ? b2 : my, horiz ? my : b2, rd, ' fill="' + fillOf(lc1) + '"' + edge(q, 0) + q.at + ' data-tip="' + esc(tip) + '"');
            if (st.labels) { if (horiz) { if (x1 - b2 >= lwid + rd + 5 && band > st.fsLabel) T(b2 + rd + 4, my + st.fsLabel * 0.35, lab, { size: st.fsLabel }); else omitted++; } else if (band > lwid + 2) T(my, b2 - rd - 4, lab, { size: st.fsLabel, anchor: 'middle' }); else omitted++; }
            continue;
          }
          if (horiz) rect(Math.min(a, b2), t0, segLen, tt, cf, tip, q.at, q); else rect(t0, Math.min(a, b2), tt, segLen, cf, tip, q.at, q);
          if (!st.labels || (stacked && cnt === 0)) continue;
          if (stacked) {
            if (fsS !== st.fsLabel) lwid = tw(lab, fsS, st);
            if (horiz ? (segLen > lwid + 4 && tt > fsS + 2) : (segLen > fsS + 3 && tt > lwid + 2)) {
              if (horiz) T((a + b2) / 2, t0 + tt / 2 + fsS * 0.35, lab, { size: fsS, anchor: 'middle', fill: ink, halo: isPat, tip: tip, at: q.at });
              else T(t0 + tt / 2, (a + b2) / 2 + fsS * 0.35, lab, { size: fsS, anchor: 'middle', fill: ink, halo: isPat, tip: tip, at: q.at });
            } else if (outOn) outL.push({ p: (a + b2) / 2, s: lab, w: lwid, tip: tip, at: q.at }); else omitted++;
          } else if (horiz) {
            if (tt < st.fsLabel * 0.95) { omitted++; continue; }
            if (x1 - b2 >= lwid + 6 || segLen < lwid + 8) T(b2 + 4, t0 + tt / 2 + st.fsLabel * 0.35, lab, { size: st.fsLabel });
            else T(b2 - 4, t0 + tt / 2 + st.fsLabel * 0.35, lab, { size: st.fsLabel, anchor: 'end', fill: ink, halo: isPat });        // 先に空きがないときは棒の中に書く
          } else {
            var upright = uprightAll, need = (upright ? st.fsLabel : lwid) + 6;
            if (!upright && tt < st.fsLabel * 0.95) { omitted++; continue; }
            if ((kx !== 'pareto' && b2 - y0 >= need) || segLen < need + 2) { if (upright) T(t0 + tt / 2, b2 - 4, lab, { size: st.fsLabel, anchor: 'middle' }); else T(t0 + tt / 2 + st.fsLabel * 0.35, b2 - 4, lab, { size: st.fsLabel, rot: -90 }); }
            else if (upright) T(t0 + tt / 2, b2 + st.fsLabel + 2, lab, { size: st.fsLabel, anchor: 'middle', fill: ink, halo: isPat });
            else T(t0 + tt / 2 + st.fsLabel * 0.35, b2 + 4, lab, { size: st.fsLabel, rot: -90, anchor: 'end', fill: ink, halo: isPat });
          }
        }
        if (outL.length) pullOut(outL, horiz, horiz ? b0 : b0 + thick, horiz ? [x0 + 2, x1 + 12] : [y0 - 4, y1], fsS);
      }
      if (kx === 'pareto') {                                                     // 多い順の累積の割合（縦軸は棒と同じ割合）
        var pc0 = 0, pp = m.cats.map(function (_, i) { pc0 += pctOf(i, 0); return [x0 + band * (i + 0.5), pos(Math.min(100, pc0)), pc0]; });
        o.push('<path d="' + pp.map(function (z, i) { return (i ? 'L' : 'M') + r1(z[0]) + ' ' + r1(z[1]); }).join('') + '" fill="none" stroke="#C00000" stroke-width="' + Math.max(1.5, st.lwAxis * 1.5) + '" stroke-linejoin="round"/>');
        pp.forEach(function (z, i) { mark('circle', z[0], z[1], 3.2, ' fill="#C00000" stroke="#FFFFFF" stroke-width="0.8" data-tip="' + esc(_t('累積 {0}%', z[2].toFixed(1))) + '"'); if (st.labels && i) { if (band > tw(z[2].toFixed(dec) + '%', st.fsLabel, st)) T(z[0], z[1] - 7, z[2].toFixed(dec) + '%', { size: st.fsLabel, anchor: 'middle', fill: '#C00000', halo: true }); else omitted++; } });
      }
      lines.forEach(function (pts, si) {                                         // 折れ線：点を線で結ぶ。点が多いときは印を省く
        var q = PS(m.series[si], null, colors[si] || '#000000'), own = q.lw || q.dash || q.mk || q.ms, col = q.fill.indexOf('|') > 0 ? solidOf(q.fill) : fillOf(q.fill), lw = +q.lw || Math.max(1.5, st.lwAxis * 1.5);
        o.push('<path d="' + pts.map(function (q, i) { return (i ? 'L' : 'M') + r1(q[0]) + ' ' + r1(q[1]); }).join('') + '" fill="none" stroke="' + col + '" stroke-width="' + lw + '"' + (DASH[q.dash] ? ' stroke-dasharray="' + DASH[q.dash] + '"' : '') + ' stroke-linejoin="round" stroke-linecap="' + (DASH[q.dash] ? 'butt' : 'round') + '"' + q.at + '/>');
        if (pts.length <= 60 || (own && q.mk && q.mk !== 'none')) pts.forEach(function (z) { mark(q.mk, z[0], z[1], q.ms ? q.ms / 2 : lw + 1.5, ' fill="' + col + '" stroke="#FFFFFF" stroke-width="0.8"' + q.at + ' data-tip="' + esc(z[2]) + '"'); });
      });
      sigP.forEach(function (z) {                                                // 2 群の間のかっこと *
        var a = (horiz ? y0 : x0) + band * (Math.min(z.a, z.b) + 0.5) + 2, b = (horiz ? y0 : x0) + band * (Math.max(z.a, z.b) + 0.5) - 2, w = Math.max(0.75, st.lwAxis), tp = m.cats[z.a] + ' − ' + m.cats[z.b] + _t('：') + 'p ' + (z.p < 0.001 ? '< 0.001' : '= ' + z.p.toFixed(3)), s = stars(z.p);
        if (horiz) { var x = x1 + 10 + z.lv * (st.fsLabel + 12); line(x, a, x, b, w); line(x - 4, a, x, a, w); line(x - 4, b, x, b, w); T(x + 3, (a + b) / 2, s, { size: st.fsLabel, anchor: 'middle', rot: 90, tip: tp }); }
        else { var y = y0 - 6 - z.lv * lhS; line(a, y, b, y, w); line(a, y, a, y + 4, w); line(b, y, b, y + 4, w); T((a + b) / 2, y - 1, s, { size: st.fsLabel, anchor: 'middle', tip: tp }); }
      });
      frameAndAxes(x0, y0, x1, y1);                                              // 軸は最後に描いて棒の上に重ねる
      if (horiz) { drawBottomTitle(bL, (x0 + x1) / 2, 'vTitle', vTitle); drawSideTitle(sL, (y0 + y1) / 2, 'cTitle', cTitle); }
      else { drawBottomTitle(bL, (x0 + x1) / 2, 'cTitle', cTitle); drawSideTitle(sL, (y0 + y1) / 2, 'vTitle', vTitle); }
    }
    function boxCol() { var c = seriesColors(['box'], st)[0]; return (PALETTES[st.palette] || {}).smart && c === PALETTES.std.cat[0] ? '#93BEE0' : c; }   // 中央値の線が見えるように、箱は淡い色にする
    function drawBox(b, b0, thick, mid, pos, horiz, name) {
      var s = b.stats, q = PS('box', name, boxCol()), col = q.fill, w = Math.max(0.5, st.lwAxis), tip = name + _t('：中央値 {0}（第1四分位 {1}、第3四分位 {2}、n = {3}）', s[2], s[1], s[3], b.n);
      var p = s.map(pos), c1 = b0 + thick * 0.25, c2 = b0 + thick * 0.75;
      function dot(cx, cy) { o.push('<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="2.5" fill="none" stroke="#000000" stroke-width="' + w + '"/>'); }
      // 軸の範囲の外：外れ値の点は描かずに数え、ひげの端の横線は描かない（範囲の端で切れていることが分かるように）
      function inR(v) { return !valRange || (v >= valRange.min - 1e-9 && v <= valRange.max + 1e-9); }
      var outs = (b.out || []).filter(function (v) { if (inR(v)) return true; outside++; return false; });
      if (kx === 'boxpt') outs = [];
      function pts() { if (kx !== 'boxpt') return; (b.raw || []).forEach(function (v, i) { if (!inR(v)) return; var t = mid + window.Chart.jitter(i + 1) * thick * 0.36; o.push('<circle cx="' + r1(horiz ? pos(v) : t) + '" cy="' + r1(horiz ? t : pos(v)) + '" r="' + (b.raw.length > 400 ? 1.6 : 2.2) + '" fill="#262626" fill-opacity="0.7" stroke="#FFFFFF" stroke-width="0.5"/>'); }); }
      if (horiz) {
        line(p[0], mid, p[1], mid, w); line(p[3], mid, p[4], mid, w); if (inR(s[0])) line(p[0], c1, p[0], c2, w); if (inR(s[4])) line(p[4], c1, p[4], c2, w);
        rect(p[1], b0, p[3] - p[1], thick, col, tip, q.at, q); line(p[2], b0, p[2], b0 + thick, Math.max(1.5, w * 2)); pts(); outs.forEach(function (v) { dot(pos(v), mid); });
      } else {
        line(mid, p[0], mid, p[1], w); line(mid, p[3], mid, p[4], w); if (inR(s[0])) line(c1, p[0], c2, p[0], w); if (inR(s[4])) line(c1, p[4], c2, p[4], w);
        rect(b0, p[3], thick, p[1] - p[3], col, tip, q.at, q); line(b0, p[2], b0 + thick, p[2], Math.max(1.5, w * 2)); pts(); outs.forEach(function (v) { dot(mid, pos(v)); });
      }
    }
    // 平均と 95% 信頼区間：点が平均、線が信頼区間（両端に短い横線）
    function drawMean(b, b0, thick, mid, pos, horiz, name) {
      if (!isNum(b.mean)) return;
      var q = PS('mean', name, seriesColors(['mean'], st)[0]), col = q.fill, w = Math.max(0.75, st.lwAxis), cap = Math.min(thick * 0.3, 10), ci = isNum(b.lo) && isNum(b.hi), r = q.ms ? q.ms / 2 : Math.max(3.5, Math.min(7, thick * 0.12));
      var tip = name + _t('：') + (m.coef || _t('平均')) + ' ' + fmtV(b.mean) + (ci ? _t('（95% 信頼区間 {0}～{1}）', fmtV(b.lo), fmtV(b.hi)) : '') + (b.n ? _t('、n = ') + b.n : '');
      var pm = pos(b.mean), fill = /^pat:/.test(col) ? (col.indexOf('|') > 0 ? solidOf(col) : '#000000') : col;
      var barM = kx === 'meanbar' || kx === 'coefbar';
      if (barM) { var pz = pos(Math.max(valRange.min, Math.min(valRange.max, isNum(m.ref) ? +m.ref : 0))); if (horiz) rect(Math.min(pz, pm), b0, Math.abs(pm - pz), thick, col, tip, q.at, q); else rect(b0, Math.min(pz, pm), thick, Math.abs(pm - pz), col, tip, q.at, q); }
      if (ci) {
        var pl = pos(b.lo), ph = pos(b.hi);
        if (horiz) { line(pl, mid, ph, mid, w); line(pl, mid - cap, pl, mid + cap, w); line(ph, mid - cap, ph, mid + cap, w); }
        else { line(mid, pl, mid, ph, w); line(mid - cap, pl, mid + cap, pl, w); line(mid - cap, ph, mid + cap, ph, w); }
      }
      if (barM) {                                                              // 値は誤差棒の外側に書く
        if (st.labels) { var tb = fmtV(b.mean), neg = b.mean < (isNum(m.ref) ? +m.ref : 0), pe = ci ? pos(neg ? b.lo : b.hi) : pm; if (horiz) T(pe + (neg ? -5 : 5), mid + st.fsLabel * 0.35, tb, { size: st.fsLabel, anchor: neg ? 'end' : 'start', halo: true }); else T(mid, pe + (neg ? st.fsLabel + 4 : -5), tb, { size: st.fsLabel, anchor: 'middle', halo: true }); }
        return;
      }
      mark(q.mk, horiz ? pm : mid, horiz ? mid : pm, r, ' fill="' + fill + '"' + edge(q, w) + q.at + ' data-tip="' + esc(tip) + '"');
      if (st.labels) { var t = fmtV(b.mean); if (horiz) T(pm, mid - r - 4, t, { size: st.fsLabel, anchor: 'middle' }); else T(mid + r + 4, pm + st.fsLabel * 0.35, t, { size: st.fsLabel }); }
    }
    function fmtV(v) { var big = (m.box || []).some(function (b) { return isNum(b.mean) && Math.abs(b.mean) >= 100; }); if (m.coef && !big && v !== 0 && Math.abs(v) < 0.005) return v.toFixed(Math.min(12, 1 - Math.floor(Math.log10(Math.abs(v)))));   // 係数の図：0 に丸めると符号が読めない値は有効数字 2 桁
      var s = v.toFixed(big ? 1 : 2); return /^-0\.?0*$/.test(s) ? s.slice(1) : s; }   // 図の中で小数の桁をそろえる
    // ---- 色分けの表（セルの値に応じて色を付け、カラーバーで対応を示す）
    function drawHeat() {
      var nr = m.cats.length, nc = m.series.length, rowTot = m.count.map(function (r) { return sum(r); }), colTot = m.series.map(function (_, j) { return sum(m.count.map(function (r) { return r[j]; })); });
      var by = st.heatBy === 'resid' && !m.resid ? 'row' : (st.heatBy || 'row'), lhT = st.fsTick * 1.25;
      var V = m.count.map(function (r, i) { return r.map(function (v, j) { return by === 'row' ? (rowTot[i] ? v / rowTot[i] * 100 : 0) : by === 'col' ? (colTot[j] ? v / colTot[j] * 100 : 0) : by === 'resid' ? m.resid[i][j] : v; }); });
      var flat = [].concat.apply([], V), lo = by === 'resid' ? -Math.max(2, Math.ceil(maxOf(flat.map(Math.abs)))) : 0, hiV = by === 'resid' ? -lo : (by === 'count' ? nice(0, maxOf(flat), 4).max : Math.min(100, nice(0, maxOf(flat), 4).max));
      function tOf(v) { return hiV > lo ? Math.max(0, Math.min(1, (v - lo) / (hiV - lo))) : 0; }
      cTitle = st.cTitle === null || st.cTitle === undefined ? (m.catTitle || '') : st.cTitle;
      vTitle = st.vTitle === null || st.vTitle === undefined ? (m.seriesTitle || '') : st.vTitle;
      var barLab = by === 'row' ? L.row : by === 'col' ? L.col : by === 'resid' ? L.resid : L.count, barOn = st.bar && st.bar !== 'none';
      if (barOn && st.bar === 'right') right += 16 + 6 + Math.max(tw(fmtTick(hiV), st.fsTick, st), tw(fmtTick(lo), st.fsTick, st)) + st.fsTick * 1.5 + 8;
      if (barOn && st.bar === 'bottom') bottom += 14 + 6 + st.fsTick * 2.6 + 6;
      var cw = Math.min(W * 0.28, maxOf(m.cats.map(function (c) { return tw(c, st.fsTick, st); })) + 2);
      var sL = aLines(cTitle, H - top - bottom - 60), x0 = left + aRes(sL) + cw + 8, x1 = W - right; if (x1 - x0 < 40) x1 = x0 + 40;
      var tL = aLines(vTitle, x1 - x0 + 20);
      var cellW = (x1 - x0) / nc, cl = m.series.map(function (s) { return clampLines(wrap(s, Math.max(cellW - 6, st.fsTick), st.fsTick, st), 4, Math.max(cellW - 6, st.fsTick), st.fsTick, st); }), hl = maxOf(cl.map(function (l) { return l.length; }));
      var y0 = top + aRes(tL) + 4 + hl * lhT + 4, y1 = H - bottom; if (y1 - y0 < 30) y1 = y0 + 30;
      var cellH = (y1 - y0) / nr, maxL = Math.max(1, Math.floor((cellH - 2) / lhT)), rl = m.cats.map(function (c) { return clampLines(wrap(c, cw, st.fsTick, st), maxL, cw, st.fsTick, st); });
      plot = { x0: x0, y0: y0, x1: x1, y1: y1 };
      // 値のラベルは、すべてのマスで同じ大きさ・同じ形にする（入りきらないマスだけ数字を消さない）
      //   2 行（人数と割合）→ 1 行の順に、文字を 0.5 ずつ小さくして（下限は設定の 7 割）すべてのマスに入る大きさを探す。入らなければ全部省く
      var LB = (function () {
        if (!st.labels) return null;
        var cells = [], hasTwo = st.value !== 'count' && by !== 'count';
        for (var a = 0; a < nr; a++) for (var b = 0; b < nc; b++) cells.push({ l1: String(m.count[a][b]), l2: by === 'resid' ? m.resid[a][b].toFixed(2) : by === 'count' ? '' : '(' + V[a][b].toFixed(dec) + '%)' });
        function one(c) { return hasTwo ? c.l2.replace(/[()]/g, '') : c.l1; }
        function fits(f, two) { var w = maxOf(cells.map(function (c) { return two ? Math.max(tw(c.l1, f, st), tw(c.l2, f, st)) : tw(one(c), f, st); })); return w < cellW - 2 && cellH > (two ? f * 2.6 : f); }
        var modes = hasTwo ? [true, false] : [false];
        for (var q = 0; q < modes.length; q++) for (var f = st.fsLabel; f >= st.fsLabel * 0.7 - 1e-9; f -= 0.5) if (fits(f, modes[q])) return { two: modes[q], f: f, one: one };
        omitted += nr * nc; return null;
      })();
      drawTopTitle(tL, (x0 + x1) / 2, top, 'vTitle', vTitle); drawSideTitle(sL, (y0 + y1) / 2, 'cTitle', cTitle);
      cl.forEach(function (l, j) { TL(x0 + cellW * (j + 0.5), y0 - 6 - (l.length - 1) * lhT, l, { anchor: 'middle', at: ' data-sl="' + esc(m.series[j]) + '"' }); });
      for (var i = 0; i < nr; i++) {
        TL(x0 - 8, y0 + cellH * (i + 0.5) - (rl[i].length - 1) * lhT / 2 + st.fsTick * 0.35, rl[i], { anchor: 'end', at: ' data-cl="' + esc(m.cats[i]) + '"' });
        for (var j = 0; j < nc; j++) {
          var fill = heatColor(st, by, tOf(V[i][j])), ink = inkOn(fill), cx = x0 + cellW * (j + 0.5), cy = y0 + cellH * (i + 0.5), cnt = m.count[i][j], pr = rowTot[i] ? cnt / rowTot[i] * 100 : 0;
          rect(x0 + cellW * j, y0 + cellH * i, cellW, cellH, fill, m.cats[i] + ' / ' + m.series[j] + _t('：{0}人（行の {1}%{2}）', cnt, pr.toFixed(1), m.resid ? _t('、残差 ') + m.resid[i][j].toFixed(2) : ''));
          if (!LB) continue;
          var c1 = { l1: String(cnt), l2: by === 'resid' ? m.resid[i][j].toFixed(2) : by === 'count' ? '' : '(' + V[i][j].toFixed(dec) + '%)' };
          if (LB.two) { T(cx, cy - 1, c1.l1, { size: LB.f, anchor: 'middle', fill: ink }); T(cx, cy + LB.f * 1.15, c1.l2, { size: LB.f, anchor: 'middle', fill: ink }); }
          else T(cx, cy + LB.f * 0.35, LB.one(c1), { size: LB.f, anchor: 'middle', fill: ink });
        }
      }
      if (!barOn) return;
      // カラーバー（色と値の対応）。smooth：なめらかな帯、step：5 段階
      var steps = st.barShape === 'step' ? 5 : 24, vert = st.bar === 'right', bx, byy, bl, bt = 14, k, ticksV = by === 'resid' ? [lo, 0, hiV] : [lo, (lo + hiV) / 2, hiV];
      if (vert) { bx = x1 + 16; byy = y0; bl = Math.min(y1 - y0, 220); } else { bl = Math.min(x1 - x0, 260); bx = x0 + (x1 - x0 - bl) / 2; byy = y1 + 12; }
      o.push(_t('<g data-cbar="1" data-tip="ドラッグでカラーバーを図の右か下に動かせます。">'));
      o.push(vert ? '<rect x="' + r1(bx - 4) + '" y="' + r1(byy - 4) + '" width="' + r1(W - bx) + '" height="' + r1(bl + 8) + '" fill="#FFFFFF" fill-opacity="0"/>' : '<rect x="' + r1(bx - 4) + '" y="' + r1(byy - 4) + '" width="' + r1(bl + 8) + '" height="' + r1(H - byy + 4) + '" fill="#FFFFFF" fill-opacity="0"/>');
      for (k = 0; k < steps; k++) {
        var tc = (k + 0.5) / steps, f2 = heatColor(st, by, tc);
        if (vert) o.push('<rect x="' + r1(bx) + '" y="' + r1(byy + bl * (1 - (k + 1) / steps)) + '" width="' + bt + '" height="' + r1(bl / steps + 0.6) + '" fill="' + f2 + '"/>');
        else o.push('<rect x="' + r1(bx + bl * k / steps) + '" y="' + r1(byy) + '" width="' + r1(bl / steps + 0.6) + '" height="' + bt + '" fill="' + f2 + '"/>');
      }
      var bwL = Math.max(0.5, Math.min(1, st.lwAxis || 1));
      if (vert) {
        o.push('<rect x="' + r1(bx) + '" y="' + r1(byy) + '" width="' + bt + '" height="' + r1(bl) + '" fill="none" stroke="#000000" stroke-width="' + bwL + '"/>');
        ticksV.forEach(function (tv) { var yy = byy + bl * (1 - tOf(tv)); line(bx + bt, yy, bx + bt + 3, yy, bwL); T(bx + bt + 6, yy + st.fsTick * 0.35, fmtTick(tv), {}); });
        T(W - Math.max(8, st.fsTick * 0.95), byy + bl / 2, fitText0(barLab, bl + 30, st.fsTick, st), { anchor: 'middle', rot: 90 });
      } else {
        o.push('<rect x="' + r1(bx) + '" y="' + r1(byy) + '" width="' + r1(bl) + '" height="' + bt + '" fill="none" stroke="#000000" stroke-width="' + bwL + '"/>');
        ticksV.forEach(function (tv) { var xx = bx + bl * tOf(tv); line(xx, byy + bt, xx, byy + bt + 3, bwL); T(xx, byy + bt + 5 + st.fsTick * 0.85, fmtTick(tv), { anchor: 'middle' }); });
        T(bx + bl / 2, byy + bt + 5 + st.fsTick * 2.2, barLab, { anchor: 'middle' });
      }
      o.push('</g>');
    }
    function drawScatter() {
      // 順序のある回答の軸（lev）：目盛りを選択肢の点に置き、名前を出す。もう一方の値の種類が少ない（12 個以下の整数）ときは、データの範囲だけを軸にする
      var ordAx = !!(m.xLev || m.yLev);
      function autoAx(vals, lev) {
        if (lev) { var pts = lev.points.filter(isNum).map(Number), u = pts.filter(function (v, i) { return pts.indexOf(v) === i; }).sort(function (a, b) { return a - b; }); return { min: u[0] - 0.5, max: u[u.length - 1] + 0.5, step: 1, ticks: u }; }
        var uv = vals.filter(function (v, i) { return vals.indexOf(v) === i; });
        if (ordAx && uv.length <= 12 && uv.every(function (v) { return v === Math.round(v); })) { var lo = Math.min.apply(null, uv), hi = Math.max.apply(null, uv), tk = []; for (var t = lo; t <= hi; t++) tk.push(t); return { min: lo - 0.5, max: hi + 0.5, step: 1, ticks: tk }; }
        return null;
      }
      function axis(user, vals, lev) {
        var a = autoAx(vals, lev), set = isNum(user.min) || isNum(user.max) || isNum(user.step);
        return a && !set ? a : scaleFor(user, 0, 0, nice(Math.min.apply(null, vals), Math.max.apply(null, vals), 5));
      }
      function labOf(lev) { return function (t) { if (!lev) return fmtTick(t); var nm = lev.labels.filter(function (l, i) { return +lev.points[i] === t; }); return nm.length ? nm.join(' / ') : fmtTick(t); }; }
      var sx = axis({ min: st.xMin, max: st.xMax, step: st.xStep }, m.x, m.xLev), sy = axis(st, m.y, m.yLev), fx = labOf(m.xLev), fy = labOf(m.yLev);
      vTitle = st.vTitle === null || st.vTitle === undefined ? (m.yTitle || '') : st.vTitle; cTitle = st.cTitle === null || st.cTitle === undefined ? (m.xTitle || '') : st.cTitle;
      var tickW = Math.min(W * 0.35, maxOf(sy.ticks.map(function (t) { return tw(fy(t), st.fsTick, st); })));
      var sL = aLines(vTitle, H - top - bottom - 60), bL = aLines(cTitle, W - left - right - 40);
      var x0 = left + aRes(sL) + tickW + tickPad + 4, x1 = W - right - 6, y0 = top + 6 + (ordAx || kx === 'bubble' ? st.fsTick + 6 : 0), y1 = H - bottom - (st.fsTick + tickPad + 4) - aRes(bL);
      if (x1 - x0 < 30) x1 = x0 + 30; if (y1 - y0 < 30) y1 = y0 + 30; plot = { x0: x0, y0: y0, x1: x1, y1: y1 };
      function px(v) { return x0 + (v - sx.min) / (sx.max - sx.min) * (x1 - x0); } function py(v) { return y1 - (v - sy.min) / (sy.max - sy.min) * (y1 - y0); }
      var showY = thin(sy.ticks, (y1 - y0) / Math.max(1, sy.ticks.length - 1), function () { return st.fsTick; }), xt = sx.ticks;
      var showX = thin(xt, (x1 - x0) / Math.max(1, xt.length - 1), function (t) { return tw(fx(t), st.fsTick, st); });
      sy.ticks.forEach(function (t, i) { if (gridOn && t > sy.min) line(x0, py(t), x1, py(t), st.lwGrid, st.gridColor, gridDash); tick(x0, py(t), false); if (showY(i)) T(x0 - tickPad, py(t) + st.fsTick * 0.35, fy(t), { anchor: 'end' }); });
      xt.forEach(function (t, i) { tick(px(t), y1, true); if (showX(i)) T(px(t), y1 + tickPad + st.fsTick * 0.85, fx(t), { anchor: 'middle' }); });
      var qp = PS('pt', null, seriesColors(['pt'], st)[0]), col = fillOf(qp.fill), opA = isNum(qp.op) ? +qp.op : 0.55, ptA = ' fill="' + col + '" fill-opacity="' + opA + '"' + edge(qp, Math.min(0.5, st.lwBar)) + qp.at;
      function inside(xv, yv) { return !(xv < sx.min - 1e-9 || xv > sx.max + 1e-9 || yv < sy.min - 1e-9 || yv > sy.max + 1e-9); }
      if (ordAx || kx === 'bubble') {
        // 同じ位置に重なる人を数え、円の面積を人数に比例させる
        var cnt = {}, keys = [];
        m.x.forEach(function (xv, i) { var yv = m.y[i]; if (!inside(xv, yv)) { outside++; return; } var k = xv + '|' + yv; if (!cnt[k]) { cnt[k] = 0; keys.push(k); } cnt[k]++; });
        var mc = Math.max(1, maxOf(keys.map(function (k) { return cnt[k]; }))), gapX = (x1 - x0) / Math.max(1, (sx.max - sx.min) / (sx.step || 1)), gapY = (y1 - y0) / Math.max(1, (sy.max - sy.min) / (sy.step || 1));
        var rMax = Math.max(4, Math.min(16, 0.45 * Math.min(gapX, gapY)));
        if (kx === 'bubble') keys.sort(function (a, b) { return cnt[b] - cnt[a]; });    // 大きい円を先に描いて、小さい円を隠さない
        keys.forEach(function (k) {
          var p = k.split('|').map(Number), c = cnt[k], r = Math.max(1.8, rMax * Math.sqrt(c / mc));
          o.push('<circle cx="' + r1(px(p[0])) + '" cy="' + r1(py(p[1])) + '" r="' + r1(r) + '"' + ptA + ' data-tip="' + esc(fx(p[0]) + ' / ' + fy(p[1]) + _t('：{0} 人', c)) + '"/>');
        });
        T(x1, top + st.fsTick, lang === 'en' ? 'Circle area is proportional to the number of respondents (max ' + mc + ')' : '円の面積は人数に比例（最大 ' + mc + ' 人）', { size: st.fsTick, anchor: 'end' });   // 図の言語に合わせる
      } else m.x.forEach(function (xv, i) {                                              // 軸の範囲の外の点は描かずに数える（作業ウィンドウで知らせる）
        var yv = m.y[i]; if (!inside(xv, yv)) { outside++; return; }
        mark(qp.mk, px(xv), py(yv), qp.ms ? qp.ms / 2 : 3, ptA);
      });
      if (kx === 'scatband' && m.band) {                                         // 回帰直線の 95% 信頼帯
        var BX = m.band.x, ok9 = BX.map(function (v, i) { return i; }).filter(function (i) { return BX[i] >= sx.min && BX[i] <= sx.max; }), cl9 = function (v) { return py(Math.max(sy.min, Math.min(sy.max, v))); };
        if (ok9.length > 1) o.push('<path d="' + ok9.map(function (i, k) { return (k ? 'L' : 'M') + r1(px(BX[i])) + ' ' + r1(cl9(m.band.hi[i])); }).join('') + ok9.slice().reverse().map(function (i) { return 'L' + r1(px(BX[i])) + ' ' + r1(cl9(m.band.lo[i])); }).join('') + 'Z" fill="#C00000" fill-opacity="0.18" data-tip="' + esc(_t('回帰直線の 95% 信頼帯')) + '"/>');
      }
      if (m.fit && m.fit.length === 2) {                                         // 回帰直線（表示する範囲で切る）
        var xa = Math.max(sx.min, Math.min.apply(null, m.x)), xb = Math.min(sx.max, Math.max.apply(null, m.x)), ya = m.fit[0] + m.fit[1] * xa, yb = m.fit[0] + m.fit[1] * xb;
        var clip = function (yv) { return Math.max(sy.min, Math.min(sy.max, yv)); };
        if (Math.abs(m.fit[1]) > 1e-12) { var xa2 = (clip(ya) - m.fit[0]) / m.fit[1], xb2 = (clip(yb) - m.fit[0]) / m.fit[1]; xa = Math.max(xa, Math.min(xa2, xb2)); xb = Math.min(xb, Math.max(xa2, xb2)); }
        line(px(xa), py(m.fit[0] + m.fit[1] * xa), px(xb), py(m.fit[0] + m.fit[1] * xb), Math.max(1.2, st.lwAxis * 1.5), '#C00000');
      }
      frameAndAxes(x0, y0, x1, y1);
      drawBottomTitle(bL, (x0 + x1) / 2, 'cTitle', cTitle); drawSideTitle(sL, (y0 + y1) / 2, 'vTitle', vTitle);
    }
    // ---- ヒストグラム（横軸＝値、縦軸＝度数。グループがあるときは階級の中に並べる）
    function drawHist() {
      var E = m.edges, K = E.length - 1, ns = Math.max(1, m.series.length), C = m.counts;
      var maxC = 0; for (var i = 0; i < K; i++) for (var j = 0; j < ns; j++) maxC = Math.max(maxC, C[i][j] || 0);
      var sy = scaleFor(st, 0, 0, nice(0, Math.max(1, maxC), 5));
      vTitle = st.vTitle === null || st.vTitle === undefined ? (lang === 'en' ? 'Frequency' : '度数') : st.vTitle;
      cTitle = st.cTitle === null || st.cTitle === undefined ? (m.xTitle || '') : st.cTitle;
      var tickW = maxOf(sy.ticks.map(function (t) { return tw(fmtTick(t), st.fsTick, st); }));
      var sL = aLines(vTitle, H - top - bottom - 60), bL = aLines(cTitle, W - left - right - 40);
      var x0 = left + aRes(sL) + tickW + tickPad + 4, x1 = W - right - 6, y0 = top + 6 + (st.labels ? st.fsLabel + 2 : 0), y1 = H - bottom - (st.fsTick + tickPad + 4) - aRes(bL);
      if (x1 - x0 < 30) x1 = x0 + 30; if (y1 - y0 < 30) y1 = y0 + 30; plot = { x0: x0, y0: y0, x1: x1, y1: y1 };
      function px(v) { return x0 + (v - E[0]) / (E[K] - E[0]) * (x1 - x0); } function py(v) { return y1 - (v - sy.min) / (sy.max - sy.min) * (y1 - y0); }
      var showY = thin(sy.ticks, (y1 - y0) / Math.max(1, sy.ticks.length - 1), function () { return st.fsTick; });
      sy.ticks.forEach(function (t, i2) { if (gridOn && t > sy.min) line(x0, py(t), x1, py(t), st.lwGrid, st.gridColor, gridDash); tick(x0, py(t), false); if (showY(i2)) T(x0 - tickPad, py(t) + st.fsTick * 0.35, fmtTick(t), { anchor: 'end' }); });
      var xt = [];
      if (m.intBins) for (var b = 0; b < K; b++) xt.push(E[b] + 0.5); else xt = E.slice();
      var showX = thin(xt, (x1 - x0) / Math.max(1, xt.length - 1), function (t) { return tw(fmtTick(t), st.fsTick, st) + 6; });
      xt.forEach(function (t, i2) { tick(px(t), y1, true); if (showX(i2)) T(px(t), y1 + tickPad + st.fsTick * 0.85, fmtTick(t), { anchor: 'middle' }); });
      var bwFrac = ns > 1 ? Math.max(10, Math.min(100, +st.barW || 70)) / 100 : 1;
      var later = [];
      for (var k = 0; k < K; k++) {
        var xa = px(E[k]), xb = px(E[k + 1]), wBin = xb - xa, inner = wBin * bwFrac, off = (wBin - inner) / 2, sw = inner / ns;
        for (var s2 = 0; s2 < ns; s2++) {
          var c = C[k][s2] || 0; if (!c) continue;
          var lab = (m.intBins ? fmtTick(E[k] + 0.5) : fmtTick(E[k]) + _t('〜') + fmtTick(E[k + 1])) + (ns > 1 ? _t('（{0}）', m.series[s2]) : '') + _t('：') + c;
          var qh = PS(m.series[s2], fmtTick(E[k]), colors[s2] || seriesColors([m.series[s2]], st)[0]); rect(xa + off + sw * s2, py(c), sw, py(0) - py(c), qh.fill, lab, qh.at, qh);
          if (st.labels && ns === 1 && sw < tw(String(c), st.fsLabel, st) * 0.9) omitted++;
          if (st.labels && ns === 1 && sw >= tw(String(c), st.fsLabel, st) * 0.9) later.push([xa + off + sw * (s2 + 0.5), py(c) - 3, String(c), { size: st.fsLabel, anchor: 'middle', halo: !!m.vlines }]);
          if (!m.vlines && later.length) T.apply(null, later.pop());
        }
      }
      (m.vlines || []).forEach(function (v) { if (v[0] >= E[0] && v[0] <= E[K]) line(px(v[0]), y0, px(v[0]), y1, 1.6, v[1], v[2]); }); later.forEach(function (a) { T.apply(null, a); });
      frameAndAxes(x0, y0, x1, y1);
      drawBottomTitle(bL, (x0 + x1) / 2, 'cTitle', cTitle); drawSideTitle(sL, (y0 + y1) / 2, 'vTitle', vTitle);
    }
    // ---- ワードクラウド：多く出た語ほど大きく。中心からうずまき状に、重ならない場所を探して置く
    function drawCloud() {
      var N = Math.min(m.words.length, Math.max(10, +st.topWords || 60)), mx = Math.max.apply(null, m.n.slice(0, N)), mn = Math.min.apply(null, m.n.slice(0, N));
      var big = Math.max(18, Math.min(W, H) / 7), small = Math.max(9, st.fsTick - 1), placed = [], cx = W / 2, cy = H / 2, pal = seriesColors(m.words.slice(0, Math.min(N, 8)), Object.assign({}, st, { palette: st.palette === 'gray' || st.palette === 'mono' ? 'npg' : st.palette, colors: {} }));
      plot = { x0: 6, y0: 6, x1: W - 6, y1: H - 6 };
      for (var i = 0; i < N; i++) {
        var t = mx > mn ? Math.sqrt((m.n[i] - mn) / (mx - mn)) : 1, fs = small + (big - small) * t, w = tw(m.words[i], fs, st) + 2, h = fs * 1.05, done = false;
        for (var k = 0; k < 2200 && !done; k++) {
          var a = k * 0.21, r = 2.2 * a, x = cx + r * Math.cos(a) * (W / H) - w / 2, y = cy + r * Math.sin(a) + h * 0.35;
          var b = [x, y - h * 0.85, x + w, y + h * 0.2];
          if (b[0] < 4 || b[2] > W - 4 || b[1] < 4 || b[3] > H - 4) continue;
          if (placed.some(function (q) { return b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]; })) continue;
          placed.push(b); done = true;
          var col = pal[i % pal.length]; if (/^pat:/.test(col)) col = '#333333';
          T(x + 1, y, m.words[i], { size: Math.round(fs * 10) / 10, fill: col, bold: t > 0.45, tip: m.words[i] + _t('：{0} 件の回答', m.n[i]) });
        }
      }
    }
    // ---- 共起ネットワーク：円の大きさ＝その語が出た回答数、線の太さ＝一緒に出る強さ（Jaccard 係数）、色＝まとまり
    function drawNet() {
      var nd = m.nodes, ed = m.edges; if (!nd.length) return;
      var xs = nd.map(function (p) { return p.x; }), ys = nd.map(function (p) { return p.y; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      var mx = Math.max.apply(null, nd.map(function (p) { return p.n; })), rMax = Math.max(10, Math.min(W, H) / 16), pad = rMax + st.fsTick * 2.5;
      var ux = (W - pad * 2) / Math.max(1e-6, x1 - x0), uy = (H - pad * 2) / Math.max(1e-6, y1 - y0);
      var px = function (v) { return W / 2 + (v - (x0 + x1) / 2) * ux; }, py = function (v) { return H / 2 + (v - (y0 + y1) / 2) * uy; };
      plot = { x0: 4, y0: 4, x1: W - 4, y1: H - 4 };
      var nc = Math.max.apply(null, nd.map(function (p) { return p.c; })), pal = seriesColors(new Array(Math.min(nc, 8)).fill(0).map(function (_, i) { return 'c' + i; }), Object.assign({}, st, { palette: st.palette === 'gray' || st.palette === 'mono' ? 'npg' : st.palette, colors: {} }));
      var wmax = Math.max.apply(null, ed.map(function (e) { return e.w; }).concat([1e-6]));
      // 語の名前どうしが重ならないように、近すぎる点を少しずつ押し離す（図の枠の中に収める）
      var P = nd.map(function (p) { var r = 4 + (rMax - 4) * Math.sqrt(p.n / mx); return { x: px(p.x), y: py(p.y), w: Math.max(r * 2, tw(p.label, st.fsTick, st) + 6), h: Math.max(r * 2, st.fsTick + 6) }; });
      for (var it = 0; it < 240; it++) {
        var moved = false;
        for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
          var a = P[i], b = P[j], ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 - Math.abs(a.y - b.y);
          if (ox > 0 && oy > 0) { moved = true; if (ox < oy * 1.6) { var sx = (a.x <= b.x ? -1 : 1) * ox / 2; a.x += sx; b.x -= sx; } else { var sy = (a.y <= b.y ? -1 : 1) * oy / 2; a.y += sy; b.y -= sy; } }
        }
        P.forEach(function (q) { q.x = Math.max(q.w / 2 + 4, Math.min(W - q.w / 2 - 4, q.x)); q.y = Math.max(q.h / 2 + 4, Math.min(H - q.h / 2 - 4, q.y)); });
        if (!moved) break;
      }
      nd.forEach(function (p, i) { p.X = P[i].x; p.Y = P[i].y; });
      px = function (v) { return v; }; py = px;
      nd = nd.map(function (p) { return Object.assign({}, p, { x: p.X, y: p.Y }); });
      ed.forEach(function (e) { var a = nd[e.a], b = nd[e.b]; line(px(a.x), py(a.y), px(b.x), py(b.y), 0.6 + 2.4 * e.w / wmax, '#9E9E9E'); });
      nd.forEach(function (p) {
        var r = 4 + (rMax - 4) * Math.sqrt(p.n / mx), col = p.c <= 8 ? pal[(p.c - 1) % pal.length] : '#D9D9D9'; if (/^pat:/.test(col)) col = '#BDBDBD';
        o.push('<circle cx="' + r1(px(p.x)) + '" cy="' + r1(py(p.y)) + '" r="' + r1(r) + '" fill="' + col + '" fill-opacity="0.85" stroke="#FFFFFF" stroke-width="1" data-tip="' + esc(p.label + _t('：{0} 件の回答', p.n)) + '"/>');
      });
      nd.forEach(function (p) { T(px(p.x), py(p.y) + st.fsTick * 0.35, p.label, { size: st.fsTick, anchor: 'middle', halo: true }); });
    }
    // ---- 布置図（コレスポンデンス分析）：縦横を同じ縮尺にして、行と列の選択肢を点と名前で示す
    function drawMap() {
      var xs = [], ys = [];
      m.pts.forEach(function (p) { xs = xs.concat(p.x); ys = ys.concat(p.y); });
      var ax = Math.max.apply(null, xs.map(Math.abs).concat([1e-6])), ay = Math.max.apply(null, ys.map(Math.abs).concat([1e-6]));
      var sx = nice(-ax * 1.15, ax * 1.15, 4), sy2 = nice(-ay * 1.15, ay * 1.15, 4);
      function tk(sc) { var t = []; for (var v = sc.min; v <= sc.max + sc.step * 1e-6; v += sc.step) t.push(Math.round(v * 1e6) / 1e6); return t; }
      sx.ticks = tk(sx); sy2.ticks = tk(sy2);
      cTitle = st.cTitle === null || st.cTitle === undefined ? (m.xTitle || '') : st.cTitle; vTitle = st.vTitle === null || st.vTitle === undefined ? (m.yTitle || '') : st.vTitle;
      var sL = aLines(vTitle, H - top - bottom - 60), bL = aLines(cTitle, W - left - right - 40);
      // 縦横同じ縮尺のまま、短い方の軸の範囲を広げて、描く範囲いっぱいに使う（余白と、点の名前の重なりを減らす）
      var X0, X1, Y0, Y1, u, mx = 0, my = 0, tickW = maxOf(sy2.ticks.map(function (t) { return tw(fmtTick(t), st.fsTick, st); }));
      function fill(sc, c, half) { var st0 = nice(c - half, c + half, 5).step; sc.min = c - half; sc.max = c + half; sc.step = st0; sc.ticks = []; for (var v = Math.ceil(sc.min / st0 - 1e-9) * st0; v <= sc.max + st0 * 1e-9; v += st0) sc.ticks.push(Math.round(v * 1e6) / 1e6); }
      for (var pass = 0; pass < 2; pass++) {
        X0 = left + aRes(sL) + tickW + tickPad + 4; X1 = W - right - 6; Y0 = top + 6; Y1 = H - bottom - (st.fsTick + tickPad + 4) - aRes(bL);
        if (X1 - X0 < 40) X1 = X0 + 40; if (Y1 - Y0 < 40) Y1 = Y0 + 40;
        if (pass === 0) { mx = (sx.max + sx.min) / 2; my = (sy2.max + sy2.min) / 2; u = Math.min((X1 - X0) / (sx.max - sx.min), (Y1 - Y0) / (sy2.max - sy2.min)); }
        else u = Math.min((X1 - X0) / (sx.max - sx.min), (Y1 - Y0) / (sy2.max - sy2.min));
        fill(sx, mx, (X1 - X0) / 2 / u); fill(sy2, my, (Y1 - Y0) / 2 / u);
        tickW = maxOf(sy2.ticks.map(function (t) { return tw(fmtTick(t), st.fsTick, st); }));
      }
      var cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2;
      var x0 = X0, x1 = X1, y0 = Y0, y1 = Y1;
      plot = { x0: x0, y0: y0, x1: x1, y1: y1 };
      function px(v) { return cx + (v - mx) * u; } function py(v) { return cy - (v - my) * u; }
      sy2.ticks.forEach(function (t) { tick(x0, py(t), false); T(x0 - tickPad, py(t) + st.fsTick * 0.35, fmtTick(t), { anchor: 'end' }); });
      sx.ticks.forEach(function (t) { tick(px(t), y1, true); T(px(t), y1 + tickPad + st.fsTick * 0.85, fmtTick(t), { anchor: 'middle' }); });
      line(px(0), y0, px(0), y1, Math.max(0.5, st.lwGrid), '#9E9E9E', '4 3'); line(x0, py(0), x1, py(0), Math.max(0.5, st.lwGrid), '#9E9E9E', '4 3');
      var boxes = [], fsP = st.fsLabel + 1;
      function free(b) { if (b[0] < x0 || b[2] > x1 || b[1] < y0 || b[3] > y1) return false; return !boxes.some(function (q) { return b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]; }); }
      m.pts.forEach(function (p, si) {
        var qm = PS(p.name, null, colors[si] || '#000000'), col = fillOf(qm.fill);
        p.x.forEach(function (xv, i) {
          var X = px(xv), Y = py(p.y[i]), r = 4;
          if (qm.mk || qm.ms || qm.bc || isNum(qm.bw)) { mark(qm.mk || (si ? 'tri' : 'circle'), X, Y, qm.ms ? qm.ms / 2 : r, ' fill="' + col + '"' + edge(qm, 0.6) + qm.at + ' data-tip="' + esc(p.labels[i]) + '"'); boxes.push([X - r, Y - r, X + r, Y + r]); return; }
          if (si === 0) o.push('<circle cx="' + r1(X) + '" cy="' + r1(Y) + '" r="' + r + '" fill="' + col + '" stroke="#000000" stroke-width="0.6"' + qm.at + ' data-tip="' + esc(p.labels[i]) + '"/>');
          else o.push('<path d="M' + r1(X) + ' ' + r1(Y - r - 1) + 'L' + r1(X + r + 1) + ' ' + r1(Y + r) + 'L' + r1(X - r - 1) + ' ' + r1(Y + r) + 'Z" fill="' + col + '" stroke="#000000" stroke-width="0.6"' + qm.at + ' data-tip="' + esc(p.labels[i]) + '"/>');
          boxes.push([X - r, Y - r, X + r, Y + r]);
        });
      });
      m.pts.forEach(function (p, si) {
        p.x.forEach(function (xv, i) {
          var X = px(xv), Y = py(p.y[i]), s = p.labels[i], w = tw(s, fsP, st), h = fsP;
          var cand = [[X + 7, Y + h * 0.35, 'start'], [X - 7, Y + h * 0.35, 'end'], [X, Y - 8, 'middle'], [X, Y + h + 6, 'middle'], [X + 7, Y - 6, 'start'], [X + 7, Y + h + 2, 'start'], [X - 7, Y - 6, 'end'], [X - 7, Y + h + 2, 'end'],
            [X, Y - 8 - h, 'middle'], [X, Y + 2 * h + 8, 'middle'], [X + 7, Y - 6 - h, 'start'], [X - 7, Y - 6 - h, 'end'], [X + 7, Y + 2 * h + 4, 'start'], [X - 7, Y + 2 * h + 4, 'end']];
          var pick = null, best = null, bestOv = Infinity;
          function ov(b) { var a = 0; boxes.forEach(function (q) { var dx = Math.min(b[2], q[2]) - Math.max(b[0], q[0]), dy = Math.min(b[3], q[3]) - Math.max(b[1], q[1]); if (dx > 0 && dy > 0) a += dx * dy; }); if (b[0] < x0 || b[2] > x1 || b[1] < y0 || b[3] > y1) a += 1e6; return a; }
          for (var c = 0; c < cand.length; c++) { var q = cand[c], bx = q[2] === 'start' ? q[0] : q[2] === 'end' ? q[0] - w : q[0] - w / 2, b = [bx - 1, q[1] - h, bx + w + 1, q[1] + 2]; if (free(b)) { pick = q; break; } var a0 = ov(b); if (a0 < bestOv) { bestOv = a0; best = q; } }
          if (!pick) pick = best || cand[0];                                  // どこも空いていないときは、重なりのいちばん少ない位置にする
          var bx2 = pick[2] === 'start' ? pick[0] : pick[2] === 'end' ? pick[0] - w : pick[0] - w / 2; boxes.push([bx2 - 1, pick[1] - h, bx2 + w + 1, pick[1] + 2]);
          T(pick[0], pick[1], s, { size: fsP, anchor: pick[2], bold: si === 0, halo: true });
        });
      });
      frameAndAxes(x0, y0, x1, y1);
      drawBottomTitle(bL, (x0 + x1) / 2, 'cTitle', cTitle); drawSideTitle(sL, (y0 + y1) / 2, 'vTitle', vTitle);
    }
  }

  // ---- PNG にする。scale は解像度の倍率。画面と同じ大きさで貼り付けられるよう、解像度（dpi）の情報を書き込む
  var crcT = null;
  function crc32(u8, crc) { if (!crcT) { crcT = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } } crc = (crc === undefined ? 0 : crc) ^ 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) crc = crcT[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8); return (crc ^ 0xFFFFFFFF) >>> 0; }
  function withDpi(u8, dpi) {                                                     // IHDR の直後に pHYs を入れる
    var ppm = Math.round(dpi / 0.0254), ch = new Uint8Array(21), dv = new DataView(ch.buffer);
    dv.setUint32(0, 9); ch.set([112, 72, 89, 115], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); ch[16] = 1; dv.setUint32(17, crc32(ch.subarray(4, 17)));
    var out = new Uint8Array(u8.length + 21); out.set(u8.subarray(0, 33), 0); out.set(ch, 33); out.set(u8.subarray(33), 54); return out;
  }
  // dpi：PNG に書く解像度（印刷したときの大きさが決まる）。省略すると画面の 96 dpi × 倍率
  function toPng(svg, scale, dpi) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = function () {
        var c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        var g = c.getContext('2d'); g.scale(scale, scale); g.drawImage(img, 0, 0); URL.revokeObjectURL(url);
        c.toBlob(function (b) { if (!b) return reject(new Error(_t('画像にできませんでした。'))); b.arrayBuffer().then(function (ab) { resolve(new Blob([withDpi(new Uint8Array(ab), dpi || 96 * scale)], { type: 'image/png' })); }); }, 'image/png');
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error(_t('画像にできませんでした。'))); };
      img.src = url;
    });
  }
  window.Chart = { cleanTitle: cleanTitle, serIsOrd: serIsOrd, PATTERNS: PATTERNS, SEP: SEP, parsePat: parsePat, patBody: patBody, solidOf: solidOf, styled: styled, patInk: patInk, ordered: ordered, dimsOf: dimsOf, dimNames: dimNames, colorsFor: colorsFor, colorMode: colorMode, colorKeys: colorKeys, defaults: defaults, model: model, kinds: kinds, kindOf: kindOf, seriesFor: seriesFor, render: render, toPng: toPng, seriesColors: seriesColors, swatches: swatches, heatColor: heatColor, PALETTES: PALETTES, KIND_NAMES: KIND_NAMES, nice: nice, lerp: lerp, crc32: crc32, inkOn: inkOn };
})();
