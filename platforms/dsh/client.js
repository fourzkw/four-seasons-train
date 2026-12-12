window.__ModuleLoader__.load({
  id:'dsh-plugin-four-seasons-train',
  factory(){
    const page=/* BACKGROUND_HTML */'';
    const sheet=/* THEME_CSS */'';
    const memory='four-seasons-train:v1';
    const seasons=['spring','summer','autumn','winter'];
    const defaults={season:'autumn',loop:'smooth',strength:40,speed:80,enabled:true,paused:false};
    function preferences(){
      const prefs={...defaults};
      try{
        const data=JSON.parse(localStorage.getItem(memory));
        if(seasons.includes(data?.season)) prefs.season=data.season;
        if(['off','smooth','gate'].includes(data?.loop)) prefs.loop=data.loop;
        for(const key of ['speed','strength']){
          if(Number.isInteger(data?.[key])) prefs[key]=Math.max(0,Math.min(key==='speed'?200:90,data[key]));
        }
        for(const key of ['paused','enabled']) if(typeof data?.[key]==='boolean') prefs[key]=data[key];
      }catch{}
      return prefs;
    }
    function mount(){
      const prefs=preferences();
      const style=document.createElement('style');
      style.textContent=sheet;
      const scenery=document.createElement('iframe');
      scenery.id='fst-sky';
      scenery.title='四季列车背景';
      scenery.tabIndex=-1;
      scenery.setAttribute('aria-hidden','true');
      scenery.setAttribute('sandbox','allow-scripts');
      const dock=document.createElement('div');
      dock.id='fst-dock';
      dock.innerHTML=`
        <button type="button" id="fst-toggle" aria-label="四季列车" title="四季列车" aria-expanded="false" aria-controls="fst-controls">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M12 4v7M8 18l-3 3m11-3 3 3M8 14.5h1m6 0h1"/>
          </svg>
        </button>
        <section id="fst-controls" aria-label="四季列车主题" hidden>
          <header><strong>四季列车</strong><button aria-label="关闭主题面板" type="button" id="fst-close">×</button></header>
          <div class="fst-stations">${['春','夏','秋','冬'].map((name,i)=>'<button type="button" data-season="'+seasons[i]+'">'+name+'</button>').join('')}</div>
          <label>四季循环<select name="loop"><option value="off">固定</option><option value="smooth">无感</option><option value="gate">破壁</option></select></label>
          <label>背景浓度<input name="strength" type="range" min="0" max="90"></label>
          <label>列车速度<input name="speed" type="range" min="0" max="200"></label>
          <footer><label><input name="enabled" type="checkbox">显示背景</label><button type="button" id="fst-pause"></button></footer>
        </section>`;
      const byId=id=>dock.querySelector('#fst-'+id);
      const panel=byId('controls'), toggle=byId('toggle');
      const stations=dock.querySelectorAll('[data-season]');
      const controls=dock.querySelectorAll('[name]');
      function send(options){
        scenery.contentWindow?.postMessage({type:'four-seasons/apply',options},'*');
      }
      function render(initial=false,pick=false){
        const {enabled,paused,strength,speed,loop,season}=prefs;
        document.body.classList.toggle('fst-active',enabled);
        scenery.style.opacity=String(strength/100);
        if(enabled && !scenery.isConnected) document.body.prepend(scenery);
        if(!enabled) scenery.remove();
        for(const el of controls){
          if(el.type==='checkbox') el.checked=enabled;
          else el.value=prefs[el.name];
        }
        for(const el of stations) el.setAttribute('aria-pressed',String(el.dataset.season===season));
        byId('pause').textContent=paused?'继续行驶':'暂停行驶';
        if(enabled) send({...(initial||pick?{season}:{}),loop,speed:speed/100,paused,instant:initial});
        if(!initial){try{localStorage.setItem(memory,JSON.stringify(prefs));}catch{}}
      }
      function show(open){
        panel.hidden=!open;
        toggle.setAttribute('aria-expanded',String(open));
      }
      toggle.onclick=()=>show(panel.hidden);
      byId('close').onclick=()=>show(false);
      byId('pause').onclick=()=>{prefs.paused=!prefs.paused;render();};
      for(const btn of stations) btn.onclick=()=>{
        prefs.season=btn.dataset.season;
        prefs.enabled=true;
        render(false,true);
      };
      for(const el of controls) el.oninput=()=>{
        prefs[el.name]=el.type==='checkbox'?el.checked:el.type==='range'?el.valueAsNumber:el.value;
        render();
      };
      const outside=e=>{if(!dock.contains(e.target)) show(false);};
      const key=e=>{if(e.key==='Escape' && !panel.hidden){show(false);toggle.focus();}};
      function syncStation(event){
        if(event.source!==scenery.contentWindow || event.data?.type!=='four-seasons/season') return;
        if(!seasons.includes(event.data.season)) return;
        prefs.season=event.data.season;
        for(const button of stations) button.setAttribute('aria-pressed',String(button.dataset.season===prefs.season));
      }
      window.addEventListener('message',syncStation);
      document.addEventListener('pointerdown',outside,true);
      dock.addEventListener('keydown',key);
      document.head.append(style);
      document.body.append(dock);
      scenery.onload=()=>render(true);
      scenery.srcdoc=page;
      render(true);
      return ()=>{
        window.removeEventListener('message',syncStation);
        document.removeEventListener('pointerdown',outside,true);
        document.body.classList.remove('fst-active');
        scenery.onload=null;
        scenery.remove();dock.remove();style.remove();
      };
    }
    return {apply(ctx){ctx.effect(mount,'four-seasons-train.theme');}};
  }
});
