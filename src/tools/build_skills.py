# Claude 用・ChatGPT 用のスキルの ZIP を作る。使い方：python src/tools/build_skills.py 出力先
#   Claude 用：手順だけ（アプリは実行時に GitHub から取るので、いつも最新の版で動く）
#   ChatGPT 用：アプリの一式を同梱（ChatGPT の実行環境は外部に通信できないため。アプリを更新したら作り直す）
import os, re, shutil, sys, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = os.path.abspath(sys.argv[1]); NAME = 'crosstab-auto'
ver = re.search(r"v: '([0-9.]+)'", open(ROOT + '/js/changelog.js', encoding='utf-8').read()).group(1)
guide = open(ROOT + '/agent/README.md', encoding='utf-8').read().split('\n', 1)[1].lstrip()
DESC = 'アンケートの回答（CSV、Excel）と調べたいことから、CrossTab Studio で集計・検定・図・報告書を自動で作り、人が開いて確かめられる .prj ファイルと報告書（PDF、Word）、判断メモを出す。「アンケートを解析して」「クロス集計して」「この CSV で検定して報告書を作って」「prj を作って」などで使う。'
HEAD = '---\nname: ' + NAME + '\ndescription: ' + DESC + '\n---\n\n# アンケートの自動解析（CrossTab Studio）\n\n'
CL = '''## 準備（最初に 1 回）

アプリの一式を GitHub から取る。手順書の `node cts.mjs` は、すべて `node ~/crosstab-studio/agent/cts.mjs` と読み替える。

```
git -C ~/crosstab-studio pull -q 2>/dev/null || git clone -q --depth 1 https://github.com/OKUYAMA23/crosstab-studio.git ~/crosstab-studio
node ~/crosstab-studio/agent/cts.mjs
```

2 行目で使い方が出れば準備完了。取った `~/crosstab-studio/agent/README.md` とこの文書に食い違いがあれば、`agent/README.md` に従う（アプリに合わせて更新されるため）。
GitHub につながらないときは、別の方法で計算せず、「設定でネットワークの利用を許可するか、アプリ同梱版（ChatGPT 用の ZIP）を添付してほしい」と人に伝えて止まる。

'''
GP = '''## 準備（最初に 1 回）

アプリの一式（CrossTab Studio ''' + ver + '''）は、このスキルの `app/` に入っている。通信、npm、ブラウザは使わない。
手順書の `node cts.mjs` は、すべて `node <このスキルのフォルダー>/agent/cts.mjs` と読み替える。

- ZIP のまま渡されたときは、作業用のフォルダーに展開してから使う（例：`unzip -q crosstab-auto-chatgpt.zip -d /mnt/data/`）。
- `node <このスキルのフォルダー>/agent/cts.mjs` で使い方が出れば準備完了。
- `node` が 22 より古い、またはないときは、別の方法で計算せず、そのことを人に伝えて止まる。
- 計算は 1 分を超えることがある。実行時間に制限があるときは、`nohup node … run plan.json --out 出力 > log.txt 2>&1 &` のように裏で動かし、`log.txt` に「保存先」が出るまで待つ。
- 出力は、ダウンロードできる場所（`/mnt/data/` など）に作り、4 つのファイルのダウンロード用リンクを返事に付ける。

'''
def z(path, files):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as f:
        for arc, src in files: f.write(src, arc) if os.path.exists(str(src)) else f.writestr(arc, src)
    print(path, round(os.path.getsize(path) / 1e6, 1), 'MB', len(files), 'files')
os.makedirs(OUT, exist_ok=True)
z(OUT + '/' + NAME + '-claude.zip', [(NAME + '/SKILL.md', HEAD + CL + guide)])
files = [(NAME + '/SKILL.md', HEAD + GP + guide)]
for top in ['js', 'R', 'webr', 'vendor', 'fonts', 'index.html', 'LICENSE']:
    p = ROOT + '/' + top
    for q in ([p] if os.path.isfile(p) else [os.path.join(d, f) for d, _, fs in os.walk(p) for f in fs]): files.append((NAME + '/app/' + os.path.relpath(q, ROOT), q))
for d, _, fs in os.walk(ROOT + '/agent'):
    for f in fs:
        if f != 'README.md': files.append((NAME + '/agent/' + os.path.relpath(os.path.join(d, f), ROOT + '/agent'), os.path.join(d, f)))
files.append((NAME + '/TROUBLESHOOTING.md', ROOT + '/TROUBLESHOOTING.md'))
z(OUT + '/' + NAME + '-chatgpt.zip', files)
