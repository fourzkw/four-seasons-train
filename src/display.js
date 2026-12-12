// The host may rotate later than the first frame, or never (a locked phone).
// Rotate the whole stage, including hit targets, only while its host is tall.
(() => {
  'use strict';
  const root=document.documentElement;
  const mobile=matchMedia('(pointer: coarse)').matches ||
    /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent);
  function fit(){
    root.toggleAttribute('data-turned',mobile && innerHeight>innerWidth);
  }
  fit();
  window.addEventListener('resize',fit);
  window.addEventListener('pageshow',fit);

  window.trainDisplay={mobile,fit,native:false,immersed:false};
})();
