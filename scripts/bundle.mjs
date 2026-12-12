import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const root=fileURLToPath(new URL('../',import.meta.url));
export const path=name=>resolve(root,name);
export const read=name=>readFileSync(path(name),'utf8').replace(/\r\n/g,'\n');
const parent=name=>mkdirSync(dirname(path(name)),{recursive:true});
export function write(name,data){
  parent(name);
  writeFileSync(path(name),data);
}
export function copy(from,to){
  parent(to);
  copyFileSync(path(from),path(to));
}
export const json=value=>JSON.stringify(value,null,2)+'\n';
export const script=body=>'<script>\n'+body.replace(/<\/script/gi,'<\\/script')+'\n</script>';
export const license='<!--\n'+read('LICENSE')+'-->\n';
export function interactive(target){
  const douyin=target==='douyin';
  const toy=target==='toy';
  const inline=name=>{
    if(douyin && ['../platforms/bilibili/toy.js','guest-tracks.js'].includes(name)) return '';
    return script(read('src/'+name).replace(/'\.\/music\/([a-z0-9-]+\.mp3)'/g,(ref,file)=>{
      const source='src/music/'+file;
      if(toy){
        copy(source,'dist/music/'+file);
        return ref;
      }
      return "'data:audio/mpeg;base64,"+readFileSync(path(source)).toString('base64')+"'";
    }));
  };
  const css=read('src/style.css')+(douyin ? read('platforms/douyin/mobile.css') : '');
  let page=read('src/index.html')
    .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>\n'+css+'</style>')
    .replace(/<script src="([\w./-]+)"><\/script>/g,(_,name)=>inline(name.replace(/^\.\//,'')))
    .replace('</body>',()=> (douyin ? script(read('platforms/douyin/swipe.js'))+'\n' : '')+'</body>')
    .replace('<html lang="zh-CN">',()=>'<html lang="zh-CN">\n'+license);
  // Douyin rejects all link tags, including the empty favicon.
  if(douyin){
    page=page.replace(/^[ \t]*<link rel="icon"[^>]*>\n?/gm,'');
    if(/<link\b/i.test(page)) throw Error('Douyin does not accept <link> tags');
  }
  if(/<script src=|<link rel="stylesheet"/.test(page)) throw Error('Unbundled asset');
  if(toy && Buffer.byteLength(page)>1024*1024) throw Error('Toy entry exceeds 1 MB');
  if(douyin && (/https?:\/\//.test(page) || Buffer.byteLength(page)>512*1024)) throw Error('Check offline edition');
  return page;
}

export function background(host){
  const wallpaper=host==='wallpaper';
  const panel=host==='windows-panel';
  if(host==='codex-panel'){
    return read('platforms/codex/panel.html')
      .replace('{{icon}}',readFileSync(path('publish/icon-128.png'),'base64'))
      .replace('<!-- runtime -->',()=>script(read('platforms/codex/panel.js')));
  }
  const windows=host==='windows' || panel;
  const config=wallpaper ? {fps:30,pixels:2350000} :
    panel ? {fps:15,pixels:220000} : {fps:windows?60:24,pixels:1450000};
  const modules=['railway','sound','fallback','sky','accents','crossing','scene'];
  const parts=['window.trainRenderBudget='+JSON.stringify(config)+';',
    ...modules.map(file=>read('src/'+file+'.js')),read('platforms/shared/background.js')];
  parts.push(read(windows ? 'platforms/windows/bridge.js' : wallpaper ? 'platforms/wallpaper/controller.js' : 'platforms/shared/embedded.js'));
  if(panel) parts.push(read('platforms/windows/panel.js'));
  return read(panel?'platforms/windows/panel.html':'platforms/shared/background.html').replace('<!-- runtime -->',()=>parts.map(script).join('\n'));
}
