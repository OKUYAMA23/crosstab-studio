// aizip.js ― Web 版：AI に渡す ZIP をこの端末の中で作る（events.js のあとに読み込む）
//   アプリの一式（通信か、保存済みの控えから取る）に、選んだ回答と研究計画書を加えて 1 つの ZIP にする。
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
  function msg() { return (st.plan ? '' : _t('知りたいこと：（ここに調べたいことを書く）') + '\n') + _t('添付のZIPを展開し、00_READ_FIRST_AI.mdを読んで、その手順で進めてください。'); }
  function view() {
    var d = document.getElementById('md_az'); if (!d) return;
    d.innerHTML = _t('<p>回答・研究計画書・アプリのプログラムを 1 つのファイル（ZIP）にまとめます。AI との会話に添付すると、AI が研究計画に沿ってこのアプリのプログラムを動かします。</p>') +
      _t('<div class="md-sec-title">1. 回答のファイル</div>') + '<div class="md-az-row"><button class="md-btn" data-act="aiZipData">' + _t('ファイルを選ぶ') + '</button><span>' + (st.name ? esc(st.name) + _t('（回答 {0} 件）', st.rows.length - 1) : _t('CSV か Excel')) + '</span></div>' +
      (st.pii.length ? _t('<p class="md-az-warn">個人が分かる情報かもしれない列があります。☑ の列は空欄にして入れます。</p>') + st.pii.map(function (p, i) { return '<label class="md-check"><input type="checkbox" data-az="' + i + '"' + (p.off ? '' : ' checked') + '> ' + esc(p.h.slice(0, 60)) + '</label>'; }).join('') : '') +
      _t('<div class="md-sec-title">2. 研究計画書</div>') + '<div class="md-az-row"><button class="md-btn" data-act="aiZipPlan">' + _t('ファイルを選ぶ') + '</button><span>' + (st.plan ? esc(st.plan.name) : _t('Word・PDF・テキスト')) + '</span></div>' +
      _t('<p class="md-az-warn">入れたファイルは AI の会社に送られます。先生や調査の責任者に確認してから渡してください。</p>') +
      (st.blob ? _t('<div class="md-sec-title">3. AI に送る</div><p>ファイルを保存して AI の新しい会話に添付し、次の文を送ります。</p>') + '<textarea id="md_az_msg" rows="' + (st.plan ? 2 : 3) + '" readonly>' + esc(msg()) + '</textarea><div class="md-az-row"><button class="md-btn md-btn-primary" data-act="aiZipSave">' + _t('ファイルを保存（{0} MB）', (st.blob.size / 1e6).toFixed(1)) + '</button><button class="md-btn" data-act="aiZipCopy">' + _t('文をコピー') + '</button></div>'
        : '<div class="md-az-row"><button class="md-btn md-btn-primary" data-act="aiZipMake"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? esc(st.busy) : _t('ファイルを作る')) + '</button><span>' + (st.rows || st.plan ? '' : _t('回答と研究計画書は、あとから AI に渡すこともできます。')) + '</span></div>') +
      (st.err ? '<p class="md-az-warn" role="alert">' + esc(st.err) + '</p>' : '');
  }
  Object.assign(A.act, {
    aiZip: function () {
      st = { name: '', rows: null, pii: [], plan: null, blob: null, busy: '', err: '' };
      A.modal(_t('AI に渡すファイルを作る'), '<div id="md_az"></div>', '<button class="md-btn" data-act="manual" data-arg="ai">' + _t('使い方') + '</button>', 600); view();
      document.getElementById('md_az').addEventListener('change', function (e) { if (e.target.dataset.az) { st.pii[+e.target.dataset.az].off = !e.target.checked; st.blob = null; view(); } });
    },
    aiZipData: async function () {
      var f = await A.pickFile('.csv,.tsv,.txt,.xlsx,.xlsm'); if (!f) return; st.err = ''; st.blob = null;
      try {
        var r = await A.xlsxIn(new Uint8Array(await f.arrayBuffer()), f.name), t = decode(new Uint8Array(r.buf)).replace(/^\ufeff/, ''), first = t.split(/\r?\n/, 1)[0];
        if (first.indexOf('\t') >= 0 && first.indexOf(',') < 0) t = t.split(/\r?\n/).map(function (l) { return l.split('\t').map(function (v) { return /[",]/.test(v) && v[0] !== '"' ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
        var rows = parse(t); if (rows.length < 2 || rows[0].length < 2) throw new Error(_t('1 行目に質問、2 行目以降に回答が並んだファイルを選んでください。'));
        st.rows = rows; st.name = f.name; st.pii = suspicious(rows);
      } catch (e) { st.rows = null; st.name = ''; st.pii = []; st.err = (e && e.message) || String(e); }
      view();
    },
    aiZipPlan: async function () { var f = await A.pickFile('.docx,.pdf,.txt,.md,.doc,.odt,.rtf'); if (!f) return; st.err = ''; st.blob = null; st.plan = { name: f.name, data: new Uint8Array(await f.arrayBuffer()) }; view(); },
    aiZipMake: async function () {
      var me = st; me.err = ''; me.busy = _t('準備しています'); view();
      try {
        var get = async function (u) { var r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return new Uint8Array(await r.arrayBuffer()); };
        var b = JSON.parse(new TextDecoder().decode(await get('agent/bundle.json?v=' + window.CTS_APP_VERSION))), files = [], enc = new TextEncoder(), n = 0;
        if (b.version !== window.CTS_APP_VERSION) throw new Error(_t('アプリの新しい版があります。ページを読み込み直してからもう一度押してください。'));
        Object.keys(b.texts).forEach(function (k) { files.push({ name: k, data: enc.encode(b.texts[k]) }); });
        for (var i = 0; i < b.files.length; i++) {
          files.push({ name: b.files[i][0], data: await get(b.files[i][1]) });
          var p = Math.round(++n / b.files.length * 90); if (st === me) { me.busy = _t('作っています（{0}%）', p); view(); }
        }
        if (me.rows) {
          var off = me.pii.filter(function (x) { return !x.off; }).map(function (x) { return x.j; });
          files.push({ name: A.safeName(me.name.replace(/\.[^.]+$/, '')) + '.csv', data: enc.encode(toCsv(me.rows.map(function (r, k) { return k ? r.map(function (v, j) { return off.indexOf(j) >= 0 ? '' : v; }) : r; }))) });
        }
        if (me.plan) files.push({ name: A.safeName(me.plan.name), data: me.plan.data });
        var z = await A.zip(files); me.blob = z;
        if (z.size > MAX) me.err = _t('ファイルが 30 MB を超えました。AI に添付できないことがあります。研究計画書の画像を減らしてください。');
      } catch (e) { me.err = _t('ファイルを作れませんでした。通信を確かめてもう一度押してください。（{0}）', (e && e.message) || String(e)); }
      me.busy = ''; if (st === me) view();
    },
    aiZipSave: function () { return A.saveBlob(st.blob, st.rows ? _t('AI解析用.zip') : 'CrossTabStudio_AI.zip', 'ZIP', '.zip'); },
    aiZipCopy: async function () { var t = document.getElementById('md_az_msg'); try { await navigator.clipboard.writeText(t.value); } catch (e) { t.select(); document.execCommand('copy'); } A.toast(_t('コピーしました。')); }
  });
  // …/#ai、…/#manual で開いたとき：起動が終わったら、その画面を出す（資料の QR コード用）
  var h = location.hash; if ((h === '#ai' || h === '#manual') && window.CTS_BOOT) window.CTS_BOOT.ready.then(function () { setTimeout(function () { if (h === '#ai') A.act.aiZip(); else A.act.manual(); }, 1200); }, function () {});
})();
