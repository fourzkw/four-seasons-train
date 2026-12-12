// build.mjs embeds the MP3s. Only the selected song is sent to the decoder.
window.createMusicPlayer = function(ui){
  'use strict';
  const {$,t,tool,tooltip,notify,ride}=ui;
  const songs=[
    ...(window.trainGuestTracks || []),
    {cn:'四季列车',en:'Four Seasons Train',artist:null,length:48,src:'./music/cloud-express.mp3',initial:true}
  ];
  const audio=$('bgm');
  const volume=$('volume'), seek=$('seek');
  const clock=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
  let index=songs.findIndex(song=>song.initial);
  let wanted=true, blocked=false, failed=false, lastVolume=Number(volume.value);
  let fading=0, switchTimer=0, generation=0;
  let gain=null;
  // Some mobile browsers only expose programmatic volume via Web Audio.
  audio.volume=lastVolume/100;
  if(Math.abs(audio.volume-lastVolume/100)>.01){
    const Context=window.AudioContext || window.webkitAudioContext;
    if(Context){
      const context=new Context();
      const source=context.createMediaElementSource(audio);
      gain=context.createGain();
      source.connect(gain).connect(context.destination);
      context.onstatechange=playIcon;
    }
  }
  function output(value){
    if(gain) gain.gain.value=value;
    else audio.volume=Math.min(1,Math.max(0,value));
  }
  function ramp(to,ms){
    cancelAnimationFrame(fading);
    const from=gain ? gain.gain.value : audio.volume;
    const start=performance.now();
    function tick(){
      const k=Math.min(1,(performance.now()-start)/ms);
      output(from+(to-from)*k);
      if(k<1) fading=requestAnimationFrame(tick);
    }
    tick();
  }
  function slider(input){
    input.style.setProperty('--v',100*input.valueAsNumber/Number(input.max)+'%');
  }
  function level(){
    const value=volume.valueAsNumber;
    if(value) lastVolume=value;
    $('volumeNum').textContent=value+'%';
    slider(volume);
    if(!switchTimer){
      cancelAnimationFrame(fading);
      output(value/100);
    }
    if(value) tool('musicMute','sound','音乐静音','Mute music');
    else tool('musicMute','mute','恢复音乐音量','Unmute music');
    $('musicToggle').classList.toggle('silent',!value);
  }
  function position(){
    const duration=Number.isFinite(audio.duration)?audio.duration:songs[index].length;
    seek.max=duration;
    seek.value=audio.currentTime;
    slider(seek);
    $('elapsed').textContent=clock(audio.currentTime);
    $('duration').textContent=clock(Math.round(duration));
    seek.setAttribute('aria-valuetext',clock(audio.currentTime)+' / '+clock(Math.round(duration)));
  }
  function playIcon(){
    const active=wanted && !audio.paused && !blocked && !failed &&
      (!gain || gain.context.state==='running');
    $('musicToggle').classList.toggle('playing',active);
    $('musicPanel').classList.toggle('playing',active);
    if(active) tool('musicPlay','pause','暂停音乐','Pause music');
    else tool('musicPlay','play','播放音乐','Play music');
  }
  const buttons=songs.map((song,i)=>{
    const btn=document.createElement('button');
    btn.innerHTML='<span class="trackNo"></span><span class="trackName"></span><small></small><time></time>';
    btn.querySelector('.trackNo').textContent=String(i+1).padStart(2,'0');
    btn.querySelector('time').textContent=clock(song.length);
    btn.onclick=()=>select(i);
    $('songs').appendChild(btn);
    return btn;
  });
  function mark(){
    buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',i===index));
    const name=t(songs[index].cn,songs[index].en);
    tooltip($('musicToggle'),t('背景音乐 · ','Music · ')+name);
  }
  function repeatIcon(){
    $('repeatSong').setAttribute('aria-pressed',audio.loop);
    if(audio.loop) tool('repeatSong','one','单曲循环','Repeat one',true);
    else tool('repeatSong','cycle','列表循环','Repeat all',true);
  }
  function labels(){
    $('musicTitle').textContent=t('背景音乐','Music');
    tool('musicToggle','note','背景音乐','Music');
    tool('closeMusic','close','关闭音乐面板','Close player');
    tool('previous','previous','上一首','Previous track');
    tool('next','next','下一首','Next track');
    tooltip(volume,t('音乐音量','Music volume'));
    tooltip(seek,t('播放进度','Track position'));
    buttons.forEach((btn,i)=>{
      const song=songs[i];
      btn.querySelector('.trackName').textContent=t(song.cn,song.en);
      btn.querySelector('small').textContent=song.artist||t('原版','Original');
      btn.title=song.en+' · '+(song.artist||t('原版','Original'));
    });
    mark();playIcon();repeatIcon();level();position();
  }
  function allowed(){
    return wanted && !document.hidden && !ride.paused;
  }
  function sync(){
    if(switchTimer) return;
    const request=++generation;
    if(!allowed()){
      audio.pause();
      playIcon();
      return;
    }
    if(gain && gain.context.state!=='running') gain.context.resume().catch(()=>{});
    if(!audio.paused && !failed) return;
    if(failed){audio.load();failed=false;}
    audio.play().catch(error=>{
      if(request!==generation || error.name==='AbortError') return;
      blocked=error.name==='NotAllowedError';
      if(!blocked){
        failed=true;
        notify(t('音乐暂时无法播放','Music is unavailable'));
      }
      playIcon();
    });
  }
  function load(){
    switchTimer=0;
    ++generation;
    failed=blocked=false;
    cancelAnimationFrame(fading);
    output(volume.valueAsNumber/100);
    audio.src=songs[index].src;
    position();
    sync();
  }
  function select(i){
    const playing=!audio.paused;
    index=(i+songs.length)%songs.length;
    wanted=true;
    mark();
    clearTimeout(switchTimer);
    if(playing && !document.hidden){
      ramp(0,125);
      switchTimer=setTimeout(load,145);
    } else load();
  }
  audio.onplaying=()=>{
    blocked=failed=false;
    if(!switchTimer){output(0);ramp(volume.valueAsNumber/100,420);}
    playIcon();
  };
  audio.onpause=playIcon;
  audio.onended=()=>{if(wanted && !switchTimer) select(index+1);};
  audio.ontimeupdate=audio.onloadedmetadata=position;
  $('previous').onclick=()=>select(index-1);
  $('next').onclick=()=>select(index+1);
  $('musicPlay').onclick=()=>{
    wanted=audio.paused || blocked || failed;
    if(wanted && ride.paused) $('play').click();
    sync();
  };
  $('repeatSong').onclick=()=>{audio.loop=!audio.loop;repeatIcon();};
  $('musicMute').onclick=()=>{volume.value=volume.valueAsNumber?0:lastVolume;level();};
  volume.oninput=level;
  seek.oninput=()=>{
    if(audio.readyState && !switchTimer) audio.currentTime=seek.valueAsNumber;
    position();
  };
  // Never undo an explicit pause when the browser asks for a first gesture.
  function unlock(){
    if(allowed() && !failed && (blocked || audio.paused || (gain && gain.context.state!=='running'))) sync();
  }
  for(const event of ['pointerup','keydown','click']) document.addEventListener(event,unlock,true);
  document.addEventListener('visibilitychange',sync);
  load();
  return {labels,sync};
};
