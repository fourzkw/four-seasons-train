// Wallpaper Engine sends a full initial property set and then sparse patches.
(() => {
  const controls={};
  const budget=window.trainRenderBudget;
  let hostFps=60;
  function throttle(){budget.fps=Math.min(hostFps,controls.fps || 30);}
  window.wallpaperPropertyListener={
    applyUserProperties(props){
      const changes={};
      for(const name of ['speed','zoom','clouds','height','wind','detail','stay','fps']){
        if(!props[name]) continue;
        const n=Number(props[name].value);
        if(!Number.isFinite(n)) continue;
        if(name==='fps') controls.fps=Math.max(5,Math.min(n,60));
        else changes[name]=['stay','detail'].includes(name) ? n : n/100;
      }
      for(const name of ['season','loop']){
        if(props[name] && props[name].value!==controls[name]){
          controls[name]=changes[name]=props[name].value;
        }
      }
      if(props.ambience){
        if(props.ambience.value===true) TrainAudio.enable();
        else TrainAudio.disable();
      }
      throttle();
      window.trainBackdrop.apply(changes);
    },
    applyGeneralProperties(props){
      if(Number.isFinite(props.fps) && props.fps>0) hostFps=props.fps;
      throttle();
    },
    setPaused(value){window.trainBackdrop.suspend(value);}
  };
})();
