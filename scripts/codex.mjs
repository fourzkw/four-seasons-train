import {background,copy,read,script,write} from './bundle.mjs';
const plugin='plugins/four-seasons-train';
const dest=plugin+'/skills/train-themes/assets';
const themes=JSON.parse(read('platforms/codex/palettes.json'));

function textMate(palette){
  const {ink,surface,muted,accent,skill,added,removed,label}=palette;
  const pairs=obj=>Object.entries(obj).map(([key,val])=>'<key>'+key+'</key><string>'+val+'</string>').join('');
  const colors=[
    ['comment',muted],['keyword, storage, entity.name.tag',accent],
    ['variable, support, constant.numeric',skill],['entity.name.function, string, markup.inserted',added],
    ['invalid, markup.deleted',removed],['markup.heading, constant.language',accent]
  ];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict>\n'+
    pairs({name:'Four Seasons Train · '+label})+'\n<key>settings</key><array>\n'+
    '<dict><key>settings</key><dict>'+pairs({background:surface,foreground:ink,caret:accent,selection:muted+'44'})+'</dict></dict>\n'+
    colors.map(([scope,foreground])=>'<dict>'+pairs({scope})+'<key>settings</key><dict>'+pairs({foreground})+'</dict></dict>').join('\n')+
    '\n</array></dict></plist>\n';
}
for(const [season,t] of Object.entries(themes)){
  const theme={
    accent:t.accent,accentSource:'custom',contrast:50,fonts:{code:null,ui:null},
    ink:t.ink,opaqueWindows:false,semanticColors:{diffAdded:t.added,diffRemoved:t.removed,skill:t.skill},surface:t.surface
  };
  t.payload='codex-theme-v1:'+JSON.stringify({codeThemeId:t.code,theme,variant:t.variant});
  write(dest+'/desktop/'+season+'.txt',t.payload+'\n');
  write(dest+'/cli/train-'+season+'.tmTheme',textMate(t));
}
const data='const themes='+JSON.stringify(themes)+';\nconst scene='+JSON.stringify(background('codex'))+';\n';
const picker=read('platforms/codex/picker.html').replace('<!-- picker -->',()=>script(data+read('platforms/codex/picker.js')));
write(dest+'/index.html',picker);
write(dest+'/panel.html',background('codex-panel'));
copy('publish/icon-128.png',plugin+'/assets/icon.png');
copy('LICENSE',plugin+'/LICENSE');
