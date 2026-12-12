// Injected into the local player only while exporting. Use the same clock for
// the scene, the press gestures and the original synth's scheduling calls.
(() => {
  'use strict';
  window.trainRecording=true;
  const fps=30, duration=72, rate=48000;
  const events=[
    [42,'#cab','down'],[74,'#cab','up'],
    [152,'#seasons [data-season=winter]'],
    [276,'#open'],[309,'#manual [data-mode=smooth]'],
    [343,'#loop [data-mode=smooth]'],[369,'#stay','stay'],[395,'#close'],
    [420,'#seasons [data-season=spring]'],
    [573,'#open'],[906,'#close'],
    [924,'#cab','down'],[933,'#cab','up'],
    [944,'#cab','down'],[967,'#cab','up'],
    [1320,'#musicToggle'],[1405,'#songs button:first-child'],[1485,'#musicToggle'],
    [1557,'#hide']
  ];
  // Drag one real range at a time. Hold the extremes so the same spring sky
  // shows the difference between bank height and small-scale detail.
  const moves=[
    ['zoom',   [[592,.75],[628,1.16]]],
    ['clouds', [[653,1],[682,.16],[697,.16],[736,1.48],[750,1.48],[770,1]]],
    ['detail', [[783,7],[818,.3],[838,.3],[882,7]]]
  ];
  let now=0, serial=0;
  const pending=new Map(), buses=[], points=new Map();
  const q=selector=>document.querySelector(selector);
  const byId=id=>document.getElementById(id);
  const ease=(a,b,x)=>{
    const k=Math.max(0,Math.min(1,(x-a)/(b-a)));
    return k*k*(3-2*k);
  };
  const visible=(a,b,x,r=.36)=>ease(a,a+r,x)*(1-ease(b-r,b,x));
  performance.now=()=>1000+1000*now;
  window.requestAnimationFrame=fn=>{pending.set(++serial,fn);return serial;};
  window.cancelAnimationFrame=id=>pending.delete(id);

  // The scene and valve each create a Web Audio graph. Keep them separate
  // until the final mix so the whistle can sit gently above the wheels.
  window.AudioContext=class extends OfflineAudioContext {
    constructor(){
      if(buses.length===2) return buses[1];
      super(2,rate*duration,rate);buses.push(this);
    }
    get currentTime(){return now;}
    get state(){return 'running';}
    resume(){return Promise.resolve();}
    close(){return Promise.resolve();}
  };
  let overlay,g,w,h,portrait,gl,shadowScale;
  function init(){
    w=innerWidth; h=innerHeight; portrait=h>w;
    shadowScale=devicePixelRatio/(portrait?2:1.5);
    const style=document.createElement('style');
    style.textContent='*{transition:none!important;cursor:none!important}';
    document.head.append(style);
    const bgm=byId('bgm');
    // The MP3 is mixed separately at sample precision. The on-screen player
    // follows the film clock even if encoding takes longer than the track.
    bgm.muted=true;
    bgm.loop=true;
    Object.defineProperty(bgm,'currentTime',{get:()=>now<47?now:now-47});
    bgm.play().catch(()=>{});
    overlay=document.createElement('canvas');
    overlay.width=w*devicePixelRatio;overlay.height=h*devicePixelRatio;
    overlay.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10';
    document.body.appendChild(overlay);
    g=overlay.getContext('2d');
    g.scale(devicePixelRatio,devicePixelRatio);
    gl=byId('scene').getContext('webgl');
    if(!gl) throw Error('WebGL is required for this recording');
    if(q('#wordmark h1').textContent!=='四季列车') throw Error('Rebuild the player with node build.mjs');
    console.log('WebGL recording '+gl.drawingBufferWidth+' x '+gl.drawingBufferHeight);
  }
  function center(selector){
    const rect=q(selector).getBoundingClientRect();
    return [rect.x+rect.width/2,rect.y+rect.height/2];
  }
  function focusClouds(frame){
    const panel=byId('settings'), scroll=byId('ranges');
    const reveal=ease(631,646,frame);
    scroll.scrollTop=reveal*(scroll.scrollHeight-scroll.clientHeight);
    const focus=ease(638,653,frame)*(1-ease(886,898,frame));
    // Zoom the two live rows out of the panel for the film. This leaves the
    // locomotive and the top of the clouds visible even on a narrow phone.
    const rows=['clouds','detail'].map(key=>byId(key).parentElement);
    const top=rows[0].offsetTop-scroll.scrollTop+panel.clientTop;
    const bottom=panel.offsetHeight-top-rows[0].offsetHeight-rows[1].offsetHeight;
    const scale=1+focus*(portrait?0:.38);
    panel.style.clipPath=focus?'inset('+(top-3)*focus+'px 0 '+(bottom-3)*focus+'px round 17px)':'';
    panel.style.transform='translateY('+((bottom-3)*scale*focus)+'px) scale('+scale+')';
    for(const id of ['wordmark','tools','seasons']) byId(id).style.opacity=1-focus;
    const phase=ease(771,782,frame);
    for(const [i,row] of rows.entries()){
      const amount=focus*(i?phase:1-phase);
      row.style.opacity=1-.44*(focus-amount);
      row.style.color=amount>.5?'var(--peach)':'';
      row.style.fontWeight=amount>.5?'600':'';
    }
  }
  function position(key,value){
    const input=byId(key), rect=input.getBoundingClientRect();
    const r=(portrait?8:6)*rect.width/input.offsetWidth;
    const fraction=(value-Number(input.min))/(Number(input.max)-Number(input.min));
    return [rect.x+r+fraction*(rect.width-2*r),rect.y+rect.height/2];
  }
  function prepare(frame){
    if(!overlay) init();
    now=frame/fps;
    if(frame>=631 && frame<=898) focusClouds(frame);
    for(const [key,keys] of moves){
      const start=keys[0][0], end=keys.at(-1)[0];
      if(frame<start || frame>end) continue;
      const i=keys.findIndex(([f],i)=>i>0 && frame<=f);
      const [a,from]=keys[i-1], [b,to]=keys[i];
      const [x,y]=position(key,from+(to-from)*ease(a,b,frame));
      if(frame===start && document.elementFromPoint(x,y)!==byId(key))
        throw Error('Slider not visible: '+key+' at '+x+', '+y);
      points.set(frame,[x,y]);
      return [frame===start?'down':frame===end?'up':'drag',x,y,'#'+key];
    }
    const event=events.find(([f])=>frame===f);
    if(!event) return null;
    const [f,selector,action]=event;
    const [x,y]=center(selector);
    points.set(f,[x,y]);
    if(action!=='up' && !q(selector).contains(document.elementFromPoint(x,y)))
      throw Error('Obstructed target at frame '+frame+' '+selector);
    return [action||'click',x,y,selector];
  }
  function touch(x,y,age,hold,slider=false){
    const opacity=slider?visible(-.16,hold+.2,age,.16):visible(-.32,hold+.51,age,.21);
    if(opacity<=0) return;
    g.save();
    g.translate(x,y);
    g.globalAlpha=opacity;
    g.shadowColor='#34172ab0';g.shadowBlur=5*shadowScale;
    const ring=(r,alpha,line)=>{
      g.globalAlpha=opacity*alpha;
      g.beginPath();g.arc(0,0,r,0,Math.PI*2);
      g.strokeStyle='#fffcf1';g.lineWidth=line;g.stroke();
    };
    ring(14-3*ease(-.12,.04,age)+4*ease(hold,hold+.26,age),.97,1.6);
    if(age>=0) ring(12+27*ease(-.05,.57,age),1-ease(.03,.56,age),1.7);
    if(age>0 && age<hold && hold>.5) ring(15+6*(age%0.55)/.55,.45,1.2);
    g.globalAlpha=opacity*.92;
    g.fillStyle='#fffdf4';g.beginPath();g.arc(0,0,age<0?4.3:3.2,0,Math.PI*2);g.fill();
    g.restore();
  }
  function callout(selector,text,start,end,dir){
    const alpha=visible(start,end,now,.33);
    if(!alpha) return;
    const [x,y]=center(selector);
    const size=portrait?19:23;
    const length=portrait?41:54;
    const top=y-(portrait?65:73);
    g.save();
    g.globalAlpha=alpha;
    g.translate(0,5*(1-alpha));
    g.shadowColor='rgba(31,11,31,.85)';g.shadowBlur=9*shadowScale;g.shadowOffsetY=2*shadowScale;
    g.font='500 '+size+'px "Microsoft YaHei UI",sans-serif';
    g.textAlign=dir<0?'right':'left';
    g.fillStyle='#fffdf4';g.strokeStyle='#fff9ec';g.lineWidth=1.2;
    const tw=g.measureText(text).width;
    const anchor=x+dir*length;
    g.beginPath();
    g.moveTo(x+dir*12,y-17);g.lineTo(anchor,top);
    g.lineTo(anchor+dir*(tw+9),top);g.stroke();
    g.beginPath();g.arc(x+dir*12,y-17,2.9,0,Math.PI*2);g.fill();
    g.fillText(text,anchor+dir*5,top-10);
    g.restore();
  }
  function endTitle(){
    const amount=ease(68.1,68.94,now);
    if(!amount) return;
    g.save();
    g.globalAlpha=amount;
    const shade=g.createLinearGradient(0,0,0,h*.49);
    shade.addColorStop(0,'#1f163898');shade.addColorStop(1,'#24133100');
    g.fillStyle=shade;g.fillRect(0,0,w,h*.49);
    const s=portrait?56:76;
    g.translate(w/2,h*(portrait?.15:.118)+(1-amount)*10);
    g.fillStyle='#fffaf0';g.textAlign='center';g.textBaseline='middle';
    g.shadowColor='#3b163f8a';g.shadowBlur=14*shadowScale;g.shadowOffsetY=3*shadowScale;
    g.font='500 '+s+'px "Noto Serif SC","STSong",SimSun,serif';
    const name=[...q('#wordmark h1').textContent];
    name.forEach((c,i)=>g.fillText(c,(i-(name.length-1)/2)*s*1.17,0));
    const base=s*.91;
    g.font='400 '+(portrait?18:23)+'px "Noto Serif SC","STSong",SimSun,serif';
    const tag='下一站，你想去哪一季？';
    g.fillText(tag,0,base);
    const margin=g.measureText(tag).width/2+14;
    for(const dir of [-1,1]){
      g.save();g.scale(dir,1);
      g.fillRect(margin,base,s*.69,1);
      g.translate(margin,base);g.rotate(Math.PI/4);g.fillRect(-2,-2,4,4);g.restore();
    }
    g.restore();
  }
  function paint(frame){
    const stamp=performance.now();
    // Return slowly to the default focal length during the final vista.
    if(frame===1590) window.pullback=express.params.zoom;
    if(frame>=1590) express.params.zoom=.75+(window.pullback-.75)*(1-ease(53,66,now));
    for(const id of Array.from(pending.keys())){
      const fn=pending.get(id);pending.delete(id);
      if(fn) fn(stamp);
    }
    const gate=byId('crossing');
    if(gl.drawingBufferWidth!==overlay.width || gl.drawingBufferHeight!==overlay.height ||
       (!gate.hidden && (gate.width!==overlay.width || gate.height!==overlay.height)))
      throw Error('Unexpected scene resolution at frame '+frame);
    const ui=byId('ui');
    let opacity=1;
    for(const [a,b] of [[5.26,8.86],[14.29,18.72],[34.18,43.37],[51.92,73]])
      opacity*=1-visible(a,b,now,.38);
    ui.style.opacity=opacity;
    if(frame>=1557 && frame<1570)ui.style.visibility='visible';
    for(const [id,a,b] of [['settings',276,395],['settings',573,906],['musicPanel',1320,1485]]){
      const panel=byId(id);
      if(frame>=a && frame<b && !(id==='settings' && frame>=631 && frame<=898)){
        const alpha=ease(a,a+7,frame);
        panel.style.opacity=alpha;
        panel.style.transform='translateY('+((1-alpha)*(id==='settings'?10:-10))+'px)';
      }
    }
    if(frame>=1320 && frame<1485) byId('bgm').ontimeupdate();
    g.clearRect(0,0,w,h);
    callout('#cab','按住车头鸣笛',.30,3.26,1);
    callout('#seasons [data-season=winter]','下一站，冬天',3.57,5.32,1);
    callout('#cycle','四季自动循环',31.98,34.15,1);
    for(const [i,[f,selector,action]] of events.entries()){
      if(action==='up' || frame<f-10 || frame>f+50) continue;
      const [x,y]=points.get(f)||center(selector);
      touch(x,y,(frame-f)/fps,action==='down'?(events[i+1][0]-f)/fps:.08);
    }
    for(const [key,keys] of moves){
      const a=keys[0][0],b=keys.at(-1)[0];
      if(frame>=a-5 && frame<=b+6){
        const xy=points.get(frame)||position(key,byId(key).valueAsNumber);
        touch(...xy,(frame-a)/fps,(b-a)/fps,true);
      }
      for(const [at,expected] of keys){
        if(frame===at && Math.abs(express.params[key]-expected)>Number(byId(key).step)+.01)
          throw Error(key+' drag failed at '+at+': '+express.params[key]);
      }
    }
    endTitle();
    if(now>71.36){
      g.fillStyle='rgba(25,13,28,'+ease(71.36,71.99,now)+')';
      g.fillRect(0,0,w,h);
    }
    if(frame===50 && !q('#whistle.blowing')) throw Error('Missing cab press');
    if(frame===183 && byId('crossing').hidden) throw Error('Missing winter portal');
    if(frame===480 && !byId('crossing').hidden) throw Error('Expected smooth transition');
    if(frame===907 && (Math.abs(express.params.clouds-1)>.01 || express.params.detail!==7))
      throw Error('Cloud controls did not return to their defaults');
    const settled={260:'winter',550:'spring',1300:'summer',2040:'autumn'}[frame];
    if(settled && (express.season!==settled || express.transitioning)) throw Error('Did not reach '+settled);
    if(frame===990 && (express.journey.loop!=='smooth' || express.journey.stay!==15)) throw Error('Loop was not enabled');
    if(frame===1460 && q('#songs [aria-pressed=true] .trackName').textContent!=='勿忘我') throw Error('Track did not change');
    // During uninterrupted vistas encode the live WebGL frame directly.
    return opacity===0 && (frame<1557 || (frame>=1570 && now<68.1));
  }
  let stems;
  async function renderSound(){
    if(buses.length!==2) throw Error('Expected ambient and whistle buses, found '+buses.length);
    stems=await Promise.all(buses.map(b=>b.startRendering()));
  }
  function pcm({bus,offset}){
    const sound=stems[bus], n=Math.min(rate*2,sound.length-offset);
    const block=new Int16Array(n*2);
    for(let c=0;c<2;c++){
      const channel=sound.getChannelData(c);
      for(let i=0;i<n;i++) block[i*2+c]=Math.round(32767*Math.max(-1,Math.min(1,channel[offset+i])));
    }
    let str='';
    const u8=new Uint8Array(block.buffer);
    for(let i=0;i<u8.length;i+=16384) str+=String.fromCharCode(...u8.subarray(i,i+16384));
    return btoa(str);
  }
  window.film={prepare,paint,renderSound,pcm,duration,fps};
})();
