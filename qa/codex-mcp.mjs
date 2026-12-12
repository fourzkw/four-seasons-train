// node build.mjs --codex && node qa/codex-mcp.mjs
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';

const root=new URL('../plugins/four-seasons-train/',import.meta.url);
const file=name=>new URL(name,root);
const manifest=JSON.parse(readFileSync(file('.codex-plugin/plugin.json'),'utf8'));
const {mcpServers}=JSON.parse(readFileSync(file(manifest.mcpServers),'utf8'));
const server=mcpServers.four_seasons_train;
assert.equal(server.command,'node');
assert.deepEqual(server.args,['./mcp/server.mjs']);
const entry=new URL(server.args[0],file(server.cwd));
assert.equal(entry.href,file('mcp/server.mjs').href);
const panel=readFileSync(file('skills/train-themes/assets/panel.html'),'utf8');
const icon=readFileSync(file('assets/icon.png'),'base64');
const uri='ui://four-seasons-train/panel.html';
const mimeType='text/html;profile=mcp-app';

// 从不同的工作目录运行，像宿主一样逐次发送请求并等待响应。
const child=spawn(process.execPath,[fileURLToPath(entry)],{
  cwd:new URL('.',import.meta.url),windowsHide:true,timeout:15000
});
const closed=once(child,'close');
let errors='';
child.stderr.setEncoding('utf8').on('data',chunk=>{errors+=chunk;});
const replies=createInterface({input:child.stdout,crlfDelay:Infinity})[Symbol.asyncIterator]();
let seq=0;
async function exchange(request,errorCode){
  child.stdin.write((typeof request==='string'?request:JSON.stringify(request))+'\r\n');
  const {done,value}=await replies.next();
  assert(!done,errors || 'MCP 服务提前退出');
  const response=JSON.parse(value);
  assert.equal(response.jsonrpc,'2.0');
  assert.equal(response.id,request.id??null);
  assert.equal(response.error?.code,errorCode,response.error?.message);
  return errorCode ? response.error : response.result;
}
const call=(method,params,errorCode)=>exchange({jsonrpc:'2.0',id:++seq,method,params},errorCode);

try{
  const protocolVersion='2025-06-18';
  const capabilities={extensions:{'io.modelcontextprotocol/ui':{mimeTypes:[mimeType]}}};
  const clientInfo={name:'train-qa',version:'1'};
  // Codex 26.1209 会先探测 2026 协议，再使用 initialize 握手。
  const _meta={
    'io.modelcontextprotocol/protocolVersion':'2026-07-28',
    'io.modelcontextprotocol/clientInfo':clientInfo,
    'io.modelcontextprotocol/clientCapabilities':capabilities
  };
  await call('server/discover',{_meta},-32601);
  const init=await exchange({jsonrpc:'2.0',id:0,method:'initialize',params:{protocolVersion,capabilities,clientInfo}});
  assert.equal(init.protocolVersion,protocolVersion);
  assert.equal(init.serverInfo.version,manifest.version);
  assert(init.capabilities.resources && init.capabilities.tools);
  child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  assert.deepEqual(await call('ping'),{});
  const {tools}=await call('tools/list');
  assert.equal(tools.length,1);
  const [tool]=tools;
  assert.equal(tool.name,'open_train');
  assert.equal(tool.title,'四季列车');
  assert.equal(tool.icons[0].src,'data:image/png;base64,'+icon);
  assert.deepEqual(tool._meta.ui,{resourceUri:uri,visibility:['model','app']});
  assert.deepEqual(tool._meta['openai/ui'].entrypoints,[{type:'global'},{type:'thread'}]);
  assert(tool.annotations.readOnlyHint && !tool.annotations.openWorldHint);
  const result=await call('tools/call',{name:tool.name,arguments:{}});
  assert(!result.isError && result.content[0].text.includes('四季列车'));
  assert.deepEqual(await call('tools/call',{name:tool.name}),result);
  const {resources}=await call('resources/list');
  assert.equal(resources.length,1);
  assert.equal(resources[0].uri,uri);
  assert.equal(resources[0].mimeType,mimeType);
  assert.deepEqual((await call('resources/templates/list')).resourceTemplates,[]);
  const {contents:[page]}=await call('resources/read',{uri});
  assert.equal(page.uri,uri);
  assert.equal(page.mimeType,mimeType);
  assert.deepEqual(page._meta,resources[0]._meta);
  assert.deepEqual(page._meta.ui.csp,{connectDomains:[],resourceDomains:[],frameDomains:[]});
  assert.deepEqual(page._meta['openai/ui'].availableDisplayModes,['inline','fullscreen']);
  assert.equal(page._meta['openai/ui'].preferredDisplayMode,'fullscreen');
  assert(page.text===panel && /<!doctype html>/i.test(panel) && panel.includes('四季列车'));
  assert(!/<iframe\b|<script\s+src=/i.test(page.text));

  await exchange('{',-32700);
  await exchange({jsonrpc:'2.0',id:null,method:'ping'},-32600);
  await call('unrelated',{},-32601);
  await call('tools/call',{name:'unknown'},-32602);
  await call('tools/call',{name:tool.name,arguments:[]},-32602);
  assert((await call('tools/call',{name:tool.name,arguments:{season:'winter'}})).isError);
  await call('resources/read',{uri:'ui://four-seasons-train/../LICENSE'},-32002);
  await call('resources/read',{uri:'file:///LICENSE'},-32002);
  await call('resources/read',{},-32602);

  const mismatch=await call('tools/list',{_meta},-32022);
  assert(mismatch.data.supported.includes(protocolVersion));
  assert.equal(mismatch.data.requested,'2026-07-28');
  const last=await exchange({jsonrpc:'2.0',id:'最后一项',method:'ping'});
  assert.deepEqual(last,{});
  child.stdin.end();
  assert.deepEqual(await closed,[0,null]);
  assert.equal(errors,'');
  console.log('PASS 四季列车 MCP · 侧栏和会话入口、离线资源、工具调用、协议兼容、错误处理及退出');
}finally{
  if(child.exitCode===null) child.kill();
}
