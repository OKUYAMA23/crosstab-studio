// chart2.js ― 図の種類を増やした分：種類の一覧と、chart.js の道具（E）を使って描く図（chart.js のあとに読み込む）
(function () {
  'use strict';
  var C = window.Chart;
  Object.assign(C.KIND_NAMES, { strip: _k('1 本の帯'), donut: _k('ドーナツ'), lollipop: _k('点と線'), pareto: _k('パレート図'), cum: _k('累積の線'), diverge: _k('中央そろえ'), panels: _k('小さな図'),
    mosaic: _k('モザイク図'), dotcmp: _k('点の比較'), xline: _k('折れ線'), residbar: _k('残差の図'), flow: _k('流れ図'), violin: _k('バイオリン図'), boxpt: _k('箱ひげ＋点'), meanbar: _k('平均の棒'),
    slope: _k('前後の線'), diffhist: _k('差の分布'), density: _k('密度曲線'), ecdf: _k('累積分布'), qq: _k('Q–Q 図'), scatband: _k('散布図＋帯'), bubble: _k('バブル図'), radar: _k('レーダー'),
    corr: _k('相関の一覧'), scree: _k('固有値の図'), loadbar: _k('負荷量の棒'), coefbar: _k('係数の棒'), profdot: _k('平均の点の比較'), profline: _k('平均の折れ線') });
  C.KIND_TIPS = { strip: _k('全体を 1 本の帯にして、選択肢の割合を見せます。'), donut: _k('円グラフの中央を空けて、人数を書きます。'), lollipop: _k('棒の代わりに、細い線と点で値を示します。選択肢が多いときに見やすい図です。'),
    pareto: _k('多い順の棒に、累積の割合の線を重ねます。上位の選択肢だけで全体の何割を占めるかが分かります。'), cum: _k('回答の累計を線で示します。'), diverge: _k('賛成側と反対側を中央の線で左右に分けて比べます。順序のある回答に向きます。'),
    panels: _k('グループや設問ごとの小さな棒グラフを、同じ目盛りで並べます。'), mosaic: _k('帯の幅を人数、中の高さを割合にして、グループの大きさの違いも見せます。'), dotcmp: _k('回答ごとに、グループの割合を点で並べ、差の大きさを線の長さで見せます。'),
    xline: _k('順序のある項目（学年など）に沿った割合の変化を線で示します。'), residbar: _k('期待される値よりどれだけ多い・少ないかを、調整済み標準化残差の棒で示します。破線は有意の境です。'), flow: _k('同じ人の回答が、1 つ目から 2 つ目へどう変わったかを帯の太さで示します。'),
    violin: _k('分布の形を左右対称の面で示し、中に四分位と中央値を描きます。'), boxpt: _k('箱ひげ図に、1 人ずつの値を点で重ねます。'), meanbar: _k('平均を棒で、95% 信頼区間を誤差棒で示します。'), slope: _k('同じ人の 2 つの値を線で結びます。赤い線は平均です。'),
    diffhist: _k('同じ人の 2 つの値の差（1 つ目 − 2 つ目）の分布です。灰色の破線は 0、赤い線は差の平均です。'), density: _k('分布をなめらかな曲線で示します。グループの分布を重ねて比べられます。'), ecdf: _k('ある値以下の人が何割いるかを示します。区切り方に左右されません。'),
    qq: _k('値が正規分布に近いかを調べます。点が線に沿うほど、正規分布に近い分布です。'), scatband: _k('散布図に、回帰直線の 95% 信頼帯を重ねます。'), bubble: _k('同じ位置の人数を円の面積で示します。段階の値など、点が重なるときに向きます。'), radar: _k('選択肢を放射状に並べ、グループごとの割合を線で結びます。'),
    corr: _k('項目どうしの相関係数を一覧にし、強さを色で示します。'), scree: _k('相関行列の固有値を大きい順に結びます。因子の数を決める手がかりになります。破線は 1 です。'), loadbar: _k('因子ごとの負荷量を棒で示します。破線は 0.4 です。'), coefbar: _k('係数を棒で、95% 信頼区間を誤差棒で示します。'),
    profdot: _k('項目ごとに、グループの平均を点で並べます。横線は 95% 信頼区間です。'), profline: _k('項目を横に並べ、グループごとの平均を線で結びます。グループの特徴の形を比べられます。') };
  // 図の一覧の分類
  C.KIND_GROUPS = [[_k('割合'), ['stack100', 'strip', 'diverge', 'pie', 'donut', 'stack', 'mosaic']], [_k('比較'), ['bar', 'lollipop', 'pareto', 'group', 'dotcmp', 'panels', 'radar', 'profdot', 'profline', 'mean', 'meanbar', 'coef', 'coefbar', 'loadbar', 'residbar', 'wbar', 'cloud']],
    [_k('分布'), ['hist', 'density', 'box', 'boxpt', 'violin', 'ecdf', 'qq', 'diffhist']], [_k('関連'), ['heat', 'scatter', 'scatband', 'bubble', 'corr', 'scree', 'map', 'net']], [_k('変化'), ['line', 'cum', 'xline', 'slope', 'flow']]];
  C.LINEK = { line: 1, xline: 1, cum: 1, ecdf: 1, density: 1, radar: 1, scree: 1, profline: 1 };                         // 線で描く図（線の書式を選ぶ）
  C.MARKK = { scatter: 1, map: 1, mean: 1, coef: 1, dotcmp: 1, profdot: 1, lollipop: 1, qq: 1, scatband: 1, bubble: 1, slope: 1 };   // 点で描く図（点の書式を選ぶ）
  C.ALPHAK = { scatter: 1, scatband: 1, bubble: 1, slope: 1 };
  C.BARK = { stack100: 1, stack: 1, group: 1, bar: 1, box: 1, mean: 1, coef: 1, lollipop: 1, strip: 1, violin: 1, boxpt: 1, meanbar: 1, coefbar: 1 };   // 横向き・縦向きを選べる図
  C.VALK = { group: 1, bar: 1, heat: 1, pie: 1, line: 1, donut: 1, lollipop: 1, cum: 1, xline: 1, wbar: 1, hist: 1, map: 1, cloud: 1, net: 1 };            // 割合と人数を選べる図

  // その解析で使える図のうち、よく使うもの（リボンに並べる）
  C.recKinds = function (m) {
    var all = C.kinds(m), r = m.type === 'freq' ? (m.time ? ['line', 'cum', 'bar'] : m.multi ? ['bar', 'lollipop'] : ['bar', 'strip', 'pie'])
      : m.type === 'xtab' ? (m.paired ? ['heat', 'flow', 'stack100'] : m.sc ? ['stack100', 'scatter', 'group'] : ['stack100', 'group', 'heat', 'dotcmp'])
      : m.type === 'items' ? ['stack100', m.serOrd ? 'diverge' : 'panels', 'group', 'heat'] : m.type === 'prof' ? all : m.type === 'multi' ? ['group', 'dotcmp', 'radar'] : m.type === 'hist' ? ['hist', 'box', 'density']
      : m.type === 'box' ? (m.coef ? all : m.paired ? ['mean', 'slope', 'diffhist'] : m.prefer === 'mean' ? ['mean', 'boxpt', 'box'] : ['box', 'boxpt', 'violin']) : all;
    return r.filter(function (k) { return all.indexOf(k) >= 0; }).slice(0, 4);
  };
  // 使えない図と、その理由
  C.offKinds = function (m) {
    var all = C.kinds(m), o = [];
    function no(k, why) { if (all.indexOf(k) < 0) o.push([k, why]); }
    if (m.type === 'freq' && m.multi) { no('pie', _t('複数回答は合計が 100% を超えるため、円で表せません。')); no('strip', _t('複数回答は合計が 100% を超えるため、1 本の帯で表せません。')); no('pareto', _t('複数回答は合計が 100% を超えるため、累積の割合を出せません。')); }
    if (m.type === 'xtab' || m.type === 'items') no('diverge', _t('回答が「順序あり」の質問で使えます。列の種類は「データ」タブで変えられます。'));
    if (m.type === 'xtab') { no('xline', _t('行の質問が「順序あり」で、項目が 3 つ以上のときに使えます。')); no('residbar', _t('残差を計算する解析（カイ二乗検定など）で使えます。')); no('flow', _t('同じ人の 2 つの回答を比べる解析（マクネマー検定、ウィルコクソンの符号付順位検定）で使えます。')); }
    if (m.type === 'multi') no('radar', _t('選択肢が 3〜12 個のときに使えます。'));
    if (m.type === 'box' && !m.coef) { no('slope', _t('同じ人の 2 つの値を比べる解析（対応のある t 検定）で使えます。')); no('diffhist', _t('同じ人の 2 つの値を比べる解析（対応のある t 検定）で使えます。')); no('mean', _t('平均を比べる解析（t 検定、分散分析）で使えます。')); }
    if (m.type === 'scatter') no('scatband', _t('回帰直線を引く解析（ピアソンの相関係数）で使えます。'));
    return o;
  };

  // ---------------- 計算の道具
  function sum(a) { return a.reduce(function (s, v) { return s + (+v || 0); }, 0); }
  function mean(a) { return sum(a) / a.length; }
  function sorted(a) { return a.slice().sort(function (x, y) { return x - y; }); }
  function quant(s, p) { var h = (s.length - 1) * p, i = Math.floor(h); return s[i] + (h - i) * ((i + 1 < s.length ? s[i + 1] : s[i]) - s[i]); }   // R の既定（type 7）と同じ
  function sdOf(a) { var m = mean(a); return Math.sqrt(sum(a.map(function (v) { return (v - m) * (v - m); })) / Math.max(1, a.length - 1)); }
  function bw(a) { var s = sorted(a), sd = sdOf(a), iq = (quant(s, 0.75) - quant(s, 0.25)) / 1.34, lo = Math.min(sd, iq) || sd || Math.abs(a[0]) || 1; return 0.9 * lo * Math.pow(a.length, -0.2); }   // R の bw.nrd0 と同じ
  function kde(a, xs) { var h = bw(a), k = 1 / (a.length * h * Math.sqrt(2 * Math.PI)); return xs.map(function (x) { var t = 0; for (var i = 0; i < a.length; i++) { var z = (x - a[i]) / h; if (z < 8 && z > -8) t += Math.exp(-z * z / 2); } return t * k; }); }
  function qnorm(p) {                                                              // 標準正規分布の分位点（Acklam の近似。相対誤差 1.2e-9 未満）
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    var c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], q, r;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - 0.02425) return -qnorm(1 - p);
    q = p - 0.5; r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  C.stat = { quant: quant, bw: bw, kde: kde, qnorm: qnorm };
  function seq(a, b, n) { var o = []; for (var i = 0; i < n; i++) o.push(a + (b - a) * i / (n - 1)); return o; }
  // 差の分布：整数で範囲が狭いときは値ごと、それ以外はスタージェスの公式で区切る
  C.diffModel = function (m, lang) {
    var a = m.box[0].raw, b = m.box[1].raw, d = a.map(function (v, i) { return Math.round((v - b[i]) * 1e9) / 1e9; }), lo = Math.min.apply(null, d), hi = Math.max.apply(null, d), E = [], v, int = d.every(function (x) { return x === Math.round(x); }) && hi - lo <= 20;
    if (int) for (v = lo; v <= hi + 1; v++) E.push(v - 0.5); else { var nc = C.nice(lo, hi, Math.ceil(Math.log2(d.length) + 1)); for (v = nc.min; v <= nc.max + nc.step * 1e-6; v += nc.step) E.push(Math.round(v * 1e6) / 1e6); }
    var cnt = E.slice(1).map(function () { return [0]; });
    d.forEach(function (x) { for (var i = 0; i < cnt.length; i++) if (x < E[i + 1] || i === cnt.length - 1) { cnt[i][0]++; return; } });
    return { type: 'hist', edges: E, counts: cnt, series: ['diff'], cats: [], xTitle: (lang === 'en' ? 'Difference (' : '差（') + m.cats[0] + ' − ' + m.cats[1] + (lang === 'en' ? ')' : '）'), seriesTitle: '', intBins: int, vlines: [[0, '#7F7F7F', '4 3'], [mean(d), '#C00000', null]] };
  };

  // ---------------- 軸
  // A：{ cats: [名前], n: [人数] } か { sc: 目盛り, fmt }。el は軸の名前の場所（'vTitle'・'cTitle'）、auto は自動の名前
  function ttl(E, a) { var v = E.st[a.el]; return v === null || v === undefined ? (a.auto || '') : v; }
  function frame(E, X, Y) {
    var st = E.st, fs = st.fsTick, lh = fs * 1.25, xt = ttl(E, X), yt = ttl(E, Y), f = {}, yl = [], yw;
    var HD = Y.cats && Y.hd ? E.headsOf(E.m, true) : E.headsOf({ cats: [] }, false), hh = Y.cats && Y.hd ? Math.round(fs * 1.25 + 13) : 0, dn = function (c) { return Y.hd ? HD.name(c) : c; };
    f.off = function (i) { return hh ? HD.off[i] * hh : 0; };
    function catLines(a, w, max) { return a.cats.map(function (c, i) { var l = E.clamp(E.wrap(a.hd ? dn(c) : a.sig ? a.sig(c) : c, w), Math.max(1, max - (a.n ? 1 : 0)), w); return a.n ? l.concat('(' + E.L.n + a.n[i] + ')') : l; }); }
    var sL = E.aLines(yt, E.H - E.top - E.bottom - 60), bL = E.aLines(xt, E.W - E.left - E.right - 40);
    if (Y.cats) { yw = Math.min(E.W * 0.3, E.maxOf(Y.cats.map(function (c) { return E.tw(dn(c)); }))) + 2; yl = catLines(Y, yw, 9); yw = E.maxOf(yl.map(function (l) { return E.maxOf(l.map(E.tw)); })); } else yw = E.maxOf(Y.sc.ticks.map(function (t) { return E.tw((Y.fmt || E.fmtTick)(t)); }));
    f.x0 = E.left + E.aRes(sL) + yw + E.tickPad + 4; f.x1 = Math.max(f.x0 + 30, E.W - E.right - (X.cats ? 0 : E.tw((X.fmt || E.fmtTick)(X.sc.max)) / 2)); f.y0 = E.top + (Y.cats ? 0 : fs * 0.5) + (X.head || 0);
    var xl = X.cats ? (X.widths ? X.cats.map(function (c, i) { var w = Math.max(fs * 2.4, X.widths[i] * (f.x1 - f.x0) - 6), l = E.clamp(E.wrap(c, w), 4, w); return X.n && w > E.tw('(' + E.L.n + X.n[i] + ')') ? l.concat('(' + E.L.n + X.n[i] + ')') : l; }) : catLines(X, Math.max(fs, (f.x1 - f.x0) / X.cats.length - 6), 4)) : null;
    f.y1 = Math.max(f.y0 + 30, E.H - E.bottom - (X.cats ? E.maxOf(xl.map(function (l) { return l.length; })) * lh : fs) - E.tickPad - 4 - E.aRes(bL)); E.setPlot(f);
    if (Y.cats && Y.cats.length) { var most = Math.max(1, Math.floor(((f.y1 - f.y0 - HD.n * hh) / Y.cats.length - 2) / lh)); if (yl.some(function (l) { return l.length > most; })) yl = catLines(Y, yw, most); }
    f.xb = X.cats ? (f.x1 - f.x0) / X.cats.length : 0; f.yb = Y.cats ? (f.y1 - f.y0 - HD.n * hh) / Y.cats.length : 0;
    f.px = function (v) { return f.x0 + (v - X.sc.min) / (X.sc.max - X.sc.min) * (f.x1 - f.x0); }; f.py = function (v) { return f.y1 - (v - Y.sc.min) / (Y.sc.max - Y.sc.min) * (f.y1 - f.y0); };
    var show;
    if (hh) HD.t.forEach(function (t, i) { if (t) E.T(f.x0 - E.tickPad - 1 - yw, f.y0 + f.off(i) + f.yb * i - hh + fs + 4, t, { bold: true, halo: true, at: ' data-head="' + E.esc(Y.cats[i]) + '"' }); });
    if (Y.cats) yl.forEach(function (l, i) { E.TL(f.x0 - E.tickPad - 1, f.y0 + f.off(i) + f.yb * (i + 0.5) - (l.length - 1) * lh / 2 + fs * 0.35, l, { anchor: 'end', at: ' data-cl="' + E.esc(Y.keys ? Y.keys[i] : Y.cats[i]) + '"' }); });
    else { show = E.thin(Y.sc.ticks, (f.y1 - f.y0) / Math.max(1, Y.sc.ticks.length - 1), function () { return fs; }); Y.sc.ticks.forEach(function (t, i) { var y = f.py(t); if (E.gridOn && t !== Y.sc.min) E.line(f.x0, y, f.x1, y, st.lwGrid, st.gridColor, E.gridDash); E.tick(f.x0, y, false); if (show(i)) E.T(f.x0 - E.tickPad, y + fs * 0.35, (Y.fmt || E.fmtTick)(t), { anchor: 'end' }); }); }
    if (X.cats) { var at = 0; xl.forEach(function (l, i) { var w = X.widths ? X.widths[i] : 1 / X.cats.length, c = f.x0 + (at + w / 2) * (f.x1 - f.x0); at += w; E.TL(c, f.y1 + E.tickPad + fs * 0.9, l, { anchor: 'middle', at: X.key === null ? '' : ' data-cl="' + E.esc(X.cats[i]) + '"' }); }); }
    else { show = E.thin(X.sc.ticks, (f.x1 - f.x0) / Math.max(1, X.sc.ticks.length - 1), function (t) { return E.tw((X.fmt || E.fmtTick)(t)); }); X.sc.ticks.forEach(function (t, i) { var x = f.px(t); if (E.gridOn && Y.cats && t !== X.sc.min) E.line(x, f.y0, x, f.y1, st.lwGrid, st.gridColor, E.gridDash); E.tick(x, f.y1, true); if (show(i)) E.T(x, f.y1 + E.tickPad + fs * 0.85, (X.fmt || E.fmtTick)(t), { anchor: 'middle' }); }); }
    f.end = function () { E.frameAndAxes(f.x0, f.y0, f.x1, f.y1); E.drawBottomTitle(bL, (f.x0 + f.x1) / 2, X.el, xt); E.drawSideTitle(sL, (f.y0 + f.y1) / 2, Y.el, yt); };
    return f;
  }
  function shares(m) {                                                             // 割合（%）の表。行ごと（転置した表は列ごと）
    if (m.type === 'multi') return m.pct.map(function (r) { return r.map(function (v) { return v * 100; }); });
    var ct = m.series.map(function (_, j) { return sum(m.count.map(function (r) { return r[j]; })); });
    return m.count.map(function (r) { var t = sum(r); return r.map(function (v, j) { var b = m.pctCol ? ct[j] : t; return b ? v / b * 100 : 0; }); });
  }
  function dotAttr(E, q, w) { return ' fill="' + E.fillOf(/^pat:/.test(q.fill) ? C.solidOf(q.fill) : q.fill) + '"' + E.edge(q, w === undefined ? Math.min(1, E.st.lwBar) : w) + q.at; }
  function curve(E, q, pts, tip, close, dw) {                                      // 線（系列の線の書式を使う）
    var col = E.fillOf(/^pat:/.test(q.fill) ? C.solidOf(q.fill) : q.fill), lw = +q.lw || dw || Math.max(1.5, E.st.lwAxis * 1.5), d = E.DASH[q.dash];
    E.o.push('<path d="' + pts.map(function (p, i) { return (i ? 'L' : 'M') + E.r1(p[0]) + ' ' + E.r1(p[1]); }).join('') + (close ? 'Z' : '') + '" fill="none" stroke="' + col + '" stroke-width="' + lw + '"' + (d ? ' stroke-dasharray="' + d + '"' : '') + ' stroke-linejoin="round"' + q.at + (tip ? ' data-tip="' + E.esc(tip) + '"' : '') + '/>');
    return col;
  }
  function num(v, d) { var s = (+v).toFixed(d === undefined ? 2 : d); return /^-0\.?0*$/.test(s) ? s.slice(1) : s; }
  function neat(v) { return String(Math.round(v * 100) / 100); }

  var EX = C.EX = {};
  // ---- 中央そろえの帯：前半の回答を左、後半を右に。段階が奇数のときは、真ん中の回答を左右に半分ずつ置く
  EX.diverge = { rows: true, out: true, draw: function (E) {
    var m = E.m, P = shares(m), ns = m.series.length, h = Math.floor(ns / 2), left = P.map(function (r) { return sum(r.slice(0, h)) + (ns % 2 ? r[h] / 2 : 0); }), tot = m.count.map(sum);
    var mx = Math.max.apply(null, left.concat(left.map(function (l, i) { return tot[i] ? 100 - l : 0; }))), s0 = E.nice(0, Math.max(10, mx), 4), sc = E.scaleFor(E.st, 0, 0, { min: -s0.max, max: s0.max, step: s0.step });
    var f = frame(E, { sc: sc, fmt: function (t) { return E.fmtTick(Math.abs(t)); }, el: 'vTitle', auto: E.L.pct }, { cats: m.cats, hd: true, n: E.st.showN ? tot : null, el: 'cTitle', auto: m.catTitle }), th = f.yb * E.barW, fsL = E.st.fsLabel, sh = 0, out = false;
    // 狭い区切りの値は、棒の上へ引き出す（その分だけ棒を細くする）
    if (E.st.labels && E.st.labelOut !== false && f.yb - fsL - 7 > fsL + 3 && P.some(function (r, i) { return r.some(function (p, j) { return m.count[i][j] && p / (sc.max - sc.min) * (f.x1 - f.x0) <= E.twL(E.labelText(m.count[i][j], p, false)) + 4; }); })) { out = true; th = Math.min(th, f.yb - fsL - 7); sh = Math.min((f.yb - th) / 2, (fsL + 5) / 2); }
    m.cats.forEach(function (c, i) {
      var x = -left[i], y = f.y0 + f.off(i) + f.yb * i + (f.yb - th) / 2 + sh, outL = [];
      P[i].forEach(function (p, j) {
        if (!m.count[i][j]) return; var a = f.px(Math.max(sc.min, Math.min(sc.max, x))), b = f.px(Math.max(sc.min, Math.min(sc.max, x + p))), q = E.PS(m.series[j], c, E.colors[j]), lab = E.labelText(m.count[i][j], p, false), tip = E.tip(c, E.dispS[j], m.count[i][j], p); x += p;
        E.rect(a, y, b - a, th, q.fill, tip, q.at, q);
        if (E.st.labels) { if (b - a > E.twL(lab) + 4 && th > E.st.fsLabel + 2) E.T((a + b) / 2, y + th / 2 + E.st.fsLabel * 0.35, lab, { size: E.st.fsLabel, anchor: 'middle', fill: C.inkOn(q.fill), halo: E.isPat(q.fill), tip: tip, at: q.at }); else if (out) outL.push({ p: (a + b) / 2, s: lab, w: E.twL(lab), tip: tip, at: q.at }); else E.omit(); }
      });
      if (outL.length) E.pullOut(outL, true, y, [f.x0 + 2, f.x1 + 12], fsL);
    });
    f.end(); E.line(f.px(0), f.y0, f.px(0), f.y1, Math.max(1, E.st.lwAxis), '#000000');
  } };
  // ---- 点の比較：行（回答・選択肢）ごとに、グループの割合を点で並べ、最小と最大を線で結ぶ
  EX.dotcmp = { rows: true, draw: function (E) {
    var m = E.m, P = shares(m), hi = Math.max.apply(null, [].concat.apply([], P).concat([1])), nz = E.nice(0, hi * 1.06, 5), f = frame(E, { sc: E.scaleFor(E.st, 0, 0, nz.max > 100 ? { min: 0, max: 100, step: 20 } : nz), el: 'vTitle', auto: m.type === 'multi' ? E.L.mpct : E.L.pct }, { cats: m.cats, hd: true, el: 'cTitle', auto: m.catTitle }), dec = E.dec;
    m.cats.forEach(function (c, i) {
      var y = f.y0 + f.off(i) + f.yb * (i + 0.5), r = P[i], lo = Math.min.apply(null, r), h2 = Math.max.apply(null, r);
      E.line(f.x0, y, f.x1, y, E.st.lwGrid, '#E0E0E0'); E.line(f.px(lo), y, f.px(h2), y, Math.max(2, E.st.lwAxis * 2), '#A6A6A6');
      r.forEach(function (v, j) { var q = E.PS(m.series[j], c, E.colors[j]); E.mark(q.mk, f.px(v), y, q.ms ? q.ms / 2 : 5, dotAttr(E, q) + ' data-tip="' + E.esc(E.tip(c, E.dispS[j], m.count[i][j], v)) + '"'); });
      if (E.st.labels && r.length === 2 && h2 === lo) E.T(f.px(lo) + 10, y + E.st.fsLabel * 0.35, lo.toFixed(dec) + '%', { size: E.st.fsLabel, halo: true });
      if (E.st.labels && r.length === 2 && h2 > lo) { var a = lo.toFixed(dec) + '%', b = h2.toFixed(dec) + '%'; var rs = m.series.map(function (s, j) { var q = E.PS(s, c, E.colors[j]); return q.ms ? q.ms / 2 : 5; }), ro = rs[r[0] === lo ? 0 : 1] + 4, rh = rs[r[0] === lo ? 1 : 0] + 4; if (f.px(lo) - f.x0 > E.twL(a) + ro + 3) E.T(f.px(lo) - ro, y + E.st.fsLabel * 0.35, a, { size: E.st.fsLabel, anchor: 'end', halo: true }); else if (f.yb > E.st.fsLabel * 2 + ro * 2) E.T(Math.max(f.x0 + 3, f.px(lo) - E.twL(a) / 2), y - ro - 1, a, { size: E.st.fsLabel, halo: true }); else E.omit(); if (f.px(h2) + rh + E.twL(b) < E.W - 2) E.T(f.px(h2) + rh, y + E.st.fsLabel * 0.35, b, { size: E.st.fsLabel, halo: true }); else E.omit(); }
    });
    f.end();
  } };
  // ---- 残差の図：調整済み標準化残差。破線は有意の境
  EX.residbar = { rows: true, grp: true, draw: function (E) {
    var m = E.m, cr = m.crit || 1.96, mx = Math.max.apply(null, [].concat.apply([], m.resid).map(Math.abs).concat([cr * 1.15])), s0 = E.nice(0, mx * (E.st.labels ? 1.15 : 1), 3), sc = E.scaleFor(E.st, 0, 0, { min: -s0.max, max: s0.max, step: s0.step }), ns = m.series.length;
    var f = frame(E, { sc: sc, el: 'vTitle', auto: E.L.resid }, { cats: m.cats, el: 'cTitle', auto: m.catTitle }), th = f.yb * E.barW, t = th / ns;
    m.cats.forEach(function (c, i) { m.resid[i].forEach(function (v, j) {
      var q = E.PS(m.series[j], c, E.colors[j]), y = f.y0 + f.yb * i + (f.yb - th) / 2 + t * j, a = f.px(0), b = f.px(Math.max(sc.min, Math.min(sc.max, v))), s = num(v);
      E.rect(Math.min(a, b), y, Math.abs(b - a), t, q.fill, c + ' / ' + E.dispS[j] + _t('：') + s, q.at, q);
      if (E.st.labels) { if (t < E.st.fsLabel * 0.95) E.omit(); else E.T(b + (v < 0 ? -4 : 4), y + t / 2 + E.st.fsLabel * 0.35, s, { size: E.st.fsLabel, anchor: v < 0 ? 'end' : 'start', halo: true }); }
    }); if (i) E.line(f.x0, f.y0 + f.yb * i, f.x1, f.y0 + f.yb * i, E.st.lwGrid, '#D9D9D9'); });
    [-cr, cr].forEach(function (v) { if (v > sc.min && v < sc.max) E.line(f.px(v), f.y0, f.px(v), f.y1, Math.max(0.75, E.st.lwAxis), '#C00000', '4 3'); });
    f.end(); E.line(f.px(0), f.y0, f.px(0), f.y1, Math.max(0.75, E.st.lwAxis), '#000000');
  } };
  // ---- モザイク図：幅＝グループの人数、高さ＝割合
  EX.mosaic = { out: true, draw: function (E) {
    var m = E.m, P = shares(m), tot = m.count.map(sum), n = sum(tot) || 1, f = frame(E, { cats: m.cats, widths: tot.map(function (t) { return t / n; }), n: E.st.showN ? tot : null, el: 'cTitle', auto: m.catTitle }, { sc: { min: 0, max: 100, step: 20, ticks: [0, 20, 40, 60, 80, 100] }, el: 'vTitle', auto: E.L.pct }), x = f.x0, H = f.y1 - f.y0;
    m.cats.forEach(function (c, i) {
      var w = tot[i] / n * (f.x1 - f.x0), y = f.y1; if (!w) return;
      P[i].forEach(function (p, j) {
        if (!m.count[i][j]) return; var h = p / 100 * H, q = E.PS(m.series[j], c, E.colors[j]), lab = E.labelText(m.count[i][j], p, false), tip = E.tip(c, E.dispS[j], m.count[i][j], p), g = Math.min(1.5, w / 6); y -= h; E.rect(x + g, y, w - g * 2, h, q.fill, tip, q.at, q);
        if (E.st.labels) { if (w - g * 2 > E.twL(lab) + 3 && h > E.st.fsLabel + 3) E.T(x + w / 2, y + h / 2 + E.st.fsLabel * 0.35, lab, { size: E.st.fsLabel, anchor: 'middle', fill: C.inkOn(q.fill), halo: E.isPat(q.fill), tip: tip, at: q.at }); else E.omit(); }
      }); x += w;
    }); f.end();
  } };
  // ---- 小さな図の並列：列＝グループ（設問・因子）、行＝回答（項目）。目盛りはそろえる
  function grid(E, cols, rows, val, o) {
    var st = E.st, fs = st.fsTick, lh = fs * 1.25, lw = Math.min(E.W * 0.28, E.maxOf(rows.map(E.tw))) + 2, rl = rows.map(function (r) { return E.wrap(r, lw); }); lw = E.maxOf(rl.map(function (l) { return E.maxOf(l.map(E.tw)); }));
    var x0 = E.left + lw + 8, tE = o.sc.ticks, gp = Math.max(14, (E.tw(E.fmtTick(tE[0])) + E.tw(E.fmtTick(tE[tE.length - 1]))) / 2 + 8), av = E.W - E.right - x0, nc = Math.max(1, Math.min(cols.length, Math.floor((av + gp) / (90 + gp)))), nr = Math.ceil(cols.length / nc), pw = (av - gp * (nc - 1)) / nc, tl = cols.map(function (c, i) { var l = E.clamp(E.wrap(c, pw), 5, pw); return o.n ? l.concat('(' + E.L.n + o.n[i] + ')') : l; }), th = E.maxOf(tl.map(function (l) { return l.length; })) * lh + 4;
    var need = E.maxOf(rl.map(function (l) { return l.length; })) * lh + 5, xt = ttl(E, { el: 'vTitle', auto: o.title }), bL = E.aLines(xt, av), foot = fs + E.tickPad + 6, rowH = Math.max(need, st.labels ? (st.fsLabel + 3) / E.barW : 10);
    if (E.sizing) return Math.ceil(E.top + E.bottom + nr * (th + foot + rows.length * rowH + 8) + E.aRes(bL));
    var ph = (E.H - E.top - E.bottom - E.aRes(bL)) / nr, sc = o.sc, tk = sc.ticks; E.setPlot({ x0: x0, y0: E.top, x1: x0 + av, y1: E.H - E.bottom });
    cols.forEach(function (c, i) {
      var cx = i % nc, cy = Math.floor(i / nc), X = x0 + cx * (pw + gp), Y = E.top + cy * ph + th, H = Math.max(10, ph - th - foot - 4), b = H / rows.length, t = b * E.barW; function px(v) { return X + (Math.max(sc.min, Math.min(sc.max, v)) - sc.min) / (sc.max - sc.min) * pw; }
      tl[i].forEach(function (l, k) { E.T(X + pw / 2, Y - th + fs + k * lh, l, { anchor: 'middle', bold: !(o.n && k === tl[i].length - 1), at: o.cl ? ' data-cl="' + E.esc(c) + '"' : '' }); });
      if (!cx) rl.forEach(function (l, j) { E.TL(x0 - 6, Y + b * (j + 0.5) - (l.length - 1) * lh / 2 + fs * 0.35, l, { anchor: 'end' }); });
      var sh = E.thin(tk, pw / Math.max(1, tk.length - 1), function (v) { return E.tw(E.fmtTick(v)); });
      tk.forEach(function (v, k) { if (E.gridOn && v !== sc.min) E.line(px(v), Y, px(v), Y + H, st.lwGrid, st.gridColor, E.gridDash); E.tick(px(v), Y + H, true); if (sh(k)) E.T(px(v), Y + H + E.tickPad + fs * 0.85, E.fmtTick(v), { anchor: 'middle' }); });
      rows.forEach(function (r, j) {
        var z = val(i, j), a = px(Math.max(sc.min, 0)), e = px(z.v), y = Y + b * j + (b - t) / 2, w = E.twL(z.lab); E.rect(Math.min(a, e), y, Math.abs(e - a), t, z.q.fill, z.tip, z.q.at, z.q); if (!st.labels) return;
        if (t < st.fsLabel * 0.95) { E.omit(); return; }
        if (z.v < 0) E.T(a + 4, y + t / 2 + st.fsLabel * 0.35, z.lab, { size: st.fsLabel, halo: true }); else if (X + pw - e >= w + 4) E.T(e + 4, y + t / 2 + st.fsLabel * 0.35, z.lab, { size: st.fsLabel, halo: true }); else if (e - a > w + 6) E.T(e - 4, y + t / 2 + st.fsLabel * 0.35, z.lab, { size: st.fsLabel, anchor: 'end', fill: C.inkOn(z.q.fill), halo: E.isPat(z.q.fill) }); else E.omit();
      });
      (o.ref || []).forEach(function (v) { if (v > sc.min && v < sc.max) E.line(px(v), Y, px(v), Y + H, Math.max(0.75, st.lwAxis), '#7F7F7F', '4 3'); });
      E.frameAndAxes(X, Y, X + pw, Y + H); if (sc.min < 0) E.line(px(0), Y, px(0), Y + H, st.lwAxis);
    });
    E.drawBottomTitle(bL, x0 + av / 2, 'vTitle', xt);
  }
  function panels(E) {
    var m = E.m, P = shares(m), hi = Math.max.apply(null, [].concat.apply([], P).concat([1])), nz = E.nice(0, hi, 3); if (nz.max > 100) nz = { min: 0, max: 100, step: 50 };
    return grid(E, m.cats, m.series.map(function (s, j) { return E.dispS[j]; }), function (i, j) { return { v: P[i][j], lab: E.labelText(m.count[i][j], P[i][j], false), q: E.PS(m.series[j], m.cats[i], E.colors[j]), tip: E.tip(m.cats[i], E.dispS[j], m.count[i][j], P[i][j]) }; }, { sc: E.scaleFor(E.st, 0, 0, nz), n: E.st.showN && m.type !== 'multi' ? m.count.map(sum) : null, title: m.type === 'multi' ? E.L.mpct : E.L.pct, cl: true });
  }
  EX.panels = { noLegend: true, size: panels, draw: panels };
  function loads(E) {
    var m = E.m, top = Math.max.apply(null, [].concat.apply([], m.load).map(Math.abs)) > 1 ? 1.5 : 1, neg = m.load.some(function (r) { return r.some(function (v) { return v < 0; }); }), cs = E.seriesColors(m.facs);
    return grid(E, m.facs, m.names, function (i, j) { var v = m.load[j][i]; return { v: v, lab: num(v), q: E.PS(m.facs[i], m.names[j], cs[i]), tip: m.facs[i] + ' / ' + m.names[j] + _t('：') + num(v) }; }, { sc: E.scaleFor(E.st, 0, 0, { min: neg ? -top : 0, max: top, step: 0.5 }), title: E.en ? 'Factor loading' : '因子負荷量', ref: neg ? [-0.4, 0.4] : [0.4] });
  }
  EX.loadbar = { noLegend: true, size: loads, draw: loads };
  // ---- 固有値の図（スクリープロット）
  EX.scree = { noLegend: true, draw: function (E) {
    var ev = E.m.eig, q = E.PS('pt', null, E.seriesColors(['pt'])[0]), f = frame(E, { cats: ev.map(function (_, i) { return String(i + 1); }), key: null, el: 'cTitle', auto: E.en ? 'Component number' : '固有値の番号' }, { sc: E.scaleFor(E.st, 0, 0, E.nice(0, Math.max.apply(null, ev.concat([1.2])), 5)), el: 'vTitle', auto: E.en ? 'Eigenvalue' : '固有値' });
    var pts = ev.map(function (v, i) { return [f.x0 + f.xb * (i + 0.5), f.py(v)]; }); E.line(f.x0, f.py(1), f.x1, f.py(1), Math.max(0.75, E.st.lwAxis), '#C00000', '4 3'); var col = curve(E, q, pts);
    pts.forEach(function (p, i) { E.mark(q.mk, p[0], p[1], q.ms ? q.ms / 2 : 4, ' fill="' + col + '" stroke="#FFFFFF" stroke-width="0.8"' + q.at + ' data-tip="' + num(ev[i]) + '"'); if (E.st.labels) E.T(p[0] + 6, p[1] - 6, num(ev[i]), { size: E.st.fsLabel, halo: true }); }); f.end();
  } };
  // ---- 相関の一覧：左下の三角に相関係数。列は番号で示す
  EX.corr = { noLegend: true, size: function (E) { return Math.ceil(E.top + E.bottom + E.st.fsTick * 2 + E.m.names.length * Math.max(24, E.st.fsLabel + 10)); }, draw: function (E) {
    var m = E.m, n = m.names.length, fs = E.st.fsTick, lh = fs * 1.25, nm = m.names.map(function (s, i) { return (i + 1) + '. ' + s; }), lw = Math.min(E.W * 0.36, E.maxOf(nm.map(E.tw))) + 2, bar = 60, y0 = E.top + 4, y1 = E.H - E.bottom - fs * 1.6, x0 = E.left + lw + 6, x1 = E.W - E.right - bar, cw = (x1 - x0) / n, ch = (y1 - y0) / n, big = cw > E.twL('−0.00') + 2 && ch > E.st.fsLabel + 2;
    E.setPlot({ x0: x0, y0: y0, x1: x1, y1: y1 }); function col(r) { return C.heatColor(E.st, 'resid', (r + 1) / 2); }
    for (var i = 0; i < n; i++) { E.TL(x0 - 6, y0 + ch * (i + 0.5) + fs * 0.35 - (E.clamp(E.wrap(nm[i], lw), Math.max(1, Math.floor(ch / lh)), lw).length - 1) * lh / 2, E.clamp(E.wrap(nm[i], lw), Math.max(1, Math.floor(ch / lh)), lw), { anchor: 'end' }); E.T(x0 + cw * (i + 0.5), y1 + fs * 1.15, String(i + 1), { anchor: 'middle' });
      for (var j = 0; j <= i; j++) { var r = m.corr[i][j]; E.rect(x0 + cw * j, y0 + ch * i, cw, ch, i === j ? '#D9D9D9' : col(r), nm[i] + ' / ' + nm[j] + _t('：') + 'r = ' + num(r)); if (i !== j && E.st.labels) { if (big) E.T(x0 + cw * (j + 0.5), y0 + ch * (i + 0.5) + E.st.fsLabel * 0.35, num(r), { size: E.st.fsLabel, anchor: 'middle', fill: C.inkOn(col(r)) }); else E.omit(); } } }
    var bx = x1 + 16, bl = Math.min(y1 - y0, 180), k; for (k = 0; k < 24; k++) E.o.push('<rect x="' + E.r1(bx) + '" y="' + E.r1(y0 + bl * (1 - (k + 1) / 24)) + '" width="12" height="' + E.r1(bl / 24 + 0.6) + '" fill="' + col((k + 0.5) / 12 - 1) + '"/>');
    E.o.push('<rect x="' + E.r1(bx) + '" y="' + E.r1(y0) + '" width="12" height="' + E.r1(bl) + '" fill="none" stroke="#000000" stroke-width="0.75"/>'); [1, 0, -1].forEach(function (v) { E.T(bx + 17, y0 + bl * (1 - v) / 2 + fs * 0.35, String(v)); }); E.T(bx, y0 + bl + fs * 1.6, 'r');
  } };
  // ---- 変化の流れ図：左が 1 つ目の回答、右が 2 つ目の回答。帯の太さが人数
  EX.flow = { noLegend: true, draw: function (E) {
    var m = E.m, fs = E.st.fsTick, n = sum(m.count.map(sum)) || 1, L = m.count.map(sum), R = m.series.map(function (_, j) { return sum(m.count.map(function (r) { return r[j]; })); }), cs = E.seriesColors(m.series), lh = fs * 1.25, gap = 8;
    function names(a, t) { return a.map(function (s, i) { return [s, t[i] + ' (' + (t[i] / n * 100).toFixed(E.dec) + '%)']; }); }
    var nl = names(m.cats, L), nr = names(m.series, R), mw = E.W * 0.27, wl = Math.min(mw, E.maxOf(nl.map(wide(L)))), wr = Math.min(mw, E.maxOf(nr.map(wide(R))));
    function wide(t) { return function (a, i) { return Math.max(E.tw(a[0] + ' ' + t[i]), E.tw(a[1])) + 2; }; }
    function T1(el, a) { return ttl(E, { el: el, auto: a }); } var tw2 = E.W * 0.42, tL = E.aLines(T1('cTitle', m.catTitle), tw2), tR = E.aLines(T1('vTitle', m.seriesTitle), tw2), la = E.st.fsAxis * 1.25, y0 = E.top + Math.max(tL.length, tR.length) * la + fs + 8, y1 = E.H - E.bottom - 4, x0 = E.left + wl + 8, x1 = E.W - 14 - wr - 8, nb = 14;
    tL.forEach(function (l, k) { E.T(E.left, E.top + E.st.fsAxis + k * la, l, { size: E.st.fsAxis, bold: true, el: 'cTitle', full: T1('cTitle', m.catTitle) }); }); tR.forEach(function (l, k) { E.T(E.W - 14, E.top + E.st.fsAxis + k * la, l, { size: E.st.fsAxis, bold: true, anchor: 'end', el: 'vTitle', full: T1('vTitle', m.seriesTitle) }); });
    E.setPlot({ x0: x0, y0: y0, x1: x1, y1: y1 });
    var live = Math.max(L.filter(Boolean).length, R.filter(Boolean).length), u = (y1 - y0 - gap * (live - 1)) / n;
    function place(t) { var y = y0; return t.map(function (v) { var a = y; if (v) y += v * u + gap; return a; }); }
    var yl = place(L), yr = place(R), ol = yl.slice(), or = yr.slice();
    function colOf(name) { var i = m.series.indexOf(name); return i < 0 ? '#969696' : cs[i]; }
    m.cats.forEach(function (c, i) { m.series.forEach(function (s, j) {
      var v = m.count[i][j]; if (!v) return; var h = v * u, a = ol[i], b = or[j], xa = x0 + nb, xb = x1 - nb, mx = (xa + xb) / 2, q = E.PS(c, null, colOf(c)), F = E.r1; ol[i] += h; or[j] += h;
      E.o.push('<path d="M' + F(xa) + ' ' + F(a) + 'C' + F(mx) + ' ' + F(a) + ' ' + F(mx) + ' ' + F(b) + ' ' + F(xb) + ' ' + F(b) + 'L' + F(xb) + ' ' + F(b + h) + 'C' + F(mx) + ' ' + F(b + h) + ' ' + F(mx) + ' ' + F(a + h) + ' ' + F(xa) + ' ' + F(a + h) + 'Z" fill="' + E.fillOf(C.solidOf(q.fill)) + '" fill-opacity="0.45"' + q.at + ' data-tip="' + E.esc(c + ' → ' + s + _t('：{0} 人', v)) + '"/>');
    }); });
    function node(names, t, ys, x, right) { var lab = []; names.forEach(function (a, i) { if (!t[i]) return; var nm = (right ? m.series : m.cats)[i], q = E.PS(nm, null, colOf(nm)), h = t[i] * u, w = right ? wr : wl, ls = E.clamp(E.wrap(a[0], w + 1), h > lh * 3 ? 2 : 1, w + 1).concat(a[1]); if (h < lh * 1.7) ls = E.clamp(E.wrap(a[0] + ' ' + t[i], w + 1), 1, w + 1);
      E.rect(x, ys[i], nb, h, q.fill, a.join(' '), q.at, q); lab.push({ y: ys[i] + h / 2, h: ls.length * lh, l: ls }); });
      var k; for (k = 1; k < lab.length; k++) lab[k].y = Math.max(lab[k].y, lab[k - 1].y + (lab[k].h + lab[k - 1].h) / 2);   // 名前どうしが重ならないようにずらす
      for (k = lab.length - 1; k >= 0; k--) lab[k].y = Math.min(lab[k].y, k === lab.length - 1 ? y1 - lab[k].h / 2 + 4 : lab[k + 1].y - (lab[k].h + lab[k + 1].h) / 2);
      if (lab.length && lab[0].y < y0) for (lab[0].y = y0, k = 1; k < lab.length; k++) lab[k].y = Math.max(lab[k].y, lab[k - 1].y + (lab[k].h + lab[k - 1].h) / 2);
      lab.forEach(function (b) { E.TL(right ? x + nb + 6 : x - 6, b.y - (b.l.length - 1) * lh / 2 + fs * 0.35, b.l, { anchor: right ? 'start' : 'end' }); }); }
    node(nl, L, yl, x0, false); node(nr, R, yr, x1 - nb, true);
  } };
  // ---- 前後を結ぶ線：同じ人の 2 つの値。同じ組み合わせの人は 1 本にまとめ、太さで人数を示す
  EX.slope = { noLegend: true, draw: function (E) {
    var m = E.m, a = m.box[0].raw, b = m.box[1].raw, all = a.concat(b), f = frame(E, { cats: m.cats, key: null, el: 'cTitle', auto: m.catTitle }, { sc: E.scaleFor(E.st, 0, 0, E.nice(Math.min.apply(null, all), Math.max.apply(null, all), 5)), el: 'vTitle', auto: m.valueTitle }), q = E.PS('pt', null, E.seriesColors(['pt'])[0]), cnt = {}, ks = [], x0 = f.x0 + f.xb / 2, x1 = f.x1 - f.xb / 2, s = f.y1 - f.y0;
    a.forEach(function (v, i) { var k = v + '|' + b[i]; if (!cnt[k]) { cnt[k] = 0; ks.push(k); } cnt[k]++; }); var mc = Math.max.apply(null, ks.map(function (k) { return cnt[k]; })), op = E.isNum(q.op) ? +q.op : Math.max(0.18, Math.min(0.55, 12 / Math.sqrt(ks.length * 6))), col = E.fillOf(C.solidOf(q.fill));
    function Y(v) { return Math.max(f.y0 - 1, Math.min(f.y1 + 1, f.py(v))); }
    ks.forEach(function (k) { var p = k.split('|').map(Number), w = 0.9 + (mc > 1 ? 5 * Math.sqrt((cnt[k] - 1) / mc) : 0); E.o.push('<path d="M' + E.r1(x0) + ' ' + E.r1(Y(p[0])) + 'L' + E.r1(x1) + ' ' + E.r1(Y(p[1])) + '" fill="none" stroke="' + col + '" stroke-width="' + E.r1(w) + '" opacity="' + op + '"' + q.at + ' data-tip="' + E.esc(neat(p[0]) + ' → ' + neat(p[1]) + _t('：{0} 人', cnt[k])) + '"/>'); });
    var ma = mean(a), mb = mean(b); E.line(x0, f.py(ma), x1, f.py(mb), 2.5, '#C00000'); [[x0, ma, 'end', -9], [x1, mb, 'start', 9]].forEach(function (z) { E.mark('circle', z[0], f.py(z[1]), 5, ' fill="#C00000" stroke="#FFFFFF" stroke-width="1"'); if (E.st.labels) E.T(z[0] + z[3], f.py(z[1]) + E.st.fsLabel * 0.35, num(z[1]), { size: E.st.fsLabel, anchor: z[2], bold: true, fill: '#C00000', halo: true }); }); f.end();
  } };
  // ---- 数値の分布の曲線（密度・累積・Q–Q）。グループがあるときは重ねる
  function rawOf(m) { return m.series.map(function (_, i) { return m.box[i].raw; }); }
  EX.density = { draw: function (E) {
    var m = E.m, R = rawOf(m), lo = m.edges[0], hi = m.edges[m.edges.length - 1], sx = E.scaleFor({ min: E.st.xMin, max: E.st.xMax, step: E.st.xStep }, 0, 0, E.nice(lo, hi, 6)), xs = seq(sx.min, sx.max, 161), D = R.map(function (r) { return kde(r, xs); }), mx = Math.max.apply(null, [].concat.apply([], D)), sy = E.scaleFor(E.st, 0, 0, E.nice(0, mx * 1.05, 4));
    var f = frame(E, { sc: sx, el: 'cTitle', auto: m.xTitle }, { sc: sy, el: 'vTitle', auto: E.en ? 'Density' : '密度', fmt: function (t) { return String(+t.toPrecision(3)); } });
    D.forEach(function (d, s) { var q = E.PS(m.series[s], null, E.colors[s] || E.seriesColors([m.series[s]])[0]), pts = xs.map(function (x, i) { return [f.px(x), f.py(Math.min(d[i], sy.max))]; }); E.o.push('<path d="M' + E.r1(f.px(xs[0])) + ' ' + E.r1(f.y1) + pts.map(function (p) { return 'L' + E.r1(p[0]) + ' ' + E.r1(p[1]); }).join('') + 'L' + E.r1(f.px(xs[160])) + ' ' + E.r1(f.y1) + 'Z" fill="' + E.fillOf(C.solidOf(q.fill)) + '" fill-opacity="' + (D.length > 1 ? 0.15 : 0.25) + '"' + q.at + '/>'); curve(E, q, pts, D.length > 1 ? E.dispS[s] : ''); }); f.end();
  } };
  EX.ecdf = { draw: function (E) {
    var m = E.m, R = rawOf(m).map(sorted), sx = E.scaleFor({ min: E.st.xMin, max: E.st.xMax, step: E.st.xStep }, 0, 0, E.nice(m.edges[0], m.edges[m.edges.length - 1], 6)), f = frame(E, { sc: sx, el: 'cTitle', auto: m.xTitle }, { sc: { min: 0, max: 100, step: 20, ticks: [0, 20, 40, 60, 80, 100] }, el: 'vTitle', auto: E.en ? 'Cumulative percentage (%)' : '累積の割合 (%)' });
    function X(v) { return f.px(Math.max(sx.min, Math.min(sx.max, v))); }
    R.forEach(function (r, s) { var q = E.PS(m.series[s], null, E.colors[s] || E.seriesColors([m.series[s]])[0]), pts = [[f.x0, f.y1]], n = r.length; r.forEach(function (v, i) { if (i < n - 1 && r[i + 1] === v) return; pts.push([X(v), pts[pts.length - 1][1]], [X(v), f.py((i + 1) / n * 100)]); }); pts.push([f.x1, f.py(100)]); curve(E, q, pts, R.length > 1 ? E.dispS[s] : ''); }); f.end();
  } };
  EX.qq = { draw: function (E) {
    var m = E.m, R = rawOf(m).map(sorted), Q = R.map(function (r) { var n = r.length, a = n <= 10 ? 0.375 : 0.5; return r.map(function (_, i) { return qnorm((i + 1 - a) / (n + 1 - 2 * a)); }); }), zx = Math.max.apply(null, [].concat.apply([], Q)), all = [].concat.apply([], R), sy = E.scaleFor(E.st, 0, 0, E.nice(Math.min.apply(null, all), Math.max.apply(null, all), 5)), zz = E.nice(-zx, zx, 6);
    var f = frame(E, { sc: E.scaleFor({ min: E.st.xMin, max: E.st.xMax, step: E.st.xStep }, 0, 0, zz), el: 'cTitle', auto: E.en ? 'Theoretical quantiles (standard normal)' : '標準正規分布の分位点' }, { sc: sy, el: 'vTitle', auto: m.xTitle });
    R.forEach(function (r, s) {
      var q = E.PS(m.series[s], null, E.colors[s] || E.seriesColors([m.series[s]])[0]), q1 = quant(r, 0.25), q3 = quant(r, 0.75), k = (q3 - q1) / 1.3489795, b = (q1 + q3) / 2, col = E.fillOf(C.solidOf(q.fill)), a = -zx, z = zx;
      if (k > 0) { a = Math.max(a, (sy.min - b) / k); z = Math.min(z, (sy.max - b) / k); if (z > a) E.line(f.px(a), f.py(b + k * a), f.px(z), f.py(b + k * z), Math.max(1.2, E.st.lwAxis), R.length > 1 ? col : '#C00000'); }
      r.forEach(function (v, i) { if (v < sy.min || v > sy.max) { E.outside(); return; } E.mark(q.mk, f.px(Q[s][i]), f.py(v), q.ms ? q.ms / 2 : 2.6, dotAttr(E, q, 0) + ' fill-opacity="0.6"'); });
    }); f.end();
  } };
  // ---- レーダーチャート
  EX.radar = { out: true, draw: function (E) {
    var m = E.m, PR = m.type === 'prof', nmR = E.headsOf(m, false).name, P = PR ? m.mean : shares(m), n = m.cats.length, fs = E.st.fsTick, lh = fs * 1.25, x0 = E.left, x1 = E.W - E.right, y0 = E.top, y1 = E.H - E.bottom, lw = Math.min((x1 - x0) * 0.26, E.maxOf(m.cats.map(function (c) { return E.tw(nmR(c)); }))), ls = m.cats.map(function (c) { return E.clamp(E.wrap(nmR(c), lw + 1), 3, lw + 1); }), mh = E.maxOf(ls.map(function (l) { return l.length; })) * lh, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.max(30, Math.min((x1 - x0) / 2 - lw - 10, (y1 - y0) / 2 - mh - 4));
    var hi = Math.max.apply(null, [].concat.apply([], P).concat([1])), nz = E.nice(0, hi, 4); if (nz.max > 100) nz = { min: 0, max: 100, step: 25 }; if (PR) nz = { min: m.range[0], max: m.range[1], step: m.range[1] - m.range[0] <= 7 ? 1 : E.nice(m.range[0], m.range[1], 4).step }; var sc = E.scaleFor(E.st, 0, 0, nz); E.setPlot({ x0: x0, y0: y0, x1: x1, y1: y1 });
    function pt(i, v) { var a = -Math.PI / 2 + i / n * Math.PI * 2, r = R * Math.max(0, Math.min(1, (v - sc.min) / (sc.max - sc.min))); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
    sc.ticks.forEach(function (t) { if (t <= sc.min) return; E.o.push('<path d="' + m.cats.map(function (_, i) { var p = pt(i, t); return (i ? 'L' : 'M') + E.r1(p[0]) + ' ' + E.r1(p[1]); }).join('') + 'Z" fill="none" stroke="' + (t === sc.max ? '#7F7F7F' : E.st.gridColor) + '" stroke-width="' + Math.max(0.5, E.st.lwGrid) + '"/>'); });
    m.cats.forEach(function (_, i) { var p = pt(i, sc.max), a = -Math.PI / 2 + i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = ls[i]; E.line(cx, cy, p[0], p[1], Math.max(0.5, E.st.lwGrid), '#A6A6A6'); E.TL(p[0] + c * 7, p[1] + s * 7 + (s < -0.3 ? -(l.length - 1) * lh : s > 0.3 ? fs * 0.85 : fs * 0.35 - (l.length - 1) * lh / 2), l, { anchor: Math.abs(c) < 0.15 ? 'middle' : c > 0 ? 'start' : 'end', at: ' data-cl="' + E.esc(m.cats[i]) + '"' }); });
    m.series.forEach(function (s, j) { var q = E.PS(s, null, E.colors[j]), pts = m.cats.map(function (_, i) { return pt(i, P[i][j]); }); E.o.push('<path d="' + pts.map(function (p, i) { return (i ? 'L' : 'M') + E.r1(p[0]) + ' ' + E.r1(p[1]); }).join('') + 'Z" fill="' + E.fillOf(C.solidOf(q.fill)) + '" fill-opacity="0.1"' + q.at + '/>'); var col = curve(E, q, pts, '', true, 2); pts.forEach(function (p, i) { E.mark(q.mk, p[0], p[1], q.ms ? q.ms / 2 : 3.5, ' fill="' + col + '" stroke="#FFFFFF" stroke-width="0.8"' + q.at + ' data-tip="' + E.esc(PR ? ptip(E, i, j) : E.tip(m.cats[i], E.dispS[j], m.count[i][j], P[i][j])) + '"'); }); });
    sc.ticks.forEach(function (t) { var p = pt(0, t); if (t > sc.min) E.T(p[0] + 3, p[1] + fs * 0.35, E.fmtTick(t) + (PR ? '' : '%'), { size: Math.max(8, fs - 2), fill: '#595959', halo: true }); });
  } };
  // ---- 多くの項目の群比較：項目ごとの群の平均と 95% 信頼区間（点の比較・折れ線）
  function ptip(E, i, j) { var m = E.m, v = m.mean[i][j], h = m.half[i][j]; return m.cats[i] + ' / ' + E.dispS[j] + _t('：') + _t('平均') + ' ' + num(v) + (E.isNum(h) ? _t('（95% 信頼区間 {0}～{1}）', num(v - h), num(v + h)) : '') + _t('、n = ') + m.n[i][j]; }
  function profScale(E) {
    var m = E.m, a = []; if (m.range) return E.scaleFor(E.st, 0, 0, { min: m.range[0], max: m.range[1], step: m.range[1] - m.range[0] <= 7 ? 1 : E.nice(m.range[0], m.range[1], 5).step });
    m.mean.forEach(function (r, i) { r.forEach(function (v, j) { a.push(v - (m.half[i][j] || 0), v + (m.half[i][j] || 0)); }); }); return E.scaleFor(E.st, 0, 0, E.nice(Math.min.apply(null, a), Math.max.apply(null, a), 5));
  }
  EX.profdot = { rows: true, grp: true, draw: function (E) {
    var m = E.m, ns = m.series.length, sc = profScale(E), f = frame(E, { sc: sc, el: 'vTitle', auto: m.valueTitle }, { cats: m.cats, hd: true, el: 'cTitle', auto: m.catTitle }), w = Math.max(0.75, E.st.lwAxis), t = f.yb * E.barW / ns;
    m.cats.forEach(function (c, i) {
      if (i) E.line(f.x0, f.y0 + f.off(i) + f.yb * i, f.x1, f.y0 + f.off(i) + f.yb * i, E.st.lwGrid, '#D9D9D9');
      m.mean[i].forEach(function (v, j) {
        var q = E.PS(m.series[j], c, E.colors[j]), y = f.y0 + f.off(i) + f.yb * i + (f.yb - t * ns) / 2 + t * (j + 0.5), h = m.half[i][j], r = q.ms ? q.ms / 2 : Math.max(3, Math.min(5, t * 0.32)), x = f.px(Math.max(sc.min, Math.min(sc.max, v)));
        if (E.isNum(h)) { var a = f.px(Math.max(sc.min, v - h)), b = f.px(Math.min(sc.max, v + h)), k = Math.min(4, t * 0.3); E.line(a, y, b, y, w); if (v - h >= sc.min) E.line(a, y - k, a, y + k, w); if (v + h <= sc.max) E.line(b, y - k, b, y + k, w); }
        E.mark(q.mk, x, y, r, dotAttr(E, q) + ' data-tip="' + E.esc(ptip(E, i, j)) + '"');
        if (E.st.labels) { var s = num(v), e = Math.max(x + r, E.isNum(h) ? f.px(Math.min(sc.max, v + h)) : 0) + 4; if (t < E.st.fsLabel * 0.9 || e + E.twL(s) > f.x1 + 12) E.omit(); else E.T(e, y + E.st.fsLabel * 0.35, s, { size: E.st.fsLabel, halo: true }); }
      });
    });
    f.end();
  } };
  EX.profline = { draw: function (E) {
    var m = E.m, nm = E.headsOf(m, false).name, sc = profScale(E), f = frame(E, { cats: m.cats, sig: nm, el: 'cTitle', auto: m.catTitle }, { sc: sc, el: 'vTitle', auto: m.valueTitle }), ns = m.series.length, w = Math.max(0.75, E.st.lwAxis), d = Math.min(7, f.xb * 0.5 / ns);
    m.series.forEach(function (s, j) {
      var q = E.PS(s, null, E.colors[j]), pts = m.cats.map(function (_, i) { return [f.x0 + f.xb * (i + 0.5) + (j - (ns - 1) / 2) * d, f.py(Math.max(sc.min, Math.min(sc.max, m.mean[i][j])))]; });
      pts.forEach(function (p, i) { var h = m.half[i][j]; if (!E.isNum(h)) return; var a = f.py(Math.max(sc.min, m.mean[i][j] - h)), b = f.py(Math.min(sc.max, m.mean[i][j] + h)); E.line(p[0], a, p[0], b, w); E.line(p[0] - 3, a, p[0] + 3, a, w); E.line(p[0] - 3, b, p[0] + 3, b, w); });
      var col = curve(E, q, pts, '', false, 2); pts.forEach(function (p, i) { E.mark(q.mk, p[0], p[1], q.ms ? q.ms / 2 : 4, ' fill="' + col + '" stroke="#FFFFFF" stroke-width="0.8"' + q.at + ' data-tip="' + E.esc(ptip(E, i, j)) + '"'); });
    });
    f.end();
  } };
  // ---- 群ごとの分布の面（バイオリン）。chart.js の軸の中に描く
  C.violin = function (E, b, mid, half, pos, horiz, q, tip) {
    var r = b.raw; if (!r || !r.length) return; var s = sorted(r), lo = Math.max(E.range.min, s[0]), hi = Math.min(E.range.max, s[s.length - 1]), F = E.r1;
    if (s[s.length - 1] > s[0]) { var ys = seq(lo, hi, 81), d = kde(r, ys), mx = Math.max.apply(null, d) || 1, w = d.map(function (v) { return v / mx * half; }), up = ys.map(function (v, i) { return horiz ? [pos(v), mid - w[i]] : [mid - w[i], pos(v)]; }), dn = ys.map(function (v, i) { return horiz ? [pos(v), mid + w[i]] : [mid + w[i], pos(v)]; }).reverse();
      E.o.push('<path d="' + up.concat(dn).map(function (p, i) { return (i ? 'L' : 'M') + F(p[0]) + ' ' + F(p[1]); }).join('') + 'Z" fill="' + E.fillOf(q.fill) + '"' + E.edge(q, E.st.lwBar) + q.at + ' data-tip="' + E.esc(tip) + '"/>'); }
    var a = pos(b.stats[1]), z = pos(b.stats[3]), m = pos(b.stats[2]), t = Math.min(4, half * 0.12), ax = Math.max(0.75, E.st.lwAxis); if (horiz) { E.line(pos(lo), mid, pos(hi), mid, ax); E.o.push('<rect x="' + F(Math.min(a, z)) + '" y="' + F(mid - t) + '" width="' + F(Math.abs(z - a)) + '" height="' + F(t * 2) + '" fill="#000000"/>'); E.mark('circle', m, mid, t * 0.9 + 1, ' fill="#FFFFFF" stroke="#000000" stroke-width="1"'); }
    else { E.line(mid, pos(lo), mid, pos(hi), ax); E.o.push('<rect x="' + F(mid - t) + '" y="' + F(Math.min(a, z)) + '" width="' + F(t * 2) + '" height="' + F(Math.abs(z - a)) + '" fill="#000000"/>'); E.mark('circle', mid, m, t * 0.9 + 1, ' fill="#FFFFFF" stroke="#000000" stroke-width="1"'); }
  };
  // 1 人ずつの点：左右にずらす量は順番から決めるので、描くたびに変わらない
  C.jitter = function (i) { return ((i * 0.6180339887498949) % 1) * 2 - 1; };
})();
