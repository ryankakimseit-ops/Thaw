// Opening animation. The first visit of each game day (new words at 8 am Eastern) gets the full one, which stays until tapped.
// Later visits get a short one that leaves on its own. The clock stays paused while #intro exists.
(()=>{
const load=k=>{try{return JSON.parse(localStorage.getItem('thaw-'+k))}catch{return null}},save=(k,v)=>{try{localStorage.setItem('thaw-'+k,JSON.stringify(v))}catch{}};
function intro(force){
 if(document.getElementById('intro'))return;
 // The date in New York eight hours ago: it changes exactly when the new words come out.
 const td=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(Date.now()-8*36e5),brief=!force&&load('introDay')===td;
 const d=document.createElement('div');d.id='intro';if(brief)d.className='brief';d.setAttribute('role','button');d.setAttribute('aria-label','Start Thaw');
 // Christmas Day only, on the player’s own calendar.
 const day=new Date(),xmas=day.getMonth()===11&&day.getDate()===25?'<strong class="xm">🎄 Merry Christmas! 🎄</strong>':day.getFullYear()===2026&&day.getMonth()===11&&day.getDate()===26?'<strong class="so"><b>🎩 Shout-out to Zacjotay!</b>Hat Trick on Christmas Day, about a 1% chance</strong>':'';
// New Year’s Day only, also by the player’s calendar, with fireworks behind everything.
const ny=day.getMonth()===0&&day.getDate()===1;
const hello=ny?'<strong class="xm">🎆 Happy New Year! 🎆</strong>':xmas;
const fw=ny?'<div class="fw" aria-hidden="true">'+'<i></i>'.repeat(6)+'</div>':'';
 d.innerHTML=fw+'<strong class="soon">🏆 Tournament coming soon</strong><svg class="ic" viewBox="0 0 200 170" aria-hidden="true"><ellipse cx="100" cy="158" rx="70" ry="8" fill="#000" opacity=".25"/><rect x="20" y="20" width="160" height="132" rx="26" fill="#bfe9f7"/><rect x="20" y="20" width="160" height="132" rx="26" fill="#8fd0ea" opacity=".45"/><rect x="34" y="34" width="9" height="62" rx="4.5" fill="#fff" opacity=".85"/><path class="gl" d="M120 24h42a18 18 0 0 1 18 18v90a18 18 0 0 1-18 18h-6z" fill="#fff" opacity=".35"/><g fill="#0d2a3a"><circle class="eye" cx="76" cy="84" r="8"/><circle class="eye" cx="124" cy="84" r="8"/></g><path d="M88 106q12 9 24 0" fill="none" stroke="#0d2a3a" stroke-width="5" stroke-linecap="round"/><ellipse cx="62" cy="104" rx="9" ry="5.5" fill="#f4a3a3" opacity=".7"/><ellipse cx="138" cy="104" rx="9" ry="5.5" fill="#f4a3a3" opacity=".7"/></svg><svg class="lg" viewBox="0 0 322 108" aria-hidden="true">'+document.querySelector('h1 svg').innerHTML+'</svg>'+hello+'<div class="three" aria-hidden="true"><i>1</i><i>2</i><i>3</i></div><p><b>3 words</b> are frozen in there. Solve all three!</p><ul><li>Ask yes/no questions, or just guess the word</li><li>Each answer is a temperature: <b>Boiling</b> means yes, <b>Freezing</b> means way off</li><li>6 turns a word, 30 seconds each. A hint costs 2 turns</li></ul><small>Tap to play</small>';
 document.body.append(d);
 const close=()=>{if(d.classList.contains('out'))return;save('introDay',td);d.classList.add('out');setTimeout(()=>{d.remove();document.getElementById("q")?.focus?.()},520)};
 d.onclick=close;d.tabIndex=0;d.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();close()}};d.focus({preventScroll:true});
 if(brief)setTimeout(close,2000);
}
document.querySelector('h1').onclick=()=>intro(true);
intro();
// Coming back after a minute or more away plays it again. Quick switches (a text, sending a link) don’t.
let left=0;
document.addEventListener('visibilitychange',()=>{if(document.hidden)left=Date.now();else{if(left&&Date.now()-left>=60000)intro();left=0}});
})();
