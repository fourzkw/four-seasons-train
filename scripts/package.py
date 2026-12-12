"""Build release archives using only tracked inputs and known build outputs."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from shutil import copyfile
from subprocess import run
import tarfile
import gzip
import json
import io
import argparse

parser = argparse.ArgumentParser()
parser.add_argument('--windows',action='store_true',help='Build the x64 Windows companion with PowerShell and .NET')
args = parser.parse_args()
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'release'
OUT.mkdir(exist_ok=True)
run(['node', 'build.mjs', '--all'], cwd=ROOT, check=True)
run(['node', 'scripts/check.mjs'], cwd=ROOT, check=True)
run(['node', 'qa/codex-mcp.mjs'], cwd=ROOT, check=True)
version = json.loads((ROOT/'package.json').read_text(encoding='utf-8'))['version']
assets = []

def produce(name):
    path=OUT/name
    assets.append(path)
    return path

def archive(name, base, files):
    base=ROOT/base
    dest=produce(name+'.zip')
    with ZipFile(dest, 'w') as z:
        for rel in sorted(files):
            item=ZipInfo(rel, date_time=(2026,1,1,0,0,0))
            item.external_attr=0o100644 << 16
            z.writestr(item, (base/rel).read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(dest) as z:
        assert z.testzip() is None

tracks=[p.name for p in (ROOT/'src/music').glob('*.mp3')]
archive('bilibili-toy','dist',['index.html', *('music/'+name for name in tracks)])
archive('douyin-space','out/douyin',['index.html','icon.png'])
archive('wallpaper-engine','out/wallpaper',['project.json','index.html','preview.png','LICENSE'])
plugin='plugins/four-seasons-train/'
assert version==json.loads((ROOT/plugin/'.codex-plugin/plugin.json').read_text(encoding='utf-8'))['version']
assets_dir=plugin+'skills/train-themes/assets/'
codex=['.agents/plugins/marketplace.json', plugin+'.codex-plugin/plugin.json', plugin+'LICENSE',
       plugin+'.mcp.json',plugin+'mcp/server.mjs',plugin+'mcp/overlay.mjs',assets_dir+'panel.html',
       plugin+'assets/icon.png', plugin+'skills/train-themes/SKILL.md',assets_dir+'index.html','docs/CODEX.md','docs/WINDOWS.md']
for season in ('spring','summer','autumn','winter'):
    codex.extend([assets_dir+'desktop/'+season+'.txt',assets_dir+'cli/train-'+season+'.tmTheme'])
archive('codex-themes','.',codex)

dsh=ROOT/'out/dsh'
meta=json.loads((dsh/'package.json').read_text(encoding='utf-8'))
target=produce(meta['name']+'-'+meta['version']+'.tgz')
with target.open('wb') as raw, gzip.GzipFile(filename='',mode='wb',fileobj=raw,mtime=0) as stream:
    with tarfile.open(fileobj=stream,mode='w') as tar:
        for name in ['LICENSE','README.md','client.js','cordis.patch.yml','host.js','icon.png','package.json']:
            blob=(dsh/name).read_bytes()
            info=tarfile.TarInfo('package/'+name)
            info.size=len(blob)
            tar.addfile(info,io.BytesIO(blob))
with tarfile.open(target) as tar:
    assert tar.extractfile('package/package.json').read()==(dsh/'package.json').read_bytes()
copyfile(ROOT/'四季列车.html',produce('four-seasons-train.html'))
if args.windows:
    run(['pwsh','-NoProfile','-File','scripts/build-windows.ps1'], cwd=ROOT, check=True)
    archive('four-seasons-windows','out/windows',[
        'FourSeasonsTrain.exe','FourSeasonsTrain.exe.config','WebView2Loader.dll',
        'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.Wpf.dll',
        'Microsoft.Web.WebView2.WinForms.dll','runtimes/win-x64/native/WebView2Loader.dll',
        'WebView2-LICENSE.txt','WebView2-NOTICE.txt','LICENSE','install.ps1','README.md'
    ])
checksums=[]
for f in assets:
    checksums.append(sha256(f.read_bytes()).hexdigest()+'  '+f.name)
    print(f'{f.name:50} {f.stat().st_size:>10} bytes')
(OUT/'SHA256SUMS.txt').write_text('\n'.join(sorted(checksums))+'\n',encoding='utf-8',newline='\n')
