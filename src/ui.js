(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const ride=window.express;
  const icons={
    whistle:'<path d="M2 10h3l9-5v13l-9-5H2zm3 3 1.5 6h3l-1-4M14 4v15m3-11q3 3.5 0 7m3-10q5 6.5 0 13"/>',
    cycle:'<path d="m14 2 4 4-4 4M18 6H7a5 5 0 0 0-5 5v1m8 10-4-4 4-4m-4 4h11a5 5 0 0 0 5-5v-1"/>',
    one:'<path d="m14 2 4 4-4 4M18 6H7a5 5 0 0 0-5 5v1m8 10-4-4 4-4m-4 4h11a5 5 0 0 0 5-5v-1M10.5 11.5 12 10v4"/>',
    note:'<path d="M8.5 17V5.5L20 3v11.5M8.5 9 20 6.5"/><ellipse cx="5.5" cy="17.5" rx="3" ry="2.6"/><ellipse cx="17" cy="15" rx="3" ry="2.6"/>',
    previous:'<path d="M5 5v14" stroke-width="2.4"/><path d="M18 5 8 12l10 7z" fill="currentColor"/>',
    next:'<path d="M19 5v14" stroke-width="2.4"/><path d="m6 5 10 7-10 7z" fill="currentColor"/>',
    sound:'<path d="M11 4 6 9H2.5v6H6l5 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    mute:'<path d="M11 4 6 9H2.5v6H6l5 5zM16 10l5 5m0-5-5 5"/>',
    camera:'<path d="M3 7h4l2-3h6l2 3h4q1 0 1 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 1-2z"/><circle cx="12" cy="13" r="4.1"/>',
    hide:'<path d="M2 12Q6 5 12 5t10 7q-4 7-10 7T2 12Z"/><circle cx="12" cy="12" r="3.3"/>',
    full:'<path d="M3.5 9V3.5H9m6 0h5.5V9M3.5 15v5.5H9m6 0h5.5V15"/>',
    shrink:'<path d="M9 3.5V9H3.5M15 3.5V9h5.5M9 20.5V15H3.5M15 20.5V15h5.5"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',
    tune:'<path d="M3 5h3m4 0h11M3 12h11m4 0h3M3 19h5m4 0h9"/><circle cx="8" cy="5" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="19" r="2"/>',
    pause:'<path d="M8.5 5v14m7-14v14" stroke-width="4"/>',
    play:'<path d="M6 4.3v15.4L19 12z" fill="currentColor"/>',
    reset:'<path d="M3.5 5v5h5m-5 0A8.5 8.5 0 1 1 5 17"/>'
  };
  const svg=name=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
  const repeat=(n,path)=>Array.from({length:n},(_,i)=>
    '<path transform="rotate('+360*i/n+' 12 12)" d="'+path+'"/>').join('');
  icons.spring=repeat(5,'M12 12C7 8 7 2 11 2l1 1.5L13 2C17 2 17 8 12 12Z')+
    '<circle cx="12" cy="12" r="2.1" fill="currentColor"/>';
  icons.summer='<circle cx="12" cy="12" r="5"/>'+repeat(8,'M12 2v2.2');
  icons.autumn='<path d="M12 22v-5l-5 1 .7-2L2 11l2.4-.6L4 7l4 2 1-1.4L8 4l2.4 1L12 1.6 13.6 5 16 4l-1 3.6L16 9l4-2-.4 3.4 2.4.6-5.7 5 .7 2-5-1m0 0v-7"/>';
  icons.winter=repeat(6,'M12 12V2m-3 2 3 2.5L15 4');
  const seasonNav=$('seasons');
  for(const {season} of Object.values(ride.seasons)){
    const button=document.createElement('button');
    button.dataset.season=season;
    button.innerHTML=svg(season)+'<span></span>';
    button.onclick=()=>ride.select(season);
    seasonNav.insertBefore(button,$('cycle'));
  }
  function markSeason(){
    const active=ride.destination;
    document.documentElement.dataset.season=active;
    seasonNav.setAttribute('aria-label',t('切换季节','Seasons'));
    for(const button of seasonNav.querySelectorAll('[data-season]')){
      const {season,cn, en:english}=ride.seasons[button.dataset.season];
      button.querySelector('span').textContent=t(cn,english);
      tooltip(button,t(cn,english));
      button.setAttribute('aria-pressed',active===season);
    }
  }
  window.addEventListener('seasonchange',markSeason);
  const ranges=[
    ['speed','行进速度','Train speed',0,3,.01],
    ['zoom','视角缩放','Zoom',.5,1.45,.01],
    ['height','垂直位置','Vertical position',-.18,.13,.01],
    ['clouds','云层起伏','Cloud height',.1,1.55,.01],
    ['detail','噪声细节','Cloud detail',0,8,.1],
    ['wind','风速','Wind speed',0,2,.01]
  ];
  const compact=matchMedia('(max-width: 760px), (max-height: 520px), (orientation: portrait)');
  let en=false, timer=0;
  const t=(cn,eng)=>en?eng:cn;
  function tooltip(el,label){
    el.title=label;
    el.setAttribute('aria-label',label);
  }
  function tool(key,name,cn,eng,visible=false){
    const btn=$(key);
    tooltip(btn,t(cn,eng));
    btn.innerHTML=svg(name)+(visible?t(cn,eng):'');
  }
  function notify(msg){
    clearTimeout(timer);
    $('toast').textContent=msg;
    $('toast').classList.add('show');
    timer=setTimeout(()=>$('toast').classList.remove('show'),2100);
  }
  const settings=$('settings');
  const musicPanel=$('musicPanel');
  function panel(open){
    if(open) music(false);
    settings.toggleAttribute('inert',!open);
    $('open').setAttribute('aria-expanded',open);
    if(open) updateScroll();
  }
  function music(open){
    if(open) panel(false);
    musicPanel.toggleAttribute('inert',!open);
    $('musicToggle').setAttribute('aria-expanded',open);
  }
  $('musicToggle').onclick=()=>music(musicPanel.hasAttribute('inert'));
  $('closeMusic').onclick=()=>music(false);
  function immersive(on){
    if(on){panel(false);music(false);}
    $('ui').toggleAttribute('inert',on);
    clearTimeout(timer);
    $('toast').classList.remove('show');
  }
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)ride.pause(true);
  const player=window.createMusicPlayer({$,t,tool,tooltip,notify,ride});
  function syncSound(){
    TrainAudio.update({speed:ride.params.speed,wind:ride.params.wind,paused:ride.paused});
    player.sync();
  }
  let lastLoop='smooth';
  function journeyControls(){
    const {manual,loop,stay}=ride.journey;
    const running=loop!=='off';
    if(running) lastLoop=loop;
    $('manualLabel').textContent=t('手动换季','Manual');
    $('loopLabel').textContent=t('四季循环','Loop');
    $('stayLabel').textContent=t('每季停留','Stay');
    const modes={off:t('关','Off'),smooth:t('无感','Blend'),gate:t('破壁','Portal')};
    for(const [id,mode] of Object.entries({manual,loop})){
      for(const btn of $(id).children){
        btn.textContent=modes[btn.dataset.mode];
        btn.setAttribute('aria-pressed',btn.dataset.mode===mode);
      }
    }
    $('stayRow').hidden=!running;
    for(const option of $('stay').options){
      const secs=Number(option.value);
      option.textContent=secs<60 ? secs+t(' 秒',' sec') : (secs/60)+t(' 分钟',' min');
    }
    $('stay').value=stay;
    $('cycle').setAttribute('aria-pressed',running);
    updateScroll();
    if(running) tool('cycle','cycle','停止四季循环','Stop season loop');
    else tool('cycle','cycle','开启四季循环','Loop seasons');
  }
  function configure(options){
    ride.configure(options);
    journeyControls();
  }
  $('cycle').onclick=()=>configure({loop:ride.journey.loop==='off'?lastLoop:'off'});
  for(const id of ['manual','loop']){
    for(const button of $(id).children){
      button.onclick=()=>configure({[id]:button.dataset.mode});
    }
  }
  $('stay').onchange=e=>configure({stay:Number(e.target.value)});
  function paintRange(key){
    const input=$(key);
    const value=ride.params[key];
    input.value=value;
    input.style.setProperty('--v',(100*(value-input.min)/(input.max-input.min))+'%');
    $(key+'Num').textContent=value.toFixed(2);
  }
  ranges.forEach(([key,cn,eng,min,max,step])=>{
    const row=document.createElement('div');
    row.className='control';
    row.innerHTML=`<label for="${key}"><span id="${key}Label">${cn}</span>
      <output id="${key}Num" for="${key}"></output></label>
      <input type="range" id="${key}" min="${min}" max="${max}" step="${step}" aria-labelledby="${key}Label">`;
    $('ranges').appendChild(row);
    paintRange(key);
    $(key).oninput=e=>{
      ride.params[key]=e.target.valueAsNumber;
      paintRange(key);
      ride.update();
      if(key==='speed'||key==='wind') syncSound();
    };
    $(key).ondblclick=()=>{
      ride.params[key]=ride.defaults[key];
      paintRange(key);ride.update();syncSound();
    };
  });
  const updateScroll=trainDisplay.mobile ? installTouchScroll() : ()=>{};
  function installTouchScroll(){
    const list=$('ranges'), bar=$('rangeScroll'), thumb=bar.firstElementChild;
    let max=0, travel=0, length=0, pointer=null, grab=0;
    function sync(){
      if(!max) return;
      const ratio=Math.max(0,Math.min(1,list.scrollTop/max));
      thumb.style.transform='translateY('+(ratio*travel)+'px)';
      bar.setAttribute('aria-valuenow',Math.round(ratio*100));
    }
    function measure(){
      max=Math.max(0,list.scrollHeight-list.clientHeight);
      bar.hidden=!max;
      list.classList.toggle('touch-scroll',!!max);
      if(!max) return;
      const height=Math.max(1,list.clientHeight-14);
      length=Math.min(height*.85,Math.max(44,height*list.clientHeight/list.scrollHeight));
      travel=height-length;
      bar.style.top=(list.offsetTop+7)+'px';
      bar.style.height=height+'px';
      thumb.style.height=length+'px';
      sync();
    }
    function axis(e){
      const r=bar.getBoundingClientRect();
      // With the CSS quarter-turn, moving down the panel moves left on screen.
      const pos=document.documentElement.hasAttribute('data-turned')
        ? (r.right-e.clientX)/r.width : (e.clientY-r.top)/r.height;
      return pos*(travel+length);
    }
    function move(e){
      if(e.pointerId!==pointer || !max) return;
      list.scrollTop=(axis(e)-grab)*max/travel;
      sync();
    }
    // A native fling on the grip can swallow the next tap on a nearby button.
    bar.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
    bar.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0 || !max) return;
      e.preventDefault();
      pointer=e.pointerId;
      bar.setPointerCapture(pointer);
      const offset=axis(e)-list.scrollTop/max*travel;
      grab=offset>=0 && offset<=length ? offset : length/2;
      move(e);
    };
    bar.onpointermove=move;
    bar.onpointerup=bar.onpointercancel=bar.onlostpointercapture=e=>{
      if(e.pointerId===pointer) pointer=null;
    };
    bar.onkeydown=e=>{
      const step={ArrowUp:-48,ArrowDown:48,PageUp:-list.clientHeight,PageDown:list.clientHeight,
        Home:-max,End:max}[e.key];
      if(step===undefined) return;
      e.preventDefault();
      list.scrollTop+=step;
    };
    list.addEventListener('scroll',sync,{passive:true});
    window.addEventListener('resize',measure);
    if(window.ResizeObserver){
      const observer=new ResizeObserver(measure);
      for(const el of [list,$('journey'),list.querySelector('.control')]) observer.observe(el);
    }
    return measure;
  }
  function soundIcon(){
    const muted=!TrainAudio.enabled;
    tool('sound',muted?'mute':'sound','环境声','Ambience',true);
    tooltip($('sound'),muted?t('开启环境声','Play ambience'):t('关闭环境声','Mute ambience'));
    $('sound').setAttribute('aria-pressed',!muted);
  }
  function playIcon(){
    $('cab').disabled=$('whistle').disabled=ride.paused;
    if(ride.paused) tool('play','play','继续','Play',true);
    else tool('play','pause','暂停','Pause',true);
  }
  function fullIcon(){
    if(trainDisplay.immersed || document.fullscreenElement || document.webkitFullscreenElement) tool('full','shrink','退出全屏','Exit full screen');
    else tool('full','full','全屏','Full screen');
  }
  function labels(){
    document.documentElement.lang=en?'en':'zh-CN';
    $('heading').textContent=t('场景参数','Scene');
    $('lang').textContent=t('EN','中');
    tooltip($('lang'),t('English','中文'));
    $('tools').setAttribute('aria-label',t('画面工具','Scene tools'));
    tool('whistle','whistle','鸣笛','Whistle',true);
    const hornLabel=t('按住鸣笛（W）','Hold to whistle (W)');
    tooltip($('whistle'),hornLabel);
    $('cab').setAttribute('aria-label',hornLabel);
    tool('camera','camera','保存风景','Save picture');
    tool('hide','hide','隐藏界面','Hide controls');
    tool('reset','reset','重置','Reset',true);
    tool('close','close','收起面板','Close panel');
    tool('open','tune','场景参数','Open settings');
    $('dismiss').textContent=t('关闭','Close');
    ranges.forEach(([key,cn,eng])=>$(key+'Label').textContent=t(cn,eng));
    markSeason();journeyControls();playIcon();soundIcon();fullIcon();player.labels();
  }
  function pause(){
    releaseHorn();
    ride.pause(!ride.paused);
    playIcon();syncSound();
  }
  $('lang').onclick=()=>{en=!en;labels();};
  $('open').onclick=()=>panel(true);
  $('close').onclick=()=>panel(false);
  $('hide').onclick=()=>immersive(true);
  $('landscape').addEventListener('click',e=>{
    if(e.target.tagName!=='CANVAS') return;
    if($('ui').hasAttribute('inert')) immersive(false);
    else if(!musicPanel.hasAttribute('inert')) music(false);
    else if(compact.matches && !settings.hasAttribute('inert')) panel(false);
    else immersive(true);
  });
  $('reset').onclick=()=>{
    releaseHorn();
    ride.reset();
    lastLoop='smooth';
    journeyControls();
    ranges.forEach(([key])=>paintRange(key));
    syncSound();$('ranges').scrollTop=0;
  };
  // One press owns the valve until release, even if the pointer slides off.
  let horn=null;
  function pressHorn(owner){
    if(horn || ride.paused || document.hidden || $('photo').open) return;
    const stop=TrainAudio.whistle();
    if(!stop) notify(t('当前浏览器无法播放声音','Audio is unavailable'));
    horn={owner,stop};
    $('whistle').classList.add('blowing');
    ride.steam(true);
  }
  function releaseHorn(owner){
    if(!horn || (owner!==undefined && owner!==horn.owner)) return;
    horn.stop?.();
    horn=null;
    $('whistle').classList.remove('blowing');
    ride.steam(false);
  }
  for(const button of [$('whistle'),$('cab')]){
    button.addEventListener('pointerdown',e=>{
      if(e.button!==0 || !e.isPrimary || horn) return;
      if(button===$('cab')) e.preventDefault();
      button.setPointerCapture(e.pointerId);
      pressHorn(e.pointerId);
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture']){
      button.addEventListener(event,e=>releaseHorn(e.pointerId));
    }
    button.oncontextmenu=e=>e.preventDefault();
    button.onclick=e=>{
      if(!e.detail && !horn){pressHorn('click');releaseHorn('click');}
    };
  }
  window.addEventListener('blur',()=>releaseHorn());
  document.addEventListener('visibilitychange',()=>{if(document.hidden) releaseHorn();});
  document.addEventListener('keyup',e=>releaseHorn(e.code));
  $('play').onclick=pause;
  $('sound').onclick=()=>{
    if(TrainAudio.enabled) TrainAudio.disable();
    else if(!TrainAudio.enable()) notify(t('当前浏览器无法播放声音','Audio is unavailable'));
    else if(ride.paused) notify(t('继续行驶后播放声音','Audio will resume with the train'));
    soundIcon();
  };
  $('full').onclick=async()=>{
    const d=document, root=d.documentElement;
    try {
      if(d.fullscreenElement||d.webkitFullscreenElement) await (d.exitFullscreen||d.webkitExitFullscreen).call(d);
      else if(trainDisplay.native) await trainDisplay.request(!trainDisplay.immersed);
      else {
        await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
        if(trainDisplay.mobile && screen.orientation?.lock){
          try { await screen.orientation.lock('landscape'); } catch { /* Rotated stage stays active. */ }
        }
      }
    } catch {
      immersive(true);
      notify(t('此处不支持全屏','Fullscreen unavailable.'));
    }
  };
  document.addEventListener('fullscreenchange',fullIcon);
  document.addEventListener('webkitfullscreenchange',fullIcon);
  window.addEventListener('traincontainerchange',fullIcon);
  $('dismiss').onclick=()=>$('photo').close();
  $('camera').onclick=()=>{
    const shot=ride.capture();
    const label=ride.seasons[ride.destination];
    shot.toBlob(blob=>{
      if(!blob) {notify(t('未能保存画面','Could not save this frame'));return;}
      const url=URL.createObjectURL(blob);
      if(matchMedia('(pointer:coarse)').matches || self!==top){
        const dialog=$('photo');
        dialog.querySelector('img').src=url;
        dialog.querySelector('p').textContent=t('长按或右键保存图片','Hold or right-click to save');
        dialog.onclose=()=>URL.revokeObjectURL(url);
        dialog.showModal();
      }else{
        const a=document.createElement('a');
        a.href=url;
        a.download=t('四季列车-'+label.cn,'Four-Seasons-Train-'+label.en)+'.png';
        a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
        notify(t('已生成无界面截图','Picture captured'));
      }
    },'image/png');
  };
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||$('photo').open||e.target.tagName==='SELECT') return;
    if(e.code==='KeyW' || ((e.target===$('whistle') || e.target===$('cab')) &&
      (e.code==='Space' || e.code==='Enter'))){
      e.preventDefault();
      if(!e.repeat) pressHorn(e.code);
      return;
    }
    if(e.repeat) return;
    if(e.key==='Escape'){
      if($('ui').hasAttribute('inert')) immersive(false);
      else if(!musicPanel.hasAttribute('inert')) music(false);
      else panel(false);
    }
    if(e.code==='KeyH') immersive(!$('ui').hasAttribute('inert'));
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){
      e.preventDefault();pause();
    }
  });
  document.querySelector('.tuneIcon').innerHTML=svg('tune');
  compact.addEventListener('change',()=>{if(compact.matches) panel(false);});
  syncSound();
  TrainAudio.enable();
  labels();
})();
