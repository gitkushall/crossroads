import { state } from '../../shared/state.js';
import './radio.css';

// These are URLs, not imports of decoded audio. Only the current song is
// streamed, on demand, through the same master gain as the street sounds.
const songs=[
  {name:'Quay Lights',style:'Synthwave',url:new URL('./music/quay-lights.mp3',import.meta.url).href},
  {name:'Last Train',style:'UK garage',url:new URL('./music/last-train.mp3',import.meta.url).href},
  {name:'Sunday Market',style:'Downtempo',url:new URL('./music/sunday-market.mp3',import.meta.url).href}
];
const pref='crossroads-radio';
const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
const play=icon('M6 3.7Q6 2.4 7.3 3.1L21 11.4Q22 12 21 12.6L7.3 20.9Q6 21.6 6 20.3Z');
const pause=icon('M5 4H10V20H5ZM14 4H19V20H14Z');
const skip=icon('M3 4L16 12L3 20ZM17 4H20V20H17Z');
const folder=icon('M2 4H9L12 7H22V20H2ZM4 9V18H20V9ZM11 10H13V12.5H16V14.5H13V17H11V14.5H8V12.5H11Z');

export function createRadio(enableSound) {
  const panel=document.createElement('section');
  panel.id='car-radio';
  panel.hidden=true;
  panel.setAttribute('aria-label','Harbour FM');
  panel.innerHTML=`
    <div class="fm-row">
      <button id="fm-play" aria-keyshortcuts="P" title="Play or pause music (P)">${play}</button>
      <div class="fm-info" aria-live="polite">
        <small><i></i>Harbour FM</small><strong>Play music</strong>
      </div>
      <kbd>P</kbd>
      <button id="fm-next" title="Next track (])" aria-label="Next track" aria-keyshortcuts="]">${skip}</button>
    </div>
    <div class="fm-options">
      <button id="fm-prev" title="Previous track ([)" aria-label="Previous track" aria-keyshortcuts="[">${skip}</button>
      <input id="fm-volume" type="range" min="0" max="100" step="1" aria-label="Music volume" title="Music volume (− / +)">
      <output for="fm-volume"></output>
      <button id="fm-add" title="Play audio files from this device (O)" aria-label="Open music files" aria-keyshortcuts="O">${folder}<kbd>O</kbd></button>
    </div>
    <div class="fm-time"></div>
    <input id="fm-files" hidden type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac" multiple>`;
  document.body.append(panel);
  document.querySelector('#guide dl')?.insertAdjacentHTML('beforeend',`
    <div><dt>Play or pause music</dt><dd><kbd>P</kbd></dd></div>
    <div><dt>Previous or next track</dt><dd><kbd>[</kbd> <kbd>]</kbd></dd></div>
    <div><dt>Music volume</dt><dd><kbd>−</kbd> <kbd>+</kbd></dd></div>
    <div><dt>Open music files</dt><dd><kbd>O</kbd></dd></div>`);
  const get=s=>panel.querySelector(s);
  const toggle=get('#fm-play'), label=get('strong'), slider=get('#fm-volume'), files=get('#fm-files');
  const audio=new Audio();
  audio.preload='none';
  let tracks=songs, index=0, loaded=null, objectURL, gain, filter;
  let driving=false, inside, enabled=false, wanted=false, live=false, message='', request=0;
  slider.value=60;
  try {
    const data=JSON.parse(localStorage.getItem(pref));
    if(Number.isInteger(data?.index) && songs[data.index]) index=data.index;
    if(Number.isFinite(data?.volume)) slider.value=data.volume;
  } catch { /* Navigation and music still work with storage disabled. */ }
  function save() {
    try {
      localStorage.setItem(pref,JSON.stringify({index:index<songs.length?index:0,volume:slider.valueAsNumber}));
    } catch { /* Private browsing may block preferences. */ }
  }
  function volume() {
    const value=slider.valueAsNumber;
    get('output').textContent=value+'%';
    if(gain) gain.gain.setTargetAtTime(.76*(value/100)**1.45,gain.context.currentTime,.025);
  }
  function attach(ac,destination) {
    let source;
    try {source=ac.createMediaElementSource(audio);}
    catch {return;} // Keep the street mixer available on browsers without media routing.
    filter=ac.createBiquadFilter();
    filter.type='lowpass';
    filter.Q.value=.55;
    gain=ac.createGain();
    gain.gain.value=0;
    source.connect(filter).connect(gain).connect(destination);
    inside=undefined;
    volume();
  }
  function render() {
    const track=tracks[index], playing=wanted && enabled;
    panel.classList.toggle('on',playing);
    toggle.innerHTML=playing?pause:play;
    toggle.setAttribute('aria-label',playing?'Pause music':'Play music');
    label.textContent=message || (loaded ? track.name : 'Play music');
    label.title=track.name+' · '+track.style;
    get('small').lastChild.textContent=playing ? track.style : wanted?'Sound muted':'Harbour FM';
  }
  function failed(error) {
    if(error?.name==='AbortError') return;
    wanted=live=false;
    message=error?.name==='NotAllowedError'?'Tap play to resume':'Unavailable · Try next';
    render();
  }
  function sync() {
    const start=!!(gain && wanted && driving && enabled);
    if(start===live) return;
    live=start;
    const id=++request;
    if(!start) { audio.pause();return; }
    const track=tracks[index];
    if(track!==loaded) {
      if(objectURL) URL.revokeObjectURL(objectURL);
      objectURL=track.file?URL.createObjectURL(track.file):null;
      audio.src=objectURL || track.url;
      loaded=track;
      panel.style.setProperty('--played','0%');
    }
    // A rapid skip can interrupt the previous play promise.
    audio.play().catch(error=>{if(id===request) failed(error);});
  }
  function choose(next=index) {
    index=(next+tracks.length)%tracks.length;
    if(loaded!==tracks[index]) live=false;
    message='';
    if(!enabled) enableSound();
    wanted=enabled;
    if(!gain) {message='Audio unavailable';wanted=false;}
    if(slider.valueAsNumber===0) {slider.value=60;volume();}
    sync();render();save();
  }
  function playPause() {
    if(!wanted || !enabled) return choose();
    wanted=false;sync();render();
  }
  function setSound(on) {
    if(enabled===on) return;
    enabled=on;
    sync();render();
  }
  function update(ride,paused) {
    const player=state.player;
    const inVehicle=!!state.race || (player ? player.mode==='drive' : ride?.role==='car');
    const active=inVehicle && !paused && !document.hidden;
    if(active!==driving) { driving=active;sync(); }
    const visible=active && !player?.shopping;
    if(panel.hidden===visible) panel.hidden=!visible;
    if(active && filter && inside!==ride?.inside) {
      inside=ride?.inside;
      filter.frequency.setTargetAtTime(inside?16000:8300,filter.context.currentTime,.18);
    }
  }
  toggle.onclick=playPause;
  get('#fm-prev').onclick=()=>choose(index-1);
  get('#fm-next').onclick=()=>choose(index+1);
  get('#fm-add').onclick=()=>files.click();
  slider.oninput=()=>{volume();save();};
  files.onchange=()=>{
    const chosen=Array.from(files.files,f=>({name:f.name.replace(/\.[^.]+$/,''),style:'My music',file:f}));
    files.value='';
    if(chosen.length) {tracks=[...songs,...chosen];choose(songs.length);}
  };
  audio.onended=()=>{if(wanted) choose(index+1);};
  audio.onerror=()=>{if(live) {loaded=null;failed();}};
  audio.ontimeupdate=()=>{
    if(Number.isFinite(audio.duration) && audio.duration>0)
      panel.style.setProperty('--played',100*audio.currentTime/audio.duration+'%');
  };
  addEventListener('keydown',e=>{
    if(panel.hidden || document.getElementById('chart-toggle')?.getAttribute('aria-expanded')==='true' || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    const loud=e.code==='Equal' || e.code==='Minus';
    if(!loud && !['KeyP','KeyO','BracketLeft','BracketRight'].includes(e.code)) return;
    e.preventDefault();
    if(loud) {
      slider.value=slider.valueAsNumber+(e.code==='Equal'?5:-5);
      slider.oninput();
    } else if(!e.repeat) {
      if(e.code==='KeyP') playPause();
      else if(e.code==='KeyO') files.click();
      else choose(index+(e.code==='BracketRight'?1:-1));
    }
  });
  panel.addEventListener('mousemove',e=>e.stopPropagation());
  volume();render();
  return {attach,setSound,update};
}
