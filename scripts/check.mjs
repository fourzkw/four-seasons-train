// Fast offline smoke tests. Run after node build.mjs --all.
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {Script} from 'node:vm';
import {path,read} from './bundle.mjs';

const plugin='plugins/four-seasons-train';
const themeAssets=plugin+'/skills/train-themes/assets';
const json=name=>JSON.parse(read(name));
const size=name=>statSync(path(name)).size;
const toy=read('dist/index.html');
const mobile=read('out/douyin/index.html');
const wallpaper=read('out/wallpaper/index.html');
const picker=read(themeAssets+'/index.html');
const desktop=read('四季列车.html');
const scene=read('out/manager-web/scene.html');
const panel=read('out/manager-web/panel.html');
const sidebar=read(themeAssets+'/panel.html');
for(const [name,page] of Object.entries({toy,mobile,wallpaper,picker,desktop,scene,panel,sidebar})){
  assert(!/<script\s+src=|<link rel="stylesheet"/.test(page),name);
  const blocks=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert(blocks.length,name);
  for(const block of blocks) new Script(block[1],{filename:name});
}
for(const page of [scene,panel]){
  assert(page.includes('window.trainManager=') && page.includes('window.trainBackdrop='));
  assert(!/https?:\/\/|data:audio\//.test(page));
}
assert(panel.includes('window.trainPanel=') && !scene.includes('window.trainPanel='));
assert(sidebar.includes('ui/initialize') && sidebar.includes('set_train_background') && sidebar.includes('get_train_background'));
assert(!/<canvas\b|<iframe\b|window\.trainBackdrop=|chrome\.webview|FourSeasonsTrain\.exe|{{icon}}/.test(sidebar));
const mcp=json(plugin+'/.mcp.json').mcpServers.four_seasons_train;
assert.equal(mcp.command,'node');
assert(size(plugin+'/'+mcp.args[0])>0);
assert(size(plugin+'/mcp/overlay.mjs')>0);
assert(size('dist/index.html')<1024**2 && toy.includes('setContainerMode'));
const songNames=[...toy.matchAll(/'\.\/music\/([\w-]+\.mp3)'/g)].map(m=>m[1]);
assert.equal(songNames.length,6);
for(const song of songNames){
  assert.deepEqual(readFileSync(path('dist/music/'+song)),readFileSync(path('src/music/'+song)));
}
assert.equal(desktop.match(/data:audio\/mpeg;base64,/g).length,6);
assert.equal(desktop,read('云间列车.html'));
assert.equal(mobile.match(/data:audio\/mpeg;base64,/g).length,1);
assert(!/<link\b/i.test(mobile),'Douyin rejects link tags');
assert(!/\bObject\.hasOwn\b/.test(mobile),'Douyin targets iOS Safari 13.4');
assert(!/\binnerHTML\b/.test(mobile),'Douyin flags innerHTML writes');
assert(mobile===read('out/douyin/四季列车-抖音粘贴版.txt'),'Douyin paste copy is out of date');
assert(!/https?:\/\/|window\.toy|\.\/music\/[\w-]+\.mp3/.test(mobile));
assert(size('out/douyin/index.html')<512*1024);
const icon=readFileSync(path('out/douyin/icon.png'));
assert.equal(icon.readUInt32BE(16),300);
assert.equal(icon.readUInt32BE(20),300);
const project=json('out/wallpaper/project.json');
assert(project.type==='web' && size('out/wallpaper/'+project.preview)>100);
for(const spec of Object.values(project.general.properties)){
  if(spec.type==='combo') assert(spec.options.some(o=>o.value===spec.value));
  if(spec.type==='slider') assert(spec.value>=spec.min && spec.value<=spec.max);
}
const dsh=json('out/dsh/package.json');
for(const entry of Object.values(dsh.exports)) assert(size('out/dsh/'+entry)>0);
const dshJs=read('out/dsh/client.js');
assert(!/BACKGROUND_HTML|THEME_CSS|DSH_AUDIO|url\(seasons\.webp\)/.test(dshJs));
assert(dshJs.includes('sandbox') && dshJs.includes('data:image/webp;base64,'));
assert(dshJs.includes('settings.section') && dshJs.includes('sidebar.right.pane.tab'));
new Script(dshJs);
const catalog=json('.agents/plugins/marketplace.json').plugins[0];
assert.equal(catalog.source.path,'./'+plugin);
assert.equal(catalog.name,json(plugin+'/.codex-plugin/plugin.json').name);
for(const season of ['spring','summer','autumn','winter']){
  const value=read(themeAssets+'/desktop/'+season+'.txt').trim();
  assert(value.startsWith('codex-theme-v1:'));
  const {theme,variant}=JSON.parse(value.slice('codex-theme-v1:'.length));
  assert(['dark','light'].includes(variant));
  for(const c of [theme.ink,theme.surface,theme.accent,...Object.values(theme.semanticColors)]) assert(/^#[a-f0-9]{6}$/i.test(c));
  assert(read(themeAssets+'/cli/train-'+season+'.tmTheme').includes(theme.surface));
}
console.log('PASS: portable, Toy, Douyin, Wallpaper Engine, DSH, Codex sidebar and palettes, Windows scenes');
