"""オフライン用に保存するファイルの一覧（offline-files.js）を作る。
ファイルを足したり消したりしたら実行して、offline-files.js も一緒にコミットする：
    python3 -I tools/make-offline-list.py
公開しているファイル（git に入っているもの）のうち、アプリが動くのに使うものだけを入れる。
"""
import json, os, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
files = subprocess.run(['git', 'ls-files'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
SKIP_DIRS = ('docs/', 'tools/', '.github/', 'games/_template/', 'games/hiragana-fishing/tools/', 'games/hiragana-fishing/data/')
SKIP_EXT = ('.md', '.py', '.rules', '.txt', '.LICENSE')
SKIP_NAMES = ('LICENSE', '.nojekyll', '.gitignore', 'CLAUDE.md')
out = ['./']
for f in sorted(files):
    if f.startswith(SKIP_DIRS) or f.endswith(SKIP_EXT) or os.path.basename(f) in SKIP_NAMES:
        continue
    out.append(f)
out.append('games/hiragana-fishing/data/data.js')  # data/ のうち、これだけは使う
out = sorted(set(out), key=out.index)
size = sum(os.path.getsize(os.path.join(ROOT, f)) for f in out if f != './')
js = ('/* tools/make-offline-list.py が作るファイル。手で編集しない。\n'
      ' * オフラインの準備をオンにした端末は、ここに書いたファイルを全部保存する */\n'
      'self.EG_OFFLINE_FILES = ' + json.dumps(out, ensure_ascii=False, indent=0) + ';\n'
      f'self.EG_OFFLINE_BYTES = {size};\n')
open(os.path.join(ROOT, 'offline-files.js'), 'w').write(js)
print(len(out), 'files,', round(size / 1024 / 1024, 1), 'MB')
