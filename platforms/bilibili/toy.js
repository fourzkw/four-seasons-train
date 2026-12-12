// The optional Toy bridge is only bundled for Bilibili and the portable page.
(() => {
  'use strict';
  const {mobile,fit}=window.trainDisplay;
  if(!mobile) return;
  let container=null, immersed=false;
  function request(active){
    return container.setContainerMode({
      orientation:active?'landscape':'auto',
      immersive:active
    });
  }
  window.trainDisplay={
    mobile,fit,
    get native(){return !!container;},
    get immersed(){return immersed;},
    request
  };

  async function connect(){
    const sdk=window.toy;
    if(!sdk?.setContainerMode) return;
    let unsubscribe;
    try {
      if(sdk.isSupport && !await sdk.isSupport('setContainerMode')) return;
      // A resolved request does not confirm rotation. Use the host's actual
      // mode for the button, and the laid-out stage for canvas dimensions.
      unsubscribe=sdk.onContainerChange(state=>{
        immersed=!!state.immersive;
        fit();
        window.dispatchEvent(new Event('traincontainerchange'));
      });
      container=sdk;
      await request(true);
    } catch {
      container=null;
      immersed=false;
      unsubscribe?.();
      window.dispatchEvent(new Event('traincontainerchange'));
    }
  }
  if(window.toy) connect();
  else if(location.protocol==='https:' && /(^|\.)bilibili(toy)?\.com$/i.test(location.hostname)){
    // Keep the local portable edition completely offline.
    const sdk=document.createElement('script');
    sdk.src='https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js';
    sdk.async=true;
    sdk.onload=connect;
    document.head.appendChild(sdk);
  }
})();
