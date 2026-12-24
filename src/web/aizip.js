// aizip.js ― Web 版：AI に渡す ZIP をこの端末の中で作る（events.js のあとに読み込む）
//   アプリの一式（通信か、保存済みの控えから取る）に、選んだ回答と「調べたいこと」（画面で書いた文か文書ファイル）を加えて 1 つの ZIP にする。
//   回答の種類を増やすときは SOURCES に 1 行足す。read(rows) で、1 行目が質問・2 行目以降が回答の表に直す。
//   中身の一覧と AI 向けの文は agent/bundle.json（tools/build_skills.py が作る）。いつも、開いているアプリと同じ版になる。
//   回答は送信しない。個人情報らしい列は、空欄にしてから入れられる。
(function () {
  'use strict';
  var A = window.App, S = A.S, esc = A.esc, st = null, MAX = 30e6;
  var PII = /氏名|お名前|(^|の)名前|メールアドレス|e-?mail|電話番号|住所|学籍番号|出席番号|生年月日|ユーザー名|アカウント|(^|[^a-z])(full |first |last )?name$|phone|address|student (id|number)/i;
  function parse(t) {                                                              // CSV を行と列に分ける
    var rows = [], r = [], c = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true; else if (ch === ',') { r.push(c); c = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(c); c = ''; rows.push(r); r = []; }
      else c += ch;
    }
    if (c !== '' || r.length) { r.push(c); rows.push(r); }
    return rows.filter(function (x) { return x.length > 1 || x[0] !== ''; });
  }
  function toCsv(rows) { return '\ufeff' + rows.map(function (r) { return r.map(function (v) { return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n') + '\r\n'; }
  function decode(u8) { try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch (e) { return new TextDecoder('shift_jis').decode(u8); } }
  function suspicious(rows) {                                                      // 見出し、またはメールアドレス・電話番号の形の回答
    return rows[0].map(function (h, j) {
      var v = rows.slice(1).map(function (r) { return r[j] || ''; }).filter(Boolean), m = v.filter(function (x) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x) || /^0\d{1,4}-?\d{1,4}-?\d{3,4}$/.test(x); }).length;
      return PII.test(h.trim()) || (v.length && m > v.length * .3) ? { j: j, h: h } : null;
    }).filter(Boolean);
  }
  // 回答のファイルの種類。形が違うサイトに対応するときは、ここに足す
  var SOURCES = [
    { id: 'gform', name: _k('Google フォーム'), url: true, accept: '.csv,.tsv,.txt,.xlsx,.xlsm', read: function (r) { return r; }, hint: _k('フォームの「回答」→「スプレッドシートにリンク」→「ファイル」→「ダウンロード」→「カンマ区切り形式（.csv）」で作ったファイルです。') },
    { id: 'table', name: _k('そのほかの表'), url: false, accept: '.csv,.tsv,.txt,.xlsx,.xlsm', read: function (r) { return r; }, hint: _k('1 行目に質問、2 行目以降に 1 人 1 行で回答が並んだ CSV か Excel です。') }
  ];
  var draft = { q: '', h: '' };                                                    // 書きかけの文は、画面を閉じても残す
  function src() { return SOURCES.filter(function (x) { return x.id === st.src; })[0]; }
  function hasTopic() { return st.mode === 'file' ? !!st.plan : !!(draft.q.trim() || draft.h.trim()); }
  function topicText() {
    return _t('# 調べたいこと（本人がアプリの画面で書いた文）') + '\r\n\r\n' + _t('■ 問い（リサーチクエスチョン）') + '\r\n' + (draft.q.trim() || _t('（書かれていない）')) + '\r\n\r\n' + _t('■ 仮説') + '\r\n' + (draft.h.trim() || _t('（書かれていない）')) + '\r\n' + (st.rows ? '\r\n' + _t('■ 回答のデータ') + '\r\n' + _t('種類：{0}', _t(src().name)) + '\r\n' : '');
  }
  function msg() { return (hasTopic() ? '' : _t('知りたいこと：（ここに調べたいことを書く）') + '\n') + _t('添付のZIPを展開して00_READ_FIRST_AI.mdを読み、その手順で進めてください。'); }
  function example() {
    return '<details class="md-det md-az-ex"' + (st.ex ? ' open' : '') + '><summary>' + _t('書き方の例') + '</summary>' +
      _t('<table class="md-man-t"><thead><tr><th>問い</th><th>仮説</th></tr></thead><tbody><tr><td>スマートフォンの使用時間は睡眠時間と関係するか</td><td>使用時間が長い人ほど睡眠時間が短い</td></tr><tr><td>部活動によって朝食を食べる頻度は違うか</td><td>運動部の人は無所属の人より毎日朝食を食べる</td></tr><tr><td>どんな人が海に関心を持つのか</td><td>海に行く回数が多い人ほど関心が高い<br>家族と海の話をする人ほど関心が高い</td></tr></tbody></table><ul><li>「誰と誰を比べるか」「何と何の関係を見るか」が分かるように書くと、合う解析が選ばれやすくなります。</li><li>アンケートで聞いた質問の言葉を使います。</li><li>「高校生の生活について」のような書き方では何を調べるかが決まりません。</li><li>仮説はいくつ書いてもかまいません。1 行に 1 つ書きます。</li></ul>') + '</details>';
  }
  function view() {
    var d = document.getElementById('md_az'); if (!d) return; var s = src();
    function radio(v, t) { return '<label class="md-check"><input type="radio" name="md_az_mode" value="' + v + '"' + (st.mode === v ? ' checked' : '') + '> ' + t + '</label>'; }
    d.innerHTML = _t('<p>回答・調べたいこと・アプリのプログラムを 1 つのファイル（ZIP）にまとめます。AI との会話に添付すると AI があなたの問いに沿ってこのアプリのプログラムを動かします。</p>') +
      _t('<div class="md-sec-title">1. 回答のデータ</div>') + '<div class="md-az-row"><select id="md_az_src" aria-label="' + _t('回答の種類') + '">' + SOURCES.map(function (x) { return '<option value="' + x.id + '"' + (x.id === st.src ? ' selected' : '') + '>' + esc(_t(x.name)) + '</option>'; }).join('') + '</select><button class="md-btn" data-act="aiZipData">' + _t('ファイルを選ぶ') + '</button><span>' + (st.rows ? '<b>' + esc(st.name) + '</b>' + _t('（回答 {0} 件）', st.rows.length - 1) : _t('CSV か Excel')) + '</span></div>' +
      (s.url ? '<div class="md-az-row"><input type="text" id="md_az_url" placeholder="' + _t('または Google スプレッドシートの URL') + '" aria-label="' + _t('または Google スプレッドシートの URL') + '" value="' + esc(st.url) + '"><button class="md-btn" data-act="aiZipUrl"' + (st.loading ? ' disabled' : '') + '>' + (st.loading ? _t('読み込んでいます') : _t('URL から読み込む')) + '</button></div>' : '') +
      '<p class="md-hint">' + esc(_t(s.hint)) + (s.url ? _t('URL を使うときは共有を「リンクを知っている全員（閲覧者）」にします。') : '') + '</p>' + (st.err1 ? '<p class="md-az-warn" role="alert">' + esc(st.err1) + '</p>' : '') +
      (st.pii.length ? _t('<p class="md-az-warn">個人が分かる情報かもしれない列があります。☑ の列は空欄にして入れます。</p>') + st.pii.map(function (p, i) { return '<label class="md-check"><input type="checkbox" data-az="' + i + '"' + (p.off ? '' : ' checked') + '> ' + esc(p.h.slice(0, 60)) + '</label>'; }).join('') : '') +
      _t('<div class="md-sec-title">2. 調べたいこと</div>') + '<div class="md-az-row">' + radio('text', _t('ここに書く')) + radio('file', _t('書いてある文書を使う')) + '</div>' +
      (st.mode === 'text' ? '<label class="md-field"><span>' + _t('問い（リサーチクエスチョン：解き明かしたいこと）') + '</span><textarea id="md_az_q" rows="2" placeholder="' + _t('例：スマートフォンの使用時間は睡眠時間と関係するか') + '">' + esc(draft.q) + '</textarea></label><label class="md-field"><span>' + _t('仮説（こうではないかという予想。なければ空欄でよい）') + '</span><textarea id="md_az_h" rows="3" placeholder="' + _t('例：使用時間が長い人ほど睡眠時間が短い') + '">' + esc(draft.h) + '</textarea></label>' + example()
        : '<div class="md-az-row"><button class="md-btn" data-act="aiZipPlan">' + _t('ファイルを選ぶ') + '</button><span>' + (st.plan ? '<b>' + esc(st.plan.name) + '</b>' : _t('Word・PDF・テキスト')) + '</span></div>' + _t('<p class="md-hint">問いと仮説が書いてあればレポートの下書きや研究計画書などどんな文書でもかまいません。</p>')) +
      _t('<p class="md-az-warn">入れた回答と文は AI の会社に送られます。先生や調査の責任者に確認してから渡してください。</p>') +
      (st.blob ? _t('<div class="md-sec-title">3. AI に送る</div><p>ファイルを保存して AI の新しい会話に添付し、次の文を送ります。</p>') + '<textarea id="md_az_msg" rows="' + (hasTopic() ? 2 : 3) + '" readonly>' + esc(msg()) + '</textarea><div class="md-az-row"><button class="md-btn md-btn-primary" data-act="aiZipSave">' + _t('ファイルを保存（{0} MB）', (st.blob.size / 1e6).toFixed(1)) + '</button><button class="md-btn" data-act="aiZipCopy">' + _t('文をコピー') + '</button></div>'
        : '<div class="md-az-row"><button class="md-btn md-btn-primary" data-act="aiZipMake"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? esc(st.busy) : _t('ファイルを作る')) + '</button><span>' + (st.rows && hasTopic() ? '' : _t('空いている所はあとから AI に渡すこともできます。')) + '</span></div>') +
      (st.err ? '<p class="md-az-warn" role="alert">' + esc(st.err) + '</p>' : '');
  }
  function take(u8, name) {                                                        // 回答の表を受け取り、個人情報らしい列を探す
    var t = decode(u8).replace(/^\ufeff/, ''), first = t.split(/\r?\n/, 1)[0];
    if (first.indexOf('\t') >= 0 && first.indexOf(',') < 0) t = t.split(/\r?\n/).map(function (l) { return l.split('\t').map(function (v) { return /[",]/.test(v) && v[0] !== '"' ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
    var rows = src().read(parse(t)); if (rows.length < 2 || rows[0].length < 2) throw new Error(_t('1 行目に質問、2 行目以降に回答が並んだファイルを選んでください。'));
    st.rows = rows; st.name = name; st.pii = suspicious(rows);
  }
  function lose(e) { st.rows = null; st.name = ''; st.pii = []; st.err1 = (e && e.message) || String(e); }
  Object.assign(A.act, {
    aiZip: function () {
      st = { src: 'gform', url: '', name: '', rows: null, pii: [], mode: 'text', plan: null, blob: null, busy: '', loading: false, err: '', err1: '', ex: false };
      A.modal(_t('AI に渡すファイルを作る'), '<div id="md_az"></div>', '<button class="md-btn" data-act="manual" data-arg="ai">' + _t('使い方') + '</button>', 640); view();
      var d = document.getElementById('md_az');
      d.addEventListener('input', function (e) { if (e.target.id === 'md_az_q') draft.q = e.target.value; else if (e.target.id === 'md_az_h') draft.h = e.target.value; else if (e.target.id === 'md_az_url') st.url = e.target.value; });
      d.addEventListener('change', function (e) {
        var t = e.target;
        if (t.dataset.az) { st.pii[+t.dataset.az].off = !t.checked; st.blob = null; view(); }
        else if (t.name === 'md_az_mode') { st.mode = t.value; st.blob = null; view(); }
        else if (t.id === 'md_az_src') { st.src = t.value; st.rows = null; st.name = ''; st.pii = []; st.err1 = ''; st.blob = null; view(); }
        else if ((t.id === 'md_az_q' || t.id === 'md_az_h') && st.blob) { st.blob = null; view(); }
      });
      d.addEventListener('toggle', function (e) { if (e.target.classList.contains('md-az-ex')) st.ex = e.target.open; }, true);
    },
    aiZipData: async function () {
      var f = await A.pickFile(src().accept); if (!f) return; st.err1 = ''; st.blob = null;
      try { var r = await A.xlsxIn(new Uint8Array(await f.arrayBuffer()), f.name); take(new Uint8Array(r.buf), f.name); } catch (e) { lose(e); }
      view();
    },
    aiZipUrl: async function () {
      var me = st; if (!me.url.trim()) { me.err1 = _t('URL を入れてください。'); view(); return; }
      me.err1 = ''; me.blob = null; me.loading = true; view();
      try {
        if (!/docs\.google\.com\//i.test(me.url)) throw new Error(_t('Google スプレッドシートの URL を入れてください。ほかのサイトはファイルをダウンロードして「ファイルを選ぶ」から入れます。'));
        var u8 = await A.fetchSheet(me.url); if (st === me) take(u8, _t('Google スプレッドシートの回答') + '.csv');
      } catch (e) { if (st === me) lose(e); }
      me.loading = false; if (st === me) view();
    },
    aiZipPlan: async function () { var f = await A.pickFile('.docx,.pdf,.txt,.md,.doc,.odt,.rtf'); if (!f) return; st.err = ''; st.blob = null; st.plan = { name: f.name, data: new Uint8Array(await f.arrayBuffer()) }; view(); },
    aiZipMake: async function () {
      var me = st; me.err = ''; me.busy = _t('準備しています'); view();
      try {
        var get = async function (u) { var r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return new Uint8Array(await r.arrayBuffer()); };
        var b = JSON.parse(new TextDecoder().decode(await get('agent/bundle.json?v=' + window.CTS_APP_VERSION))), files = [], enc = new TextEncoder(), n = 0;
        if (b.version !== window.CTS_APP_VERSION) throw new Error(_t('アプリの新しい版があります。ページを読み込み直してからもう一度押してください。'));
        var list = [], put = function (name, data, note) { files.push({ name: 'data/' + name, data: data }); list.push('- `data/' + name + '`：' + note); };
        for (var i = 0; i < b.files.length; i++) {
          files.push({ name: b.files[i][0], data: await get(b.files[i][1]) });
          var p = Math.round(++n / b.files.length * 90); if (st === me) { me.busy = _t('作っています（{0}%）', p); view(); }
        }
        if (me.rows) {
          var off = me.pii.filter(function (x) { return !x.off; }).map(function (x) { return x.j; });
          put(A.safeName(me.name.replace(/\.[^.]+$/, '')) + '.csv', enc.encode(toCsv(me.rows.map(function (r, k) { return k ? r.map(function (v, j) { return off.indexOf(j) >= 0 ? '' : v; }) : r; }))),
            '回答のデータ（' + SOURCES.filter(function (x) { return x.id === me.src; })[0].name + '、回答 ' + (me.rows.length - 1) + ' 件、' + me.rows[0].length + ' 列）。' + (off.length ? '本人がアプリの画面で、個人情報の列を空欄にした：' + off.map(function (j) { return '列 ' + (j + 1) + '「' + me.rows[0][j].slice(0, 30) + '」'; }).join('、') + '。' : '') + (me.pii.some(function (x) { return x.off; }) ? '個人情報らしい列のうち、本人がそのまま入れると決めたもの：' + me.pii.filter(function (x) { return x.off; }).map(function (x) { return '列 ' + (x.j + 1); }).join('、') + '。' : ''));
        }
        if (me.mode === 'file') { if (me.plan) put(A.safeName(me.plan.name), me.plan.data, '調べたいこと（問いと仮説）が書かれた文書'); }
        else if (hasTopic()) put(_t('調べたいこと.txt'), enc.encode('\ufeff' + topicText()), '調べたいこと（問いと仮説）。本人がアプリの画面で書いた');
        if (!me.rows) list.push('- 回答のデータは入っていない。会話に添付されていなければ、人に伝えて待つ');
        if (!(me.mode === 'file' ? me.plan : hasTopic())) list.push('- 調べたいことは入っていない。会話に書かれていなければ、人に伝えて待つ');
        Object.keys(b.texts).forEach(function (k) { files.unshift({ name: k, data: enc.encode(b.texts[k].replace(b.contents, list.join('\n'))) }); });
        var z = await A.zip(files); me.blob = z;
        if (z.size > MAX) me.err = _t('ファイルが 30 MB を超えました。AI に添付できないことがあります。文書の画像を減らしてください。');
      } catch (e) { me.err = _t('ファイルを作れませんでした。通信を確かめてもう一度押してください。（{0}）', (e && e.message) || String(e)); }
      me.busy = ''; if (st === me) view();
    },
    aiZipSave: function () { return A.saveBlob(st.blob, st.rows || hasTopic() ? _t('AI解析用.zip') : 'CrossTabStudio_AI.zip', 'ZIP', '.zip'); },
    aiZipCopy: async function () { var t = document.getElementById('md_az_msg'); try { await navigator.clipboard.writeText(t.value); } catch (e) { t.select(); document.execCommand('copy'); } A.toast(_t('コピーしました。')); }
  });
  // …/#ai、…/#manual で開いたとき：起動が終わったら、その画面を出す（資料の QR コード用）
  var h = location.hash; if ((h === '#ai' || h === '#manual') && window.CTS_BOOT) window.CTS_BOOT.ready.then(function () { setTimeout(function () { if (h === '#ai') A.act.aiZip(); else A.act.manual(); }, 1200); }, function () {});
})();
