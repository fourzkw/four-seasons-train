window.__ModuleLoader__.load({
  id:'dsh-plugin-four-seasons-train',
  factory(require){
    const {createElement:h,useMemo}=require('react');
    const id='four-seasons-train';
    const page=/* BACKGROUND_HTML */'';
    const sheet=/* THEME_CSS */'';
    const createAudio=/* DSH_AUDIO */null;
    const memory='four-seasons-train:v1';
    const seasons=['spring','summer','autumn','winter'];
    const pct=n=>n+'%';
    const multiple=n=>(n/100).toFixed(2)+'×';
    // Display units stay in storage. Only the renderer consumes ratios.
    const ranges={
      strength:['背景浓度',0,100,40,pct],
      speed:['列车速度',0,300,80,multiple],
      stay:['每季停留',15,600,60,n=>n+' 秒'],
      zoom:['视角缩放',50,145,75,multiple],
      height:['轨道高度',-18,13,0,n=>n===0?'默认':(n<0?'↑ ':'↓ ')+pct(Math.abs(n))],
      clouds:['云层起伏',10,155,100,pct],
      detail:['云层细节',0,8,7,n=>n.toFixed(1),.1],
      wind:['风速',0,200,100,multiple],
      brightness:['亮度',50,150,100,pct],
      saturation:['饱和度',0,200,100,pct],
      blur:['背景模糊',0,12,0,n=>n+' px'],
      fps:['帧率上限',10,60,24,n=>n+' FPS'],
      volume:['环境音量',0,100,25,pct]
    };
    const choices={
      loop:['四季循环',{off:'固定',smooth:'无感',gate:'破壁'}],
      manual:['手动换季',{instant:'直接',smooth:'无感',gate:'破壁'}]
    };
    const switches={protect:'淡化文字区背景',eco:'窗口失焦时降低帧率',ambience:'车轮与风声'};
    const groups=[
      ['ride','行驶',['speed','loop','stay','manual']],
      ['scene','场景',['zoom','height','clouds','detail','wind']],
      ['display','显示',['strength','brightness','saturation','blur','protect']],
      ['play','性能与声音',['fps','eco','ambience','volume']]
    ];
    const defaults={season:'autumn',loop:'smooth',manual:'smooth',enabled:true,paused:false,protect:false,eco:false};
    for(const [key,spec] of Object.entries(ranges)) defaults[key]=spec[3];

    function preferences(){
      const prefs={...defaults};
      try{
        const data=JSON.parse(localStorage.getItem(memory));
        if(seasons.includes(data?.season)) prefs.season=data.season;
        for(const [key,[,options]] of Object.entries(choices)){
          if(typeof data?.[key]==='string' && Object.hasOwn(options,data[key])) prefs[key]=data[key];
        }
        for(const [key,[,min,max]] of Object.entries(ranges)){
          if(!Number.isFinite(data?.[key])) continue;
          const factor=1/(ranges[key][5] || 1);
          prefs[key]=Math.min(max,Math.max(min,Math.round(data[key]*factor)/factor));
        }
        for(const key of ['paused','enabled','protect','eco']){
          if(typeof data?.[key]==='boolean') prefs[key]=data[key];
        }
      }catch{}
      return prefs;
    }
    function trainIcon({size=16,className}={}){
      return h('svg',{className,width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
        strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},
        h('rect',{x:5,y:3,width:14,height:15,rx:4}),
        h('path',{d:'M5 11h14M12 4v7M8 18l-3 3m11-3 3 3M8 14.5h1m6 0h1'}));
    }
    function row(key,prefix){
      const field=prefix+key;
      if(ranges[key]){
        const [label,min,max,,,step=1]=ranges[key];
        return `<div class="fst-row">
          <label for="${field}">${label}</label>
          <input id="${field}" name="${key}" type="range" min="${min}" max="${max}" step="${step}">
          <output for="${field}"></output>
        </div>`;
      }
      if(choices[key]){
        const [label,options]=choices[key];
        return `<div class="fst-row">
          <span id="${field}-label">${label}</span>
          <div class="fst-modes" role="radiogroup" aria-labelledby="${field}-label">
            ${Object.entries(options).map(([value,text])=>`<label><input type="radio" name="${key}" value="${value}">${text}</label>`).join('')}
          </div></div>`;
      }
      return `<label class="fst-row fst-switch">${switches[key]}<input name="${key}" type="checkbox" role="switch"></label>`;
    }
    function markup(prefix){
      return `<header>
          <h2>四季列车</h2>
          <label class="fst-switch">显示背景<input type="checkbox" name="enabled" role="switch"></label>
        </header>
        <div class="fst-stations" role="group" aria-label="选择季节">
          ${['春樱','夏林','秋日','冬夜'].map((label,i)=>`<button type="button" data-season="${seasons[i]}">${label}</button>`).join('')}
        </div>
        <div class="fst-tabs" role="tablist" aria-label="列车设置">
          ${groups.map(([key,label])=>`<button type="button" role="tab" data-group="${key}" id="${prefix}tab-${key}" aria-controls="${prefix}page-${key}">${label}</button>`).join('')}
        </div>
        ${groups.map(([key,,fields])=>`<div role="tabpanel" class="fst-options" data-page="${key}" id="${prefix}page-${key}" aria-labelledby="${prefix}tab-${key}">
          ${fields.map(k=>row(k,prefix)).join('')}
        </div>`).join('')}
        <div class="fst-hint" role="status"></div>
        <footer>
          <button class="fst-reset" type="button">恢复本页默认</button>
          <button class="fst-pause" type="button" id="${prefix}pause"></button>
        </footer>`;
    }

    function mount(ctx){
      const prefs=preferences();
      const audio=createAudio();
      let ambience=false, audioError=false, serial=0;
      const views=new Map();
      const style=document.createElement('style');
      style.textContent=sheet;
      const scenery=document.createElement('iframe');
      scenery.id='fst-sky';
      scenery.title='四季列车背景';
      scenery.tabIndex=-1;
      scenery.setAttribute('aria-hidden','true');
      scenery.setAttribute('sandbox','allow-scripts');

      function updateAudio(){
        audio.update({speed:prefs.speed/100,wind:prefs.wind/100,volume:prefs.volume/100,
          paused:!prefs.enabled || prefs.paused});
      }
      function send(initial=false,pick=false){
        const {season,loop,manual,stay,speed,zoom,height,clouds,detail,wind,fps,paused,eco}=prefs;
        const options={
          loop,manual,stay,speed:speed/100,zoom:zoom/100,height:height/100,
          clouds:clouds/100,detail,wind:wind/100,paused,
          fps:eco && !document.hasFocus()?Math.min(12,fps):fps
        };
        if(initial || pick){
          options.season=season;
          options.instant=initial || manual==='instant';
        }
        scenery.contentWindow?.postMessage({type:'four-seasons/apply',options},'*');
      }
      const refresh=()=>{for(const update of views.values()) update();};
      function render(initial=false,pick=false){
        const {enabled,strength,blur,brightness,saturation,protect}=prefs;
        document.body.classList.toggle('fst-active',enabled);
        scenery.style.opacity=String(strength/100);
        scenery.style.filter=blur || brightness!==100 || saturation!==100
          ? `brightness(${brightness}%) saturate(${saturation}%) blur(${blur}px)` : 'none';
        scenery.classList.toggle('fst-protect',protect);
        if(enabled){
          if(!scenery.isConnected) document.body.prepend(scenery);
          else send(initial,pick);
        }else{
          scenery.remove();
          if(ambience){ambience=false;audio.disable();}
        }
        updateAudio();
        refresh();
        if(!initial){try{localStorage.setItem(memory,JSON.stringify(prefs));}catch{}}
      }
      function hint(group){
        if(group==='play'){
          if(audioError) return '无法启动声音，请重新开启车轮与风声。';
          if(!prefs.enabled || prefs.paused) return '列车运行时可开启声音。';
          return prefs.eco?'窗口失焦时最高 12 FPS，隐藏后暂停。':'声音仅在本次使用中开启，重启后默认静音。';
        }
        if(group==='scene') return '轨道高度向左调高，向右调低。';
        if(group==='display') return '淡化文字区可让对话和输入框更易阅读。';
        if(!prefs.enabled) return '开启背景或选择季节即可显示列车。';
        if(prefs.paused) return '动画已暂停。';
        if(prefs.loop==='off') return '保持当前季节。';
        return `每季停留 ${prefs.stay} 秒，${prefs.loop==='gate'?'穿过光门进入下一季':'平滑过渡到下一季'}。`;
      }
      // Each mounted tab gets its own form and keyboard focus. Only the scene
      // and preferences are shared, even if settings and a split pane coexist.
      function attach(host,side){
        const prefix=side?'fst-side-'+(++serial)+'-':'fst-';
        const panel=document.createElement('form');
        panel.className='fst-controls';
        panel.id=prefix+'controls';
        panel.setAttribute('aria-label','四季列车');
        panel.innerHTML=markup(prefix);
        panel.onsubmit=e=>e.preventDefault();
        const tabs=[...panel.querySelectorAll('[data-group]')];
        const pages=panel.querySelectorAll('[data-page]');
        const stations=panel.querySelectorAll('[data-season]');
        const controls=panel.querySelectorAll('input');
        const pause=panel.querySelector('.fst-pause');
        const note=panel.querySelector('.fst-hint');
        let group='ride';
        function show(key){
          group=key;
          for(const tab of tabs){
            const active=tab.dataset.group===key;
            tab.setAttribute('aria-selected',String(active));
            tab.tabIndex=active?0:-1;
          }
          for(const page of pages) page.hidden=page.dataset.page!==key;
          note.textContent=hint(group);
        }
        function update(){
          for(const el of controls){
            const key=el.name;
            if(el.type==='checkbox') el.checked=key==='ambience'?ambience:prefs[key];
            else if(el.type==='radio') el.checked=el.value===prefs[key];
            else{
              el.value=prefs[key];
              const text=ranges[key][4](prefs[key]);
              el.nextElementSibling.value=text;
              el.setAttribute('aria-valuetext',text);
            }
            el.disabled=(key==='stay' && prefs.loop==='off') ||
              (key==='ambience' && (!prefs.enabled || (prefs.paused && !ambience)));
          }
          for(const btn of stations) btn.setAttribute('aria-pressed',String(btn.dataset.season===prefs.season));
          note.textContent=hint(group);
          pause.disabled=!prefs.enabled;
          pause.textContent=prefs.paused?'继续行驶':'暂停行驶';
        }
        tabs.forEach((tab,index)=>{
          tab.onclick=()=>show(tab.dataset.group);
          tab.onkeydown=e=>{
            const target={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:tabs.length-1}[e.key];
            if(target===undefined) return;
            e.preventDefault();
            const next=tabs[(target+tabs.length)%tabs.length];
            next.focus();
            show(next.dataset.group);
          };
        });
        pause.onclick=()=>{prefs.paused=!prefs.paused;render();};
        panel.querySelector('.fst-reset').onclick=()=>{
          for(const key of groups.find(([key])=>key===group)[2]){
            if(key==='ambience'){audio.disable();ambience=audioError=false;}
            else prefs[key]=defaults[key];
          }
          render();
        };
        for(const btn of stations) btn.onclick=()=>{
          prefs.season=btn.dataset.season;
          prefs.enabled=true;
          render(false,true);
        };
        for(const el of controls) el.oninput=()=>{
          if(el.name==='ambience'){
            ambience=el.checked && audio.enable();
            audioError=el.checked && !ambience;
            if(!el.checked) audio.disable();
          }else prefs[el.name]=el.type==='checkbox'?el.checked:el.type==='range'?el.valueAsNumber:el.value;
          render();
        };
        show(group);
        update();
        views.set(panel,update);
        host.append(panel);
        return ()=>{views.delete(panel);panel.remove();};
      }
      function Controls({side=false}){
        const ref=useMemo(()=>{
          let release;
          return host=>{release?.();release=host?attach(host,side):null;};
        },[side]);
        return h('div',{className:side?'fst-side':'fst-settings',ref});
      }
      ctx.slots.inject('settings.section',()=>ctx.slots.register(
        {name:'settings.section',id,order:510,label:()=>'四季列车'},()=>h(Controls)
      ));
      ctx.slots.inject('settings.section.icon',()=>ctx.slots.register(
        {name:'settings.section.icon',id},trainIcon
      ));
      ctx.inject?.(['sidebarRightTabs'],scope=>{
        const tabId='dsh-plugin-four-seasons-train/controls';
        scope.effect(()=>scope.get('sidebarRightTabs').register({
          id:tabId,kind:id,priority:'extension',title:()=>'四季列车',
          guide:[{id:'controls',order:110,title:()=>'四季列车',description:()=>'调整列车、四季景观和声音',icon:trainIcon}]
        }),'four-seasons-train.tab');
        scope.slots.inject('sidebar.right.pane.tab',()=>scope.slots.register(
          {name:'sidebar.right.pane.tab',key:tabId},()=>h(Controls,{side:true})
        ));
      });

      function syncStation(event){
        if(!scenery.isConnected || event.source!==scenery.contentWindow || event.data?.type!=='four-seasons/season') return;
        if(!seasons.includes(event.data.season)) return;
        prefs.season=event.data.season;
        refresh();
      }
      const focusChange=()=>{if(prefs.eco && prefs.enabled) send();};
      window.addEventListener('message',syncStation);
      window.addEventListener('focus',focusChange);
      window.addEventListener('blur',focusChange);
      document.head.append(style);
      scenery.onload=()=>send(true);
      scenery.srcdoc=page;
      render(true);
      return ()=>{
        window.removeEventListener('message',syncStation);
        window.removeEventListener('focus',focusChange);
        window.removeEventListener('blur',focusChange);
        document.body.classList.remove('fst-active');
        for(const panel of views.keys()) panel.remove();
        views.clear();
        audio.dispose();
        scenery.onload=null;
        scenery.remove();style.remove();
      };
    }
    return {inject:['slots'],apply(ctx){ctx.effect(()=>mount(ctx),'four-seasons-train.theme');}};
  }
});
