// The sky uses a periodically tiled noise atlas and a single full-frame pass.
// Atlas channels hold soft lobes, granular edges, advection, and brush texture.
(() => {
  'use strict';
  const SIZE = 512;
  function buildWeather() {
    let seed = 72947;
    const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
    const texels = new Uint8Array(SIZE * SIZE * 4);
    const blend = (a, b, t) => a + (b - a) * t;
    const fade = x => x * x * (3 - 2 * x);
    const byte = x => Math.round(Math.max(0, Math.min(1, x)) * 255);
    function octave(n) {
      const grid = Float32Array.from({ length: n * n }, random);
      const step = n / SIZE;
      return (x, y) => {
        const a = x * step, b = y * step;
        const j = Math.floor(a), k = Math.floor(b);
        const l = (j + 1) % n, v = (k + 1) % n;
        const dx = fade(a - j), dy = fade(b - k);
        return blend(blend(grid[k * n + j], grid[k * n + l], dx),
                     blend(grid[v * n + j], grid[v * n + l], dx), dy);
      };
    }
    // Round cumulus cells, distributed on a torus for seamless scrolling.
    function bubbles(n) {
      const cells = Float32Array.from({ length: n * n * 3 }, random);
      const step = n / SIZE;
      return (x, y) => {
        let d = 5;
        const a = x * step, b = y * step;
        const j = Math.floor(a), k = Math.floor(b);
        for (let py = k - 1; py <= k + 1; py++) {
          for (let px = j - 1; px <= j + 1; px++) {
            const i = (((py + n) % n) * n + (px + n) % n) * 3;
            const dx = px + cells[i] - a, dy = py + cells[i+1] - b;
            d = Math.min(d, dx * dx + dy * dy + cells[i+2] * 0.32);
          }
        }
        return Math.sqrt(Math.max(0, 1 - d * 0.95));
      };
    }
    const [soft, low, med, high, grit, grain] = [4, 9, 19, 41, 93, 202].map(octave);
    const puff = bubbles(10), billow = bubbles(25);
    let i = 0;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const l = low(x,y), m = med(x,y), h = high(x,y), f = grit(x,y), r = grain(x,y);
        texels[i++] = byte(0.73 * puff(x,y) + 0.27*l - 0.18);
        texels[i++] = byte(0.52 * billow(x,y) + 0.25*m + 0.16*h + 0.12*f + 0.08*r - 0.21);
        texels[i++] = byte(soft(x,y) * 0.7 + 0.3 * l);
        texels[i++] = byte(0.55 * m + 0.265 * h + 0.13 * f + 0.055 * r);
      }
    }
    return texels;
  }

  const vertex = `
    attribute vec2 point;
    varying vec2 uv;
    void main(){
      uv=vec2(point.x,-point.y)*0.5+0.5;
      gl_Position=vec4(point,0.,1.);
    }`;

  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D atlas,railway;
    uniform vec2 extent, sun;
    uniform vec2 body;
    uniform vec4 seasons;
    uniform float weatherIndex;
    uniform vec3 c[12];
    uniform float clock, drift, travel, strength, detail, track, engine;
    uniform float grainAmount;
    float sat(float a) { return clamp(a, 0., 1.); }
    float sq(float x) {return x*x;}
    float lobe(float a, float b, float x){return exp(-sq((x-a)/b));}
    vec4 weather(vec2 v){return texture2D(atlas, v)-0.5;}
    // Warp iso-lines with nested puff scales. Reducing detail removes scales
    // successively, leaving only the long, rolling bands of the base field.
    vec3 field(vec2 v, float seed){
      vec2 q = v + vec2(.41, .77)*seed;
      vec4 base = weather(q * 0.52 + vec2(0.0, clock*.0009));
      vec2 w = q + .19*base.ba;
      vec4 big = weather(w + vec2(-clock*.0014, 0.0));
      vec4 mid = weather(q*2.17 + vec2(.19,.34) + .075*big.ab + .085*base.ra);
      vec4 fine = weather(q*5.2 + vec2(.47,.03) + .1*mid.ra);
      float n = (base.b + .36*big.b) * .94;
      n += smoothstep(.0,3.,detail) * (big.r*.53 + mid.r*.29 + big.a*.31);
      n += smoothstep(2.,5.8,detail) * (.165*mid.g + .137*fine.r + .18*mid.a);
      n += smoothstep(4.5,8.,detail) * (.11*fine.g + .082*fine.a);
      return vec3(n,(.62*big.r + .29*mid.r + .18*mid.a + .10*fine.g),base.a);
    }
    // Painterly light steps in the body of a cloud, with a hot, thin rim.
    vec3 paint(float h, float b, vec3 rim, vec3 top, vec3 middle, vec3 shadow) {
      float d = h - b*smoothstep(0.,.06,h)*smoothstep(.0,5.5,detail);
      vec3 col=mix(top,middle,.50*smoothstep(.013,.11,d)+.5*smoothstep(.056,.059,d));
      col=mix(col,shadow,.64*smoothstep(.133,.14,d)+.36*smoothstep(.1,.245,d));
      col=mix(rim, col, .54*smoothstep(.001,.021,d)+.46*smoothstep(.009,.011,d));
      return col;
    }
    float hash(vec2 v){
      return fract(52.982 * fract(dot(v,vec2(.06711056,.00583715))));
    }
    vec3 aurora(vec2 p){
      // Fine curtains hang from two slow, folded ribbons of light.
      float x=p.x, t=clock*.14;
      float curl=.073*sin(6.*x-t)+.052*sin(11.*x+t*.65)+.015*sin(27.*x-t+.8);
      vec2 v=vec2(x*.95-t*.026,p.y*.065+t*.03);
      vec4 wave=weather(v);
      float fold=.26+curl+.08*wave.a;
      float k=x+.10*p.y+.022*sin(x*14.+t*.6)+wave.a*.036;
      float stria=weather(vec2(k*4.,v.y)).a+.46*weather(vec2(k*11.,v.y)).g;
      float h=p.y-fold;
      float haze=exp(-abs(h)*9.)*(1.-smoothstep(.0,.072,h));
      float glow=exp(-abs(h)*24.)*(1.-smoothstep(-.01,.026,h));
      float veil=exp(-abs(h+.081+.038*sin(x*17.+2.*t))*27.);
      vec3 tint=mix(vec3(.06,.84,.71),vec3(.28,.49,.98),smoothstep(.18,.85,abs(sin(x*4.+t))));
      return (tint*(.51*haze+.31*glow)+vec3(.41,.19,.65)*veil*.54)
        *(.65+.74*stria+.25*sin(8.*x+t));
    }
    vec3 stars(vec2 p) {
      vec2 q=p*68.;
      vec2 id=floor(q);
      float rnd=hash(id);
      vec2 d=fract(q)-.16-.68*vec2(hash(id+7.),hash(id-61.));
      float pulse=.76+.24*sin(clock*1.49+314.*rnd);
      float star=1.-smoothstep(.02,.085,length(d));
      return vec3(.78,.94,1.)*star*smoothstep(.91,.99,rnd)*pulse;
    }
    void main(){
      vec2 p=uv*extent;
      vec2 light=p-sun;
      float x=light.x, y=light.y;
      float spring=seasons.x, summer=seasons.y, autumn=seasons.z, winter=seasons.w;
      vec2 ray=vec2(x,p.y-body.x);
      float radius=body.y;
      float r=length(ray);
      float opening=lobe(0.,(.23+.06*summer)*extent.y,x);
      float t=drift+.082*travel;
      float f=smoothstep(0.,5.,detail);
      float low=smoothstep(.0,.58,uv.y);
      vec3 base=mix(c[0], c[1], min(1.,uv.y*(1.84+.85*autumn)));
      vec3 col=base;
      if(winter<1.){
        float angle=atan(ray.y,ray.x);
        float shafts=weather(vec2(angle*.28,clock*.002)).a+.5*weather(vec2(angle*.91,.76)).a;
        float radial=.35-.14*summer;
        col=mix(col,c[2],sat(.79*exp(-r/radial)+shafts*.25*exp(-r*4.)));
        col+=vec3(1.,.87,.61)*(.27*exp(-r*11.)+.14*exp(-r*4.));
        if(summer>0.){
          col+=summer*vec3(.09,.14,.15)*pow(abs(cos(angle*6.)),48.)*exp(-r*8.);
          float arc=length(vec2(x+.23*extent.y,uv.y*extent.y-.76*extent.y))/extent.y-.559;
          col+=vec3(lobe(.008,.009,arc),lobe(.0,.008,arc),lobe(-.008,.009,arc))*.095*summer;
        }
      }
      vec3 disc=vec3(1.,1.,.964);
      if(winter>0.){
        vec3 night=base+aurora(vec2(x,uv.y))+stars(p);
        night+=vec3(.23,.51,.69)*(.56*exp(-r*10.)+.61*exp(-r*33.));
        col=mix(col,night,winter);
        vec2 moon=ray/radius;
        float seas=weather(moon*.24+.45).a+.42*weather(moon*.69+.15).a;
        vec3 moonlight=c[3]-vec3(.16,.10,.035)*smoothstep(.015,.09,seas);
        moonlight+=vec3(.12,.1,.04)*(1.-smoothstep(-.76,.39,moon.x+moon.y));
        disc=mix(disc,moonlight,winter);
      }
      col=mix(col,disc,1.-smoothstep(radius-.0009,radius+.0009,r));
      // Pencil-thin high-altitude wisps and flecks.
      vec4 wisps=weather(vec2(x*.62+t*.05, y*3.9)+.8);
      vec4 streak=weather(vec2(x*.94+t*.09,y*13.7)+wisps.ba*.25);
      float cloudlets=smoothstep(.27,.31,wisps.b+.4*wisps.a+.36*streak.g+.42*streak.r);
      col=mix(col, mix(c[4],c[5],low), cloudlets*f*(.46-.35*winter));
      // Distant cloud bank and thin streaks in front of it.
      // Distinct silhouettes: spring mist, summer towers, glowing autumn
      // banks, and a low winter shelf with room for the northern lights.
      float tower=lobe(-.53,.18,x)+lobe(.45,.16,x);
      float profile=dot(seasons,vec4(.044*tower-.023,.155*tower-.055,.015,-.135));
      float gap=opening*(.175-.085*winter-.015*summer);
      float offset=weatherIndex*.77-1.54;
      float depth=(p.y-sun.y)/extent.y;
      // Track cloud height relative to the bridge, even at extreme zoom.
      float layer=uv.y-(track/extent.y-.2733)+profile*strength-gap;
      float rough=dot(seasons,vec4(.81,1.13,1.,.69));
      vec3 n=field(vec2((x+t*.105)*.69+offset, depth*.82),1.);
      float farH = layer+.01+strength*(.179+.33*n.x*rough);
      farH=mix(farH,min(farH,(ray.y-radius*.44)/extent.y),smoothstep(.66,1.,opening));
      vec3 farCol=paint(farH,.24*n.y,c[3],c[4],mix(c[5],c[4],.28),mix(c[6],c[5],.49));
      col=mix(col,farCol,smoothstep(-.001,.001,farH));
      vec2 flow=vec2(t*.15,0.);
      vec4 v=weather(vec2(x*1.14,y*10.)+flow+.19);
      vec4 u=weather(vec2(x*.75,y*5.)+flow+.17);
      float wisp=smoothstep(.245,.268,u.b*.95+v.b*.39+v.a*.17+v.g*.22);
      col=mix(col, mix(c[4],c[5],sat(abs(x))),wisp*f*(.63-.45*winter)*smoothstep(-.245,-.04,y));
      vec3 m=field(vec2((x+t*.255)*.88+offset,depth*1.08),2.3);
      float h=layer-.013+strength*(.133+.32*m.x*rough);
      h=mix(h,min(h,(ray.y-radius*.92)/extent.y),smoothstep(.63,1.,opening));
      vec3 high=paint(h,.36*m.y, c[4],c[5],c[6],mix(c[7],c[8],.37));
      high+=m.z*.046*f;
      high=mix(high,c[6],.12+.23*autumn);
      col=mix(col,high,smoothstep(-.001,.001,h));
      vec3 b=field(vec2((x+t*.46)*1.49+offset,depth*1.68),4.9);
      h=uv.y-track/extent.y+.245+min(profile*.52,.0)-gap*.48+strength*(.19*b.x*rough+.056);
      vec3 red=paint(h,.215*b.y,c[5],c[6],mix(c[7],c[8],.30),mix(c[8],c[10],.29));
      col=mix(col,red,smoothstep(-.001,.001,h));
      if(winter<1.){
        float halo=exp(-r*5.)+.27*exp(-r*14.);
        col=mix(col,c[3],dot(seasons,vec4(.34,.28,.48,0.))*halo*smoothstep(radius,radius+.012,r));
        col+=autumn*vec3(.26,.11,.005)*exp(-abs(x)*6.)*smoothstep(.0,.20,ray.y);
      }
      // The valley is a reservoir of diffused sunlight under the bridge.
      float haze=smoothstep(.035,.337,y);
      col=mix(col,mix(c[5],c[2],sin(1.6+light.x*3.)*.32+.4),haze*(.42-.20*winter));
      vec3 valley=field(vec2((x+t*.84)*1.82,y*2.92),5.2);
      h=p.y-track+.013 + strength*(valley.x*.151 + .022*cos(x*11.));
      vec3 fog=paint(h,.133*valley.y,c[4],c[5],mix(c[7],c[9],.55),c[9]);
      col=mix(col,fog,smoothstep(-.001,.001,h)*.76);
      vec4 train=texture2D(railway,uv);
      col=mix(col,train.rgb,train.a);
      // Near clouds may mask the piers, but leave a window at the locomotive.
      if(p.y>track-.24){
        vec3 fore=field(vec2((x+travel*1.21+drift*.37)*1.02,(p.y-track)*1.66),7.8);
        float atEngine=lobe(engine,.201,p.x);
        float bank=p.y-track-.108+.053+strength*(.254*fore.x+.029*sin(x*8.+travel*9.));
        bank-=atEngine*.072;
        bank=mix(bank,min(bank,p.y-track-.024),smoothstep(.66,1.,atEngine));
        vec3 front=paint(bank,.166*fore.y,c[5],mix(c[5],c[9],.32),c[9],c[10]);
        front=mix(front,c[11],.43*smoothstep(.081,.286,bank));
        col=mix(col,front,smoothstep(-.0013,.0013,bank));
        vec3 last=field(vec2((x+travel*1.76+drift*.6)*1.49,p.y*2.29),8.4);
        float edge = p.y-track-.25+strength*(last.x*.179+.021*cos(x*7.+travel*11.));
        vec3 near=paint(edge,last.y*.16,c[9],c[10],mix(c[10],c[11],.5),c[11]);
        col=mix(col,near,smoothstep(-.0018,.0018,edge));
      }
      float vgn=dot(uv-.5,uv-.5);
      col *= 1.018-.32*vgn;
      float grain = (hash(gl_FragCoord.xy)-.5)*grainAmount;
      gl_FragColor=vec4(col+grain,1.);
    }`;

  function makeRenderer(canvas) {
    const gl = canvas.getContext('webgl', {
      alpha:false, antialias:false, depth:false, stencil:false, preserveDrawingBuffer:false
    });
    if(!gl) return null;
    function shader(type, source) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh,source);
      gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const loc = {};
    for(const key of ['extent','sun','clock','drift','travel','strength','detail','track','engine',
      'c[0]','atlas','railway','grainAmount','body','seasons','weatherIndex']) {
      loc[key]=gl.getUniformLocation(program,key);
    }
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,-1,3,3,-1]),gl.STATIC_DRAW);
    const point=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    function texture(i,name,wrapping) {
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S,wrapping);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T,wrapping);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.uniform1i(loc[name],i);
    }
    texture(0,'atlas',gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,SIZE,SIZE,0,gl.RGBA,gl.UNSIGNED_BYTE,buildWeather());
    texture(1,'railway',gl.CLAMP_TO_EDGE);
    return (s) => {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,s.railCanvas);
      gl.uniform2f(loc.extent,s.width/900,s.height/900);
      gl.uniform2f(loc.sun,s.sunX/900,s.sunY/900);
      gl.uniform2f(loc.body,s.discY/900,s.discRadius/900);
      gl.uniform4fv(loc.seasons,s.weights);
      gl.uniform1f(loc.weatherIndex,s.weather);
      gl.uniform1f(loc.track,s.railY/900);
      gl.uniform1f(loc.engine,s.engineX/900);
      gl.uniform1f(loc.clock,s.time);
      gl.uniform1f(loc.travel,s.travel/900);
      gl.uniform1f(loc.drift,s.drift/900);
      gl.uniform1f(loc.strength,s.params.clouds);
      gl.uniform1f(loc.detail,s.params.detail);
      gl.uniform1f(loc.grainAmount,s.grain*.055);
      gl.uniform3fv(loc['c[0]'],s.rgb);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }
  window.makeSky=makeRenderer;
})();
