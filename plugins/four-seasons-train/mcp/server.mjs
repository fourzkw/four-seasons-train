// Codex 在本地通过标准输入输出获取面板和背景状态。
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {getBackground,setBackground,startBackground} from './overlay.mjs';

const title='四季列车';
const mimeType='text/html;profile=mcp-app';
const panel=new URL('../skills/train-themes/assets/panel.html',import.meta.url);
const icon=readFileSync(new URL('../assets/icon.png',import.meta.url),'base64');
const icons=[{src:'data:image/png;base64,'+icon,mimeType:'image/png',sizes:['128x128']}];
const serverInfo={name:'four-seasons-train',title,version:'1.3.2',icons};
const capabilities={tools:{},resources:{}};
const readOnly={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
const empty={type:'object',properties:{},additionalProperties:false};
const both=['model','app'];
const range=(description,minimum,maximum,type='number')=>({type,description,minimum,maximum});
const fields={
  enabled:{type:'boolean',description:'显示或关闭 Codex 窗口背景'},
  paused:{type:'boolean',description:'暂停或继续动画'},
  protect:{type:'boolean',description:'淡化文字和输入区域的画面'},
  season:{type:'string',enum:['spring','summer','autumn','winter'],description:'春樱、夏林、秋日或冬夜'},
  manual:{type:'string',enum:['smooth','gate'],description:'手动换季时无感过渡或破壁穿越'},
  loop:{type:'string',enum:['off','smooth','gate'],description:'固定季节、无感循环或破壁循环'},
  stay:range('每季停留秒数',15,300,'integer'),
  fps:range('前台绘制帧率上限，默认 60 FPS，后台可见时最高 30 FPS',8,60,'integer'),
  speed:range('车速倍率',0,3),
  clouds:range('云层起伏',.1,1.55),
  zoom:range('视角缩放',.5,1.45),
  height:range('列车垂直位置',-.18,.13),
  detail:range('云层细节',0,8),
  wind:range('风速',0,2),
  strength:range('画面浓度百分比',5,48,'integer')
};
// 两个入口使用独立的资源地址，防止桌面客户端继续使用旧版动画页面。
const surfaces=[
  {name:'train_home',type:'global',visibility:['app']},
  {name:'open_train',type:'thread',visibility:both}
].map(s=>({...s,uri:'ui://four-seasons-train/'+s.type+'-v132.html'}));
const resources=surfaces.map(({uri,type})=>({
  uri,name:type+'.html',title,mimeType,
  _meta:{
    ui:{prefersBorder:false,csp:{connectDomains:[],resourceDomains:[],frameDomains:[]}},
    'openai/ui':{availableDisplayModes:['inline','fullscreen'],preferredDisplayMode:'fullscreen'}
  }
}));
const tools=[
  ...surfaces.map(({name,type,uri,visibility})=>({
    name,title,icons,
    description:'打开四季列车的背景控制面板，查看当前状态。面板本身不绘制列车。',
    inputSchema:empty,annotations:readOnly,
    _meta:{
      ui:{resourceUri:uri,visibility},
      'openai/ui':{entrypoints:[{type}],preferredModelDisplayMode:'fullscreen'}
    }
  })),
  {
    name:'get_train_background',title:'查看四季列车背景状态',
    description:'查询本机四季列车背景状态、场景参数、当前生效的帧率上限和场景绘制帧率。屏幕实际呈现帧率另需测量。',
    inputSchema:empty,annotations:readOnly,_meta:{ui:{visibility:both}}
  },
  {
    name:'set_train_background',title:'调整四季列车背景',
    description:'更改当前用户在本机 Codex 窗口上的四季列车背景。仅传需要修改的参数。用 enabled 开关背景，用 paused 暂停或继续。',
    inputSchema:{type:'object',properties:fields,additionalProperties:false,minProperties:1},
    annotations:{...readOnly,readOnlyHint:false},_meta:{ui:{visibility:both}}
  }
];

// 使用 Codex 支持的 initialize 握手。对 server/discover 探测返回方法未实现，
// 使支持两套协议的客户端回到握手流程。
const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
const isObject=value=>value!==null && typeof value==='object' && !Array.isArray(value);
const failure=(code,message,data)=>({error:{code,message,data}});
const ok=result=>({result});
const toolError=text=>ok({content:[{type:'text',text}],isError:true});
const labels={spring:'春樱',summer:'夏林',autumn:'秋日',winter:'冬夜'};
function statusResult(state){
  const current=state.available && state.enabled ? labels[state.settings?.season] : '';
  const limit=state.effectiveFps==null?'':'当前上限 '+state.effectiveFps+' FPS';
  const measured=state.drawFps==null?'':'场景绘制 '+state.drawFps+' FPS';
  const text=[title,state.status,current,limit,measured].filter(Boolean).join(' · ');
  return ok({content:[{type:'text',text}],structuredContent:state,isError:false});
}

function callTool(name,args={}){
  const tool=tools.find(t=>t.name===name);
  if(!tool) return failure(-32602,'找不到此工具');
  if(!isObject(args)) return failure(-32602,'工具参数必须是对象');
  const count=Object.keys(args).length;
  const update=name==='set_train_background';
  if(!update && count) return toolError('此工具不接收参数，请使用空对象。');
  if(update && !count) return toolError('请提供至少一个背景参数。');
  try{
    return statusResult(update ? setBackground(args) : getBackground());
  }catch(error){
    const message=error instanceof Error && !error.code ? error.message : '无法访问本机背景设置，请检查安装目录和文件权限';
    return toolError('四季列车 · '+message);
  }
}

function respond({method,params={}}){
  if(!isObject(params)) return failure(-32602,'参数必须是对象');
  const version=params._meta?.['io.modelcontextprotocol/protocolVersion'];
  if(method!=='server/discover' && version!==undefined && !versions.includes(version)){
    return failure(-32022,'请使用握手版 MCP',{requested:version,supported:versions});
  }
  switch(method){
    case 'initialize': {
      const requested=params.protocolVersion;
      if(typeof requested!=='string') return failure(-32602,'缺少协议版本');
      return ok({protocolVersion:versions.includes(requested)?requested:versions[0],capabilities,serverInfo});
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({tools});
    case 'resources/list': return ok({resources});
    case 'resources/templates/list': return ok({resourceTemplates:[]});
    case 'tools/call': return callTool(params.name,params.arguments);
    case 'resources/read': {
      if(typeof params.uri!=='string') return failure(-32602,'缺少资源 URI');
      const resource=resources.find(r=>r.uri===params.uri);
      if(!resource) return failure(-32002,'找不到此资源');
      // 绝不将传入的 URI 拼接到文件路径。
      const text=readFileSync(panel,'utf8');
      return ok({contents:[{uri:resource.uri,mimeType,text,_meta:resource._meta}]});
    }
    default: return failure(-32601,'不支持此方法');
  }
}

function handle(line){
  let request;
  try{request=JSON.parse(line);}
  catch{return {id:null,...failure(-32700,'无法解析 JSON')};}
  if(!isObject(request) || request.jsonrpc!=='2.0' || typeof request.method!=='string'){
    return {id:null,...failure(-32600,'无效的 JSON-RPC 请求')};
  }
  if(!Object.hasOwn(request,'id')) return; // 通知没有响应。
  const {id}=request;
  if(typeof id!=='string' && !Number.isSafeInteger(id)) return {id:null,...failure(-32600,'无效的请求 ID')};
  try{return {id,...respond(request)};}
  catch{return {id,...failure(-32603,'无法读取插件内的四季列车面板，请检查插件是否完整')};}
}

// 即使本机尚未安装背景组件，宿主仍能加载控制面板并查询状态。
try{startBackground();}catch{/* 具体状态由 getBackground 返回。 */}
const lines=createInterface({input:process.stdin,terminal:false,crlfDelay:Infinity});
for await(const line of lines){
  const reply=handle(line);
  if(reply && !process.stdout.write(JSON.stringify({jsonrpc:'2.0',...reply})+'\n')){
    await once(process.stdout,'drain');
  }
}
