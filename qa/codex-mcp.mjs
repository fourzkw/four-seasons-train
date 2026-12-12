// node build.mjs --codex && node qa/codex-mcp.mjs
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,mkdtempSync,readFileSync,rmdirSync,unlinkSync,utimesSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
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
const mimeType='text/html;profile=mcp-app';

// 将后台组件和用户设置目录隔离到空的临时目录，测试不启动真实画面。
const review=fileURLToPath(new URL('./review/',import.meta.url));
mkdirSync(review,{recursive:true});
const profile=mkdtempSync(review+'train-mcp-');
const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>
  /^(path|comspec|systemroot|windir|pathext|systemdrive|lang)$/i.test(key)));
Object.assign(env,{LOCALAPPDATA:profile,APPDATA:profile,HOME:profile,USERPROFILE:profile,TEMP:profile,TMP:profile});
const child=spawn(process.execPath,[fileURLToPath(entry)],{
  cwd:profile,env,windowsHide:true,timeout:15000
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
  const byName=Object.fromEntries(tools.map(t=>[t.name,t]));
  assert.equal(tools.length,4);
  const get=byName.get_train_background,set=byName.set_train_background;
  assert(get.annotations.readOnlyHint && !set.annotations.readOnlyHint);
  assert(!set.annotations.destructiveHint && !set.annotations.openWorldHint);
  for(const tool of [get,set]){
    assert.deepEqual(tool._meta.ui,{visibility:['model','app']});
    assert(!tool._meta['openai/ui']);
  }
  assert.equal(set.inputSchema.minProperties,1);
  assert.equal(set.inputSchema.additionalProperties,false);
  const fps=set.inputSchema.properties.fps;
  assert.deepEqual([fps.type,fps.minimum,fps.maximum],['integer',8,60]);
  assert.deepEqual(Object.keys(set.inputSchema.properties).sort(),
    'enabled paused protect season manual loop stay fps speed clouds zoom height detail wind strength'.split(' ').sort());
  const invoke=(name,args)=>call('tools/call',{name,arguments:args});
  const result=await invoke(get.name,{});
  assert(!result.isError && result.content[0].text.includes('四季列车'));
  const state=result.structuredContent;
  assert.equal(state.available,false);
  assert.equal(state.ready,false);
  assert.equal(state.attached,false);
  assert.equal(state.settings.fps,60);
  assert.equal(state.effectiveFps,null);
  assert.equal(state.drawFps,null);
  assert.equal(typeof state.enabled,'boolean');
  assert(state.settings && state.status && result.content[0].text.includes(state.status));
  const {resources}=await call('resources/list');
  assert.equal(resources.length,2);
  assert.deepEqual((await call('resources/templates/list')).resourceTemplates,[]);
  for(const [name,type,visibility] of [
    ['train_home','global',['app']],['open_train','thread',['model','app']]
  ]){
    const tool=byName[name];
    const uri='ui://four-seasons-train/'+type+'-v132.html';
    assert.equal(tool.title,'四季列车');
    assert.equal(tool.icons[0].src,'data:image/png;base64,'+icon);
    assert.deepEqual(tool._meta.ui,{resourceUri:uri,visibility});
    assert.deepEqual(tool._meta['openai/ui'].entrypoints,[{type}]);
    assert.equal(tool._meta['openai/ui'].preferredModelDisplayMode,'fullscreen');
    assert(tool.annotations.readOnlyHint && !tool.annotations.openWorldHint);
    assert.deepEqual((await invoke(name,{})).structuredContent,state);
    assert.deepEqual((await invoke(name)).structuredContent,state);
    const resource=resources.find(r=>r.uri===uri);
    assert.equal(resource.mimeType,mimeType);
    const {contents:[page]}=await call('resources/read',{uri});
    assert.equal(page.uri,uri);
    assert.equal(page.mimeType,mimeType);
    assert.deepEqual(page._meta,resource._meta);
    assert.deepEqual(page._meta.ui.csp,{connectDomains:[],resourceDomains:[],frameDomains:[]});
    assert.deepEqual(page._meta['openai/ui'].availableDisplayModes,['inline','fullscreen']);
    assert.equal(page._meta['openai/ui'].preferredDisplayMode,'fullscreen');
    assert(page.text===panel && /<!doctype html>/i.test(panel) && panel.includes('四季列车'));
    assert(!/<iframe\b|<canvas\b|<script\s+src=/i.test(page.text));
  }

  await exchange('{',-32700);
  await exchange({jsonrpc:'2.0',id:null,method:'ping'},-32600);
  await call('unrelated',{},-32601);
  await call('tools/call',{name:'unknown'},-32602);
  await call('tools/call',{name:set.name,arguments:[]},-32602);
  for(const name of ['open_train','train_home',get.name]){
    assert((await invoke(name,{season:'winter'})).isError);
  }
  for(const patch of [undefined,{}, {speed:-1}, {paused:1}, {zoom:.49}, {season:'rain'},
      {fps:7}, {fps:9.5}, {fps:61}, {effectiveFps:30}, {drawFps:60}, {patch:{wind:1}}, {path:'here'}]){
    const rejected=await invoke(set.name,patch);
    assert(rejected.isError && !rejected.content[0].text.includes(state.status),JSON.stringify(patch));
  }
  const absent=await invoke(set.name,{season:'spring'});
  assert(absent.isError && absent.content[0].text.includes(state.status));
  assert.deepEqual((await invoke(get.name,{})).structuredContent,state);
  await call('resources/read',{uri:'ui://four-seasons-train/../LICENSE'},-32002);
  await call('resources/read',{uri:'file:///LICENSE'},-32002);
  await call('resources/read',{},-32602);

  if(process.platform==='win32'){
    // Only edit preferences while disabled. Never launch the isolated stub.
    const home=join(profile,'FourSeasonsTrain'),app=join(home,'app'),overlay=join(home,'overlay');
    const exe=join(app,'FourSeasonsTrain.exe'),receipt=join(app,'overlay.json');
    const settings=join(overlay,'settings.json'),status=join(overlay,'status.json');
    mkdirSync(app,{recursive:true});
    mkdirSync(overlay);
    try{
      writeFileSync(exe,'test');
      writeFileSync(receipt,JSON.stringify({protocol:1,sha256:createHash('sha256').update('test').digest('hex')}));
      writeFileSync(settings,JSON.stringify({enabled:false,fps:24,season:'spring'}));
      assert.equal((await invoke(set.name,{speed:.8})).structuredContent.settings.fps,24);
      for(const fps of [8,15,18,20,30,40,60]){
        const saved=(await invoke(set.name,{fps})).structuredContent;
        assert.equal(saved.settings.fps,fps);
        assert.equal(saved.settings.season,'spring');
        assert.equal(saved.enabled,false);
        assert.equal(saved.drawFps,null);
      }
      const prefs={enabled:true,revision:'test',fps:60};
      writeFileSync(settings,JSON.stringify(prefs));
      const sample=async (patch,stale=false)=>{
        writeFileSync(status,JSON.stringify({pid:process.pid,ready:true,revision:'test',attached:true,
          aligned:true,inputTransparent:true,aboveHost:true,drawn:true,...patch}));
        if(stale) utimesSync(status,1,1);
        return (await invoke(get.name,{})).structuredContent;
      };
      const noSample=result=>{
        assert.equal(result.drawFps,null);
        assert.equal(result.effectiveFps,null);
      };
      const legacy=await sample({settings:{fps:40}});
      assert.equal(legacy.attached,true);
      assert(legacy.status.includes('40 FPS'));
      noSample(legacy);
      const reading={drawFps:59.9,effectiveFps:60};
      const foreground=await sample(reading);
      assert.equal(foreground.drawFps,59.9);
      assert.equal(foreground.effectiveFps,60);
      const background=await sample({drawFps:30.1,effectiveFps:30});
      assert.equal(background.settings.fps,60);
      assert.equal(background.effectiveFps,30);
      assert.equal(background.drawFps,30.1);
      assert.equal((await sample({effectiveFps:30})).drawFps,null);
      assert.equal((await sample({effectiveFps:60,drawFps:0})).drawFps,null);
      assert.equal((await sample({effectiveFps:60,drawFps:999})).drawFps,null);
      noSample(await sample({effectiveFps:'60',drawFps:'30'}));
      noSample(await sample({effectiveFps:61,drawFps:-1}));
      noSample(await sample({...reading,reducedMotion:true}));
      for(const result of [await sample({...reading,aboveHost:false}),await sample({...reading,drawn:false}),
          await sample({...reading,revision:'old'}),await sample(reading,true)]){
        assert.equal(result.attached,false);
        assert(!result.status.includes('正在运行'));
        noSample(result);
      }
      writeFileSync(settings,JSON.stringify({...prefs,paused:true}));
      noSample(await sample(reading));
    }finally{
      for(const p of [settings,status,exe,receipt]){try{unlinkSync(p);}catch(e){if(e.code!=='ENOENT') throw e;}}
      for(const p of [overlay,app,home]) rmdirSync(p);
    }
  }
  const mismatch=await call('tools/list',{_meta},-32022);
  assert(mismatch.data.supported.includes(protocolVersion));
  assert.equal(mismatch.data.requested,'2026-07-28');
  const last=await exchange({jsonrpc:'2.0',id:'最后一项',method:'ping'});
  assert.deepEqual(last,{});
  child.stdin.end();
  assert.deepEqual(await closed,[0,null]);
  assert.equal(errors,'');
  console.log('PASS 四季列车 MCP · 侧栏和会话入口、控制面板、未安装状态、参数拒绝、协议兼容及退出');
}finally{
  if(child.exitCode===null) child.kill();
  await closed;
  // 只清理由测试自己创建的空目录。
  try{rmdirSync(profile);}catch(error){if(error.code!=='ENOTEMPTY') throw error;}
}
