// A gate made of two elliptical rails of light. The incoming landscape is
// rendered at the same camera position, so both tracks meet inside the lens.
(() => {
  'use strict';
  const {sin,cos,PI,min,max,pow,abs,exp,sqrt} = Math;
  const turn=2*PI, impact=.95, duration=2.65;
  const unit=t=>max(0,min(1,t));
  function ease(a,b,t){
    const x=unit((t-a)/(b-a));
    return x*x*(3-2*x);
  }
  let seed=739;
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  // These vertices stay attached to the membrane until its edge tears.
  const rim=Array.from({length:96},(_,i)=>({
    a:turn*(i+.5*random())/96, depth:random()-.5
  }));
  const debris=Array.from({length:142},(_,i)=>{
    const a=turn*(i+random())/142;
    return {a,dx:cos(a),dy:sin(a),speed:165+random()*555,spin:random()*10-5,
      length:(i%8===0?65:29)*(random()+.36),thin:.11+random()*.44,
      delay:random()*.105,z:random(),phase:turn*random()};
  });
  // A branching web of radial cracks with sparse cross-connections.
  const cracks=new Path2D();
  const tips=[];
  for(let i=0;i<17;i++){
    const a=turn*(i+random()*.79)/17;
    cracks.moveTo(0,0);
    const line=[];
    for(let j=1;j<=9;j++){
      const d=(j+random()*.47)*32, bend=(random()-.5)*.22;
      const x=cos(a+bend)*d, y=sin(a+bend)*d;
      line.push([x,y]);
      cracks.lineTo(x,y);
      if(j>1 && random()<.4){
        const b=a+(random()>.5?.78:-.78);
        cracks.lineTo(x+cos(b)*37,y+sin(b)*37);
        cracks.lineTo(x+cos(b)*37+cos(a)*24,y+sin(b)*37+sin(a)*24);
        cracks.moveTo(x,y);
      }
      if(i && j<6 && random()<.24){
        cracks.lineTo(...tips[i-1][j-1]);
        cracks.moveTo(x,y);
      }
    }
    tips.push(line);
  }
  function travelBoost(t,w,h){
    // As the camera catches up, advance the bridge by the same distance.
    // This keeps the driving wheels rolling forward even at minimum speed.
    const u=min(h/900,w/510,1.32);
    return min(.116*w,171*u)*ease(1.54,duration,t)+128*u*ease(.22,2.4,t);
  }
  function pose(t,w,h,base,rail){
    const u=min(h/900,w/510,1.32);
    const gain=min(.116*w,171*u);
    const run=v=>gain*ease(.06,1.54,v)*(1-ease(1.54,duration,v));
    const advance=run(t), hit=base+run(impact), y=rail-14;
    const dt=t-impact, open=ease(.025,.51,t);
    const rx=61*u, ry=172*u;
    const approach=min(.327*w,490*u,max(.092*w,w-hit-rx*1.81));
    const x=hit+rx*.985+(dt<0?approach*(-dt/impact): -dt*min(.25*w,357*u));
    return {t,dt,w,h,u,advance,hit,y,x,cy:y-32*u,rx,ry,open};
  }
  function aperture(p){
    const {x,cy,rx,ry,w,h,dt,open}=p;
    const lens=new Path2D();
    if(dt<=0){
      lens.ellipse(x,cy,rx*open,ry*open,0,0,turn);
      return lens;
    }
    // Impact opens the far side first. The torn edge passes over the cars
    // and releases the rest of the old sky in the slipstream.
    const split=ease(0,.17,dt);
    const right=ease(.008,.97,dt), left=ease(.15,1.49,dt);
    const vert=ease(0,1.22,dt);
    for(const {a,depth} of rim){
      const dx=cos(a), dy=sin(a);
      const dist=1+split*(depth*.155+.04*sin(a*7)+.052*cos(a*4));
      const reach=dx>0 ? right*w*1.32 : left*w*.96;
      lens.lineTo(x+dx*(rx+reach)*dist,cy+dy*(ry+vert*h*1.61)*dist);
    }
    lens.closePath();
    return lens;
  }
  function flare(g,x,y,r,c,alpha){
    if(alpha<=0 || r<=0) return;
    const a=g.createRadialGradient(x,y,0,x,y,r);
    a.addColorStop(0,'#ffffff');
    a.addColorStop(.11,c);
    a.addColorStop(.42,c+'5a');
    a.addColorStop(1,c+'00');
    g.globalAlpha=unit(alpha);
    g.fillStyle=a;
    g.fillRect(x-r,y-r,2*r,2*r);
  }
  function line(g,shape,tint,alpha,weight){
    g.globalAlpha=unit(alpha);
    g.lineWidth=weight;
    g.strokeStyle=tint;
    g.stroke(shape);
  }
  function gleam(g,x,y,length,waist,tint,opacity){
    g.globalAlpha=unit(opacity);
    g.fillStyle=tint;
    g.beginPath();
    g.moveTo(x-length,y);
    g.quadraticCurveTo(x-waist*.04,y-1,x,y-waist);
    g.quadraticCurveTo(x+waist*.04,y-1,x+length,y);
    g.quadraticCurveTo(x+waist*.04,y+1,x,y+waist);
    g.quadraticCurveTo(x-waist*.04,y+1,x-length,y);
    g.fill();
  }
  function portal(g,p,tint){
    const {x,cy,rx,ry,open,t,dt,u}=p;
    const life=open*(1-ease(.05,.79,dt));
    if(life<.001) return;
    g.save();
    g.translate(x,cy);
    g.scale(u*open,u*open);
    const a=rx/u, b=ry/u;
    const ring=new Path2D();
    ring.ellipse(0,0,a,b,0,0,turn);
    // A refractive, nearly transparent pane with a dark bevel on its rim.
    if(dt<.17){
      const pane=g.createLinearGradient(-a,0,a,0);
      for(const [pos,color] of [[0,'#fffef6'],[.12,tint+'77'],[.38,'#f4fffe30'],
        [.5,'#ffffff65'],[.56,'#ffffff2b'],[.81,tint+'3a'],[1,'#fffbdf']]) pane.addColorStop(pos,color);
      g.fillStyle=pane;
      g.globalAlpha=life*(1-ease(0,.17,dt));
      g.fill(ring);
    }
    line(g,ring,'#291a46',.5*life,9);
    g.globalCompositeOperation='lighter';
    for(const [width,alpha] of [[38,.08],[20,.16],[9,.32],[4,.82],[1.7,1]]){
      line(g,ring,width<4?'#fffffa':tint,life*alpha,width);
    }
    for(let i=0;i<3;i++){
      const dial=new Path2D();
      const offset=i===0?-.08:i===1?.075:.155;
      const angle=t*(i===1?-1.63:1.16)+i*.61;
      for(let j=0;j<3;j++){
        const start=angle+turn*j/3;
        dial.moveTo(a*(1+offset)*cos(start),b*(1+offset)*sin(start));
        dial.ellipse(0,0,a*(1+offset),b*(1+offset),0,start,start+1.57);
      }
      line(g,dial,i===2?tint:'#fffbe3',life*.86,i===2?1.1:1.7);
    }
    const ticks=new Path2D();
    for(let i=0;i<88;i++){
      const angle=i*turn/88+.43*t;
      const dx=cos(angle),dy=sin(angle);
      const d=(i%11===0 ? 15 : i%2===0 ? 5 : 2.7);
      ticks.moveTo(dx*67,dy*187);
      ticks.lineTo(dx*(67+d),dy*(187+d*1.16));
    }
    line(g,ticks,'#fff3c8',life*.86,1.1);
    for(let i=0;i<8;i++){
      const angle=i*PI/4+.43*t;
      const sx=cos(angle)*75,sy=sin(angle)*198;
      flare(g,sx,sy,i%2?16:28,tint,life*.67);
      gleam(g,sx,sy,i%2?6:23,i%2?11:15,'#fffde5',life);
    }
    for(const bit of debris){
      const d=(bit.phase/turn-1.24*t+3)%1;
      const theta=bit.a+1.7*d;
      const xx=cos(theta)*(a+120*d*d),yy=sin(theta)*(b+115*d*d);
      g.globalAlpha=life*(1-d)*.94;
      g.fillStyle=bit.z<.5?tint:'#fffcec';
      g.fillRect(xx,yy,1+bit.z*2,1+bit.z);
    }
    g.restore();
  }
  function fracture(g,p,tint){
    const {dt,u,hit,y}=p;
    if(dt<0 || dt>.46) return;
    const life=1-ease(.09,.46,dt);
    g.save();
    g.translate(hit,y);
    g.scale(u,u);
    g.beginPath();
    g.arc(0,0,12+336*ease(0,.19,dt),0,turn);
    g.clip();
    line(g,cracks,'#191c47',.62*life,2.6);
    g.globalCompositeOperation='lighter';
    line(g,cracks,tint,life*.22,5);
    line(g,cracks,'#fffef5',life*.92,1.25);
    g.restore();
  }
  function burst(g,p,tint,sky){
    const {dt,u,hit,y}=p;
    if(dt<=0) return;
    g.save();
    g.translate(hit,y);
    g.scale(u,u);
    g.globalCompositeOperation='lighter';
    const wave=1-ease(.08,.68,dt);
    if(wave>0){
      const echo=new Path2D();
      const r=24+530*(1-exp(-2.9*dt));
      echo.ellipse(0,0,r*.82,r,-.28,0,turn);
      line(g,echo,tint,wave*.14,25);
      line(g,echo,'#fffae2',wave*.68,2.3);
      for(const b of debris){
        const d=r*(.45+b.z*1.5);
        const ray=new Path2D();
        ray.moveTo(b.dx*d,b.dy*d);
        ray.lineTo(b.dx*(d+b.length*2),b.dy*(d+b.length*2));
        line(g,ray,b.z<.52?'#fff6cc':tint,wave*.71,b.z*1.8+.35);
      }
    }
    g.globalCompositeOperation='source-over';
    for(const b of debris){
      const age=dt-b.delay;
      if(age<0) continue;
      let life=1-ease(.28+.26*b.z,.69+.91*b.z,age);
      if(life<=0) continue;
      // Perspective projection of tumbling, mirrored splinters.
      const z=1/(1-min(.8,age*b.z*.67));
      const r=(b.speed*age+17)*z;
      const x=b.dx*r - 186*age*age, yy=b.dy*r+167*age*age;
      if(b.dx>0) life*=.13+.87*ease(14,56,abs(yy));
      if(x*u+hit<-190 || x*u+hit>p.w+190 || yy*u+y<-190 || yy*u+y>p.h+190) continue;
      const spin=b.phase+b.spin*age*2;
      const len=b.length*z*sqrt(life), width=b.thin*len;
      const factor=cos(spin);
      g.save();
      g.translate(x,yy);
      g.rotate(b.a+b.spin*age);
      g.scale(1,factor);
      const shard=new Path2D();
      shard.moveTo(-len*.34,0);
      shard.lineTo(.25*len,-width*.57);
      shard.lineTo(len*.73,width*.13);
      shard.lineTo(-.11*len,width*.48);
      shard.closePath();
      g.globalAlpha=life*.68;
      g.fillStyle=factor>.2?tint:'#292749';
      g.fill(shard);
      if(len>18){
        g.save();
        g.clip(shard);
        const slice=sky.width*.105;
        g.globalAlpha=.79*life;
        g.drawImage(sky,sky.width*(.06+.76*b.z),sky.height*(.05+.7*b.phase/turn),slice,slice,
          -len,-len,len*2,len*2);
        g.restore();
      }
      const face=new Path2D();
      face.moveTo(-len*.34,0);
      face.lineTo(len*.25,-width*.57);
      face.lineTo(len*.73,width*.13);
      g.globalAlpha=(.28+.67*pow(sin(spin),8))*life;
      g.fillStyle='#ffffff';
      g.fill(face);
      line(g,shard,'#fffcf2',life*.96,1.1);
      g.restore();
    }
    g.globalCompositeOperation='lighter';
    const flash=1-ease(.02,.32,dt);
    flare(g,0,0,200,tint,flash*.72);
    gleam(g,0,0,495,14,'#ffffff',flash);
    gleam(g,0,0,15,186,'#ffffff',flash*.87);
    g.restore();
  }
  function draw(g,p,canvas,from,to,paint){
    const {dt,w,h,u,hit,y,open}=p;
    const tint=to.glow;
    const lens=aperture(p);
    g.save();
    g.lineJoin='round';
    if(dt>0 && dt<.33){
      const shake=5.5*(1-ease(.0,.33,dt))*u;
      g.translate(w/2+sin(dt*116)*shake,h/2+sin(dt*152)*shake);
      g.scale(1+shake*2/min(w,h),1+shake*2/min(w,h));
      g.translate(-w/2,-h/2);
    }
    if(dt<1.35){
      paint(from);
      g.drawImage(canvas,0,0,w,h);
    }
    paint(to);
    if(dt<1.35){
      g.save();
      g.clip(lens);
      g.drawImage(canvas,0,0,w,h);
      g.restore();
      if(dt>0){
        const fade=1-ease(.73,1.31,dt);
        line(g,lens,'#291548',.48*fade,5*u);
        g.save();
        g.globalCompositeOperation='lighter';
        for(const [width,alpha] of [[45,.045],[24,.08],[12,.14],[6,.32]]){
          line(g,lens,tint,alpha*fade,width*u);
        }
        line(g,lens,'#fffefa',.98*fade,1.85*u);
        g.restore();
      }
    } else g.drawImage(canvas,0,0,w,h);
    portal(g,p,tint);
    if(dt<0){
      g.save();
      g.globalCompositeOperation='lighter';
      const a=ease(-.49,0,dt)*open;
      flare(g,p.x-p.rx,y,80*u,tint,a*.75);
      gleam(g,p.x-p.rx,y,129*a*u,11*a*u,'#fff8df',a);
      g.restore();
    }
    fracture(g,p,tint);
    burst(g,p,tint,canvas);
    g.restore();
  }
  window.Crossing={pose,draw,impact,duration,travelBoost};
})();
