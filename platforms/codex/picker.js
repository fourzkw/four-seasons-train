const $=selector=>document.querySelector(selector);
const frame=$('#view');
const textarea=$('textarea');
let timer,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
let selected=Object.hasOwn(themes,location.hash.slice(1)) ? location.hash.slice(1) : 'autumn';
function send(change){
  frame.contentWindow.postMessage({type:'four-seasons/apply',options:change},'*');
}
function layout(){
  const compact=innerWidth<661 || innerHeight<=550;
  send({height:compact ? -.16 : -.09,zoom:compact?.7:.83});
}
function pick(season,initial=false){
  selected=season;
  const t=themes[season];
  for(const key of ['ink','surface','accent','skill']) document.body.style.setProperty('--'+key,t[key]);
  for(const button of $('nav').children) button.setAttribute('aria-pressed',String(button.dataset.season===season));
  $('.chips').replaceChildren(...[t.accent,t.skill,t.added,t.removed].map(color=>{
    const chip=document.createElement('i');
    chip.style.background=color;
    return chip;
  }));
  const variant=t.variant==='light'?'浅色':'深色';
  $('#notice').textContent='Codex 设置 → 外观 → '+variant+'主题 → 导入主题';
  $('#download').href='./cli/train-'+season+'.tmTheme';
  textarea.value=t.payload;
  textarea.hidden=true;
  clearTimeout(timer);
  $('#copy').textContent='复制桌面主题';
  send({season,instant:initial,loop:'off',paused});
}
for(const [season,t] of Object.entries(themes)){
  const btn=document.createElement('button');
  btn.dataset.season=season;
  btn.append(t.name);
  const label=document.createElement('span');
  label.textContent=t.label;
  btn.append(label);
  btn.onclick=()=>pick(season);
  $('nav').append(btn);
}
function playback(){
  const name=paused?'继续行驶':'暂停画面';
  $('#pause').title=name;
  $('#pause').setAttribute('aria-label',name);
  $('#pause path').setAttribute('d',paused?'M5 3L17 10L5 17Z':'M5 3h3v14H5zM12 3h3v14h-3z');
  send({paused});
}
$('#pause').onclick=()=>{paused=!paused;playback();};
$('#copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(textarea.value);
    $('#copy').textContent='已复制 ✓';
    clearTimeout(timer);
    timer=setTimeout(()=>$('#copy').textContent='复制桌面主题',2100);
  }catch{
    textarea.hidden=false;
    textarea.select();
    $('#copy').textContent='请复制下方内容';
  }
};
frame.onload=()=>{layout();pick(selected,true);playback();};
addEventListener('resize',layout);
frame.srcdoc=scene;
