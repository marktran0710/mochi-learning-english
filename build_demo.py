from pathlib import Path
p=Path(__file__).resolve().parent
h=(p/'public/index.html').read_text(encoding='utf-8')
h=h.replace('<link rel="stylesheet" href="style.css">','<style>'+(p/'public/style.css').read_text(encoding='utf-8')+'</style>')
for f in ['curriculum.js','engine.js','app.js']:
    h=h.replace(f'<script src="{f}"></script>','<script>'+(p/'public'/f).read_text(encoding='utf-8')+'</script>')
(p/'Mochi_Demo.html').write_text(h,encoding='utf-8')
