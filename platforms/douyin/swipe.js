// Keep gestures confined to the sky. Native sliders, the whistle and panels
// retain pointer ownership, including when the viewport is quarter-turned.
(() => {
  const stage=document.getElementById('landscape');
  let start=null, suppressUntil=0;
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    suppressUntil=0;
    if(e.target.id!=='scene') return;
    start={id:e.pointerId,x:e.clientX,y:e.clientY};
    e.target.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointercancel',e=>{
    if(e.pointerId===start?.id) start=null;
  });
  stage.addEventListener('pointerup',e=>{
    if(e.pointerId!==start?.id) return;
    const dx=e.clientX-start.x, dy=e.clientY-start.y;
    start=null;
    const turned=document.documentElement.hasAttribute('data-turned');
    const along=turned ? dy : dx, across=turned ? dx : dy;
    if(Math.abs(along)<Math.max(44,Math.abs(across)*1.6)) return;
    const keys=Object.keys(express.seasons);
    const next=(keys.indexOf(express.destination)+(along<0?1:-1)+keys.length)%keys.length;
    express.select(keys[next]);
    suppressUntil=performance.now()+450;
  });
  stage.addEventListener('click',e=>{
    if(e.target.id==='scene' && performance.now()<suppressUntil) e.stopImmediatePropagation();
  },true);
})();
