(() => {
  'use strict';
  const mix = (a,b,t) => a+(b-a)*t;
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  // Each sky has a matching set of inks for the bridge, lamps and steam.
  function world(season,index,cn,en,sky,train,altitude,radius,glow) {
    const colors=sky.split(' ').map(hex=>'#'+hex);
    const rgb=new Float32Array(colors.flatMap(hex =>
      hex.slice(1).match(/../g).map(channel=>parseInt(channel,16)/255)));
    const [ink,edge,light,steam,steamShadow]=train.split(' ').map(hex=>'#'+hex);
    const weights=[0,0,0,0];
    weights[index]=1;
    return {season,index,weights,cn,en,colors,rgb,paint:{ink,edge,light,steam,steamShadow},altitude,radius,glow};
  }
  const seasons={
    spring:world('spring',0,'春','Spring',
      '788ecc ffdad4 ffecc8 ffffed fff0eb ffd0d9 f997ae d97298 a270a1 e7a4bc 946b9d 493b74',
      '382134 995971 ffe09a fffbf5 f7cfe0',.285,.051,'#ff9dbd'),
    summer:world('summer',1,'夏','Summer',
      '178f94 b2f5ce fff9b8 fffff2 ffffdd d1ffe7 93dda2 4aa871 1c785a 74c374 1b6954 103e3b',
      '0b2727 45745a ffd579 fffff4 c5ece0',.213,.036,'#bcff72'),
    autumn:world('autumn',2,'秋','Autumn',
      '596eaa ffa771 ffd17b fffff1 ffe4ac ffb361 f67a38 e9472f 983542 ca7a5d 81435a 40263d',
      '2e151c 984739 ffc174 fffdf2 fcd8b7',.313,.063,'#ffb45e'),
    winter:world('winter',3,'冬','Winter',
      '0a123a 527dc4 b3d9ff eefaff d5edff 99c9f6 607fd0 4653a3 2b3171 597ab3 304e86 131c44',
      '10152c 526698 ffc064 effaff b5d5ff',.24,.048,'#87deff')
  };
  const route=Object.values(seasons);
  const journeyDefaults={manual:'gate',loop:'off',stay:30};
  const journey={...journeyDefaults};
  let stayed=0;
  // Interpolate the atmosphere in one scene. A single sun, rail bed and
  // moving cloud field stay in place even when the destination changes.
  function climate({from,to,elapsed,duration}){
    const u=clamp(elapsed/duration,0,1), k=u*u*(3-2*u);
    const blend=(a,b)=>mix(a,b,k);
    const light=(a,b)=>Math.sqrt(blend(a*a,b*b));
    const hex=x=>Math.round(x).toString(16).padStart(2,'0');
    const weights=from.weights.map((w,i)=>blend(w,to.weights[i]));
    const rgb=from.rgb.map((v,i)=>light(v,to.rgb[i]));
    const colors=from.colors.map((_,i)=>'#'+hex(rgb[i*3]*255)+hex(rgb[i*3+1]*255)+hex(rgb[i*3+2]*255));
    const paint={};
    for(const key in from.paint){
      paint[key]='#'+[1,3,5].map(i=>hex(light(
        parseInt(from.paint[key].slice(i,i+2),16),parseInt(to.paint[key].slice(i,i+2),16)
      ))).join('');
    }
    return {weights,rgb,colors,paint,altitude:blend(from.altitude,to.altitude),radius:blend(from.radius,to.radius)};
  }
  const defaults={speed:1,zoom:.75,height:0,clouds:1,detail:7,wind:1};
  const grain=.48;
  const params={...defaults};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const stage=document.querySelector('#landscape');
  let canvas=document.querySelector('#scene');
  const overlay=document.querySelector('#crossing');
  const glass=overlay.getContext('2d');
  const railCanvas=document.createElement('canvas');
  const rail=railCanvas.getContext('2d');
  let render, fallback=false;
  let time=0, travel=0, drift=0, paused=false, dirty=true;
  let aspect=1, quality=1, last=0, avg=0, samples=0, resizePending=false;
  // Only the offline recorder requests a fixed 4K drawing buffer.
  const recording=window.trainRecording===true;
  // Background hosts can cap work without changing the interactive edition.
  const budget=window.trainRenderBudget;
  let due=0,previousFps=0;
  let current=seasons.autumn, destination=current, trip=null;
  let weather=current.index;
  const cab=document.querySelector('#cab');
  const jets=[];

  function useCanvas() {
    const fresh=canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas=fresh;
    const ctx=canvas.getContext('2d',{alpha:false});
    fallback=true;
    render=s=>{
      ctx.setTransform(canvas.width/s.width,0,0,canvas.height/s.height,0,0);
      window.drawCloudFallback(ctx,s);
    };
    dirty=true;
  }
  function init() {
    const surface=canvas;
    function startGL(){
      let next;
      try { next=window.makeSky(surface); } catch(err) { console.warn(err); }
      if(!next) {
        if(!fallback) useCanvas();
        return;
      }
      const restoring=surface!==canvas;
      if(restoring) canvas.replaceWith(surface);
      canvas=surface;
      fallback=false;
      render=next;
      size();
      if(restoring) draw();
    }
    surface.addEventListener('webglcontextlost',e=>{
      e.preventDefault();
      if(!fallback) useCanvas();
      draw();
    });
    surface.addEventListener('webglcontextrestored',startGL);
    startGL();
  }
  // Resizing an opaque drawing buffer clears it to black. Layout observers
  // can run after the frame callback, so keep the old pixels until draw().
  function queueResize(){
    resizePending=true;
    dirty=true;
  }
  function size() {
    resizePending=false;
    const w=stage.clientWidth, h=stage.clientHeight;
    if(!w || !h) return;
    // Canvas dimensions may round differently as render quality adapts.
    aspect=w/h;
    const pixels=recording ? 3840*2160 : (budget?.pixels || 2350000);
    const scale=Math.min(window.devicePixelRatio||1,recording?4:2,Math.sqrt(pixels/(w*h)))*quality;
    const width=Math.max(1,Math.round(w*scale)), height=Math.max(1,Math.round(h*scale));
    for(const surface of [canvas,railCanvas]){
      if(surface.width!==width) surface.width=width;
      if(surface.height!==height) surface.height=height;
    }
    if(trip && !trip.smooth) sizeOverlay();
    dirty=true;
  }
  function sizeOverlay(){
    if(overlay.width!==canvas.width) overlay.width=canvas.width;
    if(overlay.height!==canvas.height) overlay.height=canvas.height;
  }
  function draw() {
    if(resizePending) size();
    if(!render || !canvas.height || !canvas.width) return;
    const height=900/params.zoom, width=height*aspect;
    const railY=height*(.716+params.height);
    const portrait=clamp((1.25-aspect)/.74,0,1);
    // Anchor the nose just left of centre on phones. The gate can carry it past.
    const baseX=width*(aspect<1 ? .48 : mix(.354,.61,portrait));
    const gate=trip && !trip.smooth && Crossing.pose(trip.elapsed,width,height,baseX,railY);
    const offset=gate ? gate.advance : 0;
    const engineX=baseX+offset;
    // Backgrounds have no interactive locomotive and hide the hit target.
    if(!budget){
      cab.style.left=(engineX-25)/width*100+'%';
      cab.style.top=(railY-12)/height*100+'%';
      cab.style.width='max(62px,'+76/width*100+'%)';
      cab.style.height='max(46px,'+40/height*100+'%)';
    }
    const sunX=width*mix(.573,.59,portrait);
    const sunY=railY-246;
    const sx=canvas.width/width, sy=canvas.height/height;
    function paint(world){
      const s={...world,width,height,railY,engineX,sunX,sunY,params,grain,travel,
        distance:travel+offset,drift,time,wind:params.wind,railCanvas,jets,
        weather:gate && world===trip.to ? world.index : weather,
        discY:height*(world.altitude+params.height*.34),
        discRadius:world.radius*Math.min(height,width*1.32)};
      rail.setTransform(1,0,0,1,0,0);
      rail.clearRect(0,0,railCanvas.width,railCanvas.height);
      rail.scale(sx,sy);
      window.drawAccents(rail,s);
      window.drawRailway(rail,s);
      render(s);
    }
    if(gate){
      glass.setTransform(sx,0,0,sy,0,0);
      Crossing.draw(glass,gate,canvas,trip.from,trip.to,paint);
    } else paint(trip ? climate(trip) : current);
    dirty=false;
    budget?.onDraw?.();
  }
  function begin(automatic=false,from=current){
    const smooth=(automatic ? journey.loop : journey.manual)==='smooth';
    const duration=smooth ? (automatic ? 10 : 3.6) : Crossing.duration;
    trip={elapsed:0,from,to:destination,held:false,smooth,duration};
    if(smooth) return;
    sizeOverlay();
    overlay.hidden=false;
    TrainAudio.gate(trip.to.season);
  }
  function arrive(){
    if(!trip.smooth){
      weather=trip.to.index;
      overlay.hidden=true;
      overlay.width=overlay.height=1;
    }
    current=trip.to;
    trip=null;
    stayed=0;
    dirty=true;
    if(current!==destination) begin();
  }
  function select(key,automatic=false,instant=false){
    if(!Object.prototype.hasOwnProperty.call(seasons,key) || (destination===seasons[key] && !(instant && trip))) return;
    destination=seasons[key];
    stayed=0;
    dirty=true;
    if(instant || reduced.matches){
      current=destination;
      weather=current.index;
      trip=null;
      overlay.hidden=true;
      overlay.width=overlay.height=1;
    } else if(!trip) begin(automatic);
    else if(trip.smooth) begin(automatic,climate(trip));
    else {
      // The preview in an approaching gate can change. After impact, finish
      // passing through the opening before starting the last requested trip.
      if(trip.elapsed<Crossing.impact) {
        if(destination===trip.from) {
          trip=null;
          overlay.hidden=true;
          overlay.width=overlay.height=1;
        } else trip.to=destination;
      }
      if(trip) trip.held=false;
    }
    window.dispatchEvent(new Event('seasonchange'));
  }
  function frame(stamp){
    if(budget){
      if(previousFps!==budget.fps){
        // A deliberate lower cap is not evidence that the GPU needs fewer pixels.
        previousFps=budget.fps;
        avg=samples=0;
        due=stamp;
      }
      const interval=1000/budget.fps;
      if(!dirty && stamp<due-1){
        requestAnimationFrame(frame);
        return;
      }
      due=stamp+interval-clamp(stamp-due,0,interval*.5);
    }
    const dt=last?clamp((stamp-last)/1000,0,.1):0;
    last=stamp;
    if(!paused && !document.hidden){
      time+=dt;
      travel+=dt*100*params.speed;
      drift+=dt*10*params.wind;
      while(jets.length && time-jets[0].end>1.65) jets.shift();
      if(!trip && journey.loop!=='off'){
        stayed+=dt;
        if(stayed>=journey.stay) select(route[(current.index+1)%route.length].season,true);
      }
      if(dt>0 && !recording && !fallback && (!trip || trip.smooth) && quality>.57){
        avg+=dt; samples++;
        if(samples>=48) {
          const slow=budget ? Math.max(.036,1.35/budget.fps) : .036;
          if(avg/samples>slow) {quality=Math.max(.56,quality*.81); queueResize();}
          samples=avg=0;
        }
      }
    }
    if(trip && !trip.held && !document.hidden){
      const before=trip.elapsed;
      trip.elapsed+=dt;
      if(!trip.smooth){
        const h=900/params.zoom, w=h*aspect;
        travel+=Crossing.travelBoost(trip.elapsed,w,h)-Crossing.travelBoost(before,w,h);
        if(before<Crossing.impact && trip.elapsed>=Crossing.impact) TrainAudio.burst(trip.to.season);
      }
      if(trip.elapsed>=trip.duration) arrive();
      dirty=true;
    }
    if((!budget || !document.hidden) && (!paused || dirty)) draw();
    requestAnimationFrame(frame);
  }
  function capture(){
    draw();
    const still=document.createElement('canvas');
    still.width=canvas.width; still.height=canvas.height;
    still.getContext('2d').drawImage(overlay.hidden?canvas:overlay,0,0);
    return still;
  }
  init(); if(fallback) size();
  window.addEventListener('resize',queueResize);
  if(window.ResizeObserver) new ResizeObserver(queueResize).observe(stage);
  document.addEventListener('visibilitychange',()=>{last=0;});
  window.express={
    params,defaults,capture,seasons,select,journey,
    configure(options){
      Object.assign(journey,options);
      if('loop' in options || 'stay' in options) stayed=0;
    },
    steam(on){
      if(on){
        if(!paused && !reduced.matches) jets.push({start:time,end:Infinity});
      } else {
        const jet=jets[jets.length-1];
        if(jet && jet.end===Infinity) jet.end=Math.max(time,jet.start+.29);
      }
    },
    get season(){return current.season;},
    get destination(){return destination.season;},
    get transitioning(){return !!trip;},
    get paused(){return paused;},
    pause(value){paused=value;if(trip)trip.held=value;dirty=true;},
    update(){dirty=true;},
    reset(){
      Object.assign(params,defaults);
      this.configure(journeyDefaults);
      jets.length=0;
      time=travel=drift=0;this.update();
    }
  };
  requestAnimationFrame(frame);
})();
