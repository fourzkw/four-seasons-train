// Optional Windows renderer. The MCP host owns the saved preferences. Only the
// fixed, user-installed renderer can be launched, and only after an explicit opt-in.
import {spawn} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync,renameSync,statSync,unlinkSync,writeFileSync} from 'node:fs';
import {isAbsolute,join} from 'node:path';

const local=process.platform==='win32' && process.env.LOCALAPPDATA;
const root=local && isAbsolute(local) ? join(local,'FourSeasonsTrain') : '';
const home=join(root,'app');
const exe=join(home,'FourSeasonsTrain.exe');
const storage=join(root,'overlay');
const file=join(storage,'settings.json');
const defaults={
  enabled:false,paused:false,protect:true,season:'autumn',loop:'smooth',manual:'smooth',
  stay:60,strength:26,fps:60,speed:1,zoom:.75,height:0,clouds:1,detail:7,wind:1
};
const choices={season:['spring','summer','autumn','winter'],loop:['smooth','gate','off'],manual:['smooth','gate']};
const ranges={stay:[15,300],strength:[5,48],fps:[8,60],speed:[0,3],zoom:[.5,1.45],
  height:[-.18,.13],clouds:[.1,1.55],detail:[0,8],wind:[0,2]};
function valid(key,v){
  if(!Object.hasOwn(defaults,key)) return false;
  if(Object.hasOwn(choices,key)) return choices[key].includes(v);
  if(typeof defaults[key]==='boolean') return typeof v==='boolean';
  const [min,max]=ranges[key];
  return Number.isFinite(v) && v>=min && v<=max &&
    (!['stay','strength','fps'].includes(key) || Number.isInteger(v));
}
function json(path){
  if(!root) return {};
  try{
    if(statSync(path).size>8192) return {};
    const data=JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
    return data && typeof data==='object' ? data : {};
  }catch{return {};}
}
function installed(){
  const receipt=json(join(home,'overlay.json'));
  if(receipt.protocol!==1 || !/^[0-9a-f]{64}$/i.test(receipt.sha256)) return false;
  try{
    if(statSync(exe).size>8000000) return false;
    return createHash('sha256').update(readFileSync(exe)).digest('hex')===receipt.sha256.toLowerCase();
  }catch{return false;}
}
function active(status){
  if(!Number.isSafeInteger(status.pid) || status.pid<=0) return false;
  // Signal 0 only checks whether the renderer referenced in its status is alive.
  try{process.kill(status.pid,0);return true;}catch{return false;}
}
let failure='';
function snapshot(){
  const available=installed(),prefs=json(file);
  const settings={...defaults};
  for(const key of Object.keys(settings)) if(valid(key,prefs[key])) settings[key]=prefs[key];
  const statusFile=join(storage,'status.json'),runtime=json(statusFile);
  const running=active(runtime);
  const current=running && prefs.revision===runtime.revision;
  let fresh=false;
  if(current && typeof runtime.aboveHost==='boolean'){
    try{fresh=Date.now()-statSync(statusFile).mtimeMs<10000;}catch{/* shutting down */}
  }
  if(current && valid('season',runtime.settings?.season)) settings.season=runtime.settings.season;
  const enabled=settings.enabled;
  const ready=Boolean(available && enabled && current && runtime.ready);
  const attached=Boolean(ready && fresh && runtime.attached && runtime.aligned &&
    runtime.inputTransparent && runtime.aboveHost && runtime.drawn);
  // Match the renderer's sampling range. Hide stale samples during suspension
  // and leave missing measurements empty on older renderers.
  const playing=attached && !settings.paused && !runtime.reducedMotion;
  const effectiveFps=playing && valid('fps',runtime.effectiveFps) &&
    runtime.effectiveFps<=settings.fps ? runtime.effectiveFps : null;
  const drawFps=playing && Number.isFinite(runtime.drawFps) &&
    runtime.drawFps>0 && runtime.drawFps<=120 ? runtime.drawFps : null;
  let status;
  if(!available) status='需要先安装四季列车 Windows 1.3.2 或更高版本的绘图组件';
  else if(!enabled) status='聊天背景已关闭';
  else if(!ready) status=failure || '正在启动聊天背景';
  else if(typeof runtime.aboveHost!=='boolean') status='请更新 Windows 绘图组件至 1.3.2 或更高版本';
  else if(!fresh) status='绘图组件未响应，请重新开启背景';
  else if(runtime.aboveHost && !runtime.drawn) status='正在等待场景绘制';
  else if(!runtime.aboveHost && runtime.status==='正在恢复聊天窗口图层') status=runtime.status;
  else if(!attached) status='切回 ChatGPT 窗口后显示';
  else if(runtime.reducedMotion) status='系统已开启减少动态效果，背景静止';
  else if(playing && settings.fps>40 && !Object.hasOwn(runtime,'effectiveFps') && runtime.settings?.fps===40)
    status='当前组件上限为 40 FPS，请更新 Windows 绘图组件至 1.3.2';
  else status=settings.paused?'背景已暂停':'聊天背景正在运行';
  return {view:{available,enabled,ready,attached,settings,status,effectiveFps,drawFps},running};
}
export function getBackground(){return snapshot().view;}
export function startBackground(){
  const {view,running}=snapshot();
  if(!view.available || !view.enabled || running) return;
  failure='';
  try{
    const renderer=spawn(exe,['--overlay'],{cwd:home,stdio:'ignore',windowsHide:true,detached:true});
    renderer.once('error',()=>{failure='无法启动绘图组件，请检查本机安装';});
    renderer.once('exit',code=>{if(code) failure='绘图组件启动失败，请检查本机 WebView2 运行时';});
    renderer.unref();
  }catch{failure='无法启动绘图组件，请检查本机安装';}
}
export function setBackground(patch){
  if(!patch || typeof patch!=='object' || Array.isArray(patch) || !Object.keys(patch).length ||
     !Object.entries(patch).every(([key,v])=>valid(key,v))) throw Error('请提供有效的四季列车背景参数');
  const view=getBackground();
  if(!view.available && !(root && view.enabled && patch.enabled===false)) throw Error(view.status);
  const settings={...view.settings,...patch,revision:randomUUID()};
  mkdirSync(storage,{recursive:true});
  const tmp=join(storage,settings.revision+'.new');
  try{
    writeFileSync(tmp,JSON.stringify(settings),{flag:'wx'});
    renameSync(tmp,file);
  }catch{
    try{unlinkSync(tmp);}catch{}
    throw Error('未能保存背景设置，请稍后重试');
  }
  if(settings.enabled) startBackground();
  return getBackground();
}
