"""データ（data/*.json）から data/data.js を作り、写真（vendor-raw/）を縮小して img/*.jpg に出す。
あそびのひろば に まとめてからは「ビルドしないと遊べない」形ではなく、
index.html が data/data.js を <script> で読むだけ（file:// でも動く）。
データや写真を変えたときだけ実行する： python3 -I tools/build.py
写真の縮小には macOS の sips（なければ Pillow）を使う（vendor-raw/ に元の写真があるときだけ）。
"""
import json, os, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(ROOT, *a)

creatures = json.load(open(P('data/creatures.json')))
strokes = json.load(open(P('data/strokes.json')))
credits = json.load(open(P('data/credits.json'))) if os.path.exists(P('data/credits.json')) else {}
skip = set(json.load(open(P('data/skip_images.json')))) if os.path.exists(P('data/skip_images.json')) else set()

os.makedirs(P('img'), exist_ok=True)
# 写真は Wikimedia（data/credits.json → img/<id>.jpg）と Pixabay（data/credits_px.json → img/<id>-px.jpg）の2まいまで（#62）。
# ふだんは Wikimedia が メイン。data/photo_main.json の px に ある生き物は Pixabay が メイン。
credits_px = json.load(open(P('data/credits_px.json'))) if os.path.exists(P('data/credits_px.json')) else {}
# Wikimedia にも Pixabay にも ない 生き物は iNaturalist（data/credits_inat.json → img/<id>-in.jpg）。CC BY なので 作者を出す。
credits_in = json.load(open(P('data/credits_inat.json'))) if os.path.exists(P('data/credits_inat.json')) else {}
main_px = set(json.load(open(P('data/photo_main.json')))['px']) if os.path.exists(P('data/photo_main.json')) else set()

def shrink(cr, dst):
    if os.path.exists(P(cr.get('raw', ''))) and (not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(P(cr['raw']))):
        if shutil.which('sips'):
            subprocess.run(['sips', '-Z', '640', '-s', 'format', 'jpeg', '-s', 'formatOptions', '72', P(cr['raw']), '--out', dst],
                           check=True, stdout=subprocess.DEVNULL)
        else:  # macOS 以外：Pillow で同じように縮める（長辺640px・JPEG 品質72）
            from PIL import Image
            im = Image.open(P(cr['raw'])).convert('RGB'); im.thumbnail((640, 640)); im.save(dst, 'JPEG', quality=72)
    return os.path.exists(dst)

out_credits = {}
for c in creatures:
    c.pop('img', None); c.pop('photos', None)
    got = []
    for site, table, name in (('wm', credits, c['id']), ('px', credits_px, c['id'] + '-px'), ('in', credits_in, c['id'] + '-in')):
        cr = table.get(c['id'])
        if not cr or c['id'] in skip: continue
        dst = P('img', name + '.jpg')
        if not shrink(cr, dst): continue
        got.append(dict({k: cr[k] for k in ('artist', 'license', 'licenseUrl', 'source', 'file')}, img='img/' + name + '.jpg', site=site))
    if not got: continue
    if c['id'] in main_px: got.sort(key=lambda g: g['site'] != 'px')
    c['img'] = got[0]['img']
    out_credits[c['id']] = got

data = {'creatures': creatures, 'strokes': strokes, 'credits': out_credits}
js = '/* tools/build.py が data/*.json から作るファイル。手で編集しない */\nwindow.HIRA_DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(P('data/data.js'), 'w').write(js)
# CREDITS.md (generated; keep in sync with data/credits.json)
lines = ['# クレジット / Credits', '',
         'このファイルは `tools/build.py` が `data/credits.json` から生成します。手で編集しないでください。', '',
         '## 書き順データ / Stroke order data', '',
         '`data/strokes.json` は KanjiVG のひらがなSVGを点列に変換したものです。',
         'KanjiVG — Copyright (C) Ulrich Apel — https://kanjivg.tagaini.net — '
         '[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。',
         '変換したデータも CC BY-SA 3.0 で提供します。', '',
         '## フォント / Font', '',
         '`fonts/KleeOne-*-kana.woff2` は Klee One（Copyright 2020 The Klee Project Authors）のひらがな・カタカナ・記号の部分だけを取り出したものです。',
         '[SIL Open Font License 1.1](fonts/OFL.txt)。', '',
         '## 写真 / Photos (Wikimedia Commons・Pixabay・iNaturalist)', '',
         'Pixabay の写真は [Pixabay License](https://pixabay.com/service/license-summary/)（無料・作者表示は不要）です。確認できるように投稿者とページを残しています。',
         'Photos from Pixabay are used under the Pixabay License (attribution not required); the uploader and page are listed for reference.', '',
         'iNaturalist の写真は投稿者のライセンス（CC BY）のまま利用しています。(cropped) と書いたものは切り抜いています。',
         'Photos from iNaturalist keep the uploader\'s license (CC BY); those marked (cropped) were cropped.', '',
         '各写真は元のライセンスのまま利用しています。`img/` の画像は長辺640pxに縮小し、JPEGに変換しています。',
         'Each photo keeps its original license. Images in `img/` were resized to 640px and converted to JPEG.', '']
for c in creatures:
    for cr in out_credits.get(c['id'], []):
        lic = f"[{cr['license']}]({cr['licenseUrl']})" if cr.get('licenseUrl') else cr['license']
        lines.append(f"- **{c['name']}** (`{cr['img']}`) — {cr['artist']} — {lic} — [{cr['file']}]({cr['source']})")
open(P('CREDITS.md'), 'w').write('\n'.join(lines) + '\n')

missing = [c['id'] for c in creatures if 'img' not in c]
print('data.js', len(js.encode()) // 1024, 'KB; creatures with photos', len(out_credits), '; photos', sum(len(v) for v in out_credits.values()), '; missing', missing)
