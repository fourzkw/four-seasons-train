// The host owns the background. This view sends settings and displays its reported state.
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const defaults={
    paused:false,protect:true,season:'autumn',manual:'smooth',loop:'smooth',stay:60,
    fps:60,strength:26,speed:1,clouds:1,zoom:.75,height:0,wind:1,detail:7
  };
  const ranges=[
    ['strength','画面浓度',5,48,1,'%'],['speed','列车速度',0,3,.05,'×'],['clouds','云层起伏',.1,1.55,.05,''],
    ['zoom','视角缩放',.5,1.45,.05,'×'],['height','垂直位置',-.18,.13,.01,''],
    ['wind','风速',0,2,.05,''],['detail','云层细节',0,8,.1,'']
  ];
  const seasons=[...document.querySelectorAll('[data-season]')];
  const state={...defaults,enabled:false};
  let confirmed=null,busy=false,connected=false,closed=false,failed=false,inView=true;
  let pending={},version=0,debounce,poll,attempts=0;
  const dirty=()=>Object.keys(pending).length>0;
  const editable=()=>connected && !closed && !failed && confirmed?.available===true;
  const visible=()=>inView && !document.hidden;
  const dragging=()=>document.querySelector('input[type=range]:active');
  function status(text,mode=''){
    if($('status').textContent!==text) $('status').textContent=text;
    $('status').dataset.state=mode;
    // Keep rapidly changing measurements outside the live status announcement.
    const rates=$('rates');
    const {drawFps,effectiveFps}=confirmed || {};
    const parts=[];
    if(mode==='on' && !state.paused){
      if(Number.isFinite(drawFps)) parts.push('绘制 '+drawFps.toFixed(1)+' FPS');
      if(Number.isFinite(effectiveFps)){
        const label=effectiveFps<state.fps?'后台上限':'上限';
        parts.push(label+' '+effectiveFps+' FPS');
      }
    }
    const reading=parts.join(' · ');
    if(rates.textContent!==reading) rates.textContent=reading;
    rates.hidden=!reading;
  }
  function select(field){
    const el=$(field);
    const value=String(state[field]);
    // The background may have been configured with an intermediate duration or frame rate.
    if(field!=='manual' && ![...el.options].some(o=>o.value===value) && Number.isFinite(state[field])){
      el.add(new Option(value+(field==='fps'?' FPS':' 秒'),value));
    }
    el.value=value;
  }
  function render(){
    $('enabled').checked=state.enabled;
    $('enabled').disabled=$('settings').disabled=!editable();
    $('protect').checked=state.protect;
    $('pause').disabled=!state.enabled;
    $('pause').querySelector('span').textContent=state.paused?'继续行驶':'暂停行驶';
    $('pause').querySelector('path').setAttribute('d',state.paused?'M6 4l13 8-13 8z':'M8 5v14m8-14v14');
    for(const b of seasons){
      const active=state.season===b.dataset.season;
      b.setAttribute('aria-pressed',String(active));
      if(active) document.documentElement.style.setProperty('--accent',getComputedStyle(b).getPropertyValue('--tone'));
    }
    for(const b of $('loop').children) b.setAttribute('aria-pressed',String(state.loop===b.value));
    for(const field of ['manual','stay','fps']) select(field);
    $('stay').disabled=state.loop==='off';
    for(const [field,,lo,hi,step,unit] of ranges){
      const input=$(field);
      if(input.valueAsNumber!==state[field] && !input.matches(':active')) input.value=state[field];
      input.style.setProperty('--val',(input.valueAsNumber-lo)/(hi-lo)*100+'%');
      $(field+'Out').value=input.valueAsNumber.toFixed(step===1?0:step===.1?1:2)+unit;
    }
  }
  function commit(snapshot){
    if(typeof snapshot?.available!=='boolean' ||
       (snapshot.available && (!snapshot.settings || typeof snapshot.enabled!=='boolean'))){
      throw new Error('未收到完整的背景状态');
    }
    confirmed=snapshot;
    failed=false;
    Object.assign(state,defaults,snapshot.settings,{enabled:!!snapshot.enabled},pending);
    $('retry').hidden=snapshot.available;
    render();
    const loading=snapshot.available && snapshot.enabled && !snapshot.ready;
    if(!loading) attempts=0;
    if(dirty()){
      status('正在应用设置…','waiting');
    }else if(!snapshot.available){
      status(snapshot.status || '当前设备无法显示聊天窗口背景','error');
    }else if(!snapshot.enabled){
      status(snapshot.status || '背景已关闭');
    }else if(loading){
      status(snapshot.status || '正在准备背景…','waiting');
      if(++attempts>5) $('retry').hidden=false;
    }else{
      status(snapshot.status || (snapshot.attached?(state.paused?'已暂停':'正在行驶'):'等待聊天窗口'),
        snapshot.attached?'on':'waiting');
    }
  }
  function fail(error){
    failed=true;
    clearTimeout(debounce);
    clearTimeout(poll);
    pending={};
    Object.assign(state,defaults,confirmed?.settings,{enabled:!!confirmed?.enabled});
    status(error.message || '无法连接背景服务','error');
    $('retry').hidden=false;
    render();
  }

  // Schedule from the completed request. A slow host never accumulates extra reads.
  function schedule(){
    clearTimeout(poll);
    if(!editable() || !visible() || !confirmed.enabled) return;
    poll=setTimeout(refresh,attempts>5?6000:confirmed.ready?3000:1500);
  }
  function visibility(){
    clearTimeout(poll);
    if(visible() && !failed){attempts=0;refresh();}
  }
  function change(patch,delay=0){
    if(!editable()) return;
    const changes=Object.entries(patch).filter(([field,value])=>state[field]!==value);
    if(!changes.length) return;
    for(const [field,value] of changes) pending[field]=state[field]=value;
    version++;
    attempts=0;
    render();
    status('正在应用设置…','waiting');
    clearTimeout(poll);
    clearTimeout(debounce);
    debounce=setTimeout(()=>{debounce=null;flush();},delay);
  }
  // A queued edit wins over a read that began before the user moved a control.
  const flush=()=>sync(true);
  const refresh=()=>sync(false);
  async function sync(write){
    if(!connected || closed || busy || (write ? !dirty() || debounce : dirty())) return;
    if(!write && dragging()) return schedule();
    clearTimeout(poll);
    const before=version;
    const patch=pending;
    if(write) pending={};
    busy=true;
    try{
      const snapshot=await call(write?'set_train_background':'get_train_background',patch);
      if(!closed && (write || (before===version && !dragging()))) commit(snapshot);
    }catch(error){
      if(!closed && (write || before===version)) fail(error);
    }finally{
      busy=false;
      if(dirty()) flush();
      else schedule();
    }
  }

  for(const b of seasons) b.onclick=()=>change({season:b.dataset.season});
  for(const b of $('loop').children) b.onclick=()=>change({loop:b.value});
  for(const field of ['manual','stay','fps']){
    $(field).onchange=()=>change({[field]:field==='manual'?$(field).value:Number($(field).value)});
  }
  for(const field of ['enabled','protect']) $(field).onchange=()=>change({[field]:$(field).checked});
  $('pause').onclick=()=>change({paused:!state.paused});
  $('reset').onclick=()=>change(defaults);
  ranges.forEach(([field,label,min,max,step],index)=>{
    const row=document.createElement('label');
    row.className='range';
    row.innerHTML=label+'<input type="range" aria-label="'+label+'" id="'+field+'" min="'+min+'" max="'+max+
      '" step="'+step+'"><output id="'+field+'Out"></output>';
    $(index<3?'ranges':'extras').append(row);
    $(field).oninput=()=>change({[field]:$(field).valueAsNumber},140);
    $(field).onchange=()=>{
      change({[field]:$(field).valueAsNumber});
      clearTimeout(debounce);
      debounce=null;
      flush();
    };
  });
  render();
  if(window===parent){
    status('请在 Codex 桌面端的四季列车插件中调节聊天窗口背景。');
    $('launch').hidden=false;
    return;
  }

  // Standard MCP Apps bridge. Only accept replies and lifecycle events from our parent.
  const requests=new Map();
  let sequence=0,inline=false,lastHeight=0;
  const post=message=>parent.postMessage({jsonrpc:'2.0',...message},'*');
  function rpc(method,params){
    return new Promise((resolve,reject)=>{
      const id=++sequence;
      const timeout=setTimeout(()=>{
        requests.delete(id);
        reject(new Error('连接超时，请重新读取背景状态'));
      },12000);
      requests.set(id,{resolve,reject,timeout});
      post({id,method,params});
    });
  }
  async function call(name,args){
    const result=await rpc('tools/call',{name,arguments:args});
    if(result?.isError) throw new Error(result.content?.find(c=>c.type==='text')?.text || '无法更新背景');
    return result?.structuredContent;
  }
  function resize(){
    if(!inline || closed) return;
    const height=Math.min(900,Math.ceil(document.body.getBoundingClientRect().height));
    if(height===lastHeight) return;
    lastHeight=height;
    post({method:'ui/notifications/size-changed',params:{height}});
  }
  function adapt(context){
    if(context?.displayMode) inline=context.displayMode==='inline';
    if(['light','dark'].includes(context?.theme)) document.documentElement.dataset.theme=context.theme;
    for(const edge of ['top','bottom']){
      const value=context?.safeAreaInsets?.[edge];
      if(Number.isFinite(value)) document.documentElement.style.setProperty('--'+edge,Math.min(150,Math.max(0,value))+'px');
    }
    resize();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(document.body);
  // An embedded card can scroll out of the conversation without hiding its document.
  const viewport=new IntersectionObserver(([entry])=>{
    if(inView===entry.isIntersecting) return;
    inView=entry.isIntersecting;
    visibility();
  });
  viewport.observe(document.body);
  async function connect(){
    $('retry').hidden=true;
    status('正在连接聊天窗口…','waiting');
    try{
      const result=await rpc('ui/initialize',{
        protocolVersion:'2026-01-26',appCapabilities:{},appInfo:{name:'four-seasons-train',version:'1.3.2'}
      });
      if(closed) return;
      connected=true;
      post({method:'ui/notifications/initialized',params:{}});
      adapt(result?.hostContext);
      refresh();
    }catch(error){
      if(!closed) fail(error);
    }
  }
  addEventListener('message',event=>{
    const data=event.data;
    if(closed || event.source!==parent || data?.jsonrpc!=='2.0') return;
    if(!data.method && requests.has(data.id)){
      const request=requests.get(data.id);
      requests.delete(data.id);
      clearTimeout(request.timeout);
      if(data.error) request.reject(new Error(data.error.message || '无法连接背景服务'));
      else request.resolve(data.result);
    }else if(data.method==='ui/notifications/host-context-changed'){
      adapt(data.params);
    }else if(data.method==='ui/notifications/tool-result' && !version && !confirmed && connected){
      const initial=data.params?.structuredContent;
      if(initial){try{commit(initial);}catch{/* The explicit state read will supply the status. */}}
    }else if(data.method==='ui/resource-teardown' && data.id!=null){
      closed=true;
      clearTimeout(debounce);
      clearTimeout(poll);
      observer.disconnect();
      viewport.disconnect();
      document.removeEventListener('visibilitychange',visibility);
      for(const request of requests.values()){
        clearTimeout(request.timeout);
        request.reject(new Error('面板已关闭'));
      }
      requests.clear();
      post({id:data.id,result:{}});
    }
  });
  $('retry').onclick=()=>{
    attempts=0;
    if(!connected){connect();return;}
    $('retry').hidden=true;
    status('正在读取背景状态…','waiting');
    refresh();
  };
  document.addEventListener('visibilitychange',visibility);
  connect();
})();
