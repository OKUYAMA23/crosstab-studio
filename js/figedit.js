// figedit.js ― 図を直接さわって直す：棒・扇・線・点・凡例を選び、色・模様・枠・線・点の形・順番をその場で変える（events.js のあとに読み込む）
(function () {
  'use strict';
  var A = window.App, S = A.S, U = A.ui, esc = A.esc, SEP = Chart.SEP;
  function isNum(v) { return v !== null && v !== undefined && v !== '' && isFinite(+v); }
  // 選んでいる部品：{ fig: '解析:番号', parts: [{ sk: 系列, ck: 分類 または null（系列全体） }] }
  var sel = null, bar = null, dragged = false;

  // ---------------- 選ぶ
  function ctx() {                                                                 // 選んでいる図の中身
    if (!sel) return null;
    var p = sel.fig.split(':'), tab = A.tabById(p[0]), fig = tab && tab.figs[+p[1]], res = tab && S.results[tab.id], m = res && Chart.model(res);
    return fig && m ? { tab: tab, k: +p[1], fig: fig, m: m, kind: Chart.kindOf(m, fig), dims: Chart.dimsOf(m, fig), keys: Chart.colorKeys(m, fig) } : null;
  }
  function has(sk, ck) { return !!sel && sel.parts.some(function (q) { return q.sk === sk && (q.ck === null || q.ck === ck); }); }
  function wrapOf() { return sel && document.querySelector('.md-figwrap[data-fig="' + sel.fig + '"]'); }
  function clear() { if (!sel) return; sel = null; mark(); }
  // 選んだ部品に印を付ける。画面の図だけに付け、保存する図には入らない
  function mark() {
    document.querySelectorAll('.md-figwrap .md-ps').forEach(function (e) { e.classList.remove('md-ps', 'md-ps-soft'); });
    document.querySelectorAll('.md-figwrap.md-has-ps').forEach(function (e) { e.classList.remove('md-has-ps'); });
    var c = ctx(), w = wrapOf();
    if (!c || !w || c.kind === 'heat') { if (bar) { bar.remove(); bar = null; } if (sel && !c) sel = null; return; }
    w.classList.add('md-has-ps');
    var soft = ['line', 'scatter', 'map', 'mean', 'coef'].indexOf(c.kind) >= 0;   // 線と点は、形と色が隠れないように縁を光らせるだけにする
    if (c.kind === 'scatter' && c.keys.length < 2) { drawBar(); return; }
    w.querySelectorAll('[data-sk]').forEach(function (e) { if (e.tagName === 'text' || !has(e.getAttribute('data-sk'), e.getAttribute('data-ck'))) return; e.classList.add('md-ps'); if (soft) e.classList.add('md-ps-soft'); });
    drawBar();
  }
  A.figMark = mark;
  function pickPart(wrap, el, add) {
    var id = wrap.dataset.fig, sk = el.getAttribute('data-sk'), ck = el.getAttribute('data-ck'), same = sel && sel.fig === id;
    if (add && same) {
      var i = sel.parts.findIndex(function (q) { return q.sk === sk && (q.ck === null || q.ck === ck); });
      if (i >= 0 && sel.parts.length > 1) sel.parts.splice(i, 1); else if (i < 0) sel.parts.push({ sk: sk, ck: sel.parts[0].ck === null ? null : ck });
    } else if (same && sel.parts.length === 1 && sel.parts[0].sk === sk && ck && ck !== sel.parts[0].ck) sel.parts = [{ sk: sk, ck: ck }];   // 選んだ系列をもう一度押すと、その 1 本だけにする
    else if (same && sel.parts.length === 1 && sel.parts[0].sk === sk && sel.parts[0].ck !== null && sel.parts[0].ck === ck) sel.parts = [{ sk: sk, ck: null }];
    else sel = { fig: id, parts: [{ sk: sk, ck: null }] };
    mark();
  }
  document.addEventListener('click', function (e) {
    if (dragged) { dragged = false; return; }
    if (!e.target.closest) return;
    if (e.target.closest('.md-fmtbar, .md-colorpop, .md-palpop, .md-menu, .md-figedit, .md-pane, .md-ribbon, .md-tabs, .md-modal-back')) return;
    var el = e.target.closest('.md-figwrap [data-sk]');
    if (el && !U.legDragged()) pickPart(el.closest('.md-figwrap'), el, e.shiftKey || e.ctrlKey || e.metaKey);
    else clear();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sel && !document.querySelector('.md-menu, .md-colorpop, .md-figedit')) clear();
  });

  // ---------------- 書式を変える
  function change(patch) {                                                         // patch の値が null のときは、その指定を消す
    var c = ctx(); if (!c) return;
    function put(o, q) { o = Object.assign({}, o || {}); Object.keys(q).forEach(function (k) { if (q[k] === null) delete o[k]; else o[k] = q[k]; }); return o; }
    A.commit(function () {
      var f = c.fig; f.styles = Object.assign({}, f.styles); f.cells = Object.assign({}, f.cells); f.colors = Object.assign({}, f.colors);
      sel.parts.forEach(function (p) {
        if (p.ck !== null) { var key = p.ck + SEP + p.sk, o = put(f.cells[key], patch); if (Object.keys(o).length) f.cells[key] = o; else delete f.cells[key]; return; }
        var q = Object.assign({}, patch);
        if ('c' in q) { if (q.c) { if (Chart.colorMode(f) !== 'series') f.colors = {}; f.colorMode = 'series'; f.colors[p.sk] = q.c; } else delete f.colors[p.sk]; delete q.c; }
        var s = put(f.styles[p.sk], q); if (Object.keys(s).length) f.styles[p.sk] = s; else delete f.styles[p.sk];
      });
    });
  }
  function resetParts() {
    var c = ctx(); if (!c) return;
    A.commit(function () {
      var f = c.fig; f.styles = Object.assign({}, f.styles); f.cells = Object.assign({}, f.cells); f.colors = Object.assign({}, f.colors);
      sel.parts.forEach(function (p) {
        if (p.ck !== null) { delete f.cells[p.ck + SEP + p.sk]; return; }
        delete f.styles[p.sk]; delete f.colors[p.sk]; Object.keys(f.cells).forEach(function (k) { if (k.slice(k.indexOf(SEP) + 1) === p.sk) delete f.cells[k]; });
      });
    });
  }
  function current() {                                                             // 先頭の部品の今の書式
    var c = ctx(), p = sel.parts[0], i = c.keys.indexOf(p.sk), base = Chart.colorsFor(c.m, c.fig)[i] || '#969696', a = (c.fig.styles || {})[p.sk] || {}, b = p.ck !== null && (c.fig.cells || {})[p.ck + SEP + p.sk] || {};
    var o = Object.assign({}, a, b), g = b.c || Chart.solidOf(base); o.g = g;
    o.fill = b.c || b.pat ? Chart.styled(g, b.pat ? b : a) : base; return o;
  }
  function pop(x, y, title, html, onPick) {
    U.closePop();
    var d = document.createElement('div'); d.className = 'md-colorpop md-stylepop'; d.innerHTML = '<div class="md-cp-t">' + title + '</div>' + html; document.body.appendChild(d); U.place(d, x, y);
    d.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (!b) return; e.stopPropagation(); onPick(b.dataset.g, b.dataset.v, d); });
    return d;
  }
  function tile(g, v, on, inner, tip) { return '<button class="md-stile' + (on ? ' on' : '') + '" data-g="' + g + '" data-v="' + v + '"' + (tip ? ' data-tip="' + esc(tip) + '"' : '') + '>' + inner + '</button>'; }
  function patPop(x, y) {
    var o = current();
    function body() {
      o = current(); var ink = o.ink || Chart.patInk(o.g), ps = +o.ps || 8;
      return '<div class="md-stiles">' + tile('pat', 'none', !o.pat || o.pat === 'none', '<i style="background:' + o.g + '"></i>', _t('模様なし')) +
        Object.keys(Chart.PATTERNS).map(function (k) { return tile('pat', k, o.pat === k, '<i style="background:' + A.patCss('pat:' + k + '|' + o.g + '|' + ink + '|' + ps) + '"></i>', _t(Chart.PATTERNS[k])); }).join('') + '</div>' +
        '<div class="md-cp-t">' + _t('模様の線の色') + '</div><div class="md-stiles">' + ['', '#000000', '#FFFFFF', '#7F7F7F'].map(function (c) { return tile('ink', c || 'auto', (o.ink || '') === c, c ? '<i style="background:' + c + '"></i>' : '<b>' + _t('自動') + '</b>', c ? null : _t('地の色に合わせて黒か白にします。')); }).join('') + tile('ink', 'other', false, '<b>…</b>', _t('その他の色')) + '</div>' +
        '<div class="md-cp-t">' + _t('細かさ') + '</div><div class="md-stiles">' + [[5, _t('細かい')], [8, _t('ふつう')], [12, _t('粗い')]].map(function (q) { return tile('ps', q[0], ps === q[0], '<b>' + q[1] + '</b>'); }).join('') + '</div>';
    }
    pop(x, y, _t('塗りの模様'), '<div class="md-sbody">' + body() + '</div>', function (g, v, d) {
      if (g === 'pat') change({ pat: v }); else if (g === 'ps') change({ ps: +v }); else if (v === 'other') { U.colorPop(x, y, function (c) { change({ ink: c }); }); return; } else change({ ink: v === 'auto' ? null : v });
      d.querySelector('.md-sbody').innerHTML = body();
    });
  }
  var LW = [0.75, 1, 1.5, 2, 3, 4], BW = [0, 0.5, 0.75, 1, 1.5, 2, 3];
  function ln(w, dash) { return '<svg width="30" height="14"><path d="M2 7H28" stroke="#1F3B2E" stroke-width="' + Math.max(0.5, w) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/></svg>'; }
  function linePop(x, y) {                                                         // 折れ線：線の太さと種類、点の形と大きさ
    function body() {
      var o = current(), lw = o.lw || 1.5;
      return '<div class="md-stiles">' + LW.map(function (w) { return tile('lw', w, lw === w, ln(w), w + ' px'); }).join('') + '</div><div class="md-cp-t">' + _t('線の種類') + '</div><div class="md-stiles">' +
        [['solid', '', _t('実線')], ['dash', '6 4', _t('破線')], ['dot', '1.5 3', _t('点線')], ['dashdot', '7 3 1.5 3', _t('一点鎖線')]].map(function (q) { return tile('dash', q[0], (o.dash || 'solid') === q[0], ln(1.5, q[1]), q[2]); }).join('') + '</div>' + marks(o, true);
    }
    pop(x, y, _t('線の太さ'), '<div class="md-sbody">' + body() + '</div>', function (g, v, d) { setMark(g, v) || change(g === 'lw' ? { lw: +v } : { dash: v === 'solid' ? null : v }); d.querySelector('.md-sbody').innerHTML = body(); });
  }
  function shape(k) { return '<svg width="16" height="16" fill="#1F3B2E">' + ({ circle: '<circle cx="8" cy="8" r="5"/>', square: '<rect x="3.5" y="3.5" width="9" height="9"/>', tri: '<path d="M8 2.5L13.5 12.5H2.5Z"/>', diamond: '<path d="M8 2L14 8L8 14L2 8Z"/>', none: '<path d="M4 4L12 12M12 4L4 12" stroke="#8A9A91" stroke-width="1.4"/>' })[k] + '</svg>'; }
  function marks(o, none) {
    return '<div class="md-cp-t">' + _t('点の形') + '</div><div class="md-stiles">' + [['circle', _t('丸')], ['square', _t('四角')], ['tri', _t('三角')], ['diamond', _t('ひし形')]].concat(none ? [['none', _t('点なし')]] : []).map(function (q) { return tile('mk', q[0], (o.mk || 'circle') === q[0], shape(q[0]), q[1]); }).join('') + '</div>' +
      '<div class="md-cp-t">' + _t('点の大きさ') + '</div><div class="md-stiles">' + [4, 6, 8, 10, 14].map(function (v) { return tile('ms', v, +o.ms === v, '<b>' + v + '</b>'); }).join('') + '</div>';
  }
  function setMark(g, v) { if (g === 'mk') change({ mk: v }); else if (g === 'ms') change({ ms: +v }); else if (g === 'op') change({ op: +v }); else return false; return true; }
  function markPop(x, y) {                                                         // 散布図・布置図・平均の点
    var c = ctx();
    function body() { var o = current(); return marks(o) + (c.kind === 'scatter' ? '<div class="md-cp-t">' + _t('点の濃さ') + '</div><div class="md-stiles">' + [[0.25, '25%'], [0.55, '55%'], [0.8, '80%'], [1, '100%']].map(function (q) { return tile('op', q[0], (isNum(o.op) ? +o.op : 0.55) === q[0], '<b>' + q[1] + '</b>'); }).join('') + '</div>' : ''); }
    pop(x, y, '', '<div class="md-sbody">' + body() + '</div>', function (g, v, d) { setMark(g, v); d.querySelector('.md-sbody').innerHTML = body(); });
  }
  function borderPop(x, y) {
    function body() { var o = current(), c = ctx(), bw = isNum(o.bw) ? +o.bw : +c.fig.lwBar;
      return '<div class="md-stiles">' + BW.map(function (w) { return tile('bw', w, bw === w, w ? ln(w) : '<b>' + _t('なし') + '</b>', w ? w + ' px' : _t('枠線なし')); }).join('') + '</div><button class="md-btn md-btn-sm" data-g="bc" data-v="pick" style="width:100%;margin-top:6px">' + _t('枠線の色…') + '</button>'; }
    pop(x, y, _t('枠線'), '<div class="md-sbody">' + body() + '</div>', function (g, v, d) { if (g === 'bc') { U.colorPop(x, y, function (c) { change({ bc: c }); }, _t('黒に戻す')); return; } change({ bw: +v }); d.querySelector('.md-sbody').innerHTML = body(); });
  }
  function colorAt(x, y) { U.colorPop(x, y, function (c) { change({ c: c }); }, _t('配色の色に戻す')); }

  // ---------------- 並べ替え（図の見た目だけ。得点と計算は変わらない）
  function setOrder(c, dim, names) { A.commit(function () { c.fig.ord = Object.assign({}, c.fig.ord); if (names) c.fig.ord[dim] = names; else delete c.fig.ord[dim]; if (!Object.keys(c.fig.ord).length) c.fig.ord = null; }); }
  function namesOf(c, dim) { return Chart.dimNames(Chart.ordered(c.m, c.fig), dim).slice(); }
  function moveName(c, dim, name, to) { var a = namesOf(c, dim), i = a.indexOf(name); if (i < 0) return; a.splice(i, 1); a.splice(to > i ? to - 1 : to, 0, name); setOrder(c, dim, a); }
  function step(d) {                                                               // 選んだ系列（棒 1 本のときは分類）を 1 つ前・後ろへ
    var c = ctx(), p = sel.parts[0], cat = !c.dims.ser || (p.ck !== null && c.dims.cat), dim = cat ? c.dims.cat : c.dims.ser, nm = cat ? p.ck : p.sk;
    if (!dim || nm === null) return; var a = namesOf(c, dim), i = a.indexOf(nm), j = i + d; if (i < 0 || j < 0 || j >= a.length) return;
    a[i] = a[j]; a[j] = nm; setOrder(c, dim, a);
  }
  function sortBy(c, dim, how) {
    if (how === 'orig') { setOrder(c, dim, null); return; }
    var m = Chart.ordered(c.m, c.fig), rows = dim === 'cats' || dim === 'items', names = Chart.dimNames(m, dim), v;
    if (m.box) v = m.box.map(function (b) { return isNum(b.mean) && c.kind !== 'box' ? b.mean : b.stats[2]; });
    else if (rows && m.type === 'items') v = names.map(function (_, i) { return m.count[i][0] / Math.max(1, m.count[i].reduce(function (a, b) { return a + b; }, 0)); });   // 設問：先頭の回答の割合
    else v = names.map(function (_, i) { return rows ? m.count[i].reduce(function (a, b) { return a + b; }, 0) : m.count.reduce(function (a, r) { return a + r[i]; }, 0); });
    var q = names.map(function (_, i) { return i; }).sort(function (a, b) { return how === 'desc' ? v[b] - v[a] : v[a] - v[b]; });
    setOrder(c, dim, q.map(function (i) { return names[i]; }));
  }
  function sortItems(c, dim, title) {
    var isBox = !!c.m.box, it = c.m.type === 'items' && dim === 'items', d = isBox ? _t('値の大きい順') : it ? _t('先頭の回答の割合が高い順') : _t('人数の多い順'), u = isBox ? _t('値の小さい順') : it ? _t('先頭の回答の割合が低い順') : _t('人数の少ない順');
    return [{ name: title + _t('：') + d, run: function () { sortBy(c, dim, 'desc'); } }, { name: title + _t('：') + u, run: function () { sortBy(c, dim, 'asc'); } }, { name: title + _t('：') + _t('元の順に戻す'), off: !(c.fig.ord && c.fig.ord[dim]), run: function () { sortBy(c, dim, 'orig'); } }];
  }
  function orderMenu(x, y) {
    var c = ctx(), it = []; if (!c) return;
    if (c.dims.cat) it = it.concat(sortItems(c, c.dims.cat, _t('軸の項目'))); if (c.dims.cat && c.dims.ser) it.push('-'); if (c.dims.ser) it = it.concat(sortItems(c, c.dims.ser, _t('凡例の項目')));
    if (it.length) U.menu(x, y, it);
  }

  // ---------------- 書式のバー（選んだ部品のそばに出る）
  function ic(p) { return '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; }
  function drawBar() {
    var c = ctx(), w = wrapOf(); if (!c || !w) return;
    var o = current(), p = sel.parts[0], n = sel.parts.length, nm = (c.fig.legNames || {})[p.sk] || p.sk, single = Chart.seriesFor(c.m, c.fig).indexOf(p.sk) < 0 || c.keys.length < 2;
    var title = n > 1 ? _t('{0} 個を選択', n) : p.ck ? (single ? p.ck : p.ck + ' / ' + nm) : single ? _t('すべて') : nm, L = c.kind === 'line', M = c.kind === 'scatter' || c.kind === 'map' || c.kind === 'mean' || c.kind === 'coef';
    var mv = (p.ck !== null && c.dims.cat) || c.dims.ser;
    var h = '<span class="md-fb-name" data-tip="' + esc(title) + '">' + esc(title) + '</span>' +
      '<button data-fb="color" data-tip="' + _t('色を変えます。') + '"><i class="md-fb-sw" style="background:' + A.patCss(L ? Chart.solidOf(o.fill) : o.fill) + '"></i></button>' +
      (L || M ? '' : '<button data-fb="pat" data-tip="' + _t('塗りの模様を選びます。') + '">' + ic('<rect x="3" y="3" width="14" height="14"/><path d="M3 10L10 3M3 17L17 3M10 17L17 10"/>') + '</button>') +
      (L ? '<button data-fb="line" data-tip="' + _t('線と点の形を変えます。') + '">' + ic('<path d="M2 14L7 7L12 11L18 4"/><circle cx="7" cy="7" r="1.6" fill="currentColor"/><circle cx="12" cy="11" r="1.6" fill="currentColor"/>') + '</button>' : '<button data-fb="border" data-tip="' + _t('枠線の太さと色を変えます。') + '">' + ic('<rect x="3.5" y="3.5" width="13" height="13" stroke-width="2.4"/>') + '</button>') +
      (M ? '<button data-fb="mark" data-tip="' + _t('点の形と大きさを変えます。') + '">' + ic('<circle cx="6" cy="6" r="3"/><path d="M14 3L17.4 9H10.6Z"/><rect x="3.4" y="12" width="5" height="5"/><path d="M14 11.4L17 14.5L14 17.6L11 14.5Z"/>') + '</button>' : '') +
      (mv ? '<button data-fb="prev" data-tip="' + _t('1 つ前へ動かします。') + '">' + ic('<path d="M12 4L6 10L12 16"/>') + '</button><button data-fb="next" data-tip="' + _t('1 つ後ろへ動かします。') + '">' + ic('<path d="M8 4L14 10L8 16"/>') + '</button>' : '') +
      '<button data-fb="more" data-tip="' + _t('ほかの操作') + '">' + ic('<circle cx="4" cy="10" r="1" fill="currentColor"/><circle cx="10" cy="10" r="1" fill="currentColor"/><circle cx="16" cy="10" r="1" fill="currentColor"/>') + '</button>';
    if (!bar) { bar = document.createElement('div'); bar.className = 'md-fmtbar'; bar.addEventListener('click', onBar); }
    if (bar.parentNode !== document.body) document.body.appendChild(bar);
    bar.innerHTML = h; placeBar();
  }
  function placeBar() {                                                            // 図の上端のすぐ上。画面の外になるときは図の中の上端。スマートフォンは画面の下
    if (!bar || !sel) return; if (window.CTS_PHONE) { bar.classList.add('md-fmtbar-phone'); return; }
    var w = wrapOf(), v = document.querySelector('#md_view'); if (!w || !v) { bar.style.display = 'none'; return; }
    var r = w.getBoundingClientRect(), vr = v.getBoundingClientRect(), b, y; bar.style.display = r.bottom < vr.top + 40 || r.top > vr.bottom - 20 ? 'none' : 'flex';
    b = bar.getBoundingClientRect(); y = Math.max(vr.top + 4, r.top - b.height - 6);
    bar.style.left = Math.max(4, Math.min(r.left, window.innerWidth - b.width - 6)) + 'px'; bar.style.top = y + 'px';
  }
  document.addEventListener('scroll', function () { if (sel) placeBar(); }, true); window.addEventListener('resize', function () { if (sel) placeBar(); });
  function onBar(e) {
    var b = e.target.closest('[data-fb]'); if (!b) return; e.stopPropagation();
    var r = b.getBoundingClientRect(), x = r.left, y = r.bottom + 6, a = b.dataset.fb;
    ({ color: colorAt, pat: patPop, line: linePop, border: borderPop, mark: markPop, prev: function () { step(-1); }, next: function () { step(1); }, more: function () { partMenu(x, y); } })[a](x, y);
  }

  // ---------------- 右クリックのメニュー
  function partMenu(x, y) {
    var c = ctx(); if (!c) return; var p = sel.parts[0], L = c.kind === 'line', M = c.kind === 'scatter' || c.kind === 'map' || c.kind === 'mean' || c.kind === 'coef', ser = Chart.seriesFor(c.m, c.fig), i = ser.indexOf(p.sk), w = wrapOf(), it = [];
    it.push({ name: _t('色を変える'), run: function () { colorAt(x, y); } });
    if (!L && !M) it.push({ name: _t('模様を付ける'), run: function () { patPop(x, y); } });
    if (L) it.push({ name: _t('線と点の形'), run: function () { linePop(x, y); } }); else it.push({ name: _t('枠線を変える'), run: function () { borderPop(x, y); } });
    if (M) it.push({ name: _t('点の形と大きさ'), run: function () { markPop(x, y); } });
    if (i >= 0 && c.keys.length > 1) it.push({ name: _t('系列の名前を変える'), run: function () { var el = w.querySelector('[data-el="legname:' + i + '"]'); if (el) U.editLegName(w, el, i); else A.toast(_t('凡例を出すと、名前を変えられます。')); } });
    it.push('-');
    if (p.ck !== null) it.push({ name: _t('系列全体を選ぶ'), run: function () { sel.parts = [{ sk: p.sk, ck: null }]; mark(); } });
    if (c.dims.cat || c.dims.ser) it.push({ name: _t('並べ替え…'), run: function () { orderMenu(x, y); } });
    it.push({ name: _t('選んだ部分の書式を元に戻す'), run: resetParts });
    U.menu(x, y, it);
  }
  // events.js の右クリックから呼ぶ。図の部品の上なら true
  A.figPartMenu = function (e, wrap) {
    var el = e.target.closest('[data-sk]'), cl = e.target.closest('[data-cl], [data-sl]'), f = wrap.dataset.fig;
    if (el) { var sk = el.getAttribute('data-sk'), ck = el.getAttribute('data-ck'); if (!(sel && sel.fig === f && has(sk, ck))) sel = { fig: f, parts: [{ sk: sk, ck: null }] }; mark(); partMenu(e.clientX, e.clientY); return true; }
    if (cl) { var keep = sel; sel = { fig: f, parts: [] }; var c = ctx(); sel = keep; if (!c) return false; var dim = cl.hasAttribute('data-cl') ? c.dims.cat : c.dims.ser; if (!dim) return false; U.menu(e.clientX, e.clientY, sortItems(c, dim, _t('この軸'))); return true; }
    return false;
  };

  // ---------------- ドラッグで並べ替える：軸の名前、棒、凡例の名前。落とす場所に線を出す
  A.figReorder = function (e, wrap, nodes, attr, dim, onOut) {
    var c0 = sel; sel = { fig: wrap.dataset.fig, parts: [] }; var c = ctx(); sel = c0; if (!c || !dim) return false;
    var name = e.target.closest('[' + attr + ']').getAttribute(attr), by = {}, x0 = e.clientX, y0 = e.clientY, moved = false, to = null, ln = document.createElement('div'), order = namesOf(c, dim); ln.className = 'md-insline';
    nodes.forEach(function (n) { var k = n.getAttribute(attr), r = n.getBoundingClientRect(); if (!r.width && !r.height) return; var b = by[k]; by[k] = b ? { l: Math.min(b.l, r.left), t: Math.min(b.t, r.top), r: Math.max(b.r, r.right), b: Math.max(b.b, r.bottom) } : { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
    var list = order.filter(function (k) { return by[k]; }).map(function (k) { return Object.assign({ k: k }, by[k]); }); if (list.length < 2) return false;
    var cx = list.map(function (q) { return (q.l + q.r) / 2; }), cy = list.map(function (q) { return (q.t + q.b) / 2; }), horiz = Math.max.apply(null, cx) - Math.min.apply(null, cx) > Math.max.apply(null, cy) - Math.min.apply(null, cy);
    var box = { l: Math.min.apply(null, list.map(function (q) { return q.l; })) - 26, r: Math.max.apply(null, list.map(function (q) { return q.r; })) + 26, t: Math.min.apply(null, list.map(function (q) { return q.t; })) - 22, b: Math.max.apply(null, list.map(function (q) { return q.b; })) + 22 };
    e.preventDefault();
    function end() { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); document.body.classList.remove('md-moving'); ln.remove(); }
    function mv(ev) {
      if (!moved && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 5) return;
      if (!moved) { moved = true; document.body.classList.add('md-moving'); document.body.appendChild(ln); U.closePop(); }
      if (onOut && (ev.clientX < box.l || ev.clientX > box.r || ev.clientY < box.t || ev.clientY > box.b)) { end(); onOut(ev); return; }
      var v = horiz ? ev.clientX : ev.clientY, i = 0; while (i < list.length && v > (horiz ? cx[i] : cy[i])) i++;
      to = i; var a = list[i - 1], b = list[i], at = horiz ? (a && b ? (a.r + b.l) / 2 : a ? a.r + 3 : b.l - 3) : (a && b ? (a.b + b.t) / 2 : a ? a.b + 2 : b.t - 2);
      var lo = horiz ? box.t + 18 : box.l + 22, hi = horiz ? box.b - 18 : box.r - 22;
      ln.style.cssText = horiz ? 'left:' + (at - 1.5) + 'px;top:' + lo + 'px;width:3px;height:' + (hi - lo) + 'px' : 'top:' + (at - 1.5) + 'px;left:' + lo + 'px;height:3px;width:' + (hi - lo) + 'px';
      document.querySelector('#md_status .md-st-mode').textContent = _t('並べ替え：{0}', name);
    }
    function up() {
      end(); if (!moved) return; dragged = true; setTimeout(function () { dragged = false; }, 60);
      if (to === null) return; var tgt = to < list.length ? order.indexOf(list[to].k) : order.indexOf(list[list.length - 1].k) + 1, i = order.indexOf(name);
      if (tgt === i || tgt === i + 1) { A.render('chrome'); return; } moveName(c, dim, name, tgt);
    }
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); return true;
  };
  document.addEventListener('mousedown', function (e) {
    if (e.button !== 0 || !e.target.closest || e.target.closest('[data-legend], [data-cbar], .md-fh')) return;
    var w = e.target.closest('.md-figwrap'); if (!w) return; var k = sel; sel = { fig: w.dataset.fig, parts: [] }; var c = ctx(); sel = k; if (!c) return;
    var a = e.target.closest('[data-cl]'), b = e.target.closest('[data-sl]'), p = e.target.closest('[data-sk][data-ck]');
    if (a && c.dims.cat) A.figReorder(e, w, [].slice.call(w.querySelectorAll('[data-cl]')), 'data-cl', c.dims.cat);
    else if (b && c.dims.ser) A.figReorder(e, w, [].slice.call(w.querySelectorAll('[data-sl]')), 'data-sl', c.dims.ser);
    else if (p && c.kind !== 'pie') {                                              // 棒：系列が 2 つ以上あれば系列を、1 つなら分類を動かす
      var ck = p.getAttribute('data-ck'), all = [].filter.call(w.querySelectorAll('[data-sk][data-ck]'), function (n) { return n.tagName !== 'text'; });
      if (c.dims.ser) A.figReorder(e, w, all.filter(function (n) { return n.getAttribute('data-ck') === ck; }), 'data-sk', c.dims.ser);
      else if (c.dims.cat) A.figReorder(e, w, all, 'data-ck', c.dims.cat);
    }
  });
  // 作業ウィンドウから使う
  A.figSelect = function (sk) { var t = A.curTab(); if (!t) return; sel = { fig: t.id + ':' + Math.min(S.ui.selFig, t.figs.length - 1), parts: [{ sk: sk, ck: null }] }; mark(); };
  A.figPatPop = patPop; A.figOrderMenu = function (x, y) { var t = A.curTab(), k = sel; if (!t) return; sel = { fig: t.id + ':' + Math.min(S.ui.selFig, t.figs.length - 1), parts: k && k.parts || [] }; orderMenu(x, y); sel = k; };
})();
