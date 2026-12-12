function createTrainAudio(){
  // The settings page receives the user gesture. Keep audio private to
  // this plugin, outside the sandboxed scene and independent of host audio.
  let engine=null, disposed=false;
  let speed=1, wind=1, volume=.4, paused=false;
  const clamp=(n,max)=>Math.min(max,Math.max(0,n));
  function start(ctx){
    const gain=(value,dest)=>{
      const node=ctx.createGain();
      node.gain.value=value;
      node.connect(dest);
      return node;
    };
    const master=gain(0,ctx.destination);
    const breeze=gain(0,master), wheels=gain(0,master);
    // Same filtered gusts and paired rail joints as src/sound.js.
    const noise=()=>Math.random()*2-1;
    function loop(seconds,channels,sample,hz,q,dest){
      const rate=22050;
      const buffer=ctx.createBuffer(channels,Math.round(seconds*rate),rate);
      for(let c=0;c<channels;c++){
        const data=buffer.getChannelData(c);
        for(let i=0;i<data.length;i++) data[i]=sample(i/rate);
      }
      const filter=ctx.createBiquadFilter();
      filter.type='lowpass';
      filter.frequency.value=hz;
      filter.Q.value=q;
      filter.connect(dest);
      const source=ctx.createBufferSource();
      source.buffer=buffer;
      source.loop=true;
      source.connect(filter);
      source.start();
      return source;
    }
    const air=gain(.78,breeze);
    loop(7.45,2,noise,380,-3,air);
    const gust=ctx.createOscillator();
    gust.frequency.value=.079;
    gust.connect(gain(.21,air.gain));
    gust.start();
    function impact(t){
      if(t<0 || t>.24) return 0;
      const body=Math.sin(2*Math.PI*(152-155*t)*t);
      return (body*.26+noise()*.90)*(1-Math.exp(-t*500))*Math.exp(-t*29);
    }
    const rail=loop(8*.74,1,t=>{
      const phase=t%.74;
      const accent=.75+.17*Math.cos(Math.floor(t/.74)*Math.PI/2);
      return noise()*.14+accent*(impact(phase)+.78*impact(phase-.145));
    },1700,-4,wheels);
    return {ctx,master,breeze,wheels,rail};
  }
  function sync(){
    if(!engine) return;
    const {ctx,master,breeze,wheels,rail}=engine;
    const now=ctx.currentTime;
    breeze.gain.setTargetAtTime(.16*Math.sqrt(wind),now,.32);
    wheels.gain.setTargetAtTime(.205*Math.min(1,speed**.55),now,.14);
    rail.playbackRate.setTargetAtTime(Math.max(.35,speed**.75),now,.18);
    const silent=paused || document.hidden || volume===0;
    master.gain.setTargetAtTime(silent?0:.84*volume,now,.025);
    // A rapid pause/resume can arrive before the context reports its new state.
    if(silent!==engine.silent){
      engine.silent=silent;
      if(silent) ctx.suspend().catch(()=>{});
      else ctx.resume().catch(()=>{});
    }
  }
  function disable(){
    if(!engine) return;
    engine.ctx.close().catch(()=>{});
    engine=null;
  }
  document.addEventListener('visibilitychange',sync);
  return {
    enable(){
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(disposed || !Audio) return false;
      let ctx;
      try{
        if(!engine){
          ctx=new Audio();
          engine=start(ctx);
        }
        sync();
        return true;
      }catch{
        if(engine) disable();
        else ctx?.close().catch(()=>{});
        return false;
      }
    },
    disable,
    update(settings){
      if(Number.isFinite(settings.speed)) speed=clamp(settings.speed,3);
      if(Number.isFinite(settings.wind)) wind=clamp(settings.wind,2);
      if(Number.isFinite(settings.volume)) volume=clamp(settings.volume,1);
      if(typeof settings.paused==='boolean') paused=settings.paused;
      sync();
    },
    dispose(){
      disposed=true;
      document.removeEventListener('visibilitychange',sync);
      disable();
    }
  };
}
