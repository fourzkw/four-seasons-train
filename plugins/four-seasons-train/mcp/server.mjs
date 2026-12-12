// Codex 负责启动和关闭本进程。只通过标准输入输出提供插件自带的静态页面。
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';

const title='四季列车';
const uri='ui://four-seasons-train/panel.html';
const mimeType='text/html;profile=mcp-app';
const panel=new URL('../skills/train-themes/assets/panel.html',import.meta.url);
const icon=readFileSync(new URL('../assets/icon.png',import.meta.url),'base64');
const icons=[{src:'data:image/png;base64,'+icon,mimeType:'image/png',sizes:['128x128']}];
const serverInfo={name:'four-seasons-train',title,version:'1.2.0',icons};
const capabilities={tools:{},resources:{}};
const tool={
  name:'open_train',title,icons,
  description:'在 Codex 内打开四季列车控制面板，切换季节、调整云层和车速。设置仅作用于面板内的动态场景。',
  inputSchema:{type:'object',properties:{},additionalProperties:false},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  _meta:{
    ui:{resourceUri:uri,visibility:['model','app']},
    'openai/ui':{entrypoints:[{type:'global'},{type:'thread'}]}
  }
};
const resource={
  uri,name:'panel.html',title,mimeType,
  _meta:{
    ui:{prefersBorder:false,csp:{connectDomains:[],resourceDomains:[],frameDomains:[]}},
    'openai/ui':{availableDisplayModes:['inline','fullscreen'],preferredDisplayMode:'fullscreen'}
  }
};

// 使用 Codex 支持的 initialize 握手。对 server/discover 探测返回方法未实现，
// 使支持两套协议的客户端回到握手流程。
const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
const isObject=value=>value!==null && typeof value==='object' && !Array.isArray(value);
const failure=(code,message,data)=>({error:{code,message,data}});
const ok=result=>({result});
const toolResult=(text,isError=false)=>({content:[{type:'text',text}],isError});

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
    case 'tools/list': return ok({tools:[tool]});
    case 'resources/list': return ok({resources:[resource]});
    case 'resources/templates/list': return ok({resourceTemplates:[]});
    case 'tools/call': {
      if(params.name!==tool.name) return failure(-32602,'找不到此工具');
      const args=params.arguments;
      if(args!==undefined && !isObject(args)) return failure(-32602,'工具参数必须是对象');
      if(args && Object.keys(args).length) return ok(toolResult('打开四季列车无需参数，请使用空对象。',true));
      return ok(toolResult('在四季列车面板中选择季节，或展开场景参数调整列车和云层。'));
    }
    case 'resources/read': {
      if(typeof params.uri!=='string') return failure(-32602,'缺少资源 URI');
      if(params.uri!==uri) return failure(-32002,'找不到此资源');
      // 绝不将传入的 URI 拼接到文件路径。
      const text=readFileSync(panel,'utf8');
      return ok({contents:[{uri,mimeType,text,_meta:resource._meta}]});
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

const lines=createInterface({input:process.stdin,terminal:false,crlfDelay:Infinity});
for await(const line of lines){
  const reply=handle(line);
  if(reply && !process.stdout.write(JSON.stringify({jsonrpc:'2.0',...reply})+'\n')){
    await once(process.stdout,'drain');
  }
}
