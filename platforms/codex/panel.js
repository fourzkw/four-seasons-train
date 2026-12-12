// All controls operate on this document's scene. No host window access is needed.
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const ride=window.express, backdrop=window.trainBackdrop;
  const colors={
    spring:['#ad4867','#fce5ed','#ffa7c1','#562f41'],
    summer:['#246b50','#e0f4e5','#9cdeb2','#233f34'],
    autumn:['#ab491e','#ffe9d2','#ffb581','#563727'],
    winter:['#3c6093','#e1edfb','#adceff','#283b5b']
  };
  const defaults={...ride.defaults,season:'autumn',loop:'smooth',manual:'smooth',stay:60,fps:24,paused:false};
  const state={...defaults};
  const ranges=[
    ['speed','列车速度',0,3,.05,'×'],['clouds','云层起伏',.1,1.55,.05,''],
    ['zoom','视角缩放',.5,1.45,.05,'×'],['height','垂直位置',-.18,.13,.01,''],
    ['wind','风速',0,2,.05,''],['detail','云层细节',0,8,.1,'']
  ];
  const dark=matchMedia('(prefers-color-scheme: dark)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const seasons=[...document.querySelectorAll('nav button')];
  const key='four-seasons-train.scene.v1';
  const modes={season:Object.keys(colors),loop:['off','smooth','gate'],manual:['smooth','gate'],
    stay:[15,30,60,180,300],fps:[12,18,24,30]};
  function restore(saved){
    if(!saved || typeof saved!=='object') return;
    for(const [field,options] of Object.entries(modes)){
      if(options.includes(saved[field])) state[field]=saved[field];
    }
    for(const [field,,min,max] of ranges){
      if(Number.isFinite(saved[field])) state[field]=Math.max(min,Math.min(max,saved[field]));
    }
  }
  // Some sandboxed hosts deliberately disable durable storage.
  try{restore(JSON.parse(localStorage.getItem(key)));}catch{}
  let timer;
  function save(){
    clearTimeout(timer);
    timer=setTimeout(()=>{
      try{localStorage.setItem(key,JSON.stringify(state));}catch{}
    },160);
  }
  function render(){
    const palette=colors[state.season],offset=dark.matches?2:0;
    document.documentElement.style.setProperty('--accent',palette[offset]);
    document.documentElement.style.setProperty('--tint',palette[offset+1]);
    for(const b of seasons) b.setAttribute('aria-pressed',String(state.season===b.dataset.season));
    for(const b of $('loop').children) b.setAttribute('aria-pressed',String(b.value===state.loop));
    for(const field of ['manual','stay','fps']) $(field).value=state[field];
    $('stay').disabled=state.loop==='off';
    const paused=ride.paused;
    $('pause').disabled=reduced.matches;
    $('pause').querySelector('span').textContent=reduced.matches?'静止':paused?'继续':'暂停';
    $('pause').title=reduced.matches?'系统已启用减少动态效果':paused?'继续行驶':'暂停行驶';
    $('pause').setAttribute('aria-label',$('pause').title);
    $('pause').querySelector('path').setAttribute('d',paused?'M6 4l13 8-13 8z':'M8 5v14m8-14v14');
    $('whistle').disabled=$('cab').disabled=paused;
    for(const [field,,lo,hi,step,unit] of ranges){
      $(field).value=state[field];
      $(field).style.setProperty('--val',(state[field]-lo)/(hi-lo)*100+'%');
      $(field+'Out').value=state[field].toFixed(step===.1?1:2)+unit;
    }
  }
  function apply(instant=false){
    ride.configure({manual:state.manual});
    backdrop.apply({...state,instant});
    render();
  }
  function change(field,value){
    state[field]=value;
    apply();
    save();
  }
  for(const b of seasons){
    const s=b.dataset.season;
    b.style.setProperty('--tone',colors[s][0]);
    b.style.setProperty('--bright',colors[s][2]);
    b.onclick=()=>change('season',s);
  }
  for(const b of $('loop').children) b.onclick=()=>change('loop',b.value);
  for(const f of ['manual','stay','fps']) $(f).onchange=()=>change(f,f==='manual'?$(f).value:Number($(f).value));
  ranges.forEach(([field,label,min,max,step],i)=>{
    const row=document.createElement('label');
    row.className='range';
    row.innerHTML=label+'<input type="range" aria-label="'+label+'" id="'+field+'" min="'+min+'" max="'+max+'" step="'+step+'"><output id="'+field+'Out"></output>';
    $(i<3?'ranges':'extras').append(row);
    $(field).oninput=()=>change(field,$(field).valueAsNumber);
  });
  addEventListener('seasonchange',()=>{state.season=ride.destination;render();});
  dark.addEventListener('change',render);
  reduced.addEventListener('change',render);
  $('reset').onclick=()=>{
    stop();
    Object.assign(state,defaults);
    ride.select(state.season,false,true);
    apply(true);
    save();
  };
  $('pause').onclick=()=>{
    stop();
    change('paused',!state.paused);
  };
  const more=document.querySelector('details');
  more.ontoggle=()=>{if(more.open) more.scrollIntoView({block:'nearest'});};
  function show(open){
    stop();
    document.body.classList.toggle('clean',!open);
    $('panel').hidden=!open;
    $('open').hidden=open;
    (open?$('close'):$('open')).focus({preventScroll:true});
  }
  $('close').onclick=()=>show(false);
  $('open').onclick=()=>show(true);

  let horn=null;
  function play(owner){
    if(horn || ride.paused) return;
    horn={owner,release:TrainAudio.whistle()};
    ride.steam(true);
    $('whistle').classList.add('active');
  }
  function stop(owner){
    if(!horn || (owner!==undefined && owner!==horn.owner)) return;
    horn.release?.();
    horn=null;
    ride.steam(false);
    $('whistle').classList.remove('active');
  }
  for(const button of [$('cab'),$('whistle')]){
    button.onpointerdown=e=>{
      if(e.button!==0 || horn) return;
      button.setPointerCapture(e.pointerId);
      play(e.pointerId);
    };
    button.onlostpointercapture=button.onpointercancel=button.onpointerup=e=>stop(e.pointerId);
    button.onclick=e=>{if(e.detail===0 && !horn){play('tap');setTimeout(()=>stop('tap'),330);}};
  }
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='SELECT') return;
    if(e.code==='KeyH'&&!e.repeat) show($('panel').hidden);
    if(e.code==='KeyW'&&!e.repeat) play('W');
  });
  addEventListener('keyup',e=>{if(e.code==='KeyW') stop('W');});
  addEventListener('blur',()=>stop());
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();render();});
  apply(true);

  // MCP Apps handshake. Only size, lifecycle and safe insets are used.
  if(parent===window) return;
  const requestId='four-seasons-init';
  const post=message=>parent.postMessage({jsonrpc:'2.0',...message},'*');
  function adapt(context){
    const insets=context?.safeAreaInsets;
    for(const edge of ['top','bottom']){
      const v=insets?.[edge];
      if(Number.isFinite(v)) document.documentElement.style.setProperty('--'+edge,Math.min(120,Math.max(0,v))+'px');
    }
  }
  let ready=false;
  addEventListener('message',event=>{
    const data=event.data;
    if(event.source!==parent || data?.jsonrpc!=='2.0') return;
    if(!ready && data.id===requestId && data.result){
      ready=true;
      post({method:'ui/notifications/initialized',params:{}});
      const context=data.result.hostContext;
      adapt(context);
      if(context?.displayMode==='inline'){
        post({method:'ui/notifications/size-changed',params:{height:620}});
      }
    }else if(data.method==='ui/notifications/host-context-changed'){
      adapt(data.params);
    }else if(data.method==='ui/resource-teardown' && data.id!=null){
      stop();
      backdrop.suspend(true);
      post({id:data.id,result:{}});
    }
  });
  post({id:requestId,method:'ui/initialize',params:{
    protocolVersion:'2026-01-26',appCapabilities:{},appInfo:{name:'four-seasons-train',version:'1.2.0'}
  }});
})();
