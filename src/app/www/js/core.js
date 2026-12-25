// core.js ― 状態（プロジェクト）、R との通信、元に戻す、ファイルとプロジェクトの読み書き、ZIP
(function () {
  'use strict';
  var MAX_TABS = Infinity;                 // 解析の数に上限は設けない（多いときは、画面に見えている解析だけ図を描く）
  var TYPE_NAMES; function mkTypes() { TYPE_NAMES = { nominal: _t('単一回答'), ordinal: _t('順序あり'), multi: _t('複数回答'), numeric: _t('数値'), text: _t('自由記述（使わない）'), time: _t('日時'), empty: _t('回答なし') }; } mkTypes(); window.CTS_ONLANG.push(mkTypes);
  var S = {
    registry: [], data: null, P: null, results: {}, undo: [], redo: [], dirty: false, projName: '', r: null, holm: null,
    ui: { rtab: 'home', view: 'analysis', sel: null, selFig: 0, pane: true, selVar: null, dataView: 'vars', paneScroll: {}, rawRows: 200 }
  };
  function tableDefaults() {
    return { design: 'three', fontJa: 'Yu Gothic', fontEn: 'Arial', fs: 13, lw: 1, ls: 'solid', lc: '#000000', headFill: null, headInk: '#000000', ink: '#000000',
      stripe: '#F5F5F5', heat: 'none', heatPal: 'green', bar: 'right', barShape: 'smooth' };
  }
  function baseProject() {
    return { title: _t('集計と検定の報告'), tabs: [], vars: [], seq: 0, figDefault: null, tstyleDefault: null,
      settings: { alpha: 0.05, lead0: true, figLang: window.CTS_LANG === 'en' ? 'en' : 'ja', zoom: 100, pngScale: 2, autoSave: false }, report: { tables: true, holm: true } };
  }
  // ---- 既定の設定：初期設定か、自分のカスタム設定か。カスタム設定は端末（ブラウザ）に保存し、新しい版が出ても残す
  var CUSTOM_KEY = 'cts-custom', MODE_KEY = 'cts-defmode';
  function customGet() { try { var c = JSON.parse(localStorage.getItem(CUSTOM_KEY) || 'null'); return c && typeof c === 'object' ? c : null; } catch (e) { return null; } }
  function customSet(c) { try { if (c) localStorage.setItem(CUSTOM_KEY, JSON.stringify(c)); else localStorage.removeItem(CUSTOM_KEY); return true; } catch (e) { return false; } }
  function defMode() { try { return localStorage.getItem(MODE_KEY) === 'custom' && customGet() ? 'custom' : 'init'; } catch (e) { return 'init'; } }
  function setDefMode(m) { try { localStorage.setItem(MODE_KEY, m); } catch (e) {} }
  // 既定の値を、プロジェクトに当てはめる（設定・報告書・これからの図と表の書式）
  function applyDefaults(P, c) {
    if (!c) return P;
    Object.assign(P.settings, c.settings || {}); Object.assign(P.report, c.report || {});
    P.figDefault = c.figDefault ? clone(c.figDefault) : null; P.tstyleDefault = c.tstyleDefault ? clone(c.tstyleDefault) : null;
    return P;
  }
  // アプリの色：緑（初期）・青・赤。端末に保存し、html の data-theme で切り替える（css/theme.css）
  function theme() { try { var t = localStorage.getItem('cts-theme'); return t === 'blue' || t === 'red' ? t : 'green'; } catch (e) { return 'green'; } }
  function setTheme(t) {
    try { localStorage.setItem('cts-theme', t); } catch (e) {}
    if (t && t !== 'green') document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
    var m = document.querySelector('meta[name="theme-color"]'), c = { green: '#217346', blue: '#2B579A', red: '#A4373A' }[t] || '#217346';
    if (m) m.setAttribute('content', c);
  }
  if (theme() !== 'green') setTheme(theme());                       // 起動時：ブラウザの上端の色も合わせる
  function newProject() { return defMode() === 'custom' ? applyDefaults(baseProject(), customGet()) : baseProject(); }
  S.P = newProject();

  // ---------------- 小さな道具
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  // ---------------- エラーの記録：この端末の中だけに最近の 30 件を残す。外には送らない（報告するときに本人が写して貼る）
  var ERRKEY = 'cts-errlog';
  function errLog() { try { return JSON.parse(localStorage.getItem(ERRKEY) || '[]'); } catch (e) { return []; } }
  function logErr(kind, msg, stack) {
    try {
      var a = errLog(); a.push({ t: new Date().toISOString(), v: window.CTS_APP_VERSION || '', k: kind, m: String(msg || '').slice(0, 400), s: String(stack || '').split('\n').slice(0, 4).join(' | ').slice(0, 600) });
      localStorage.setItem(ERRKEY, JSON.stringify(a.slice(-30)));
    } catch (e) {}
  }
  function clearErrLog() { try { localStorage.removeItem(ERRKEY); } catch (e) {} }
  window.addEventListener('error', function (e) { logErr('script', e.message, (e.error && e.error.stack) || (e.filename + ':' + e.lineno)); });
  window.addEventListener('unhandledrejection', function (e) { var r = e.reason || {}; logErr('promise', r.message || r, r.stack); });
  function toast(msg, err) {
    if (err) logErr('message', msg);
    var box = $('#md_toasts'), d = document.createElement('div');
    d.className = 'md-toast' + (err ? ' err' : ''); d.textContent = msg; box.appendChild(d);
    setTimeout(function () { d.remove(); }, err ? 9000 : 4000);
  }
  // 進行の表示。0.4 秒を超える処理で出し、経過秒数を数える。10 秒を超えたら「止まっていない」ことを文でも伝える
  var busyN = 0, busyT = null, busyTick = null, busyAt = 0, busyText = '';
  function busyDraw() {
    var el = $('#md_busy'), sec = Math.floor((Date.now() - busyAt) / 1000);
    el.querySelector('.md-busy-text').textContent = busyText + (busyN > 1 ? _t('（残り {0} 件）', busyN) : '');
    el.querySelector('.md-busy-sec').textContent = sec >= 2 ? sec + _t(' 秒経過') : '';
    el.querySelector('.md-busy-long').style.display = sec >= 10 ? 'block' : 'none';
    el.classList.toggle('long', sec >= 3);
  }
  function busy(on, text) {
    if (on) {
      if (busyN === 0) { busyAt = Date.now(); busyT = setTimeout(function () { $('#md_busy').style.display = 'block'; busyDraw(); busyTick = setInterval(busyDraw, 500); }, 400); }
      busyN++; if (text) busyText = text; else if (!busyText) busyText = _t('計算しています');
      if ($('#md_busy').style.display === 'block') busyDraw();
    } else {
      busyN = Math.max(0, busyN - 1);
      if (busyN === 0) { clearTimeout(busyT); clearInterval(busyTick); busyT = busyTick = null; busyText = ''; $('#md_busy').style.display = 'none'; }
      else busyDraw();
    }
  }
  function bytesToB64(u8) { var s = '', n = 0x8000; for (var i = 0; i < u8.length; i += n) s += String.fromCharCode.apply(null, u8.subarray(i, i + n)); return btoa(s); }
  function b64ToBytes(b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function safeName(s) { return String(s).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 100) || _t('無題'); }

  // ---------------- ZIP（.xlsx の作成と、フォルダーを選べないときのまとめ保存に使う）
  async function deflate(u8) {
    if (!window.CompressionStream) return null;
    try { var cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(); w.write(u8); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); } catch (e) { return null; }
  }
  async function zip(files, mime) {                                              // files：[{ name, data: Uint8Array }]
    var enc = new TextEncoder(), parts = [], central = [], offset = 0, d = new Date();
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (var i = 0; i < files.length; i++) {
      var f = files[i], name = enc.encode(f.name), raw = f.data, comp = await deflate(raw), method = comp && comp.length < raw.length ? 8 : 0, body = method ? comp : raw, crc = Chart.crc32(raw);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, method, true); h.setUint16(10, time, true); h.setUint16(12, date, true);
      h.setUint32(14, crc, true); h.setUint32(18, body.length, true); h.setUint32(22, raw.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, method, true); c.setUint16(12, time, true); c.setUint16(14, date, true);
      c.setUint32(16, crc, true); c.setUint32(20, body.length, true); c.setUint32(24, raw.length, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      parts.push(new Uint8Array(h.buffer), name, body); central.push(new Uint8Array(c.buffer), name); offset += 30 + name.length + body.length;
    }
    var csize = central.reduce(function (s, x) { return s + x.length; }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: mime || 'application/zip' });
  }

  // ---------------- R との通信
  async function api(path, body, raw) {
    var res;
    try { res = await fetch(path + (path.indexOf('?') < 0 ? '?' : '&') + 'lang=' + (window.CTS_LANG || 'ja'), { method: 'POST', headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json' }, body: raw ? body : JSON.stringify(body || {}) }); }
    catch (e) { S.r = null; App.renderStatus(); throw new Error(_t('計算をする R に接続できません。アプリを起動し直してください。')); }
    return res.json();
  }
  async function uploadData(bytes, name) {
    busy(true, _t('データを読み込んでいます'));
    try { var d = await api('/api/load?name=' + encodeURIComponent(name), bytes, true); if (!d.ok) throw new Error(d.message || _t('データを読み込めませんでした。')); return d; }
    finally { busy(false); }
  }
  // R がデータを持っていないとき（R を起動し直したあとなど）は、手元のデータを送り直す
  // 尺度得点（画面で作った列）の定義。R には依頼のたびに渡し、元のデータの右に足して計算してもらう
  function compVars() { return S.P.vars.filter(function (x) { return x.comp; }).sort(function (a, b) { return a.col - b.col; }); }
  // 回帰分析の説明変数など、設問の回答をそのまま使う欄。drop：この解析で除く選択肢（元の値）。除いた選択肢を選んだ人は欠測として推定から外す
  function itemSlot(c, drop) {
    var vr = v(c); if (!vr) return null;
    var s = { col: vr.col, type: vr.type, delim: vr.delim, label: vr.label, cats: (vr.cats || []).filter(function (k) { return !k.special; }).map(function (k) { return { label: k.v, values: [k.v] }; }) };
    if (vr.type === 'numeric') { if (vr.fix) s.fix = vr.fix; if (vr.unit) s.unit = vr.unit; }
    var fq = fullOf(vr); if (fq.qtext) s.qtext = fq.qtext;
    drop = (drop || []).filter(function (d) { return s.cats.some(function (k) { return k.label === d; }); });
    if (!drop.length || !isCat(vr)) { var p = pointsFor(vr, s.cats); if (p) s.points = p; return s; }
    // 選択肢を除いても、残りの選択肢の点は除く前と同じにする
    var pAll = vr.type === 'ordinal' ? pointsFor(vr, s.cats, true) : null, keep = s.cats.map(function (k) { return drop.indexOf(k.label) < 0; });
    s.cats = s.cats.filter(function (k, i) { return keep[i]; });
    if (pAll) s.points = pAll.filter(function (x, i) { return keep[i]; });
    s.dropped = drop;
    return s;
  }
  // 順序のある設問の配点。cats（{label, values}）と同じ並びの点を返す。既定（上の選択肢ほど高い点）のときは null
  //   asc：まとめた後の選択肢に上から 1, 2, … 点。custom：元の回答ごとに入れた点（まとめた選択肢は、先頭の回答の点）
  // 解析の選択肢の表示名を、図に出る順に並べる（チェックした選択肢だけ。まとめた選択肢は 1 つ）
  // 選択肢を並べ替えの単位に分ける：チェックの入った同じ名前の選択肢は 1 つの群（最初の選択肢の位置）、ほかは 1 つずつ。添字の配列の配列を返す
  function catBlocks(cats) {
    var out = [], at = {};
    cats.forEach(function (c, i) { if (c.on && at[c.label] !== undefined) out[at[c.label]].push(i); else { if (c.on) at[c.label] = out.length; out.push([i]); } });
    return out;
  }
  function figOrderLabels(sl) { var out = []; (sl.cats || []).forEach(function (c) { if (c.on && out.indexOf(c.label) < 0) out.push(c.label); }); return out; }
  function scoreMode(vr) { return vr && vr.type === 'ordinal' && vr.score && vr.score.mode && vr.score.mode !== 'desc' ? vr.score.mode : 'desc'; }
  function pointsFor(vr, cats, force) {
    var mode = scoreMode(vr); if (mode === 'desc' && !force) return null;
    var labs = [], first = {};
    cats.forEach(function (c) { if (labs.indexOf(c.label) < 0) { labs.push(c.label); first[c.label] = c.values[0]; } });
    return cats.map(function (c) {
      var i = labs.indexOf(c.label);
      if (mode === 'asc') return i + 1;
      if (mode === 'desc') return labs.length - i;
      var p = (vr.score.pts || {})[first[c.label]];
      return p === '' || p === null || p === undefined || !isFinite(+p) ? null : +p;
    });
  }
  // 元の回答（vr.cats の並び）ごとの点。画面の表示と「自由に入れる」の初期値に使う
  function catPoints(vr) {
    var cs = (vr.cats || []).filter(function (k) { return !k.special; }), k = cs.length, mode = scoreMode(vr), out = {};
    cs.forEach(function (c, i) { out[c.v] = mode === 'asc' ? i + 1 : mode === 'desc' ? k - i : ((vr.score.pts || {})[c.v] !== undefined ? vr.score.pts[c.v] : ''); });
    return out;
  }
  function compDefs() {
    return compVars().map(function (x) {
      if (x.comp.kind === 'period') { var sv = v(x.comp.src); return { kind: 'period', col: x.col, name: x.label, src: x.comp.src, srcLabel: sv ? sv.label : '', breaks: x.comp.breaks, names: x.comp.names, same: !!x.comp.same }; }
      if (x.comp.kind === 'cut') return { kind: 'cut', col: x.col, name: x.label, src: x.comp.src, srcSlot: itemSlot(x.comp.src), how: x.comp.how, breaks: x.comp.breaks || [], names: x.comp.names };
      return { col: x.col, name: x.label, method: x.comp.method, reverse: x.comp.reverse || [], items: x.comp.items.map(function (c) { return itemSlot(c); }).filter(Boolean) };
    });
  }
  // 無効回答とフラッグ：S.P.rowMarks[元のデータの行番号] = { x: 無効, f: フラッグ, note: 無効の理由 }
  function rowMarks() { return S.P.rowMarks || (S.P.rowMarks = {}); }
  function markedRows(k) { var m = S.P.rowMarks || {}; return Object.keys(m).filter(function (r) { return m[r] && m[r][k]; }).map(Number).sort(function (a, b) { return a - b; }); }
  function invalidRows() { return markedRows('x'); }
  // 無効回答を除いた後の人数を R に数え直してもらい、「回答の内訳」と数値の要約を書き換える
  async function refreshCounts() {
    if (!S.data) return;
    var vs = S.P.vars.filter(function (x) { return (!x.comp || x.comp.kind === 'cut') && (isCat(x) || x.type === 'numeric'); });
    var d = await apiData('/api/counts', { vars: vs.map(function (x) { return { col: x.col, type: x.type, delim: x.delim, fix: x.fix, unit: x.unit }; }) });
    if (!d || !d.ok) return;
    d.vars.forEach(function (r) {
      var x = v(r.col); if (!x) return; x.n = r.n;
      if (x.type === 'numeric') { if (r.summary) x.summary = r.summary; return; }
      var cnt = {}; (r.values || []).forEach(function (val, i) { cnt[val] = r.counts[i]; });
      (x.cats || []).forEach(function (c) { c.n = cnt[c.v] || 0; });
    });
    App.render();
  }
  async function apiData(path, body) {
    body.dataId = S.data.dataId;
    if (!body.exclude) { var ex0 = invalidRows(); if (ex0.length) body.exclude = ex0; }
    if (!body.computed && compVars().length) body.computed = compDefs();
    var d = await api(path, body);
    if (d && d.noData) { var up = await uploadData(S.data.bytes, S.data.name); S.data.dataId = up.dataId; body.dataId = up.dataId; d = await api(path, body); }
    return d;
  }

  // ---------------- 変数・解析
  function v(col) { return S.P.vars.find(function (x) { return x.col === col; }); }
  function def(type) { return S.registry.find(function (a) { return a.id === type; }); }
  function tabById(id) { return S.P.tabs.find(function (t) { return t.id === id; }) || null; }
  function curTab() { return tabById(S.ui.sel); }
  function curFig() { var t = curTab(); return t && t.figs.length ? t.figs[Math.min(S.ui.selFig, t.figs.length - 1)] : null; }
  function isCat(vr) { return vr && (vr.type === 'nominal' || vr.type === 'ordinal' || vr.type === 'multi'); }
  // 「5」「4」のような数字だけの回答の意味（x.scale = { "5": "必ずする", … }）。図・表・文では意味の言葉を使い、意味が分かっていない段階は数字のまま出す
  function digit(s) { return String(s).trim().replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }); }
  function isScale(x) { var c = x && !x.comp && x.type === 'ordinal' ? (x.cats || []).filter(function (k) { return !k.special; }) : []; return c.length >= 2 && c.length <= 11 && c.every(function (k) { return /^\d{1,2}$/.test(digit(k.v)); }); }
  function catName(x, val) {
    var m = x && x.scale, w = m && m[digit(val)]; if (!w) return val;
    var full = (x.cats || []).filter(function (k) { return !k.special; }).every(function (k) { return m[digit(k.v)]; }); return full ? w : digit(val) + _t('（{0}）', w);
  }
  function cleanWord(s) { return String(s || '').replace(/^[\s「『"'“：:＝=.．、,…\-]+|[\s」』"'”、,。；;]+$/g, '').trim(); }
  function scaleOk(m) { var k = Object.keys(m), w = {}; k.forEach(function (q) { w[m[q]] = 1; }); return k.length >= 2 && Object.keys(w).length === k.length; }
  // 質問文や説明文から、数字の意味を読み取る。nums：回答に出てくる数字。読み取れないときは null
  function readScale(text, nums) {
    var t = digit(String(text || '')).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }), lo = Math.min.apply(null, nums), hi = Math.max.apply(null, nums), top = Math.max(hi, 2), m = {}, r, re;
    function put(n, w) { w = cleanWord(w); if (!w || w.length > 30 || /^\d/.test(w) || /^[〜~～]/.test(w) || +n > Math.max(top, 11) || m[+n]) return; m[+n] = w; }
    function good() { return scaleOk(m) && nums.some(function (n) { return m[n]; }); }
    function scan(re) { while ((r = re.exec(t))) { if (r.index && /[\d.]/.test(t[r.index - 1])) continue; put(r[1], r[2].replace(/(低|高|弱|強|悪|良|多|少な)く\s*$/, '$1い')); } return good(); }
    if (scan(/(\d{1,2})\s*(?:点)?\s*(?:[：:＝=．]|\.(?!\d)|…+|→|が|は)\s*「?([^\n\d、,，／\/；;）)」]+)/g)) return m;                                             // 5：必ずする　4：だいたいする
    m = {}; if (scan(/(\d{1,2})\s*[（(「]([^（）()「」\d]+)[）)」]/g)) return m;                                                                                        // 1（全くしない）〜5（必ずする）
    m = {}; re = /([^\s、。,，・／\/（(「」）)\d〜~～]+)\s*[（(]\s*(\d{1,2})\s*[）)]/g; while ((r = re.exec(t))) put(r[2], r[1]); if (good()) return m;      // 必ずする（5）
    m = {}; r = /([^\s、。（(：:\d]+)\s*(?:[←<：:]\s*)?(\d)\s*(?:[〜←→~～\-ー−…・,、 　]|\d)*\s*(\d{1,2})\s*(?:[→>：:]\s*)?([^\s、。）)：:\d〜~～]+)/.exec(t.replace(/(\d)([^\s\d〜~～←→]+)[\s]*←/, '$2 $1 ←').replace(/←\s*→/, '〜'));                    // 全くしない 1 2 3 4 5 必ずする
    if (r && +r[2] < +r[3] && +r[2] <= lo && +r[3] >= hi && +r[3] <= 11 && !/^(段階|点|つ|回|日|人|個|年|月|時|分|の|まで|以|か)/.test(r[4])) { put(r[2], r[1]); put(r[3], r[4]); if (good()) return m; }
    m = {}; re = /(^|\s)(\d{1,2})[ 　]+([^\s\d][^\s]*)/g; var c = 0; while ((r = re.exec(t))) { put(r[2], r[3]); c++; } if (c >= 3 && good()) return m;                       // 1 全くしない 2 あまりしない …
    return null;
  }
  function scaleNums(x) { return x.cats.filter(function (k) { return !k.special; }).map(function (k) { return +digit(k.v); }); }
  // フォームの画面からコピーした文から、数字で答える列ごとに意味を読み取る。{ 列: 意味 }
  function readForm(text) {
    var norm = function (s) { return digit(s).replace(/[\s　*＊]+/g, ''); }, L = String(text).split(/\r?\n/), N = L.map(norm), out = {};
    var keys = S.P.vars.filter(function (x) { return !x.comp; }).map(function (x) { return { x: x, k: norm(x.stem || x.header) }; }).filter(function (o) { return o.k.length >= 2; });
    function at(k) { for (var i = 0; i < N.length; i++) if (N[i] && (N[i] === k || (k.length >= 6 && N[i].replace(/^(Q|問)?\d+[.．、:：]?/i, '') === k) || (k.length >= 10 && N[i].length >= 10 && (N[i].indexOf(k) >= 0 || k.indexOf(N[i]) === 0)))) return i; return -1; }
    var pos = keys.map(function (o) { return at(o.k); });
    keys.forEach(function (o, i) {
      if (!isScale(o.x) || pos[i] < 0) return;
      var end = L.length; pos.forEach(function (p) { if (p > pos[i] && p < end) end = p; });
      var B = L.slice(pos[i], end), m = readScale(B.join('\n'), scaleNums(o.x));
      if (!m) {                                                               // 均等目盛：両端の言葉が 1 行ずつ出てくる
        var w = B.slice(1).map(cleanWord).filter(function (z) { return z && !/^[\d\s]+$/.test(digit(z)) && !/^(\*|必須|必須の質問|選択を解除|回答を入力|Required question|Clear selection)$/i.test(z); }), ns = B.slice(1).map(function (z) { return digit(z).match(/\d+/g) || []; }).reduce(function (a, b) { return a.concat(b); }, []).map(Number).filter(function (n) { return n <= 10; });
        if (w.length === 2 && w[0] !== w[1] && w[0].length <= 30 && w[1].length <= 30 && ns.length >= 2) { m = {}; m[Math.min.apply(null, ns)] = w[0]; m[Math.max.apply(null, ns)] = w[1]; }
      }
      if (m) out[o.x.col] = m;
    });
    return out;
  }
  // 意味を入れる。その列を使っている解析の選択肢の名前も、自分で書き換えたものを除いてそろえる
  function setScale(x, m) {
    var old = {}; x.cats.forEach(function (k) { old[k.v] = catName(x, k.v); });
    if (m && Object.keys(m).length) x.scale = m; else delete x.scale;
    S.P.tabs.forEach(function (t) { Object.keys(t.slots).forEach(function (sid) { var sl = t.slots[sid]; if (slotCols(sl)[0] === undefined || slotCols(sl).indexOf(x.col) < 0) return; (sl.cats || []).forEach(function (c) { if (c.label === c.v || c.label === old[c.v]) c.label = catName(x, c.v); }); }); });
  }
  function autoScale(vars) { vars.forEach(function (x) { if (!x.scale && isScale(x)) { var m = readScale(x.header, scaleNums(x)); if (m) x.scale = m; } }); return vars; }
  function defaultCats(vr, sd) {
    // 「わからない」「特に決まってない」など得点を付けない選択肢（special）は、除く指定のある欄と、得点で計算する欄（数値も入る欄に順序のある列を入れたとき）では最初から外す
    var scoreSlot = sd && sd.types.indexOf('numeric') >= 0 && vr.type === 'ordinal';
    var cats = (vr.cats || []).map(function (c) { var o = { v: c.v, label: catName(vr, c.v), on: !(sd && (sd.excludeSpecial || scoreSlot) && c.special) }; if (c.num !== undefined) o.num = c.num; return o; });
    if (vr.type === 'multi') {
      // 複数回答で 1% 未満しか選ばれていない回答は、「その他」に書かれた自由記述とみなして 1 つにまとめておく
      var lim = Math.max(1, Math.floor(vr.n * 0.01)), rare = cats.filter(function (c, i) { return vr.cats[i].n <= lim; });
      if (rare.length >= 2 && rare.length < cats.length) rare.forEach(function (c) { c.label = _t('その他'); });
    }
    return cats;
  }
  // 複数の設問を選ぶ欄の名前：同じ問いの項目なら「問い（項目・項目）」、そうでなければ設問名を並べる
  function itemsName(cols) {
    var vs = cols.map(v).filter(Boolean); if (!vs.length) return null;
    var same = vs.every(function (x) { return x.item && x.stem && x.stem === vs[0].stem; });
    return same ? vs[0].stem + _t('（{0}）', vs.map(function (x) { return x.item; }).join(_t('・'))) : vs.map(function (x) { return x.label; }).join(' / ');
  }
  function autoName(tab) {
    if (!tab.nameAuto) return;
    var d = def(tab.type), labs = d.slots.map(function (s) { var sl = tab.slots[s.id]; if (!sl) return null; if (s.many) return itemsName(sl.cols || []); var vr = v(sl.col); return vr ? vr.label : null; }).filter(Boolean);
    tab.name = labs.length ? labs.join(' × ') : d.name;
    // 回帰分析は説明変数を並べると長くなるので「目的変数 ← 説明変数 n 個」にする
    if ((tab.type === 'reg' || tab.type === 'logit') && tab.slots.y && v(tab.slots.y.col)) { var nx = (tab.slots.x && tab.slots.x.cols || []).length; tab.name = v(tab.slots.y.col).label + (nx ? _t(' ← 説明変数 {0} 個', nx) : ''); }
  }
  // 複数の設問の選択肢：最初の設問の並びを基に、ほかの設問にしかない選択肢を後ろに足す
  function defaultCatsMany(cols, sd) {
    var out = [], sc = cols.map(v).filter(function (x) { return x && x.scale; }), nm = function (x, val) { var w = sc.map(function (y) { return catName(y, val); }); return w.length && w.every(function (q) { return q === w[0]; }) ? w[0] : val; };   // 数字の意味は、設問どうしで食い違わないときだけ使う
    cols.map(v).filter(Boolean).sort(function (a, b) { return (b.cats || []).length - (a.cats || []).length; }).forEach(function (x) { (x.cats || []).forEach(function (c) { if (!out.some(function (k) { return k.v === c.v; })) out.push({ v: c.v, label: nm(x, c.v), on: !(sd && sd.excludeSpecial && c.special) }); }); });
    return out;
  }
  // 2 つの設問が「同じ選択肢」か：選ばれなかった選択肢は CSV に現れないので、一方の選択肢がもう一方に含まれていれば同じとみなす
  function sameChoices(a, b) {
    if (!a || !b) return false;
    var A2 = (a.cats || []).map(function (c) { return c.v; }), B2 = (b.cats || []).map(function (c) { return c.v; }), inter = A2.filter(function (x) { return B2.indexOf(x) >= 0; }).length;
    return inter >= 2 && inter >= Math.min(A2.length, B2.length);
  }
  function slotCols(sl) { return sl ? (sl.cols ? sl.cols.slice() : (sl.col !== null && sl.col !== undefined ? [sl.col] : [])) : []; }
  function setItems(tab, sid, cols) {
    var d = def(tab.type), sd = d.slots.find(function (s) { return s.id === sid; }), old = tab.slots[sid] || { cols: [], cats: [] }, cats = defaultCatsMany(cols, sd);
    // 並びは選択肢のいちばん多い設問に合わせ、それまでに書き換えた名前とチェックは残す
    var kept = cats.map(function (c) { var o = (old.cats || []).find(function (k) { return k.v === c.v; }); return o ? { v: c.v, label: o.label, on: o.on } : c; });
    if (old.cats && old.cats.length && old.cats.every(function (c) { return cats.some(function (k) { return k.v === c.v; }); }) && cats.length === old.cats.length) kept = old.cats.slice();   // 選択肢が変わらないときは、自分で決めた並びも残す
    tab.slots[sid] = { cols: cols, cats: cols.length ? kept : [] };
    autoName(tab);
  }
  function setSlot(tab, sid, col) {
    var d = def(tab.type), sd = d.slots.find(function (s) { return s.id === sid; }), vr = v(col);
    tab.slots[sid] = vr ? { col: col, cats: isCat(vr) ? defaultCats(vr, sd) : [] } : { col: null, cats: [] };
    autoName(tab);
  }
  // ---- 解析ごとの扱い方（as）：この解析だけ、列を別の種類として扱う。「データ」タブの列の種類は変えないので、ほかの解析に影響しない
  //   複数回答 → 単一回答（選び方の組み合わせを 1 つの選択肢に）、数値 → 順序あり（値ごとに 1 つの選択肢）、
  //   単一回答 → 順序あり（今の並びを段階の順に）、単一回答・順序あり → 数値（選択肢から数字を読む）
  var CONV = { multi: ['nominal'], numeric: ['ordinal'], nominal: ['ordinal', 'numeric'], ordinal: ['numeric'] };
  // 選択肢がほぼ数字（「5000」「10000円」など。3 個以上かつ 2/3 以上）の選択肢の列。平均などを使う欄では、得点ではなく数値として扱う
  function numOpts(x) {
    if (!x || (x.type !== 'ordinal' && x.type !== 'nominal')) return false;
    var cs = (x.cats || []).filter(function (k) { return !k.special; }), m = cs.filter(function (k) { return /^\s*-?[0-9０-９][0-9０-９,，.．]*\s*円?\s*$/.test(k.v); }).length;
    return m >= 3 && m >= cs.length * 2 / 3;
  }
  // 数値を入れられる欄に、選択肢がほぼ数字の列を入れるときは、自動で「数値として扱う」にする（得点にしたいときは as: 'score' で選び直す）
  function autoNumeric(x, sd) { return !!(sd && sd.types.indexOf('numeric') >= 0 && numOpts(x) && convsFor(x, sd).indexOf('numeric') >= 0); }
  // 欄 sd に列 x を入れるときに選べる扱い方。今の種類で入る欄では、複数回答 → 単一回答と、選択肢 → 数値だけを足す
  function convsFor(x, sd) {
    if (!x || x.comp) return [];
    var c = (CONV[x.type] || []).filter(function (t) { return sd.types.indexOf(t) >= 0; });
    if (sd.types.indexOf(x.type) >= 0) c = c.filter(function (t) { return t === 'numeric' || (x.type === 'multi' && t === 'nominal'); });
    if (c.indexOf('numeric') >= 0 && !(x.cats || []).some(function (k) { return /[0-9０-９]/.test(k.v); })) c = c.filter(function (t) { return t !== 'numeric'; });
    return c;
  }
  // 欄の列を、この解析での扱い方に合わせた形で返す（扱い方を変えていなければ列そのもの）
  function slotVar(tab, sid) {
    var sl = tab.slots[sid], vr = sl && sl.col !== null && sl.col !== undefined ? v(sl.col) : null;
    if (!vr || !sl.as) return vr;
    return Object.assign({}, vr, { type: sl.as, delim: sl.as === 'numeric' ? undefined : vr.type === 'multi' ? undefined : vr.delim, cats: sl.as === 'numeric' ? [] : (sl.asCats || []), fix: sl.as === 'numeric' ? vr.fix : undefined, unit: undefined, asFrom: vr.type,
      score: vr.type === 'numeric' ? { mode: 'desc' } : vr.score });
  }
  // 扱い方を変えたときの選択肢（R で回答から作る）。複数回答 → 単一回答は選び方の組み合わせ、数値 → 順序ありは値（小さい順）
  async function altCatsFor(col, as) {
    var vr = v(col); if (!vr) return [];
    if ((as === 'nominal' && vr.type === 'multi') || (as === 'ordinal' && vr.type === 'numeric')) {
      var r = await apiData('/api/varinfo', { col: col, type: 'nominal', numeric: vr.type === 'numeric' }); if (!r.ok) throw new Error(r.message); return r.cats;
    }
    return as === 'ordinal' ? clone(vr.cats || []) : [];
  }
  function applyAs(tab, sid, col, as, alt, auto) {
    var d = def(tab.type), sd = d.slots.find(function (s) { return s.id === sid; }), vr = v(col);
    if (!vr || convsFor(vr, sd).indexOf(as) < 0) throw new Error(_t('この欄ではこの列をその扱い方にできません。'));
    tab.slots[sid] = { col: col, as: as, asCats: alt, cats: alt.length ? defaultCats({ cats: alt, type: as, n: vr.n }, sd) : [] };
    if (auto) tab.slots[sid].asAuto = true;
    autoName(tab);
  }
  async function setSlotAs(tab, sid, col, as, auto) {
    var alt = await altCatsFor(col, as);
    commit(function () { applyAs(tab, sid, col, as, alt, auto); }, { run: tab.id });
  }
  function newFig() { return Object.assign(Chart.defaults(), clone(S.P.figDefault || {})); }
  function newTab(type) {
    if (S.P.tabs.length >= MAX_TABS) { toast(_t('解析は {0} 個までです。使わない解析を削除してください。', MAX_TABS), true); return null; }
    var d = def(type), tab = { id: 't' + (++S.P.seq), type: type, name: d.name, nameAuto: true, slots: {}, filter: null, opts: {}, figs: [newFig()], figv: 18,
      table: { pct: 'row', expected: false, resid: false, marks: true }, tstyle: Object.assign(tableDefaults(), clone(S.P.tstyleDefault || {})), reportText: null, collapsed: false, checked: true };
    d.slots.forEach(function (s) { tab.slots[s.id] = s.many ? { cols: [], cats: [] } : { col: null, cats: [] }; });
    (d.opts || []).forEach(function (o) { tab.opts[o.id] = o.default; });
    // 設問を並べる図は縦の棒を初めの形にする（名前が入らないときは図の側で横向きに変える）
    if (d.slots.some(function (s) { return s.many; })) { if (!(S.P.figDefault && S.P.figDefault.orient)) tab.figs[0].orient = 'v'; }
    // 回答日時の推移は、日ごとの回答数で見るのが自然なので、縦軸を人数にする
    if (type === 'timeline' && !(S.P.figDefault && S.P.figDefault.value)) tab.figs[0].value = 'count';
    S.P.tabs.push(tab);
    return tab;
  }
  function tabReady(tab) { var d = def(tab.type); return !!d && d.slots.every(function (s) { var sl = tab.slots[s.id]; return s.optional || (sl && (s.many ? (sl.cols || []).length >= 2 : sl.col !== null && sl.col !== undefined)); }); }
  // 報告書の文に使う名前。利用者が名前を付けた列はその名前を使い、質問文（qtext）を文の最初に 1 度だけ添える。
  //   名前を付けていない列は、表示名が省略されていても省略しない名前（full）で書く
  function fullOf(vr) {
    if (!vr.labelSet) return { full: vr.full || vr.label };
    var qt = vr.full || vr.header || '';
    return qt && qt !== vr.label ? { full: vr.label, qtext: qt } : { full: vr.label };
  }
  // 数値の列を順序ありとして扱うとき：選択肢の点は値そのもの（まとめた選択肢は、その群の最初の値）
  function numPoints(on) {
    var first = {}; on.forEach(function (c) { if (!(c.label in first)) first[c.label] = c.num; });
    var p = on.map(function (c) { return first[c.label]; });
    return p.every(function (x) { return typeof x === 'number' && isFinite(x); }) ? p : null;
  }
  function buildReq(tab) {
    // 複数回答のクロス集計の図は、凡例に「グループに使った質問」の名前を初めから出す（一度だけ。外したいときは図の設定で外せる）
    if (tab.type === 'multi') (tab.figs || []).forEach(function (f) { if (!f.legTitleInit) { f.legTitle = true; f.legTitleInit = true; } });
    // 設問ごとに群の行を並べる図は、項目の見出しが入る横向きを初めの形にする（一度だけ）
    if (tab.type === 'freqmulti' && tab.slots.g && tab.slots.g.col) (tab.figs || []).forEach(function (f) { if (!f.headInit) { f.orient = 'h'; f.headInit = true; } });
    var d = def(tab.type), slots = {};
    d.slots.forEach(function (s) {
      var sl = tab.slots[s.id], onCats = sl.cats.filter(function (c) { return c.on; }).map(function (c) { return { label: c.label, values: [c.v] }; });
      if (s.many) {
        if (s.optional && !(sl.cols || []).length) return;                      // 任意の欄（項目の組）を使わないとき
        var vs = sl.cols.map(v);
        slots[s.id] = { many: true, cols: sl.cols, type: vs[0].type, delim: vs[0].delim, labels: vs.map(function (x) { return x.label; }), fulls: vs.map(function (x) { return x.labelSet ? x.label : x.full || x.label; }),
          items: vs.map(function (x) { return x.item || ''; }), stems: vs.map(function (x) { return x.stem || ''; }), cats: onCats, reverse: (sl.reverse || []).filter(function (c) { return sl.cols.indexOf(c) >= 0; }), vars: sl.cols.map(function (c) { return itemSlot(c, (sl.drop || {})[c]); }).filter(Boolean) };
        if (vs.some(function (x) { return scoreMode(x) !== 'desc'; })) slots[s.id].pointsList = vs.map(function (x) { return pointsFor(x, onCats, true); });
        return;
      }
      if (s.optional && (sl.col === null || sl.col === undefined)) return;       // 任意の欄を使わないとき
      var vr = slotVar(tab, s.id), on = sl.cats.filter(function (c) { return c.on; });
      slots[s.id] = Object.assign({ col: vr.col, type: vr.type, delim: vr.delim, label: vr.label }, fullOf(vr), { cats: on.map(function (c) { return { label: c.label, values: [c.v] }; }) });
      if (vr.asFrom) { slots[s.id].asFrom = vr.asFrom; if (vr.asFrom === 'multi') slots[s.id].asDelim = v(sl.col).delim; }
      if (vr.type === 'numeric') { if (vr.fix) slots[s.id].fix = vr.fix; if (vr.unit) slots[s.id].unit = vr.unit; }
      var pts = vr.asFrom === 'numeric' ? numPoints(on) : pointsFor(vr, slots[s.id].cats); if (pts) slots[s.id].points = pts;
    });
    var flt = null;
    if (tab.filter && tab.filter.col !== null && tab.filter.values && tab.filter.values.length) { var fv = v(tab.filter.col); if (fv) flt = Object.assign({ col: fv.col, type: fv.type, delim: fv.delim, label: fv.label }, fullOf(fv), { values: tab.filter.values }); }
    var usesComp = Object.keys(slots).some(function (k) { var s = slots[k]; return (s.cols || [s.col]).some(function (c) { var x = v(c); return x && x.comp; }); }) || (flt && v(flt.col) && v(flt.col).comp);
    var exr = invalidRows();
    return { computed: usesComp ? compDefs() : undefined, exclude: exr.length ? exr : undefined, type: tab.type, slots: slots, filter: flt, opts: Object.assign({}, tab.opts, { alpha: S.P.settings.alpha, lead0: S.P.settings.lead0 }) };
  }
  var timers = {}, seqs = {};
  function schedule(id) { clearTimeout(timers[id]); timers[id] = setTimeout(function () { runTab(id); }, 100); }
  function scheduleAll() { S.P.tabs.forEach(function (t) { schedule(t.id); }); }
  async function runTab(id) {
    var tab = tabById(id);
    if (!tab || !S.data) return;
    if (!tabReady(tab)) { delete S.results[id]; App.render(); return; }
    var req = buildReq(tab), sig = JSON.stringify(req), my = (seqs[id] = (seqs[id] || 0) + 1);
    busy(true, _t('解析を計算しています'));
    try { var rq = App.prepReq ? await App.prepReq(tab, req) : req; if (seqs[id] !== my) return; var res = await apiData('/api/analyze', rq); if (seqs[id] !== my) return; res.sig0 = sig; S.results[id] = res; S.holm = null; }
    catch (e) { if (seqs[id] !== my) return; S.results[id] = { ok: false, message: e.message, sig0: sig }; }
    finally { busy(false); }
    App.render();
  }
  // 設定が変わった解析だけ計算し直す（元に戻したあとなど）
  function syncResults() {
    Object.keys(S.results).forEach(function (id) { if (!tabById(id)) delete S.results[id]; });
    S.P.tabs.forEach(function (t) {
      if (!tabReady(t)) { delete S.results[t.id]; return; }
      var r = S.results[t.id]; if (!r || r.sig0 !== JSON.stringify(buildReq(t))) schedule(t.id);
    });
  }

  // ---------------- 元に戻す・やり直す
  var lastKey = null, lastAt = 0;
  function commit(fn, o) {
    o = o || {};
    var now = Date.now();
    if (!(o.key && o.key === lastKey && now - lastAt < 1200)) { S.undo.push(JSON.stringify(S.P)); if (S.undo.length > 100) S.undo.shift(); }
    S.redo = []; lastKey = o.key || null; lastAt = now;
    fn(); markDirty();
    if (o.run === 'all') scheduleAll(); else if (o.run) schedule(o.run);
    if (!o.quiet) App.render(o.only);
  }
  // ---------------- 未保存の印と自動保存
  // 自動保存がオンで、名前を付けて一度保存してあるときは、変更が止まって 3 秒後に上書き保存する
  var autoT = null;
  function markDirty() {
    S.dirty = true; clearTimeout(autoT);
    if (S.P.settings.autoSave && S.projName && S.data) autoT = setTimeout(autoSaveNow, 3000);
  }
  async function autoSaveNow() {
    if (!S.dirty || !S.projName || !S.P.settings.autoSave) return;
    if (S.saving) { autoT = setTimeout(autoSaveNow, 1500); return; }
    await saveProjectAs(S.projName, { quiet: true });
  }
  function fixSel() { if (!curTab()) { S.ui.sel = S.P.tabs.length ? S.P.tabs[S.P.tabs.length - 1].id : null; S.ui.selFig = 0; } }
  function restore(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify(S.P)); S.P = JSON.parse(from.pop()); markDirty(); lastKey = null;
    fixSel(); syncResults(); App.applyZoom(); App.render();
  }
  function undo() { restore(S.undo, S.redo); }
  function redo() { restore(S.redo, S.undo); }

  // ---------------- ファイル
  function pickFile(accept) {
    // 入力欄はページに置いてから開く。置かずに開くと、iPhone・iPad の Safari は選んだあとの知らせを落とすことがある
    return new Promise(function (resolve) {
      var old = document.getElementById('md_pick'); if (old) old.remove();
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.id = 'md_pick';
      inp.style.cssText = 'position:fixed;left:-1000px;top:0;width:1px;height:1px;opacity:0';
      var done = false;
      function fin() { if (done) return; var f = inp.files && inp.files[0]; if (!f) return; done = true; resolve(f); setTimeout(function () { inp.remove(); }, 1000); }
      inp.addEventListener('change', fin); inp.addEventListener('input', fin);
      document.body.appendChild(inp); inp.click();
    });
  }
  async function saveBlob(blob, name, desc, ext) {
    if (window.CTS_SAVE) return window.CTS_SAVE(blob, name, desc, ext);       // iPad 版：保存の仕組みが違う
    if (window.showSaveFilePicker) {
      try {
        var acc = {}; acc[blob.type.split(';')[0] || 'application/octet-stream'] = [ext];
        var h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: desc, accept: acc }] }), w = await h.createWritable(); await w.write(blob); await w.close(); return true;
      } catch (e) { if (e && e.name === 'AbortError') return false; }
    }
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return true;
  }
  function baseName() { return safeName((S.projName || (S.data ? S.data.name : 'project')).replace(/\.(csv|tsv|txt|prj|ctsproj)$/i, '')); }

  function setData(d, bytes, name) { S.data = { name: name, bytes: bytes, dataId: d.dataId, nrow: d.nrow, ncol: d.ncol, rows: d.rows, rowsShown: d.rowsShown }; }
  async function loadCsv(bytes, name, keepTabs) {
    var d = await uploadData(bytes, name), oldVars = S.P.vars;
    setData(d, bytes, name);
    if (keepTabs) {
      // 同じ質問文の列に、表示名・種類・解析の設定を引き継ぐ
      var nv = clone(d.vars), map = {};
      nv.forEach(function (x) {
        var o = oldVars.find(function (y) { return y.header === x.header; });
        if (o) { map[o.col] = x.col; if (!/…$/.test(o.label)) x.label = o.label; if (o.type !== x.type && ['nominal', 'ordinal'].indexOf(o.type) >= 0 && ['nominal', 'ordinal'].indexOf(x.type) >= 0) x.type = o.type; if (o.score) x.score = clone(o.score); if (o.scale) x.scale = clone(o.scale); }
      });
      // 尺度得点の列は、元の列の番号を付け直して右に足し直す
      oldVars.filter(function (o) { return o.comp; }).sort(function (a, b) { return a.col - b.col; }).forEach(function (o) {
        if (o.comp.kind === 'period' || o.comp.kind === 'cut') { if (!map[o.comp.src]) return; var nc2 = nv.length + 1, pv = clone(o); pv.col = nc2; pv.comp.src = map[o.comp.src]; map[o.col] = nc2; nv.push(pv); return; }
        var items = o.comp.items.map(function (c) { return map[c]; }).filter(Boolean); if (items.length < 2) return;
        var nc = nv.length + 1, cv = clone(o); cv.col = nc; cv.comp.items = items; cv.comp.reverse = (o.comp.reverse || []).map(function (c) { return map[c]; }).filter(Boolean);
        map[o.col] = nc; nv.push(cv);
      });
      S.P.vars = autoScale(nv);
      S.P.tabs.forEach(function (t) {
        Object.keys(t.slots).forEach(function (sid) {
          var sl = t.slots[sid];
          if (sl.cols) { sl.cols = sl.cols.map(function (c) { return map[c]; }).filter(Boolean); if (sl.cols.length < 1) sl.cats = []; return; }
          if (sl.col === null) return;
          var nc = map[sl.col], vr = nc ? nv.find(function (x) { return x.col === nc; }) : null;
          if (!vr) { t.slots[sid] = { col: null, cats: [] }; return; }
          sl.col = nc; (vr.cats || []).forEach(function (c) { if (!sl.cats.some(function (k) { return k.v === c.v; })) sl.cats.push({ v: c.v, label: catName(vr, c.v), on: true }); });
        });
        if (t.filter && t.filter.col !== null) { if (map[t.filter.col]) t.filter.col = map[t.filter.col]; else t.filter = null; }
      });
      var hadMarks = Object.keys(S.P.rowMarks || {}).length > 0; delete S.P.rowMarks;   // 行番号が変わりうるので、無効・フラッグの印は外す
      S.undo = []; S.redo = []; markDirty(); S.results = {}; scheduleAll();
      toast(_t('データを差し替えました（回答 {0} 件）。すべての解析を計算し直しました。', d.nrow) + (hadMarks ? _t('無効回答とフラッグの印は外しました。') : ''));
    } else {
      S.P = newProject(); S.P.vars = autoScale(clone(d.vars)); S.results = {}; S.undo = []; S.redo = []; S.projName = ''; S.dirty = false;
      S.ui.view = 'analysis'; S.ui.rtab = 'home'; S.ui.selVar = null; S.ui.sel = null;
      toast(_t('読み込みました（回答 {0} 件、{1} 列）。', d.nrow, d.ncol));
    }
    App.applyZoom(); App.render();
  }
  function projectJson() { return JSON.stringify({ app: 'CrossTabStudio', format: 2, saved: new Date().toISOString(), data: { name: S.data.name, b64: bytesToB64(S.data.bytes) }, project: S.P }); }
  // 以前の形式（解析ごとに図が 1 つ）のプロジェクトも開けるようにする
  function normalizeTab(t) {
    if (!t.figv && (t.type === 'alpha' || t.type === 'factor')) t.figs = [];         // 0.17 までの版では図のなかった解析。前に作ったプロジェクトの見た目を変えない
    t.figv = 18;
    t.figs = (t.figs || (t.fig ? [t.fig] : [{}])).map(function (f) { var o = Object.assign(Chart.defaults(), f.auto === undefined ? { auto: false, palette: 'gray' } : {}, f); delete o.title; delete o.fsTitle; if (o.grid === true) o.grid = 'solid'; if (o.grid === false) o.grid = 'none'; return o; });
    delete t.fig;
    t.table = Object.assign({ pct: 'row', expected: false, resid: false, marks: true }, t.table || {}); t.tstyle = Object.assign(tableDefaults(), t.tstyle || { design: 'grid', lc: '#7F7F7F', headFill: '#F2F2F2' });
    if (t.collapsed === undefined) t.collapsed = false; if (t.checked === undefined) t.checked = true;
    return t;
  }
  async function openProjectText(text, name) {
    var j;
    try { j = JSON.parse(text); } catch (e) { throw new Error(_t('プロジェクトのファイルが壊れています。')); }
    if (j && j.ok === false) throw new Error(j.message || _t('プロジェクトを開けませんでした。'));
    if (!j || j.app !== 'CrossTabStudio' || !j.data || !j.project) throw new Error(_t('CrossTab Studio のプロジェクトではありません。'));
    var bytes = b64ToBytes(j.data.b64), d = await uploadData(bytes, j.data.name);
    setData(d, bytes, j.data.name);
    var P = Object.assign(baseProject(), j.project);                // 保存したプロジェクトは、プロジェクトの設定のまま開く
    P.settings = Object.assign(baseProject().settings, j.project.settings || {}); P.report = Object.assign(baseProject().report, j.project.report || {});
    P.tabs = (P.tabs || []).filter(function (t) { return def(t.type); }).slice(0, MAX_TABS).map(normalizeTab);
    // 以前の版で省略された表示名（「…」で終わるもの）は、省略しない名前に直す。報告書に使う名前（full）も足す
    var fixed = false;
    (P.vars || []).forEach(function (x) { var f = d.vars.find(function (y) { return y.header === x.header; }); if (!f) return; x.full = f.full; if (/…$/.test(x.label)) { x.label = f.label; fixed = true; } });
    S.P = P; if (fixed) P.tabs.forEach(autoName);
    S.P = P; S.results = {}; S.undo = []; S.redo = []; S.dirty = false; S.projName = name;
    S.ui.view = 'analysis'; S.ui.sel = P.tabs.length ? P.tabs[0].id : null; S.ui.selFig = 0; S.ui.rtab = 'home';
    App.applyZoom(); App.render(); scheduleAll();
    toast(_t('プロジェクト「{0}」を開きました（解析 {1} 件）。', name, P.tabs.length));
  }
  // アプリの中の置き場（アプリのフォルダーの projects）に保存する。CSV も一緒に入るので、開くときに CSV は要らない
  async function saveProjectAs(name, o) {
    o = o || {};
    if (!S.data) { toast(_t('保存するデータがありません。先に CSV を入れてください。'), true); return false; }
    if (!o.quiet) busy(true, _t('プロジェクトを保存しています'));
    var stamp = JSON.stringify(S.P); S.saving = true; App.renderTitle();
    try {
      var d = await api('/api/proj/save?name=' + encodeURIComponent(name), new TextEncoder().encode(projectJson()), true);
      if (!d.ok) throw new Error(d.message || _t('保存できませんでした。'));
      S.projName = d.name; S.dirty = JSON.stringify(S.P) !== stamp;              // 保存中に変えた分は未保存のまま残す
      if (S.dirty) markDirty();
      if (!o.quiet) toast(_t('プロジェクト「{0}」を保存しました。', d.name));
      return true;
    } catch (e) { toast((o.quiet ? _t('自動保存できませんでした：') : '') + e.message, true); return false; }
    finally { S.saving = false; if (!o.quiet) busy(false); App.renderTitle(); }
  }
  async function listProjects() { try { var d = await api('/api/proj/list', {}); return d.ok ? d : { items: [], folder: '' }; } catch (e) { return { items: [], folder: '' }; } }
  async function openProjectByName(name) {
    busy(true, _t('プロジェクトを開いています'));
    try { var res = await fetch('/api/proj/load', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name }) }); await openProjectText(await res.text(), name); }
    catch (e) { toast(e.message, true); } finally { busy(false); }
  }
  async function exportProjectFile() {
    if (!S.data) return;
    if (await saveBlob(new Blob([projectJson()], { type: 'application/octet-stream' }), baseName() + '.prj', _t('CrossTab Studio のプロジェクト'), '.prj')) toast(_t('プロジェクトをファイルに書き出しました。別のパソコンに持っていくときに使えます。'));
  }
  // Excel ファイルなら CSV に直す（名前の拡張子は .csv に替える。データは CSV としてプロジェクトに入る）
  async function xlsxIn(buf, name) {
    var isZip = buf[0] === 0x50 && buf[1] === 0x4B, isOle = buf[0] === 0xD0 && buf[1] === 0xCF;
    if (!(/\.(xlsx|xlsm|xls)$/i.test(name) || isZip && !/\.(prj|ctsproj)/i.test(name)) || !(isZip || isOle)) return { buf: buf, name: name };
    var r = await App.xlsxToCsv(buf);
    if (r.nSheets > 1) toast(_t('シートが {0} 枚あります。1 枚目の「{1}」を読み込みます。ほかのシートを使うときは、そのシートを 1 枚目にして保存し直してください。', r.nSheets, r.sheet));
    return { buf: r.bytes, name: name.replace(/\.(xlsx|xlsm|xls)$/i, '') + '.csv' };
  }
  // Google スプレッドシート（フォームの回答先）の URL を、CSV を取り出す URL に直す
  function sheetCsvUrl(s) {
    s = String(s || '').trim(); var m;
    if (!/^https?:\/\//i.test(s)) throw new Error(_t('URL（https:// で始まるもの）を入れてください。'));
    if (/docs\.google\.com\/forms\//i.test(s)) throw new Error(_t('これは Google フォームの URL です。フォームの「回答」タブの「スプレッドシートにリンク」で開いたスプレッドシートの URL を入れてください。'));
    if ((m = /docs\.google\.com\/spreadsheets\/d\/e\/([^/?#]+)/i.exec(s))) {          // 「ウェブに公開」の URL
      var g = /[?&#]gid=(\d+)/.exec(s);
      return 'https://docs.google.com/spreadsheets/d/e/' + m[1] + '/pub?output=csv' + (g ? '&single=true&gid=' + g[1] : '');
    }
    if ((m = /docs\.google\.com\/spreadsheets\/d\/([^/?#]+)/i.exec(s))) {             // 共有のリンク（編集画面の URL）
      var g2 = /[?&#]gid=(\d+)/.exec(s);
      return 'https://docs.google.com/spreadsheets/d/' + m[1] + '/export?format=csv' + (g2 ? '&gid=' + g2[1] : '');
    }
    return s;                                                                    // CSV を直接返す URL
  }
  function URL_HELP() { return _t('スプレッドシートの共有を「リンクを知っている全員（閲覧者）」にするか、「ファイル → 共有 → ウェブに公開」で CSV を選んで作った URL を使ってください。'); }
  async function fetchSheet(url) {
    var u = sheetCsvUrl(url), r;
    try { r = await fetch(u, { credentials: 'omit', cache: 'no-store', redirect: 'follow' }); }
    catch (e) { throw new Error(_t('スプレッドシートを読み込めませんでした。共有されていないか、通信できません。') + URL_HELP()); }
    if (!r.ok) throw new Error(_t('スプレッドシートを読み込めませんでした（{0}）。', r.status) + URL_HELP());
    var buf = new Uint8Array(await r.arrayBuffer()), head = new TextDecoder().decode(buf.subarray(0, 300)).toLowerCase();
    if (/<!doctype html|<html/.test(head)) throw new Error(_t('CSV ではなく、ログインなどの画面が返ってきました。') + URL_HELP());
    return buf;
  }
  // URL から読み込む。keepTabs のときは解析を残して差し替える（最新の回答に更新）
  async function loadUrl(url, keepTabs) {
    busy(true, _t('スプレッドシートから回答を読み込んでいます'));
    try {
      var buf = await fetchSheet(url), d = new Date(), name = _t('Google スプレッドシートの回答_') + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.csv';
      busy(false);
      await loadCsv(buf, name, keepTabs);
      S.P.srcUrl = String(url).trim(); markDirty(); App.render();
    } finally { busy(false); }
  }
  async function handleFile(file) {
    try {
      var buf = new Uint8Array(await file.arrayBuffer()), name = file.name;
      var r = await xlsxIn(buf, name); buf = r.buf; name = r.name;
      var isProj = /\.(prj|ctsproj)(\.json)?$/i.test(file.name) || (buf[0] === 0x7B && new TextDecoder().decode(buf.subarray(0, 60)).indexOf('"CrossTabStudio"') >= 0);
      if (isProj) { await openProjectText(new TextDecoder().decode(buf), file.name.replace(/\.(prj|ctsproj)(\.json)?$/i, '')); return; }
      if (S.data && S.P.tabs.length) { App.askReplace(buf, name); return; }
      await loadCsv(buf, name, false);
    } catch (e) { toast(e.message, true); }
  }

  window.App = window.App || {};
  Object.assign(window.App, { theme: theme, setTheme: setTheme, baseProject: baseProject, customGet: customGet, customSet: customSet, defMode: defMode, setDefMode: setDefMode, applyDefaults: applyDefaults, loadUrl: loadUrl, fetchSheet: fetchSheet, sheetCsvUrl: sheetCsvUrl, xlsxIn: xlsxIn, compVars: compVars, compDefs: compDefs, errLog: errLog, clearErrLog: clearErrLog, logErr: logErr, S: S, MAX_TABS: MAX_TABS, TYPE_NAMES: TYPE_NAMES, $: $, esc: esc, clone: clone, toast: toast, busy: busy, api: api, apiData: apiData, zip: zip, safeName: safeName,
    v: v, isScale: isScale, catName: catName, readScale: readScale, readForm: readForm, setScale: setScale, scaleNums: scaleNums, digit: digit, def: def, tabById: tabById, slotCols: slotCols, sameChoices: sameChoices, itemSlot: itemSlot, setItems: setItems, defaultCatsMany: defaultCatsMany, curTab: curTab, curFig: curFig, isCat: isCat, rowMarks: rowMarks, markedRows: markedRows, invalidRows: invalidRows, refreshCounts: refreshCounts, catPoints: catPoints, scoreMode: scoreMode, figOrderLabels: figOrderLabels, catBlocks: catBlocks, convsFor: convsFor, slotVar: slotVar, setSlotAs: setSlotAs, altCatsFor: altCatsFor, applyAs: applyAs, numOpts: numOpts, autoNumeric: autoNumeric, defaultCats: defaultCats, setSlot: setSlot, autoName: autoName, newTab: newTab, newFig: newFig, tabReady: tabReady,
    buildReq: buildReq, markDirty: markDirty, schedule: schedule, scheduleAll: scheduleAll, syncResults: syncResults, commit: commit, undo: undo, redo: redo, fixSel: fixSel, tableDefaults: tableDefaults,
    pickFile: pickFile, saveBlob: saveBlob, baseName: baseName, loadCsv: loadCsv, handleFile: handleFile, newProject: newProject,
    saveProjectAs: saveProjectAs, listProjects: listProjects, openProjectByName: openProjectByName, exportProjectFile: exportProjectFile, projectJson: projectJson });
})();
