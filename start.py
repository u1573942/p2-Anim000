"""python start.py my-film      Make a ready project folder: kit, characters, motions, voice and sound tools, examples.
Then: cd my-film && npm install && npx playwright install chromium && pip install -r requirements.txt"""
import pathlib, shutil, sys
S = pathlib.Path(__file__).resolve().parent
if len(sys.argv) < 2: sys.exit(__doc__)
D = pathlib.Path(sys.argv[1]).resolve()
if D.exists() and any(D.iterdir()): sys.exit(f'{D} is not empty. Pick a new name.')
D.mkdir(parents=True, exist_ok=True); skip = shutil.ignore_patterns('node_modules', 'out', 'audio', '__pycache__')
for part in ('kit', 'data', 'tools', 'examples'): shutil.copytree(S / part, D / part, ignore=skip)
for f in ('main.js', 'live.js', 'render.mjs', 'make.mjs', 'package.json', '.gitignore'): shutil.copy(S / f, D / f)
shutil.copy(S / 'tools/requirements.txt', D / 'requirements.txt')
(D / 'film.js').write_text((D / 'examples/spring.js').read_text(encoding='utf8').replace("'../", "'./"), encoding='utf8')
print(f'Ready: {D}\nfilm.js is a small working story. Replace it with yours.')
