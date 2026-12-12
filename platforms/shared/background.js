// One scene controller for a wallpaper, an isolated DSH frame and the theme picker.
(() => {
  const ride=window.express;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const budget=window.trainRenderBudget;
  const bounds={speed:[0,3],zoom:[.5,1.45],height:[-.18,.13],clouds:[.1,1.55],detail:[0,8],wind:[0,2]};
  let suspended=false, still=false;
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
  ride.configure({manual:'smooth',loop:'smooth',stay:60});

  function pause(){
    const paused=suspended || still || motion.matches || document.hidden;
    ride.pause(paused);
    TrainAudio.update({paused,speed:ride.params.speed,wind:ride.params.wind});
  }
  function apply(values){
    if(!values || typeof values!=='object') return;
    const journey={};
    if(['smooth','gate'].includes(values.manual)) journey.manual=values.manual;
    if(['off','smooth','gate'].includes(values.loop)) journey.loop=values.loop;
    if(Number.isFinite(values.stay)) journey.stay=clamp(values.stay,15,600);
    if(journey.loop===ride.journey.loop) delete journey.loop;
    if(journey.stay===ride.journey.stay) delete journey.stay;
    ride.configure(journey);
    if(Number.isFinite(values.fps)) budget.fps=clamp(values.fps,5,60);
    if(typeof values.paused==='boolean') still=values.paused;
    for(const [key,[min,max]] of Object.entries(bounds)){
      if(Number.isFinite(values[key])) ride.params[key]=clamp(values[key],min,max);
    }
    if(Object.hasOwn(ride.seasons,values.season) && values.season!==ride.destination){
      // A paused host still needs to show the season the user chose.
      ride.select(values.season,false,still || suspended || motion.matches || values.instant===true);
    }
    pause();
    ride.update();
  }
  document.addEventListener('visibilitychange',pause);
  motion.addEventListener('change',pause);
  window.trainBackdrop={apply,suspend(value){suspended=!!value;pause();}};
  pause();
})();
