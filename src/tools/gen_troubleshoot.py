# TROUBLESHOOTING.md（困ったときの対処。AI・サポート向け）を作る
#   python3 tools/gen_troubleshoot.py <解析の一覧の JSON（tools/gen_registry.R の出力）> <出力の TROUBLESHOOTING.md> <版>
#   症状ごとの対処は tools/troubleshooting_src.md に手で書く。解析ごとに入る列の種類の表は、アプリの登録情報から自動で作るので、解析を変えてもずれない
import json, os, sys

reg = json.load(open(sys.argv[1], encoding='utf-8'))
out, version = sys.argv[2], sys.argv[3]
src = open(os.path.join(os.path.dirname(__file__), 'troubleshooting_src.md'), encoding='utf-8').read()
TYPE_JA = {'nominal': '単一回答', 'ordinal': '順序あり', 'multi': '複数回答', 'numeric': '数値', 'time': '日時', 'text': '使わない'}


def md(s):
    return str(s).replace('|', '\\|').replace('\n', ' ').strip()


rows = ['| 解析 | 欄 | 入る種類 | 複数 | 任意 |', '|---|---|---|---|---|']
for a in reg['ja']:
    for i, s in enumerate(a['slots']):
        rows.append('| %s | %s | %s | %s | %s |' % (md(a['name']) if i == 0 else '', md(s['label']), '、'.join(TYPE_JA.get(t, t) for t in s['types']),
                                                   '○' if s.get('many') else '', '○' if s.get('optional') else ''))
doc = src.replace('{{SLOT_TABLE}}', '\n'.join(rows)).replace('{{VERSION}}', version)
open(out, 'w', encoding='utf-8').write(doc)
print('wrote', out)
