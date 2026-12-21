// Sound effects, made on the fly with the Web Audio API (no files). The mute choice is remembered.
const SFX=(()=>{
 let ctx=null,on=true;try{on=localStorage.getItem('thaw.sound')!=='off'}catch(e){}
 const AC=window.AudioContext||window.webkitAudioContext;
 const mix=c=>{if(!c._m){const m=c.createGain();m.gain.value=3.2;const k=c.createDynamicsCompressor();m.connect(k);k.connect(c.destination);c._m=m}return c._m};
 const unlock=()=>{try{if(!ctx&&AC&&on)ctx=new AC();if(ctx&&ctx.state!=='running')ctx.resume();if(!window._thawSil){const a=new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=');a.loop=true;a.volume=.01;window._thawSil=a;a.play().catch(()=>{})}}catch(e){}};
 ['pointerdown','touchend','keydown','click'].forEach(ev=>addEventListener(ev,unlock,{passive:true}));
 const get=()=>{if(!on||!AC)return null;try{if(!ctx)ctx=new AC();if(ctx.state==='suspended')ctx.resume();return ctx}catch(e){return null}};
 const tone=(f,t0,d,type,v,f2)=>{const c=get();if(!c)return;const t=c.currentTime+t0,o=c.createOscillator(),g=c.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v||.1,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(mix(c));o.start(t);o.stop(t+d+.03)};
 const noise=(t0,d,freq,type,v)=>{const c=get();if(!c)return;const t=c.currentTime+t0,n=Math.max(1,Math.floor(c.sampleRate*d)),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;f.type=type||'bandpass';f.frequency.value=freq;g.gain.value=v||.08;s.connect(f);f.connect(g);g.connect(mix(c));s.start(t)};
 const api={
  send:()=>tone(520,0,.07,'triangle',.06,780),
  click:()=>tone(700,0,.05,'triangle',.06),
  tick:()=>tone(1100,0,.03,'square',.03),
  hint:()=>{tone(988,0,.14,'sine',.09);tone(1480,.09,.2,'sine',.07)},
  buzz:()=>{tone(150,0,.3,'square',.07,90);noise(0,.2,300,'lowpass',.06)},
  temp:t=>{
   if(t===0){[0,.07,.15,.22].forEach(d=>noise(d,.05,5000+Math.random()*2000,'highpass',.07));tone(1900,0,.25,'sine',.04,1200)}
   else if(t===1){tone(330,0,.35,'sine',.09);tone(262,.12,.4,'sine',.08)}
   else if(t===2)tone(440,0,.18,'sine',.08)
   else if(t===3){tone(900,0,.14,'sine',.09,420);tone(780,.16,.14,'sine',.07,380)}
   else if(t===4){[0,.08,.17,.26].forEach(d=>tone(260+Math.random()*320,d,.09,'sine',.08,700));noise(0,.4,900,'bandpass',.03)}
   else{tone(1400,0,.55,'sine',.06,1900);tone(1405,0,.55,'sine',.04,1960);noise(0,.7,6000,'highpass',.09)}
  },
  win:()=>{[523,659,784,1047].forEach((f,i)=>tone(f,i*.11,.4,'triangle',.1));tone(2093,.5,.5,'sine',.04)},
  lose:()=>[392,330,262].forEach((f,i)=>tone(f,i*.2,.4,'sawtooth',.04)),
  answer:e=>{if(!e)return;if(e.t==='win')api.win();else if(typeof e.t==='number')api.temp(e.t);else if(e.t==='hint')api.hint();else if(e.t==='time')api.buzz()},
  get on(){return on},
  toggle:()=>{on=!on;try{localStorage.setItem('thaw.sound',on?'on':'off')}catch(e){}if(on)api.click();return on}
 };
 return api;
})();
