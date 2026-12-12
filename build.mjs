// node build.mjs retains the portable entry and its original bookmark.
import {background,copy,interactive,json,read,write} from './scripts/bundle.mjs';
import wallpaper from './platforms/wallpaper/project.mjs';

const targets=['portable','toy','douyin','wallpaper','dsh','codex','windows'];
const args=process.argv.slice(2);
const requested=args.length ? args.map(x=>x.replace(/^--/,'')) : ['portable'];
if(requested.some(x=>![...targets,'all'].includes(x))) throw Error('Choose --all or --'+targets.join(' --'));
for(const target of requested.includes('all') ? targets : requested){
  if(target==='portable'){
    const page=interactive(target);
    for(const name of ['四季列车.html','云间列车.html']) write(name,page);
  }
  if(target==='toy') write('dist/index.html',interactive(target));
  if(target==='douyin'){
    write('out/douyin/index.html',interactive(target));
    copy('publish/icon-300.png','out/douyin/icon.png');
  }
  if(target==='wallpaper'){
    write('out/wallpaper/index.html',background(target));
    write('out/wallpaper/project.json',json(wallpaper));
    copy('publish/icon.png','out/wallpaper/preview.png');
    copy('LICENSE','out/wallpaper/LICENSE');
  }
  if(target==='dsh'){
    const client=read('platforms/dsh/client.js')
      .replace("/* BACKGROUND_HTML */''",()=>JSON.stringify(background(target)))
      .replace("/* THEME_CSS */''",()=>JSON.stringify(read('platforms/dsh/theme.css')));
    write('out/dsh/client.js',client);
    for(const name of ['package.json','cordis.patch.yml','host.js','README.md']) copy('platforms/dsh/'+name,'out/dsh/'+name);
    copy('publish/icon-128.png','out/dsh/icon.png');
    copy('LICENSE','out/dsh/LICENSE');
  }
  if(target==='codex') await import('./scripts/codex.mjs');
  if(target==='windows') await import('./scripts/windows.mjs');
  console.log('Built '+target);
}
