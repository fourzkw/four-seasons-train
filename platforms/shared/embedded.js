// The sandbox receives only numeric scene controls, never chat or file data.
window.addEventListener('message',event=>{
  if(event.source!==window.parent || event.data?.type!=='four-seasons/apply') return;
  window.trainBackdrop.apply(event.data.options);
});
window.addEventListener('seasonchange',()=>{
  window.parent.postMessage({type:'four-seasons/season',season:express.destination},'*');
});
