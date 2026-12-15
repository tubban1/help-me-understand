from pathlib import Path
import json,shutil,subprocess
stage=Path('stage')
host='https://help-me-understand-lab-7d3b.vercel.app'
def replace(file,k,v):
 p=Path(file);s=p.read_text();assert k in s,k;p.write_text(s.replace(k,v))
for f in ['ui/service-origin.js','ui/quality-feedback.js','lib/delivery.mjs']:
 if 'https://help-me-understand.world2.co' in Path(f).read_text():replace(f,'https://help-me-understand.world2.co',host)
subprocess.run(['npm','run','build'],check=True)
for f in ['assets','brand','index.html','favicon.ico','apple-touch-icon.png']:
 a=Path('public')/f
 if a.is_dir():shutil.copytree(a,stage/a,dirs_exist_ok=True)
 elif a.is_file():shutil.copy(a,stage/a)
(stage/'public/privacy.html').write_text('<!doctype html><meta charset="utf-8"><title>Test privacy</title><h1>Help Me Understand · Test</h1><p>Use fictional examples only. This test processes tool requests without saving creations in a database. Infrastructure may retain request metadata. No research collection or account login.</p>')
s=Path('api/mcp.mjs').read_text().replace('import {recorder} from "../lib/telemetry.mjs";','').replace('process.env.VERCEL_ENV==="preview"?async()=>null:recorder(req.headers["x-vercel-oidc-token"])','async()=>null').replace('"visual.world2.co","help-me-understand.world2.co"','"help-me-understand-lab-7d3b.vercel.app"').replace('(?:world2\\.co|','(?:help-me-understand-lab-7d3b\\.vercel\\.app|')
s='import {studioPreview} from "../scripts/studio-preview.mjs";\n'+s.replace('const options={originalExcerpts,renderArtifact,','const options={originalExcerpts,renderArtifact:renderArtifact??studioPreview,')
Path('api/lab-entry.mjs').write_text(s)
subprocess.run(['node_modules/.bin/esbuild','api/lab-entry.mjs','--bundle','--platform=node','--packages=external','--format=esm','--outfile=stage/api/mcp.mjs'],check=True)
deps=json.loads(Path('package.json').read_text())['dependencies']
(stage/'package.json').write_text(json.dumps(dict(name='help-me-understand-lab-7d3b',version='0.1.0',private=True,type='module',engines={'node':'22.x'},dependencies={k:v for k,v in deps.items() if k.startswith('@modelcontextprotocol') or k in ['zod','d3','roughjs','gsap']})))
(stage/'vercel.json').write_text(json.dumps(dict(framework=None,buildCommand='',outputDirectory='public',rewrites=[dict(source='/mcp',destination='/api/mcp')],headers=[dict(source='/(.*)',headers=[dict(key='X-Robots-Tag',value='noindex, nofollow')])])))
(stage/'public/health.json').write_text(json.dumps(dict(name='Help Me Understand',stage='isolated',storage=False)))
for p in [stage/'api/mcp.mjs',stage/'public/index.html']:
 assert 'visual.world2.co' not in p.read_text()

p=stage/'package.json'
d=json.loads(p.read_text())
d['dependencies'].update({'@sparticuz/chromium':'158.0.1','playwright-core':'1.65.2','@fontsource/noto-sans-sc':'5.3.2'})
p.write_text(json.dumps(d))
p=stage/'vercel.json'
d=json.loads(p.read_text())
d['functions']={'api/mcp.mjs':{'maxDuration':35,'includeFiles':'node_modules/{@sparticuz/chromium/bin/**,@fontsource/noto-sans-sc/**}'}}
p.write_text(json.dumps(d))
