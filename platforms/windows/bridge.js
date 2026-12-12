// These pages run in the manager's own WebView2. They never access the host UI.
(() => {
  const host=window.chrome?.webview;
  const panel=!!document.getElementById('settings');
  let initialized=false,localChange=false;
  let revision=null,nextReport=0;
  const send=(type,value)=>host?.postMessage({type,value});
  function receive(message){
    if(message.type==='suspend'){
      trainBackdrop.suspend(message.value);
      return;
    }
    if(message.type==='status'){
      window.trainStatus?.(message.value);
      return;
    }
    if(message.type!=='settings') return;
    const options={...message.value};
    if(panel){
      options.fps=Math.min(18,options.fps);
      // Preview follows the same season clock as the full size layer.
      window.trainPanel?.(message.value);
      options.loop='off';
    }
    options.instant=!initialized || message.instant;
    express.configure({manual:options.manual==='gate'?'gate':'smooth'});
    localChange=true;
    trainBackdrop.apply(options);
    localChange=false;
    revision=message.revision;
    nextReport=0;
    initialized=true;
  }
  if(!panel){
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change',()=>send('reducedMotion',motion.matches));
    if(motion.matches) send('reducedMotion',true);
    // Acknowledge settings only after the scene has drawn them. A live WebView
    // with a stalled animation must not look like a running background.
    window.trainRenderBudget.onDraw=()=>{
      const now=performance.now();
      if(!initialized || now<nextReport) return;
      nextReport=now+1500;
      send('paint',revision??null);
    };
    addEventListener('seasonchange',()=>{
      if(!localChange) send('season',express.destination);
    });
  }
  host?.addEventListener('message',event=>receive(event.data));
  window.trainManager={send,receive};
  addEventListener('load',()=>send('ready',true));
})();
