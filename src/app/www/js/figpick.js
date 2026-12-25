// figpick.js ― 図の種類を選ぶ：よく使う図はリボンに、残りは「すべての図」の一覧に入れる（events.js のあとに読み込む）
(function () {
  'use strict';
  var A = window.App, S = A.S, esc = A.esc, KEY = 'cts-figrecent';
  function recent() { try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter(function (k) { return Chart.KIND_NAMES[k]; }); } catch (e) { return S.ui.figRecent || []; } }
  function remember(k) { var r = [k].concat(recent().filter(function (x) { return x !== k; })).slice(0, 6); S.ui.figRecent = r; try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (e) { /* 保存できない環境では、この画面の間だけ覚える */ } }
  // リボンに並べる 4 個：おすすめ 3 個と、いま選んでいる図（なければ最近使った図、なければ 4 番目のおすすめ）
  A.figShelf = function (m, cur) {
    var all = Chart.kinds(m), rec = Chart.recKinds(m), N = window.CTS_LANG === 'en' ? 3 : 4, out = rec.slice(0, N - 1);   // 英語は名前が長いので 3 個（リボンを 1280px に収める）
    function add(k) { if (k && out.length < N && out.indexOf(k) < 0 && all.indexOf(k) >= 0) out.push(k); }
    add(cur); recent().forEach(add); rec.forEach(add); all.forEach(add); return out;
  };
  // 軸の意味が変わる図へ切り替えたときは、軸の範囲と名前を自動に戻す（前の図の範囲が残って、何も描かれないのを防ぐ）
  var FAM = {}; [['v', 'box boxpt violin mean slope'], ['m', 'meanbar'], ['h', 'hist'], ['x', 'diffhist'], ['d', 'density'], ['e', 'ecdf'], ['q', 'qq'], ['s', 'scatter scatband bubble'], ['c', 'coef coefbar'], ['r', 'residbar'], ['n', 'scree'], ['l', 'loadbar'], ['k', 'corr'], ['g', 'diverge'], ['f', 'flow'], ['t', 'heat']].forEach(function (z) { z[1].split(' ').forEach(function (k) { FAM[k] = z[0]; }); });
  // 0.22 までの版の初期の色（グレーと Okabe-Ito）のままの図か。図を足すときは今の初期設定で作り、色分けの表に変えるときは今の初期の色にする
  A.oldLook = function (f) { return f.auto === false && (f.palette === 'gray' || f.palette === 'cud') && !(f.colors && Object.keys(f.colors).length) && f.colorMode !== 'palette'; };
  A.figKindChanged = function (f, from, to) { if (to === 'heat' && from !== 'heat' && A.oldLook(f)) f.palette = 'std'; if ((FAM[from] || 'p') === (FAM[to] || 'p')) return; f.min = f.max = f.step = f.xMin = f.xMax = f.xStep = null; f.vTitle = null; f.cTitle = null; };
  A.act.figKind = function (k) {
    var t = A.curTab(), f = A.curFig(), m = t && Chart.model(S.results[t.id]); if (!f || !m || Chart.kinds(m).indexOf(k) < 0) return;
    var from = Chart.kindOf(m, f); remember(k); A.closeModal(); A.commit(function () { f.kind = k; A.figKindChanged(f, from, k); });
  };
  A.act.figKindAdd = function (k) { var t = A.curTab(); if (!t) return; remember(k); A.closeModal(); A.addFig(t, k); };
  // 見本は、いまのデータと書式で小さく描く
  function preview(m, f, k) {
    var st = Object.assign({}, f, { kind: k, w: 330, h: 200, fit: false, labels: false, legend: 'none', showN: false, fsAxis: 10, fsTick: 10, fsLegend: 10, fsLabel: 9, vTitle: '', cTitle: '', min: null, max: null, step: null, xMin: null, xMax: null, xStep: null, transparent: false, bar: 'none' });
    try { var r = Chart.render(m, st, S.P.settings.figLang); return r.svg.replace(/ data-(sk|ck|cl|sl|tip|el|full|legend|box)="[^"]*"/g, '').replace(/^<svg ([^>]*?)width="\d+" height="\d+"/, '<svg $1width="100%"'); } catch (e) { return ''; }
  }
  A.act.figPick = function () {
    var t = A.curTab(), f = A.curFig(), m = t && Chart.model(S.results[t.id]); if (!f || !m) return;
    var all = Chart.kinds(m), cur = Chart.kindOf(m, f), rec = Chart.recKinds(m), h = '', off = Chart.offKinds(m);
    Chart.KIND_GROUPS.forEach(function (g) {
      var ks = g[1].filter(function (k) { return all.indexOf(k) >= 0; }); if (!ks.length) return;
      h += '<div class="md-alist-group">' + esc(_t(g[0])) + '</div><div class="md-kinds">' + ks.map(function (k) {
        return '<div class="md-kind' + (k === cur ? ' on' : '') + '"><button class="md-kind-main" data-act="figKind" data-arg="' + k + '"><span class="md-kind-pic">' + preview(m, f, k) + '</span><b>' + esc(_t(Chart.KIND_NAMES[k])) + (rec.indexOf(k) >= 0 ? '<em>' + _t('おすすめ') + '</em>' : '') + '</b><span>' + esc(A.kindTip(k)) + '</span></button>' +
          '<button class="md-btn md-btn-sm" data-act="figKindAdd" data-arg="' + k + '" data-tip="' + _t('いまの図を残して、この種類の図をもう 1 つ足します。') + '">' + _t('図を追加') + '</button></div>';
      }).join('') + '</div>';
    });
    if (off.length) h += '<details class="md-kinds-off"><summary>' + _t('この解析では使えない図') + '</summary>' + off.map(function (x) { return '<div><b>' + esc(_t(Chart.KIND_NAMES[x[0]])) + '</b>' + _t('：') + esc(x[1]) + '</div>'; }).join('') + '</details>';
    A.modal(_t('すべての図'), h, '', 820);
  };
})();
