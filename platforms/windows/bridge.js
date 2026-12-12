// These pages run in the manager's own WebView2. They never access the host UI.
(() => {
  const host=window.chrome?.webview;
  const panel=!!document.getElementById('settings');
  let initialized=false,localChange=false;
  const budget=window.trainRenderBudget;
  let revision=null,configured=60,limit=60;
  let sampleStart=null,intervals=0;
  function resetSample(){
    sampleStart=null;
    intervals=0;
  }
  const send=(type,value)=>host?.postMessage({type,value});
  function receive(message){
    if(message.type==='suspend'){
      resetSample();
      trainBackdrop.suspend(message.value);
      return;
    }
    if(!panel && message.type==='frameLimit'){
      limit=message.value;
      const fps=Math.min(configured,limit);
      if(budget.fps!==fps){
        budget.fps=fps;
        resetSample();
        express.update();
      }
      return;
    }
    if(message.type==='status'){
      window.trainStatus?.(message.value);
      return;
    }
    if(message.type!=='settings') return;
    const options={...message.value};
    if(panel){
      options.fps=Math.min(15,options.fps);
      // Preview follows the same season clock as the full size layer.
      window.trainPanel?.(message.value);
      options.loop='off';
    }else{
      configured=options.fps;
      options.fps=Math.min(configured,limit);
    }
    options.instant=!initialized || message.instant;
    express.configure({manual:options.manual==='gate'?'gate':'smooth'});
    localChange=true;
    trainBackdrop.apply(options);
    localChange=false;
    revision=message.revision;
    resetSample();
    initialized=true;
  }
  if(!panel){
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change',()=>{resetSample();send('reducedMotion',motion.matches);});
    document.addEventListener('visibilitychange',resetSample);
    if(motion.matches) send('reducedMotion',true);
    // Acknowledge settings only after the scene has drawn them. A live WebView
    // with a stalled animation must not look like a running background.
    budget.onDraw=()=>{
      if(!initialized) return;
      const now=performance.now();
      // Count completed draws, excluding time spent hidden or in a different mode.
      // Only the first frame and one aggregate per interval cross the WebView bridge.
      let drawFps=null;
      if(sampleStart!==null){
        ++intervals;
        const elapsed=now-sampleStart;
        if(elapsed<1500) return;
        drawFps=Math.round(10000*intervals/elapsed)/10;
      }
      intervals=0;
      sampleStart=now;
      host?.postMessage({type:'paint',value:revision??null,drawFps,effectiveFps:budget.fps});
    };
    addEventListener('seasonchange',()=>{
      if(!localChange) send('season',express.destination);
    });
  }
  host?.addEventListener('message',event=>receive(event.data));
  window.trainManager={send,receive};
  addEventListener('load',()=>send('ready',true));
})();
