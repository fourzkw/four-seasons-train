(() => {
  const $=id=>document.getElementById(id);
  const send=trainManager.send;
  const colors={spring:['#9e4666','#ffe3ee'],summer:['#27735b','#dbf6e3'],autumn:['#9a4628','#ffe8cc'],winter:['#365b91','#dfecff']};
  let state;
  const ranges=[
    ['strength','画面浓度',5,48,1,'%'],['speed','列车速度',0,3,.05,'×'],['clouds','云层起伏',.1,1.55,.05,''],
    ['zoom','视角缩放',.5,1.45,.05,'×'],['height','垂直位置',-.18,.13,.01,''],
    ['wind','风速',0,2,.05,''],['detail','云层细节',0,8,.1,'']
  ];
  function change(key,value){
    if(!state) return;
    state[key]=value;
    draw();
    send('change',state);
  }
  function draw(){
    const {loop,season,enabled,paused,protect}=state;
    const [tone,pale]=colors[season];
    document.body.style.setProperty('--pale',pale);
    document.body.style.setProperty('--accent',tone);
    $('enabled').setAttribute('aria-checked',String(enabled));
    $('enabled').querySelector('span').textContent=enabled?'主题已开':'主题已关';
    $('pause').textContent=paused?'继续行驶':'暂停行驶';
    $('protect').checked=protect;
    $('stay').disabled=loop==='off';
    if(![...$('fps').options].some(o=>o.value===String(state.fps))) $('fps').add(new Option(state.fps+' FPS',state.fps));
    for(const key of ['manual','stay','fps']) $(key).value=state[key];
    for(const button of document.querySelectorAll('nav button')) button.setAttribute('aria-pressed',String(button.dataset.season===season));
    for(const btn of $('loop').children) btn.setAttribute('aria-pressed',String(btn.value===loop));
    for(const [key,,lo,hi,step,unit] of ranges){
      $(key).value=state[key];
      $(key).style.setProperty('--filled',((state[key]-lo)/(hi-lo)*100)+'%');
      $(key+'Value').value=state[key].toFixed(step===1?0:step===.1?1:2)+unit;
    }
  }
  ranges.forEach(([key,label,lo,hi,step],i)=>{
    const row=document.createElement('label');
    row.className='range';
    row.innerHTML=label+'<input type="range" id="'+key+'" min="'+lo+'" max="'+hi+'" step="'+step+'"><output id="'+key+'Value"></output>';
    $(i<3?'mainRanges':'extraRanges').append(row);
    $(key).oninput=()=>change(key,$(key).valueAsNumber);
  });
  for(const btn of document.querySelectorAll('nav button')) btn.onclick=()=>change('season',btn.dataset.season);
  for(const btn of $('loop').children) btn.onclick=()=>change('loop',btn.value);
  for(const key of ['fps','stay','manual']) $(key).onchange=()=>change(key,key==='manual'?$(key).value:Number($(key).value));
  $('enabled').onclick=()=>change('enabled',!state.enabled);
  $('pause').onclick=()=>change('paused',!state.paused);
  $('protect').onchange=()=>change('protect',$('protect').checked);
  for(const name of ['reset','hide','exit']) $(name).onclick=()=>send(name,true);
  window.trainPanel=options=>{state={...options};draw();};
  window.trainStatus=value=>{
    $('state').textContent=value;
    $('state').dataset.active=value.startsWith('已贴合')?'yes':'no';
  };
  document.querySelector('details').ontoggle=e=>{
    if(e.target.open) e.target.scrollIntoView({block:'end'});
  };
})();
