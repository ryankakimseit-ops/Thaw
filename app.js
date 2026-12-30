// Thaw's page. The server holds the word and the rules; this file only draws what the server sends.
// Wrapped in a function, not a bare block: Safari 17 lost the variables inside a block and never finished loading.
(()=>{
{const sm=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.showModal=function(){sm.call(this);this.scrollTop=0}} // dialogs open at the top, not scrolled down to the last button
const $=i=>document.getElementById(i);
const T=[['Freezing','#123c8c','#fff','🧊','snow'],['Cold','#2469b0','#fff','🔵','drop'],['Lukewarm','#9ad7e0','#0d2a3a','🟢','wave'],['Warm','#ffc94d','#3a1d00','🟡','sun'],['Hot','#f58438','#2a0d00','🟠','flame'],['Boiling','#b81219','#fff','🔴','pot']];
const NOTES={invalid:'Try a yes/no question about what it is, or guess a word. No turn used.',repeat:'You already tried that one.',failed:'That one didn’t go through. It didn’t cost a turn, so try again.',busy:'One at a time! Here’s where you are.',
 tries:'That’s a lot of tries that didn’t count. You can still guess the word.',cap:'Thaw has hit its question limit for today. You can still guess the word.',newday:'It’s past 8 am Eastern, so here is the new word.',bonus_first:'Finish today’s first word, then the other two open.',bonus_done:'That’s all three of today’s words. More tomorrow!',fairuse:'That’s your 5 extra words for today. More tomorrow!',safety:'You’ve hit today’s fair-use limit. More tomorrow!',duel_safety:'You’ve hit today’s fair-use limit for duels. More tomorrow!',switch:'You already have a plan. Change it with Manage subscription on your profile.',
 signin:'Please sign in with your email first.',closed:'Payments aren’t open yet, so you can’t be charged.',already:'You already have that plan.',gone:'That round isn’t available any more, so here is today’s word.',noduel:'That duel isn’t available. Check the code, or ask your friend for a new one. Duels last a week.',duelfull:'That duel already has two players. Ask your friend to start a new one.',duel_signin:'Sign in with your email to start a duel. Your friend can join without an account.',duel_locked:'You’ve used today’s free duel. Come back tomorrow, or get a plan for more.',duel_fairuse:'You’ve started 3 duels today. Come back tomorrow, or join a friend’s duel.',friend_signin:'Sign in with your email to use friends.',nofriendcode:'That friend code doesn’t match anyone. Check it and try again.',friend_self:'That’s your own code. Send it to a friend instead.',friend_pending:'You already sent this request. They need to accept it.',friend_already:'You’re already friends.',friend_sent:'Request sent. You’ll be friends as soon as they accept.',friend_accepted:'You’re friends now!',friend_full:'Your friends list is full.',nofriend:'You can only duel friends who have accepted.',duelprivate:'That duel was made for someone else.',offline:'Can’t reach Thaw right now. Check your connection and try again.'};

// A random number kept in this browser. It lets the server see that two accounts played on the same device.
const device=()=>{try{let d=localStorage.getItem('thaw.device');if(!d){d=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');localStorage.setItem('thaw.device',d)}return d}catch(e){}};

// Talks to the server. Tests replace it by setting window.THAW_BACKEND first.
function realBackend(){
 const C=window.THAW_CONFIG,sb=supabase.createClient(C.url,C.key,{global:{fetch:(u,o)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);return fetch(u,{...o,signal:c.signal}).finally(()=>clearTimeout(t))}}}),here=location.origin+location.pathname;
 const session=async()=>(await sb.auth.getSession()).data.session;
 return{
  async call(body,needUser){
   let s=await session();
   if(!s&&needUser){const r=await sb.auth.signInAnonymously();if(r.error)throw r.error;s=r.data.session}
   // A request can stall on a bad connection. Give up after a while; the ones that are safe to repeat get one more go.
   const safe=['ask','state','board','friends_list','duel_state','duel_status'].includes(body.action);
   const post=async()=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),safe?9000:25000);
    try{const r=await fetch(C.url+'/functions/v1/thaw',{method:'POST',signal:c.signal,headers:{apikey:C.key,'Content-Type':'application/json',...(s?{Authorization:'Bearer '+s.access_token}:{})},body:JSON.stringify({...body,device:device()})});return{status:r.status,data:await r.json()}}finally{clearTimeout(t)}};
   let r,again=false;try{r=await post()}catch(e){if(!safe)throw e;again=true;r=await post()};
   if(r.status===401&&s&&!needUser){await sb.auth.signOut({scope:'local'});return this.call(body)}
   if(again&&r.data.note==='repeat')r.data.note=null; // the first try did get through
   return r.data;
  },
  // Email and password, no email sent. A guest who creates an account keeps today's game.
  async signUp(email,password){
   const s=await session(),u=s?.user,ok=r=>{if(r.error)throw r.error;return r.data};
   if(u&&(u.is_anonymous||u.email===email.toLowerCase())){
    if(u.is_anonymous){
     const d=ok(await sb.auth.updateUser({email},{emailRedirectTo:here}));
     // The server wants the address confirmed first: the password is chosen after the link is clicked.
     if(d.user?.email!==email.toLowerCase()){try{localStorage.setItem('thaw.setpw',email.toLowerCase())}catch(e){}return 'confirm'}
    }
    ok(await sb.auth.updateUser({password}));ok(await sb.auth.refreshSession());
   }else if(!ok(await sb.auth.signUp({email,password,options:{emailRedirectTo:here}})).session)return 'confirm';
  },
  async signIn(email,password){const r=await sb.auth.signInWithPassword({email,password});if(r.error)throw r.error},
  // Forgot password: Supabase emails a link that brings the player back here to choose a new one.
  resetOn:!!C.reset,
  async reset(email){const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:here});if(r.error)throw r.error},
  async newPassword(password){const r=await sb.auth.updateUser({password});if(r.error)throw r.error},
  onRecovery:f=>sb.auth.onAuthStateChange(e=>{if(e==='PASSWORD_RECOVERY')setTimeout(f)}),
  // Google sign-in is a full page visit, so no password passes through this page. A guest keeps today's game.
  async googleOn(){try{const r=await fetch(C.url+'/auth/v1/settings',{headers:{apikey:C.key}});return !!(await r.json()).external?.google}catch(e){return false}},
  // The same address the library would send the player to. Needs nothing from the library or the server first.
  googleURL:C.url+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(here),
  async google(){
   // Nothing here may wait for ever: anything slow or broken is skipped and the player goes straight to Google.
   const within=(p,ms)=>Promise.race([p.catch(()=>{}),new Promise(done=>setTimeout(done,ms))]);
   const s=await within(session(),2500);
   // Linking keeps a guest's game, but needs an answer from the server first.
   if(s?.user?.is_anonymous){
    const r=await within(sb.auth.linkIdentity({provider:'google',options:{redirectTo:here,skipBrowserRedirect:true}}),4000);
    if(r?.data?.url){location.assign(r.data.url);return}
   }
   location.assign(this.googleURL);
  },
  // That Google account already has a Thaw account: sign in to it instead of linking.
  resume(){if(!/error_code=(identity_already_exists|email_exists)/.test(location.search+location.hash))return;history.replaceState(null,'',here);sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:here}})},
  signOut:()=>sb.auth.signOut(),
  onChange:f=>{let id;sb.auth.onAuthStateChange((e,s)=>{const now=s?.user?.id||'',same=now===id;id=now;if(e==='USER_UPDATED'||!same&&(e==='SIGNED_IN'||e==='SIGNED_OUT'))setTimeout(f)})},
 };
}

// Precision badges, rarest first. One per word: the rarest one earned.
const ic=(n,c='')=>`<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const BADGES={D:['DEAD SHOT','Got the word on turn 1','🏆','trophy'],P:['PSYCHIC','Turn 1 guess was boiling','⚡','bolt'],S:['SHARPSHOOTER','Got the word on turn 2','🎯','target'],L:['DIALED IN','Got the word on turn 3','🔥','flame']};
// Profile icons. The chosen one travels as one invisible marker in front of the name, so friends and the leaderboard get it too.
const FACES=[
 ['Ice cube','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#2469b0"/><rect x="8" y="9" width="32" height="31" rx="9" fill="#cdeffa" stroke="#fff" stroke-width="2"/><path d="M13 20q-.5-6.500 7-7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="18.5" cy="24" r="2.6" fill="#12324a"/><circle cx="29.5" cy="24" r="2.6" fill="#12324a"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="13.5" cy="29" rx="3" ry="1.8"/><ellipse cx="34.5" cy="29" rx="3" ry="1.8"/></g><path d="M20.5 29q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
 ['Penguin','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#7fd0ea"/><ellipse cx="24" cy="27" rx="17" ry="18" fill="#1b3350"/><path d="M24 17c4-6 13-3 12 7-.7 9-6 15-12 15s-11.300-6-12-15c-1-10 8-13 12-7z" fill="#fff"/><circle cx="18.5" cy="24" r="2.6" fill="#12324a"/><circle cx="29.5" cy="24" r="2.6" fill="#12324a"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="13.5" cy="30" rx="3" ry="1.8"/><ellipse cx="34.5" cy="30" rx="3" ry="1.8"/></g><path d="M20.500 29h7l-3.500 4.500z" fill="#ffab2e"/></svg>'],
 ['Polar bear','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#123c8c"/><circle cx="12" cy="14" r="6" fill="#fff"/><circle cx="36" cy="14" r="6" fill="#fff"/><circle cx="12" cy="14" r="2.600" fill="#ffc2d1"/><circle cx="36" cy="14" r="2.600" fill="#ffc2d1"/><ellipse cx="24" cy="27" rx="17" ry="15" fill="#fff"/><circle cx="18.5" cy="23" r="2.6" fill="#12324a"/><circle cx="29.5" cy="23" r="2.6" fill="#12324a"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="13.5" cy="29" rx="3" ry="1.8"/><ellipse cx="34.5" cy="29" rx="3" ry="1.8"/></g><ellipse cx="24" cy="29" rx="3.200" ry="2.300" fill="#12324a"/><path d="M20.5 33q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
 ['Snowman','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#9ad7e0"/><circle cx="24" cy="29" r="15" fill="#fff"/><path d="M14 15h20v-3H30V5H18v7h-4z" fill="#1b3350"/><rect x="18" y="9" width="12" height="3" fill="#e8434a"/><circle cx="18.5" cy="25" r="2.6" fill="#12324a"/><circle cx="29.5" cy="25" r="2.6" fill="#12324a"/><path d="M23 28.500l11 2.500-11 2z" fill="#ff8a2a"/><path d="M20.5 36q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
 ['Snowflake','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#4f8fe0"/><g stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"><path d="M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19M19 8l5 4 5-4M19 40l5-4 5 4"/></g><circle cx="24" cy="24" r="11" fill="#fff"/><circle cx="20" cy="22" r="2" fill="#12324a"/><circle cx="28" cy="22" r="2" fill="#12324a"/><path d="M20.5 27q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
 ['Water drop','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#e8f7fc"/><path d="M24 5C31 15 39 22 39 30a15 13.500 0 0 1-30 0C9 22 17 15 24 5z" fill="#4fb8e8"/><path d="M15 29q0-5 4-9" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/><circle cx="18.5" cy="29" r="2.6" fill="#12324a"/><circle cx="29.5" cy="29" r="2.6" fill="#12324a"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="13.5" cy="34" rx="3" ry="1.8"/><ellipse cx="34.5" cy="34" rx="3" ry="1.8"/></g><path d="M20.5 34q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
 ['Popsicle','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#ffc94d"/><rect x="20.500" y="33" width="7" height="12" rx="3" fill="#c98a4b"/><path d="M11 17a13 12 0 0 1 26 0v15q0 4-4 4H15q-4 0-4-4z" fill="#ff7aa2"/><path d="M16 18q0-6 6-8" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/><circle cx="18.5" cy="22" r="2.6" fill="#12324a"/><circle cx="29.5" cy="22" r="2.6" fill="#12324a"/><path d="M20.5 27q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
 ['Flame','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#8a1c22"/><path d="M25 4c2 9 14 14 14 26a15 13.500 0 0 1-30 0c0-6 3-10 7-13 0 4 2 6 4 6-2-8 1-14 5-19z" fill="#ff8a2a"/><ellipse cx="24" cy="32" rx="11" ry="9.500" fill="#ffd84d"/><circle cx="18.5" cy="30" r="2.6" fill="#12324a"/><circle cx="29.5" cy="30" r="2.6" fill="#12324a"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="13.5" cy="35" rx="3" ry="1.8"/><ellipse cx="34.5" cy="35" rx="3" ry="1.8"/></g><path d="M20.5 35q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
 ['Seal','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#2469b0"/><ellipse cx="24" cy="28" rx="17" ry="17" fill="#c9d6e3"/><ellipse cx="24" cy="32" rx="9" ry="7" fill="#fff"/><circle cx="17" cy="23" r="2.6" fill="#12324a"/><circle cx="31" cy="23" r="2.6" fill="#12324a"/><ellipse cx="24" cy="29" rx="3" ry="2.2" fill="#12324a"/><path d="M20.5 33q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/><path d="M15 31l-8-1M15 34l-8 2M33 31l8-1M33 34l8 2" stroke="#12324a" stroke-width="1.4" stroke-linecap="round"/></svg>'],
 ['Fox','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#7fd0ea"/><path d="M7 8l13 7-11 11zM41 8l-13 7 11 11z" fill="#ff8a2a"/><ellipse cx="24" cy="28" rx="17" ry="14" fill="#ff8a2a"/><path d="M7 29q9-2 17 8 8-10 17-8-4 13-17 13T7 29z" fill="#fff"/><circle cx="18.5" cy="26" r="2.6" fill="#12324a"/><circle cx="29.5" cy="26" r="2.6" fill="#12324a"/><ellipse cx="24" cy="36" rx="3" ry="2.2" fill="#12324a"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="12" cy="31" rx="3" ry="1.8"/><ellipse cx="36" cy="31" rx="3" ry="1.8"/></g></svg>'],
 ['Panda','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#9ad7e0"/><circle cx="11" cy="13" r="7" fill="#1b3350"/><circle cx="37" cy="13" r="7" fill="#1b3350"/><ellipse cx="24" cy="27" rx="17" ry="16" fill="#fff"/><ellipse cx="17.5" cy="24" rx="5" ry="6" fill="#1b3350" transform="rotate(25 17.5 24)"/><ellipse cx="30.5" cy="24" rx="5" ry="6" fill="#1b3350" transform="rotate(-25 30.5 24)"/><circle cx="18.5" cy="24" r="2" fill="#fff"/><circle cx="29.5" cy="24" r="2" fill="#fff"/><ellipse cx="24" cy="30" rx="3" ry="2.2" fill="#12324a"/><path d="M20.5 34q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="12" cy="32" rx="3" ry="1.8"/><ellipse cx="36" cy="32" rx="3" ry="1.8"/></g></svg>'],
 ['Frog','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#123c8c"/><circle cx="15" cy="16" r="8" fill="#6fce6a"/><circle cx="33" cy="16" r="8" fill="#6fce6a"/><ellipse cx="24" cy="29" rx="18" ry="13" fill="#6fce6a"/><circle cx="15" cy="16" r="4.6" fill="#fff"/><circle cx="33" cy="16" r="4.6" fill="#fff"/><circle cx="15" cy="16" r="2.6" fill="#12324a"/><circle cx="33" cy="16" r="2.6" fill="#12324a"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="12" cy="30" rx="3" ry="1.8"/><ellipse cx="36" cy="30" rx="3" ry="1.8"/></g><path d="M17 31q7 7 14 0" fill="none" stroke="#12324a" stroke-width="2.2" stroke-linecap="round"/></svg>'],
 ['Whale','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#e8f7fc"/><path d="M24 15q-1-8-8-8M24 15q1-8 8-8" fill="none" stroke="#4fb8e8" stroke-width="3" stroke-linecap="round"/><path d="M6 30c0-10 8-15 17-15s16 6 16 14c4 0 5-5 5-8 4 6 2 15-6 17-4 4-9 5-15 5C12 43 6 38 6 30z" fill="#3d6fd1"/><path d="M8 34q14 6 28 1-5 8-13 8-11 0-15-9z" fill="#cfe4ff"/><circle cx="15" cy="27" r="2.6" fill="#12324a"/><circle cx="28" cy="27" r="2.6" fill="#12324a"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="10" cy="31" rx="3" ry="1.8"/><ellipse cx="33" cy="31" rx="3" ry="1.8"/></g><path d="M18 31q3.5 3 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
 ['Octopus','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#ffc94d"/><path d="M10 28v7q0 6-5 6M17 32v7q0 5-4 5M31 32v7q0 5 4 5M38 28v7q0 6 5 6M24 33v11" fill="none" stroke="#9b6cd6" stroke-width="5" stroke-linecap="round"/><ellipse cx="24" cy="22" rx="16" ry="16" fill="#9b6cd6"/><circle cx="18.5" cy="22" r="2.6" fill="#12324a"/><circle cx="29.5" cy="22" r="2.6" fill="#12324a"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="13.5" cy="27" rx="3" ry="1.8"/><ellipse cx="34.5" cy="27" rx="3" ry="1.8"/></g><path d="M20.5 27q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
 ['Ice cream','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#5a2ca0"/><path d="M14 27h20L24 46z" fill="#e2a85f"/><path d="M18 31l9 9M30 31l-9 9" stroke="#b97f3c" stroke-width="1.4"/><path d="M10 25a14 14 0 0 1 28 0q0 4-4 4-2 3-5 0-2 3-5 0-2 3-5 0-2 3-5 0-4 0-4-4z" fill="#ffb3cd"/><circle cx="24" cy="8" r="4" fill="#e8434a"/><circle cx="18.5" cy="20" r="2.6" fill="#12324a"/><circle cx="29.5" cy="20" r="2.6" fill="#12324a"/><path d="M20.5 23q3.5 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
 ['Cocoa mug','<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#4f8fe0"/><path d="M18 12q-3-3 0-7M26 12q-3-3 0-7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".9"/><path d="M34 22h3a6.5 6.5 0 0 1 0 13h-3" fill="none" stroke="#e8434a" stroke-width="4"/><path d="M9 16h27v20q0 7-7 7H16q-7 0-7-7z" fill="#e8434a"/><rect x="9" y="15" width="27" height="5" rx="2.5" fill="#8a4b2a"/><rect x="14" y="13" width="7" height="5" rx="2" fill="#fff"/><rect x="24" y="14" width="6" height="4" rx="2" fill="#fff"/><circle cx="17" cy="28" r="2.6" fill="#12324a"/><circle cx="28" cy="28" r="2.6" fill="#12324a"/><g fill="#ff9fb8" opacity=".8"><ellipse cx="13.5" cy="33" rx="3" ry="1.8"/><ellipse cx="32" cy="33" rx="3" ry="1.8"/></g><path d="M19 33q3.500 3.2 7 0" fill="none" stroke="#12324a" stroke-width="2" stroke-linecap="round"/></svg>'],
];
const who=s=>{s=s||'';const i=s.charCodeAt(0)-0xE000;return i>=0&&i<FACES.length?{i,n:s.slice(1)}:{i:-1,n:s}},nm=s=>who(s).n,mark=i=>i<0?'':String.fromCharCode(0xE000+i);
// Medal, initial avatar and trophy for the leaderboard rows.
function adorn(){[...$('board').children].forEach(li=>{const b=li.firstChild,n=+b.textContent,nm=li.children[1].textContent.replace(/ \(you\)$/,'')||'?';
 if(n<=3){b.className='m m'+n;if(n===1)b.innerHTML=ic('trophy')}
 const a=document.createElement('i');a.className='av';a.textContent=[...nm][0].toUpperCase();a.style.background=`hsl(${Math.abs([...nm].reduce((h,c)=>h*31+c.charCodeAt(0)|0,7))%360} 55% 42%)`;const f=FACES[li.dataset.face];if(f){a.innerHTML=f[1];a.style.background=''}li.insertBefore(a,li.children[1])})}
const share=(k,s)=>s&&s.total?`${s[k]&&s[k]/s.total<.01?'Under 1':Math.round((s[k]||0)/s.total*100)}%`:'';
function showBadge(k,s){const e=$('badge');e.hidden=!k;if(!k)return;e.className=k;$('badgeT').innerHTML=ic(BADGES[k][3])+BADGES[k][0];
 $('badgeP').textContent=BADGES[k][1]+(s?.total?`. ${share(k,s)} of players got this today.`:'.')}
function badgeList(s){$('bl').innerHTML=Object.entries(BADGES).map(([k,b])=>`<div><i class="bi ${k}">${ic(b[3])}</i><span><b>${b[0]}</b><small>${b[1]}</small></span><em>${share(k,s)||'–'}</em></div>`).join('')}
// Hat Trick Heat: Dead Shot on all three words. Three cubes in top hats go up in flames. Tap to close.
function hatTrick(){
 document.querySelector('.hat3')?.remove();
 const flame=(x,s,d)=>`<svg class="ic fl3" style="left:${x}%;width:${s}px;height:${s}px;animation-delay:${d}s;color:${['#ff8a1f','#ffc233','#ff4d1a'][Math.round(d*10)%3]}"><use href="#i-flame"/></svg>`;
 const cube=i=>`<svg class="cb" style="animation-delay:${.25+i*.4}s" viewBox="0 0 100 120"><g stroke="#0d2a3a" stroke-width="4" stroke-linejoin="round"><rect x="28" y="6" width="44" height="34" rx="4" fill="#14222b"/><rect x="28" y="28" width="44" height="7" fill="#ffc94d" stroke="none"/><rect x="14" y="38" width="72" height="9" rx="4" fill="#14222b"/><rect x="12" y="47" width="76" height="66" rx="18" fill="#dff6ff"/></g><g fill="#0d2a3a"><circle cx="36" cy="74" r="6"/><circle cx="64" cy="74" r="6"/></g><path d="M36 88q14 18 28 0z" fill="#b81219" stroke="#0d2a3a" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="88" r="6" fill="#ff7a55" opacity=".6"/><circle cx="76" cy="88" r="6" fill="#ff7a55" opacity=".6"/></svg>`;
 const d=document.createElement('button');d.type='button';d.className='hat3';d.setAttribute('aria-label','Hat Trick Heat. Close');
 d.innerHTML=`<span class="fire" aria-hidden="true">${[2,14,27,40,54,67,80,90].map((x,i)=>flame(x,64+(i*23)%48,(i%5)/10)).join('')}</span><span class="cubes" aria-hidden="true">${[0,1,2].map(cube).join('')}</span><b><span>HAT TRICK</span><span>HEAT</span></b><em>3 words. 3 Dead Shots.${G.hatPts?` +${G.hatPts} points.`:''}</em><small>Tap to close</small>`;
 const close=()=>{d.remove();removeEventListener('keydown',key)},key=e=>{if(e.key==='Escape')close()};
 d.onclick=close;addEventListener('keydown',key);document.body.append(d);d.focus();confetti();SFX.win?.();setTimeout(confetti,1500);setTimeout(close,9000);
}
 function confetti(){for(let i=0;i<90;i++){const e=document.createElement('i');e.className='conf';e.style.cssText=`left:${Math.random()*100}vw;background:${['#ffd84d','#f2b21d','#fff3c4','#d9920a'][i%4]};--x:${Math.random()*160-80}px;--r:${Math.random()*1400-700}deg;animation:conf ${1.8+Math.random()*1.8}s ${Math.random()*.7}s ease-in forwards`;document.body.append(e);setTimeout(()=>e.remove(),4600)}}

// The strip at the top of a phone takes the page's colour, which changes as the ice warms up.
(()=>{const meta=document.querySelector('meta[name="theme-color"]'),paint=()=>{const c=document.getElementById('intro')?'#0b2038':getComputedStyle(document.body).getPropertyValue('--bg').trim();if(c&&meta&&meta.content!==c)meta.content=c};
 new MutationObserver(paint).observe(document.body,{attributes:true,childList:true});new MutationObserver(paint).observe(document.documentElement,{attributes:true});addEventListener('load',paint);paint()})();
let B,G=null,ME=null,pay=false,busy=false,tab='day',mode='daily';
const note=s=>$('msg').textContent=s||'';

// Winter holidays (Eastern time): snow from 18 December to 2 January, and a hat for the cube.
const SEASON=(()=>{const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'numeric',day:'numeric'}).formatToParts(new Date()),g=t=>+p.find(x=>x.type===t).value,m=g('month'),d=g('day');
 return{snow:m===12&&d>=18||m===1&&d<=2,hat:m===12&&d>=18&&d<=26?'santa':m===12&&d>=30||m===1&&d<=2?'party':''}})();
const HATS={santa:'<path d="M-46 0C-38 -34 -8 -50 20 -44Q46 -38 54 -12Q36 -26 26 -20L46 0Z" fill="#d7262b"/><rect x="-54" y="-6" width="108" height="16" rx="8" fill="#fff"/><circle cx="55" cy="-9" r="10" fill="#fff"/>',
 party:'<path d="M-32 6L0 -46L32 6Z" fill="#ffc94d"/><path d="M-19 -15L14 -23M-28 0L25 -11" stroke="#d7262b"/><circle cx="0" cy="-48" r="9" fill="#ff6fa5"/>'};
if(SEASON.snow){const s=document.createElement('div');s.id='snow';s.setAttribute('aria-hidden','true');
 s.innerHTML=Array.from({length:28},(_,i)=>`<i style="left:${(i*37)%100}%;width:${4+i%4}px;height:${4+i%4}px;animation-duration:${9+i%7}s;animation-delay:-${(i*1.7)%13}s"></i>`).join('');document.body.append(s)}
function scene(){
 const w=G.letters,ts=G.log.filter(r=>typeof r.t==='number').map(r=>r.t),won=G.over==='won',cur=ts.at(-1);
 const m=won?6:cur??0,k=m>=4?8:5,top=52+m*(m>=4?14:11),n=w.length,W=Math.min(46,372/n),x0=320-W*n/2,ey=top+52,c=won?5:cur;
 // Everyone sees the same scene on the same day. Extra words each get their own.
 const all=window.THAW_SCENES,pick=G.mode==='daily'||G.mode==='bonus'?G.day+((G.n||1)-1)*3:parseInt(String(G.id).slice(0,6),16)||0,S=all[((pick%all.length)+all.length)%all.length];
 const eye=x=>c===0?`<path d="M${x-14} ${ey-8}l14 8l-14 8" />`:c>=4&&!won?`<circle cx="${x}" cy="${ey}" r="13" fill="#0d2a3a"/><circle cx="${x+4}" cy="${ey-5}" r="5" fill="#fff" stroke="none"/>`:won?`<path d="M${x-13} ${ey+4}q13 -18 26 0"/>`:`<circle cx="${x}" cy="${ey}" r="9" fill="#0d2a3a"/><circle cx="${x+3}" cy="${ey-3}" r="3" fill="#fff" stroke="none"/>`;
 const mouth=won?`<path d="M298 ${ey+10}q22 30 44 0z" fill="#b81219"/>`:c===0?`<path d="M298 ${ey+18}l8 -7l8 7l8 -7l8 7l8 -7l6 7"/>`:c===1?`<path d="M304 ${ey+20}q16 -12 32 0"/>`:c>=4?`<ellipse cx="320" cy="${ey+18}" rx="9" ry="11" fill="#0d2a3a"/>`:`<path d="M304 ${ey+12}q16 12 32 0"/>`;
 const lg=G.log.length,rxn=scene.pl!==lg;scene.pl=lg;const rxc=rxn&&lg?`class="rx r${won?'w':c}" style="transform-origin:320px 290px;transform-box:view-box"`:'';
 const cheek=won?['#ff9fb8',.55]:c==null?null:c<=1?['#7fc1ff',.45]:c===3?['#ffb3a0',.4]:c===4?['#ff7a55',.55]:c===5?['#ff3b30',.6]:null;
 const cheeks=cheek?[250,390].map(cx=>`<ellipse cx="${cx}" cy="${ey+24}" rx="17" ry="10" fill="${cheek[0]}" opacity="${cheek[1]}"/>`).join(''):'';
 const brows=won||c==null?'':c===0?`<path d="M246 ${ey-26}l24 7M394 ${ey-26}l-24 7"/>`:c===1?`<path d="M246 ${ey-20}l24 -8M394 ${ey-20}l-24 -8"/>`:c>=4?`<path d="M248 ${ey-30}q12 -10 26 -2M392 ${ey-30}q-12 -10 -26 -2"/>`:'';
 const dr=(x,y,cls,dl)=>`<g transform="translate(${x} ${y})"><path class="sw ${cls}" style="animation-delay:${dl}s" d="M0 0q-8 12 0 17q8 -5 0 -17z" fill="#bfeaf8" stroke="#0d2a3a" stroke-width="2"/></g>`;
 const sweat=won||c==null?'':c===3?dr(404,top+26,'',0):c===4?dr(404,top+26,'',0)+dr(236,top+34,'',.6):c===5?dr(410,top+22,'f',0)+dr(228,top+30,'f',.25)+dr(430,top+60,'f',.5)+dr(212,top+70,'f',.1):'';
 const breath=!won&&c===0?[0,.7,1.4].map(d=>`<circle class="puff" style="animation-delay:${d}s" cx="300" cy="${ey+36}" r="9" fill="#fff" opacity="0"/>`).join(''):'';

 const L=x=>x+m*k,R=x=>x-m*k,geo=q=>{const kk=q>=4?8:5;return{h:290-(52+q*(q>=4?14:11)),w:416-2*q*kk}},pm=scene.pm;scene.pm=m;const g1=geo(m),g0=pm==null||pm===m?null:geo(pm),melt=g0?`class="melt" style="--sy:${g0.h/g1.h};--sx:${g0.w/g1.w};transform-origin:320px 290px"`:"";
 const body=`M${L(112)} 290C${L(104)} 220 ${L(106)} 130 ${L(118)} ${top+12}Q${L(118)} ${top} ${L(132)} ${top}C250 ${top-8+m*2} 390 ${top+8} ${R(508)} ${top}Q${R(522)} ${top} ${R(522)} ${top+12}C${R(534)} 130 ${R(536)} 220 ${R(528)} 290Z`;
 $('scene').innerHTML=`<defs><linearGradient id="ice" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4fdff"/><stop offset="1" stop-color="#86cfe8"/></linearGradient><clipPath id="cl"><path d="${body}"/></clipPath></defs>
 ${c<=1?[[60,60],[585,90],[40,200],[600,220],[90,130],[555,30]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="#fff" opacity=".85"/>`).join(''):''}
 ${c>=4?[190,320,450].map((x,i)=>`<path class="rise" style="animation-delay:${i*.6}s" d="M${x} ${top-8}q-14 -12 0 -22t0 -22" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".8"/>`).join(''):''}
 <g id="src">${S.draw(c??0)}
  <rect x="84" y="288" width="472" height="14" rx="7" fill="#14222b"/></g><g id="cube">
 <ellipse cx="320" cy="289" rx="${205+m*12}" ry="${4+m*3}" fill="#6dc4e6"/>
 <g ${rxc}><g ${c===0&&!won?'class="shake"':''}><g ${melt}>
 ${won?`<path d="M140 290Q150 250 194 236C200 156 244 122 320 122S440 156 446 236Q490 250 500 290Z" fill="url(#ice)"/><path d="M222 214Q226 166 262 146" stroke="#fff" stroke-width="11" stroke-linecap="round" fill="none"/>`:`<path d="${body}" fill="url(#ice)"/><g clip-path="url(#cl)"><path d="M${R(470)} 0H640V300H${R(420)}Q${R(500)} 170 ${R(470)} 0Z" fill="#4fa9d1" opacity=".45"/><path d="M${L(134)} ${top+40}Q${L(130)} 160 ${L(134)} 220" stroke="#fff" stroke-width="11" stroke-linecap="round" fill="none"/></g>`}
 ${SEASON.hat?`<g transform="translate(320 ${(won?122:top)+6}) rotate(-8)" stroke="#0d2a3a" stroke-width="4" stroke-linejoin="round">${HATS[SEASON.hat]}</g>`:''}
 ${cheeks}<g fill="none" stroke="#0d2a3a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><g class="blink">${eye(268)}${eye(372)}</g>${brows}${mouth}</g>${sweat}${breath}
 ${[...w].map((ch,i)=>{const on=!!ch;return `<rect x="${x0+i*W+2}" y="212" width="${W-4}" height="54" rx="8" fill="${on?'#fff':'#0d2a3a'}" opacity="${on?1:.28}"/>${on?`<text x="${x0+i*W+W/2}" y="251" text-anchor="middle" font-weight="500" font-family="Fredoka,Nunito,sans-serif" font-size="${Math.min(34,W*.8)}" fill="#0d2a3a">${ch.toUpperCase()}</text>`:''}`}).join('')}
 </g></g></g>
 ${m>=2&&!won?(m>=4?[L(118),R(524),L(150),R(492)]:[L(118),R(524)]).map((x,i)=>`<path class="drip" style="animation-delay:${i*.5}s" d="M${x} ${i>1?230:190}q-9 14 0 18q9 -4 0 -18z" fill="#6dc4e6" stroke="#0d2a3a" stroke-width="2"/>`).join(''):''}</g>`;
 $('scene').setAttribute('aria-label',`Ice cube over a ${S.name}, holding a ${n}-letter word: ${w.map(ch=>ch||'blank').join(' ')}`);
 document.documentElement.style.setProperty('--day',S.bg);
 if(c==null)delete document.body.dataset.t;else document.body.dataset.t=c;
 return{c,n,won};
}
// Suggestions for a player who is stuck mid-game. They are the same for every word, so they give nothing away,
// and none of them is something the free category already answers.
const IDEAS=['Is it found indoors?','Can you hold it in one hand?','Is it made of metal?','Does it make a noise?','Is it bigger than a toaster?','Is it usually found near water?','Is it soft?','Is it round?','Would you see one every day?','Is it heavier than a person?','Do people use it in the morning?','Does it come in many colors?'];
const plain=s=>s.toLowerCase().replace(/[^a-z ]/g,'').trim();
function ideas(){
 const on=!!G&&!G.over&&armed&&!!G.log.length,open=$('ideasB').getAttribute('aria-expanded')==='true';
 $('ideas').hidden=!on;$('ideasL').hidden=!open;if(!on||!open)return;
 const asked=new Set(G.log.map(r=>plain(r.q))),p=document.createElement('p');p.textContent='Tap one to ask it. It uses a turn.';
 $('ideasL').replaceChildren(p,...IDEAS.filter(q=>!asked.has(plain(q))).slice(0,3).map(q=>{const b=document.createElement('button');b.type='button';b.textContent=q;b.onclick=()=>{$('ideasB').setAttribute('aria-expanded','false');ideas();ask(q)};return b}));
}
// 30 seconds per question. The clock pauses while the judge is thinking and while the intro is showing. Running out costs the turn.
const TURN_MS=30000;let dl=0,tTick=null,tLast=0,tKey='',tUsed=-1,expiring=false;
// An open window also stops the clock, except in a duel, where stopping it would give one player free thinking time.
// Nothing counts down until the player taps Start. Leaving the tab, or running out of time, asks for a new tap.
let armed=false;
function gate(){const need=!!G&&!G.over&&!armed;$('social').hidden=!!G&&!G.over&&(armed||G.used>0); // nothing to wander off to during a round
 document.body.classList.toggle('playing',!!G&&!G.over&&(armed||G.used>0)); // game mode: only what the round needs
 $('startB').hidden=!need;$('f').hidden=$('under').hidden=!G||!!G.over||need;if(need)$('tips').hidden=true;else if(G&&!G.over)$('tips').hidden=!!G.log.length;ideas()}
const tPaused=()=>!armed||busy||expiring||!!document.getElementById('intro')||G?.mode!=='duel'&&!!document.querySelector('dialog[open]');
const tSave=()=>{try{localStorage.setItem('thaw.dl',JSON.stringify({k:tKey,u:tUsed,d:dl,r:Math.max(0,dl-Date.now()),s:armed}))}catch(e){}};
function tShow(){const r=Math.max(0,dl-Date.now()),s=Math.ceil(r/1000);$('tt').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');$('tb').style.transform=`scaleX(${Math.min(1,r/TURN_MS)})`;$('timer').classList.toggle('low',s<=10)}
function timerSync(){
 if(!G||G.over){$('timer').hidden=true;gate();return}
 $('timer').hidden=false;
 const key=G.mode+':'+(G.id||G.day),u=G.used;
 if(key!==tKey||u!==tUsed){tKey=key;tUsed=u;let d=0;try{const s=JSON.parse(localStorage.getItem('thaw.dl')||'null');if(s&&s.k===key&&s.u===u){
    // Solo: keep the time that was left. A duel's clock keeps running once started, so reloading buys no thinking time.
    if(G.mode!=='duel'&&s.r!=null)d=Date.now()+Math.max(1,s.r);else{d=s.d;if(G.mode==='duel'&&s.s)armed=true}}}catch(e){}dl=d||Date.now()+TURN_MS;tLast=Date.now();tSave()}
 if(!tTick){tLast=Date.now();tTick=setInterval(tick,250)}
 tShow();gate();
}
async function tick(){
 const now=Date.now(),dt=now-tLast;tLast=now;
 if(!G||G.over)return;
 if(tPaused()){dl+=dt;tSave();tShow();return}
 tShow();{const sl=Math.ceil((dl-now)/1000);if(sl>0&&sl<=5){if(tick.s!==sl){tick.s=sl;SFX.tick()}}else tick.s=0}
 if(dl<=now)await timeUp();
}
async function timeUp(){expiring=true;const before=G.used;try{const n=await send(turn({action:'pass'}),true);if(G.used===before){dl=Date.now()+5000;tSave();note(NOTES[n]||NOTES.offline)}else{SFX.buzz();note('Time’s up! That cost you a turn.');if(G.mode!=='duel'){armed=false;gate()}}}finally{expiring=false}}
function draw(){
 $('accT').textContent=ME?.email?'Account':'Sign in';
 if(!G)return;
 const{c,n,won}=scene(),over=!!G.over,word=G.letters.join('');
 $('say').textContent=won?'Melted!':over?'Frozen solid':c==null?'Still frozen':T[c][0]+(c===5?'!':'');
 $('day').textContent=G.mode==='duel'?'Duel':G.mode==='extra'?'Extra':'No. '+(G.day+1);
 // The count stays in one piece: if the label has to wrap, "· 6 letters" moves down together.
 const count=`${n}\u00a0letters`;
 $('clue').textContent=G.clue?`Clue: ${G.clue} ·\u00a0${count}`:G.broad?`Category: ${G.broad} ·\u00a0${count}`:count;
 $('left').textContent=G.left+(G.left===1?' turn left':' turns left');
 $('pips').innerHTML=Array.from({length:G.max},(_,i)=>`<i class="${i<G.max-G.left?'u':''}"></i>`).join('');$('pips').hidden=over;
 $('go').disabled=busy;$('clueB').disabled=busy||!!G.clue||G.left<3;$('hint').disabled=busy||G.left<3||G.letters.filter(x=>!x).length<=2;
 $('f').hidden=$('under').hidden=$('clue').hidden=over;
 $('swap').hidden=G.mode==='bonus'||G.mode==='daily'&&(over||ME?.bonusLeft>0);$('swap').disabled=busy;$('swap').textContent=G.mode==='daily'?ME?.unlimited?'Thaw another word':'Thaw more words':'Back to today’s words';
 $('tips').hidden=!!G.log.length||over;timerSync();
 $('log').replaceChildren(...G.log.map(r=>{const li=document.createElement('li'),s=document.createElement('span'),b=document.createElement('b');li.className='row';s.textContent=r.q;
  const k=r.t==='hint'?['Hint','#0d2a3a','#fff','','bulb']:r.t==='win'?['Got it','#0d2a3a','#fff','','star']:r.t==='time'?['Out of time','#0d2a3a','#fff','','drop']:T[r.t];b.innerHTML=ic(k[4])+k[0];b.style.cssText=`--c:${k[1]};--k:${k[2]}`;li.append(s,b);return li}).reverse());
 $('scale').hidden=over;$('end').hidden=!over;if(!over)$('nextW').hidden=true;duelBar();countdown();shrinkScene(over);remindDraw();
// All three words on show from the start, so nobody stops after the first.
$('count').hidden=!G.n;if(G.n){const left=G.of-G.n,head=G.day3?`All ${G.of} words done`:G.over&&left?`${left} more ${left===1?'word':'words'} to go!`:`Word ${G.n} of ${G.of}`;
 $('count').innerHTML=`<b>${head}</b><span aria-hidden="true">${Array.from({length:G.of},(_,i)=>{const k=i+1,done=G.day3||k<G.n||k===G.n&&G.over,now=!done&&k===G.n||!G.day3&&G.over&&k===G.n+1;return`<i class="${done?'done':now?'now':''}">${done?'✓ ':''}Word ${k}</i>`}).join('')}</span>`}
 {const n=ME?.stats?.streak||0;$('streak').hidden=!n;if(n)$('streak').innerHTML=ic('flame')+(n===1?'1-day streak':`${Number(n)}-day streak`)}
 if(over){showBadge(G.badge,G.badges);$('endT').textContent=won?`It was ${word}`:`The word was ${word}`;
  $('endP').hidden=won;$('endP').textContent=won?'':'Out of turns this time.';{const daily=G.mode==='daily'||G.mode==='bonus',sum=G.day3?.reduce((x,y)=>x+y,0);
    $('score').hidden=daily?!G.day3:!(won&&G.points);$('scoreL').hidden=!daily;$('scoreN').textContent=(daily?sum:G.points)||0;}duelDraw();
  // All three done: the card recaps every word, not only the one on screen.
  const all=(G.mode==='daily'||G.mode==='bonus')&&G.day3&&G.words;$('recap').hidden=!all;
  if(all){$('endT').textContent='Today’s words';$('endP').hidden=true;
   $('recap').replaceChildren(...G.words.map(w=>{const li=document.createElement('li'),b=document.createElement('b'),s=document.createElement('span'),i=document.createElement('i');b.textContent=w.word;s.textContent=w.won?`Solved on turn ${w.used}`:'Missed';i.textContent=`${w.points} pts`;li.append(b,i,s);return li}))}
  // A guest with all three done has something to lose, so that is when to offer an account.
  {const keep=all&&!bonusNext()&&!!ME&&!ME.email;$('keepB').hidden=!keep;
   if(keep){const pts=G.day3.reduce((x,y)=>x+y,0),n=ME.stats?.streak||0,what=[pts?`${pts} points`:'',n?`${Number(n)}-day streak`:''].filter(Boolean).join(' and ');
    $('keepB').querySelector('span').textContent=`Make a free account to keep ${what?'your '+what:'your results'}.`}}
  $('hatB').hidden=!G.hat;$('hatB').querySelector('span').textContent=`3 for 3 Dead Shots.${G.hatPts?` +${G.hatPts} points.`:G.hatSkip?' No bonus: another account on this device had already finished these words.':''} Tap to replay.`;const bt=(G.mode==='daily'||G.mode==='bonus')&&G.day3?.some(x=>x>0)?G.beat:null;$('beat').hidden=!bt;if(bt)$('beat').textContent=bt.others?`You beat ${Math.floor(bt.beaten/bt.others*100)}% of players today.`:'You’re the first to finish today.';
  $('nextW').hidden=!bonusNext();$('nextW').disabled=busy;if(bonusNext())autoDrop(),$('nextW').innerHTML=`<span><b>Play word ${G.of-ME.bonusLeft+1} of ${G.of}</b><small>${dropText()}</small></span>`;$('again').hidden=bonusNext();$('chal').hidden=G.mode!=='daily'&&G.mode!=='bonus'||bonusNext();$('again').classList.toggle('main',G.mode!=='daily'&&G.mode!=='bonus');
  $('again').textContent=G.mode==='duel'?'Duel again':ME?.unlimited?'Thaw another word':'Thaw more words'}
}
// Time left until the next daily word, 8 am in New York.
const toEight=()=>{const p={};for(const x of new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date()))p[x.type]=+x.value;return((8*3600-p.hour*3600-p.minute*60-p.second+86399)%86400+1)*1000};
function countdown(){
 const on=!!G?.over&&(G.mode==='daily'||G.mode==='bonus')&&!bonusNext();$('next').hidden=!on;if(!on)return;
 if(countdown.day!==G.day){countdown.day=G.day;countdown.at=Date.now()+toEight()}
 const s=Math.ceil((countdown.at-Date.now())/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60);
 $('next').textContent=s<=0?'New words are ready. Reload to play them.':`Next words in ${h?h+'h ':''}${h||m?m+'m ':''}${h?'':s%60+'s'}`.trim();
}
setInterval(()=>{if(typeof G!=='undefined'&&G)countdown()},1000);
// Names yesterday's Hat Tricks on the opening screen, if it is still up and has no shout-out already.
function shout(names){
 const i=document.getElementById('intro');if(!i||i.querySelector('.so'))return;
 const shown=names.slice(0,3),more=names.length-shown.length,who=more?`${shown.join(', ')} and ${more} more`:shown.length>1?`${shown.slice(0,-1).join(', ')} and ${shown.at(-1)}`:shown[0];
 const s=document.createElement('strong'),b=document.createElement('b');s.className='so';b.textContent=`🎩 Shout-out to ${who}!`;s.append(b,'Hat Trick yesterday, about a 1% chance');i.querySelector('.lg')?.after(s);
}
function take(d){if(d.shout?.length)shout(d.shout);if(d.round){G=d.round;ME=d.me;pay=d.payments;mode=G.mode}return d.note}
// Sends one action and redraws. Returns the server's note, if any.
const lock=q=>{if(!q){draw();return}['go','clueB','hint','swap'].forEach(i=>{const e=$(i);if(e)e.disabled=true});$('go').classList.add('wait');$('pips').children[G.used]?.classList.add('next');const l=$('log');if(!l)return;const li=document.createElement('li'),s=document.createElement('span'),b=document.createElement('b');li.className='row pend';s.textContent=q;b.textContent='thinking…';li.append(s,b);l.prepend(li);const t=$('tips');if(t)t.hidden=true;const i=$('ideas');if(i)i.hidden=true};
async function send(body,needUser){
 if(busy)return 'wait';busy=true;note('');lock(body.action==='ask'?body.text:'');let n;
 try{n=take(await B.call(body,needUser))}catch(e){console.error(e);n='offline'}
 busy=false;$('go').classList.remove('wait');draw();return n;
}
const turn=b=>({...b,id:G.mode!=='daily'?G.id:undefined,day:G.day});
async function ask(text){
 text=text.trim();if(!text||!G||G.over||busy)return;
 SFX.send();const before=G.used,pb=G.badge,n=await send(turn({action:'ask',text,left:Math.max(0,Math.round((dl-Date.now())/1000))}),true);note(NOTES[n]);
 if(G.used!==before){$('q').value='';SFX.answer(G.log[G.log.length-1]);if(G.over==='lost')setTimeout(SFX.lose,450)}
 if(G.hat&&G.used!==before)setTimeout(hatTrick,900);
 else if(G.badge==='D'&&pb!=='D'&&G.used!==before)confetti(); // only a first-turn solve gets a screen effect
 if(G.used!==before){lightScale(G.log[G.log.length-1].t);
  if(G.over==='won'&&G.mode==='daily'&&MILESTONES.includes(ME?.stats?.streak)){const days=ME.stats.streak;setTimeout(()=>milestone(days),1200)}}
 if(!G.over)$('q').focus();
}
// On a phone the ice shrinks once the round is over, so the score is in view. A fresh finish gets to watch the melt first.
let shrinking=0,wasOver=null;
function shrinkScene(over){
 if(!over){clearTimeout(shrinking);shrinking=0;document.body.classList.remove('done')}
 else if(!shrinking)shrinking=setTimeout(()=>document.body.classList.add('done'),wasOver===false?3200:1);
 wasOver=over}
// The block of the temperature bar that matches the newest answer pulses.
function lightScale(t){const e=typeof t==='number'&&$('scale').children[t];if(!e)return;e.classList.remove('hit');void e.offsetWidth;e.classList.add('hit');setTimeout(()=>e.classList.remove('hit'),1900)}
const MILESTONES=[3,7,30];
function milestone(days){
 const b=document.createElement('div');b.className='mile';b.setAttribute('role','status');b.innerHTML=ic('flame')+`${Number(days)}-day streak!`;document.body.append(b);setTimeout(()=>b.remove(),3800);
 for(let i=0;i<90;i++){const e=document.createElement('i');e.className='conf';e.setAttribute('aria-hidden','true');e.style.cssText=`left:${Math.random()*100}vw;background:${['#bfeaff','#7fd0ea','#ffffff','#ffc94d'][i%4]};--x:${Math.random()*160-80}px;--r:${Math.random()*1400-700}deg;animation:conf ${1.8+Math.random()*1.8}s ${Math.random()*.7}s ease-in both`;document.body.append(e);setTimeout(()=>e.remove(),4400)}
}
// Words 1 and 2 drop into the next one by themselves after a few seconds. Its clock still waits for a tap.
let dropId=null,dropS=0,dropT=0;
const dropText=()=>dropId===G.id&&dropS>0?`Starting in ${dropS}… tap to go now`:ME.bonusLeft===1?'Last one for today':ME.bonusLeft+' words left today';
function autoDrop(){
 if(dropId===G.id)return;dropId=G.id;dropS=3;clearInterval(dropT);
 dropT=setInterval(()=>{
  if(G.id!==dropId||!G.over||!bonusNext()){clearInterval(dropT);return}
  if(busy||document.hidden||document.getElementById('intro')||document.querySelector('dialog[open],.hat3'))return;
  const l=$('nextW').querySelector('small');if(--dropS>0){if(l)l.textContent=dropText();return}
  clearInterval(dropT);armed=false;bonus()},1000);
}
// A free bonus word is waiting once the main word (or an earlier bonus) is finished.
const bonusNext=()=>(G?.mode==='daily'||G?.mode==='bonus')&&ME?.bonusLeft>0;
// Going down to the next word: the old heat source rushes up and away, the cube falls, and lands on a new one.
function fall(was){
 const sv=$('scene'),src=$('src'),cube=$('cube');if(matchMedia('(prefers-reduced-motion:reduce)').matches||!src?.animate)return;
 const el=(tag,at={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const k in at)e.setAttribute(k,at[k]);return e};
 const gone=el('g'),wind=el('g',{stroke:'#fff','stroke-width':7,'stroke-linecap':'round',opacity:0});gone.innerHTML=was;
 for(const [x,y,l] of [[60,120,80],[118,300,110],[30,330,60],[548,90,100],[600,270,80],[524,360,60]])wind.append(el('line',{x1:x,x2:x,y1:y,y2:y+l}));
 sv.insertBefore(gone,src);sv.insertBefore(wind,cube);cube.style.transformOrigin='320px 290px';
 const go={duration:1250,easing:'cubic-bezier(.6,0,.35,1)',fill:'backwards'},y=v=>({transform:`translateY(${v}px)`});
 gone.animate([y(0),y(-470)],{...go,fill:'forwards'}).onfinish=()=>gone.remove();
 src.animate([y(470),y(0)],go);
 wind.animate([{...y(150),opacity:0},{opacity:.75,offset:.3},{opacity:.75,offset:.6},{...y(-260),opacity:0}],{duration:1150}).onfinish=()=>wind.remove();
 const at=(offset,v,x=1,h=1)=>({offset,transform:`translateY(${v}px) scale(${x},${h})`});
 cube.animate([at(0,0),at(.16,-46,.94,1.08),at(.66,-34,.93,1.1),at(.8,8,1.14,.84),at(.9,-10,.97,1.04),at(1,0)],{duration:1550,easing:'ease-in-out'});
 SFX.hint?.();
}
async function bonus(){
 const id=G.id,was=$('src')?.innerHTML||'';scrollTo(0,0);
 const n=await send({action:'bonus'},true);note(NOTES[n]);scrollTo(0,0);if(G.id!==id&&!G.over)fall(was);
}
async function extra(){
 if(!ME?.unlimited)return offer();
 const n=await send({action:'extra'},true);if(n==='locked')return offer();note(NOTES[n]);scrollTo(0,0);
}
const back=async()=>{note(NOTES[await send({action:'state'})])};
function offer(){
 $('moreP').textContent=pay?ME?.email?'':'You’ll need to sign in first, so your subscription works on every device.':NOTES.closed;
 for(const b of $('more').querySelectorAll('[data-plan]')){b.disabled=!pay;b.querySelector('em').hidden=!pay;b.querySelector('em').textContent=ME?.email?'Subscribe':'Sign in first'}
 if(!$('more').open)$('more').showModal();
}
async function go(action,msg,extra){$(msg).textContent='One moment…';try{const d=await B.call({action,...extra},true);if(d.url?.startsWith('https://')){location.href=d.url;return}$(msg).textContent=NOTES[d.note]||NOTES.failed}catch{$(msg).textContent=NOTES.offline}}
function account(invite){
 invite=invite===true;if(ME?.email)return profilePage();
 $('send').classList.toggle('main',!invite);$('create').classList.toggle('main',invite);$('accX').textContent=invite?'Play without an account':'Close';
 const e=ME?.email;$('accH').textContent=e?'Your account':'Sign in';
 $('accP').textContent=e?`Signed in as ${e}. ${ME.unlimited?'You have extra words.':'You get three free words a day.'}`:'You can play without an account.';
 $('accN').hidden=!!e;$('ef').hidden=!!e;$('np').hidden=true;$('forgot').hidden=!!e||!B.resetOn;$('gbtn').hidden=true;$('inapp').hidden=true;if(!e)B.googleOn?.().then(on=>{$('gbtn').hidden=!on||!!inApp;$('inapp').hidden=!on||!inApp;if(inApp)$('inappT').textContent=`Google sign-in doesn’t work inside ${inApp}. Open Thaw in Safari or Chrome to use it, or use your email below.`});$('out').hidden=!e;$('prof').hidden=!e;$('manage').hidden=!e||!ME.subscribed;$('emsg').textContent='';$('password').value='';
 if(invite){$('accH').textContent='Join Thaw, it’s free';$('accP').textContent='It only takes a minute.'}
 $('account').showModal();
 if(invite){$('accH').tabIndex=-1;$('accH').focus()} // so a phone keyboard does not cover the choices
}
// Visitors without an account are asked once per visit, after the opening animation. Never over a duel or another window.
async function invite(){
 try{if(sessionStorage.getItem('thaw.invited'))return}catch(e){}
 if(document.readyState!=='complete')await new Promise(r=>addEventListener('load',r,{once:true})); // the animation script runs after this one
 while(document.getElementById('intro'))await new Promise(r=>setTimeout(r,200));
 if(!G||G.mode==='duel'||ME?.email||document.querySelector('dialog[open]'))return;
 try{sessionStorage.setItem('thaw.invited','1')}catch(e){}
 account(true);
}
async function board(){
 const want=tab;$('tabDay').setAttribute('aria-pressed',tab==='day');$('tabAll').setAttribute('aria-pressed',tab==='all');$('tabWeek').setAttribute('aria-pressed',tab==='week');
 $('nf').hidden=!ME?.email;$('joinB').hidden=!!ME?.email;$('bmsg').textContent='Loading scores…';$('board').replaceChildren();
 let rows,crown=[];try{const d=await B.call({action:'board',tab});rows=d.rows;crown=d.crown||[];if(!rows)throw 0;badgeList(d.badges)}catch{$('bmsg').textContent=NOTES.offline;return}
 if(want!==tab)return;
 $('board').replaceChildren(...rows.map(r=>{const li=document.createElement('li');if(r.me)li.className='me';li.dataset.face=who(r.name).i;[['b',r.rank],['span',nm(r.name)+(r.me?' (you)':'')],['em',`${r.points} pts`]].forEach(([t,x])=>{const e=document.createElement(t);e.textContent=x;li.append(e)});return li}));adorn();
 [...$('board').children].forEach((li,i)=>{if(crown.includes(rows[i].name)){const s=li.querySelector('span');s.insertAdjacentHTML('beforeend',' '+ic('crown','crown'));s.title='Last week’s top scorer'}});
 $('bmsg').textContent=rows.length?want==='day'?'Today’s total from all three words. Solve them fast, in fewer turns and without hints to score more.':want==='week'?'Points from all the words solved this week. A new week starts Monday.':'Total points from every word solved.':want==='day'?'No scores yet today. Finish the daily word to take first place.':want==='week'?'No scores yet this week. Solve today’s word to take first place.':'Nobody has solved a daily word yet.';
 if(rows.some(r=>crown.includes(r.name)))$('bmsg').textContent+=' The crown marks last week’s top scorer.';
}
function scores(){$('nmsg').textContent='';if(document.activeElement!==$('nick'))$('nick').value=nm(ME?.name);const s=ME?.stats||{played:0,won:0,streak:0,best:0};
 $('sd').innerHTML=[['Played',s.played],['Win %',s.played?Math.round(s.won/s.played*100):0],['Streak',s.streak],['Best',s.best]].map((r,i)=>`<div><dt>${ic(['play','check','flame','star'][i])}${r[0]}</dt><dd>${Number(r[1])}</dd></div>`).join('');
 if(!$('stats').open)$('stats').showModal();board()}

$('startB').onclick=()=>{armed=true;tLast=Date.now();gate();tSave();tShow()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&G&&!G.over&&G.mode!=='duel'&&armed){tSave();armed=false;gate()}});
$('f').onsubmit=e=>{e.preventDefault();ask($('q').value)};
addEventListener('touchstart',()=>{},{passive:true}); // lets iPhones show a button as pressed
$('clueB').onclick=async()=>{SFX.hint();note(NOTES[await send(turn({action:'hint',kind:'clue'}),true)])};
$('hint').onclick=async()=>{SFX.hint();note(NOTES[await send(turn({action:'hint',kind:'letter'}),true)])};
$("again").onclick=()=>G?.mode==="duel"?duelOpen():extra();$('hatB').onclick=hatTrick;
$("nextW").onclick=()=>bonus();
$("swap").onclick=()=>G&&G.mode!=='daily'?back():extra();
$('statB').onclick=scores;
$('helpB').onclick=()=>$('help').showModal();
$('accB').onclick=()=>account();
$('keepB').onclick=()=>{account(true);$('accX').textContent='Not now'};
$('joinB').onclick=()=>{$('stats').close();account()};
for(const b of $('more').querySelectorAll('[data-plan]'))b.onclick=()=>{if(ME?.email)go('checkout','moreP',{plan:b.dataset.plan});else{$('more').close();account()}};
$('manage').onclick=()=>go('portal','mplan');
$('out').onclick=async()=>{await B.signOut();$('me').close()};
$('ef').onsubmit=async e=>{e.preventDefault();const make=e.submitter?.id==='create',email=$('email').value.trim(),pw=$('password').value;
 if(make&&pw.length<8){$('emsg').textContent='Use at least 8 characters for the password.';return}
 $('send').disabled=$('create').disabled=true;$('emsg').textContent=make?'Creating your account…':'Signing in…';
 let late;const limit=new Promise((_,no)=>late=setTimeout(()=>no({code:'stuck'}),15000)); // never leave the form waiting
 fresh(true);
 try{const r=await Promise.race([make?B.signUp(email,pw):B.signIn(email,pw),limit]);$('password').value='';
  if(r==='confirm')$('emsg').textContent='Check your email (and spam folder) and tap the link to confirm your address.';else $('account').close()}
 catch(x){console.error(x);const c=x?.code;$('emsg').textContent=c==='stuck'||x?.name==='AuthRetryableFetchError'?'The sign-in server didn’t answer. Reload the page, then press Sign in.':x?.status===429?'Too many tries. Wait a few minutes and try again.':c==='email_exists'||c==='user_already_exists'?'That email already has an account. Press Sign in.':c==='email_not_confirmed'?'Confirm your email first: tap the link we sent you.':c==='invalid_credentials'?'Wrong email or password. New here? Press Create account.':c==='weak_password'?'Pick a longer or less common password.':'That didn’t work. Check the email and try again.'}
 clearTimeout(late);$('send').disabled=$('create').disabled=false};
$('forgot').onclick=async()=>{const email=$('email').value.trim();
 if(!email||!$('email').checkValidity()){$('emsg').textContent='Type your email above, then press Forgot password.';return}
 $('forgot').disabled=true;$('emsg').textContent='Sending…';
 try{await B.reset(email);$('emsg').textContent='If that email has an account, a reset link is on its way. Check your inbox and spam folder.'}
 catch(x){console.error(x);$('emsg').textContent=x?.status===429?'Too many tries. Wait a few minutes and try again.':'That didn’t send. Try again.'}
 $('forgot').disabled=false};
// Back from the reset email: ask for the new password.
// Google refuses to sign anyone in from the browser built into another app, so say so there instead.
const inApp=[[/musical_ly|BytedanceWebview|TikTok|trill_/i,'TikTok'],[/Instagram/,'Instagram'],[/Snapchat/,'Snapchat'],[/FBAN|FBAV|FB_IAB/,'Facebook'],[/; wv\)/,'this app']].find(([re])=>re.test(navigator.userAgent))?.[1];
$('copyL').onclick=async()=>{const url=location.origin+location.pathname;try{await navigator.clipboard.writeText(url);$('copyL').textContent='Link copied. Paste it in your browser.'}catch{$('copyL').textContent=url}};
function choosePassword(title){$('accX').textContent='Close';$('accH').textContent=typeof title==='string'?title:'Choose a new password';$('accP').textContent='';['ef','gbtn','inapp','forgot'].forEach(i=>$(i).hidden=true);$('np').hidden=false;$('emsg').textContent='';$('npw').value='';if(!$('account').open)$('account').showModal()}
$('np').onsubmit=async e=>{e.preventDefault();const pw=$('npw').value;
 if(pw.length<8){$('emsg').textContent='Use at least 8 characters for the password.';return}
 $('nps').disabled=true;$('emsg').textContent='Saving…';
 try{await B.newPassword(pw);$('npw').value='';$('np').hidden=true;$('emsg').textContent='Password changed. You’re signed in.'}
 catch(x){console.error(x);$('emsg').textContent=x?.code==='same_password'?'That’s your old password. Pick a new one.':x?.code==='weak_password'?'Pick a longer or less common password.':'That didn’t save. Open the link in the email again.'}
 $('nps').disabled=false};
$('nf').onsubmit=async e=>{e.preventDefault();const name=$('nick').value.trim();if(!name){$('nmsg').textContent='Type a nickname first.';return}
 $('post').disabled=true;try{const d=await B.call({action:'name',name:mark(who(ME?.name).i)+name},true);if(d.me)ME=d.me;$('nmsg').textContent=d.note?NOTES[d.note]||NOTES.failed:'Saved. Your daily scores show under this name.';board()}catch{$('nmsg').textContent=NOTES.offline}$('post').disabled=false};
// Signed in without an icon yet: show the profile page, once per visit.
let asked=false,pickFace=0;
function choose(i){pickFace=i;[...$('faces').children].forEach((b,j)=>b.setAttribute('aria-checked',j===i))}
function profile(){
 if(!$('faces').children.length)FACES.forEach(([label,svg],i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-label',label);b.innerHTML=svg;b.onclick=()=>choose(i);$('faces').append(b)});
 const w=who(ME?.name);choose(w.i<0?0:w.i);$('pn').value=w.n;$('pmsg').textContent='';$('pick').showModal();
}
function askName(){
 if(asked||!ME?.email||who(ME.name).i>=0||(G?.mode==='duel'&&!G.over))return;
 if($('account').open){$('account').addEventListener('close',askName,{once:true});return}
 asked=true;profile();
}
$('prof').onclick=()=>{$('me').close();asked=true;profile();$('pick').addEventListener('close',profilePage,{once:true})};
$('pf').onsubmit=async e=>{e.preventDefault();const name=$('pn').value.trim();if(!name){$('pmsg').textContent='Type a username first.';return}
 $('ps').disabled=true;$('pmsg').textContent='Saving…';
 try{const d=await B.call({action:'name',name:mark(pickFace)+name},true);if(d.me)ME=d.me;if(d.note)$('pmsg').textContent=NOTES[d.note]||NOTES.failed;else $('pick').close()}catch{$('pmsg').textContent=NOTES.offline}
 $('ps').disabled=false};
// Long-term badges on the profile. Grey with a progress bar until met, then filled with its colour.
const GOALS=[['first','drop','First melt','Solve your first word',1],['roll','flame','On a roll','7-day streak',7],['age','snow','Ice age','30-day streak',30],['sniper','target','Sniper','10 Dead Shots',10],['hat','hat','Hat trick','3 Dead Shots, one day',1],['clean','bulb','No help needed','10 solves without hints',10],['duel','duel','Duel champ','Win 5 duels',5],['pals','user','Good company','Add 2 friends',2]];
function myBadges(s,d,fr){
 const have={first:s.won,roll:s.best,age:s.best,sniper:s.dead,hat:s.hats,clean:s.clean,duel:d?.w,pals:fr?.length},list=GOALS.map(([k,i,name,how,need])=>({k,i,name,how,need,n:Math.min(need,have[k]||0)}));
 $('mbl').innerHTML=list.map(g=>`<li><button type="button" class="${g.k}${g.n>=g.need?' done':''}" data-b="${g.k}" aria-haspopup="dialog" aria-label="${g.name}, ${g.n>=g.need?'earned':`${g.n} of ${g.need}`}">${ic(g.i)}</button></li>`).join('');
 $('mbn').textContent=`${list.filter(g=>g.n>=g.need).length} of ${list.length}`;
 // Tap a circle to open its card; the button or a tap outside closes it.
 $('mbl').onclick=e=>{const b=e.target.closest('button'),g=b&&list.find(x=>x.k===b.dataset.b);if(!g)return;const done=g.n>=g.need,c=$('bpop');
  c.className=g.k+(done?' done':'');
  c.innerHTML=`<div><i>${ic(g.i)}</i><h3 id="bpn">${g.name}</h3><p>${g.how}</p>${done?`<p class="got">${ic('check')}Earned</p>`:`<progress max="${g.need}" value="${g.n}"></progress><p>${g.n} / ${g.need}</p>`}<button type="button">Close</button></div>`;
  c.showModal()};
 $('bpop').onclick=e=>{if(e.target===$('bpop')||e.target.closest('button'))$('bpop').close()};
}
function profileDraw(){
 const w=who(ME?.name),f=FACES[w.i],s=ME?.stats||{},fr=FR?.list?.filter(x=>x.status==='friend');
 $('mface').innerHTML=f?f[1]:FACES[0][1];$('mname').textContent=w.n||'No username yet';$('memail').textContent=ME?.email||'';
 const d=FR?.duels,duels=d?`${d.w}–${d.l}–${d.d}`:'–';
 $('mstats').replaceChildren(...[['Friends',fr?fr.length:'–'],['Words played',s.played||0],['Solved',s.played?Math.round((s.won||0)/s.played*100)+'%':'–'],['Streak',s.streak||0],['Best streak',s.best||0],['Duels W–L–T',duels]].map(([k,v])=>{const d=document.createElement('div'),a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=v;d.append(b,a);return d}));
 myBadges(s,d,fr);
 $('mcode').textContent=FR?.code?`Your friend code: ${FR.code}`:'';
 $('mplan').textContent=`Plan: ${ME?.all?'Thaw Unlimited':ME?.unlimited&&ME?.duels?'Extra words and Duels':ME?.unlimited?'Extra words':ME?.duels?'Duels':'free, three words a day'}`;
 $('out').hidden=false;$('prof').hidden=false;$('manage').hidden=!ME?.subscribed;
}
async function profilePage(){
 if(!ME?.email)return;profileDraw();if(!$('me').open)$('me').showModal();await friendsLoad();profileDraw();
}
// Just signed in: choose a name and icon if there are none yet, then show the profile.
const fresh=on=>{try{on===undefined?0:on?sessionStorage.setItem('thaw.new','1'):sessionStorage.removeItem('thaw.new');return !!sessionStorage.getItem('thaw.new')}catch(e){return false}};
function welcome(){
 if(!fresh()||!ME?.email){askName();return}
 if($('account').open){$('account').addEventListener('close',welcome,{once:true});return}
 fresh(false);if(G?.mode==='duel'&&!G.over)return;
 if(who(ME.name).i<0){asked=true;profile();$('pick').addEventListener('close',profilePage,{once:true})}else profilePage();
}
$('mfr').onclick=()=>{$('me').close();friendsOpen()};
$('tabDay').onclick=()=>{tab='day';board()};$('tabAll').onclick=()=>{tab='all';board()};$('tabWeek').onclick=()=>{tab='week';board()};
// Reminders: a notification on this device when a new word is out, and in the evening if a streak is about to end.
const canPush=!!(navigator.serviceWorker&&window.PushManager&&window.Notification);
// iPhones only allow notifications once Thaw is on the home screen.
const iosTab=/iPad|iPhone|iPod/.test(navigator.userAgent)&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches);
let remindSub=null,remindBusy=false;
function remindDraw(){$('remind').hidden=!(canPush||iosTab)||G?.mode!=='daily'&&G?.mode!=='bonus'||!remindSub&&bonusNext();$('remind').textContent=remindSub?'Turn off reminders':'Remind me tomorrow';$('remind').disabled=remindBusy;
 // Once reminders are on, the switch drops out of the way to the very bottom of the page.
 const home=remindSub?$('social'):$('again').parentNode; // off: back above More words, with its message under the row
 if($('remind').parentNode!==home){if(remindSub)home.append($('remind'));else home.insertBefore($('remind'),$('again'));(remindSub?home:$('end')).append($('rmsg'))}}
const keyBytes=k=>Uint8Array.from(atob(k.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function remindLoad(){
 if(!canPush)return;
 try{const reg=await navigator.serviceWorker.getRegistration();remindSub=await reg?.pushManager.getSubscription()||null;
  if(remindSub&&Notification.permission==='granted')await B.call({action:'remind_on',sub:remindSub.toJSON()});remindDraw()}catch(e){console.error(e)}
}
$('remind').onclick=async()=>{const m=$('rmsg');
 if(iosTab){m.textContent='On iPhone: tap the Share button, then “Add to Home Screen”. Open Thaw from there and press Remind me.';return}
 remindBusy=true;remindDraw();m.textContent='';
 try{
  if(remindSub){await B.call({action:'remind_off',endpoint:remindSub.endpoint},true);await remindSub.unsubscribe();remindSub=null;m.textContent='Reminders are off.'}
  else if(await Notification.requestPermission()!=='granted')m.textContent='Notifications are blocked for Thaw. Allow them in your browser’s settings, then try again.';
  else{const {key}=await B.call({action:'remind_key'},true);if(!key)throw new Error('no key');
   await navigator.serviceWorker.register('sw.js');const reg=await navigator.serviceWorker.ready;
   const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(key)}),d=await B.call({action:'remind_on',sub:sub.toJSON()},true);
   if(!d.on){await sub.unsubscribe();throw new Error('not saved')}
   remindSub=sub;m.textContent='You’ll hear from us at 8 am Eastern, and at 8 pm if your streak is about to end.'}
 }catch(e){console.error(e);m.textContent='That didn’t work. Try again in a moment.'}
 remindBusy=false;remindDraw()};
// Sends a friend the score to beat, never the word.
$('chal').onclick=async()=>{const day=G.day3?.reduce((x,y)=>x+y,0),text=day?`I scored ${day} points on today’s Thaw. Think you can beat me?`:G.over==='won'?`I scored ${G.points||0} points on today’s Thaw in ${G.used} ${G.used===1?'turn':'turns'}. Think you can beat me?`:'Today’s Thaw word beat me. Think you can melt it?',url=window.THAW_BACKEND?'':location.origin;
 if(navigator.share){try{await navigator.share({title:'Thaw',text,...(url&&{url})});return}catch(e){if(e&&e.name==='AbortError')return}}
 try{await navigator.clipboard.writeText(url?text+' '+url:text);$('chalT').textContent='Copied. Paste it to a friend';setTimeout(()=>$('chalT').textContent='Challenge a friend',2400)}catch{note(text+' '+url)}};
document.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('scale').innerHTML=T.map(t=>`<span style="--c:${t[1]};--k:${t[2]}">${ic(t[4])}${t[0]}</span>`).join('');
['Is it bigger than a toaster?','Would you see one every day?','Is it soft?'].forEach(q=>{const b=document.createElement('button');b.type='button';b.textContent=q;b.onclick=()=>ask(q);$('tips').append(b)});

$('ideasB').onclick=()=>{$('ideasB').setAttribute('aria-expanded',String($('ideasB').getAttribute('aria-expanded')!=='true'));ideas()};

// Duels: the same word for two players. The server picks it, so there is nothing to type but a friend's code.
const DK='thaw.duel',dsave=c=>{try{localStorage.setItem(DK,c||'')}catch(e){}},dget=()=>{try{return localStorage.getItem(DK)||''}catch(e){return''}};
const dlink=c=>location.origin+location.pathname+'#duel='+c;
let dtimer=null;
function duelBar(){
 const d=G?.duel,b=$('duelbar');b.hidden=!d||(G.over&&d.result!=null);
 if(!d){duelSync();return}
 const o=d.opp;let t;
 if(!o)t=`Waiting for your friend · code ${d.code}`;
 else if(G.over)t=o.done?'':`You finished. Waiting for ${nm(o.name)}…`;
 else t=o.done?`${nm(o.name)} has finished. Beat their score!`:`Duel with ${o.name==='Your friend'?'your friend':nm(o.name)} · they’re on turn ${Math.min(o.used+1,G.max)} of ${G.max}`;
 $('duelT').textContent=t;$('duelInv').hidden=!!o;b.hidden=!t;duelSync();
}
// Under the end card: who won, once both players are done.
function duelDraw(){
 const d=G?.duel,e=$('duelRes');e.hidden=!d;$('rematch').hidden=!d?.result;if(!d)return;
 const o=nm(d.opp?.name)||'Your friend';
 if(d.result){const s=d.scores;e.textContent=d.result==='win'?`You win! ${s.you} points to ${s.them}.`:d.result==='lose'?`${o} wins, ${s.them} points to ${s.you}.`:`It’s a draw, ${s.you} points each.`}
 else e.textContent=d.opp?`Waiting for ${o} to finish. This updates by itself.`:'Your friend hasn’t joined yet. Send them the invite.';
}
// While a duel is open and not finished by both, quietly check how the other player is doing. It costs no questions.
function duelSync(){
 const live=G?.mode==='duel'&&G.duel&&!(G.over&&G.duel.result!=null);
 if(live&&!dtimer)dtimer=setInterval(duelPoll,5000);
 if(!live&&dtimer){clearInterval(dtimer);dtimer=null}
}
async function duelPoll(){
 if(busy||document.hidden||G?.mode!=='duel')return;
 const code=G.duel.code,had=G.log.length;
 try{const d=await B.call({action:'duel_state',code},true);if(busy||!d.round||G?.mode!=='duel'||G.duel?.code!==code||d.round.log.length<had)return;take(d);draw()}catch(e){}
}
async function duelEnter(action){
 const code=action==='duel_new'?'':$('duelIn').value;
 const n=await send({action,code:action==='duel_state'?dget():code},true);
 if(n){$('duelInfo').textContent=NOTES[n]||NOTES.failed;return false}
 if(G?.mode==='duel'){dsave(G.duel.code);return true}
 return false;
}
function duelInvite(){
 const c=G.duel.code;$('duelInfo').textContent='';$('duelStart').hidden=true;$('duelJoinF').hidden=true;$('duelInvite').hidden=false;
 $('duelCode').textContent=c;$('duelLink').value=dlink(c);$('duelShare').hidden=!navigator.share;
 if(!$('duel').open)$('duel').showModal();
}
async function duelOpen(){
 $('duelInfo').textContent='';$('duelInvite').hidden=true;$('duelStart').hidden=false;$('duelJoinF').hidden=false;$('duelIn').value='';
 $('duelResume').hidden=!dget()||(G?.mode==='duel'&&!G.over);$('duelGo').disabled=true;
 if(!$('duel').open)$('duel').showModal();
 try{const d=await B.call({action:'duel_status'},true),s=d.status;
  $('duelInfo').textContent=!s?NOTES.offline:s.can?(s.why==='all'?'Unlimited duels are on.':s.why==='free'?'This one’s on us: you get one free duel a day.':`You can start ${s.left} more ${s.left===1?'duel':'duels'} today.`):NOTES['duel_'+s.why]||'';
  $('duelGo').disabled=!s?.can;
  if(s?.why==='signin'){$('duelGo').disabled=false;$('duelGo').textContent='Sign in to start a duel'}else if(s?.why==='locked'){$('duelGo').disabled=false;$('duelGo').textContent='See plans'}else $('duelGo').textContent='Start a duel';
 }catch{$('duelInfo').textContent=NOTES.offline}
}
$('duelB').onclick=duelOpen;
$('duelGo').onclick=async()=>{
 if($('duelGo').textContent.startsWith('Sign in')){$('duel').close();account();return}
 if($('duelGo').textContent==='See plans'){$('duel').close();offer();return}
 $('duelGo').disabled=true;const ok=await duelEnter('duel_new');$('duelGo').disabled=false;
 if(ok){scrollTo(0,0);duelInvite()}
};
$('duelResume').onclick=async()=>{if(await duelEnter('duel_state')){$('duel').close();scrollTo(0,0)}else dsave('')};
$('duelJoinF').onsubmit=async e=>{e.preventDefault();if(!$('duelIn').value.trim()){$('duelInfo').textContent='Type the code your friend sent you.';return}
 if(await duelEnter('duel_join')){$('duel').close();scrollTo(0,0)}};
// Rematch: the same two players, a new word. Starting it follows the same rules as any duel; accepting one is free.
$('rematch').onclick=async()=>{const code=G?.duel?.code,opp=nm(G?.duel?.opp?.name)||'your friend';if(!code)return;
 $('rematch').disabled=true;const n=await send({action:'duel_new',rematch:code},true);$('rematch').disabled=false;
 if(n==='duel_locked'){offer();return}
 if(n&&n!=='rematch_sent'){note(NOTES[n]||NOTES.failed);return}
 if(!G?.duel||G.duel.code===code)return;
 dsave(G.duel.code);scrollTo(0,0);
 if(n)note(`Rematch sent to ${opp}. They’ll see it in Friends. Start playing!`);else if(!G.duel.opp)duelInvite();else note('Rematch on!')};
$('duelPlay').onclick=()=>{$('duel').close();$('q').focus()};
$('duelInv').onclick=()=>{if(G?.duel)duelInvite()};
$('duelCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('duelLink').value);$('duelCopy').textContent='Copied';setTimeout(()=>$('duelCopy').textContent='Copy link',1600)}catch{$('duelLink').select()}};
$('duelShare').onclick=()=>navigator.share({title:'Thaw duel',text:'Same secret word, 6 turns. Can you beat me?',url:$('duelLink').value}).catch(()=>{});
// Friends: add people with their friend code, then challenge them to a duel without sending any link.
let FR=null,ftimer=null,fSure='';
function fDot(){const n=(FR?.list||[]).filter(f=>f.status==='incoming'||f.invite).length;$('fdot').hidden=!n;$('friendsB').setAttribute('aria-label',n?`Friends, ${n} waiting`:'Friends')}
async function friendsLoad(){
 if(!ME?.email){FR=null;fDot();return}
 try{const d=await B.call({action:'friends_list'},true);if(d.friends){FR=d.friends;fDot()}}catch(e){}
}
const fRec=r=>r.w+r.l+r.d?`You ${r.w}–${r.l}${r.d?`–${r.d}`:''}`:'';
function fBtn(t,fn,main){const b=document.createElement('button');b.textContent=t;if(main)b.className='main';b.onclick=fn;return b}
function friendsDraw(){
 const out=!ME?.email;$('fOut').hidden=!out;$('fIn1').hidden=out;if(out||!FR)return;
 $('fcode').textContent=FR.code;const ul=$('flist');ul.textContent='';
 for(const f of FR.list){
  const li=document.createElement('li'),n=document.createElement('span'),s=document.createElement('small');n.className='fn';n.textContent=nm(f.name);if(FACES[who(f.name).i])n.insertAdjacentHTML('afterbegin',`<i class="pf">${FACES[who(f.name).i][1]}</i>`);
  s.textContent=f.status==='incoming'?'Wants to be friends':f.status==='outgoing'?'Request sent':f.invite?'Challenged you to a duel':f.sent?'Waiting for them to join':fRec(f.record);if(s.textContent)n.append(s);li.append(n);
  if(f.status==='incoming'){li.append(fBtn('Accept',()=>fact({action:'friend_accept',code:f.code}),true),fBtn('Decline',()=>fact({action:'friend_remove',code:f.code})))}
  else if(f.status==='outgoing')li.append(fBtn('Cancel',()=>fact({action:'friend_remove',code:f.code})));
  else{
   li.append(f.invite?fBtn('Join duel',()=>fJoin(f),true):fBtn(f.sent?'Resume duel':'Duel',()=>fDuel(f),!f.sent));
   li.append(fBtn(fSure===f.code?'Sure?':'Remove',()=>{if(fSure===f.code){fSure='';fact({action:'friend_remove',code:f.code})}else{fSure=f.code;friendsDraw()}}));
  }
  ul.append(li);
 }
}
async function fact(body){
 try{const d=await B.call(body,true);if(d.friends){FR=d.friends;fDot()}$('fmsg').textContent=d.note?NOTES[d.note]||NOTES.failed:'';if(!d.note||d.friends)friendsDraw()}catch{$('fmsg').textContent=NOTES.offline}
}
async function fDuel(f){
 const n=await send({action:'duel_new',friend:f.code},true);if(n){$('fmsg').textContent=NOTES[n]||NOTES.failed;return}
 if(G?.duel)dsave(G.duel.code);$('friends').close();scrollTo(0,0);note(`Duel sent to ${nm(f.name)}. They’ll see it when they open Thaw. Start playing!`);friendsLoad();
}
async function fJoin(f){
 const n=await send({action:'duel_join',code:f.invite},true);if(n){$('fmsg').textContent=NOTES[n]||NOTES.failed;friendsLoad().then(friendsDraw);return}
 if(G?.duel)dsave(G.duel.code);$('friends').close();scrollTo(0,0);note(`Duel with ${nm(f.name)}: go!`);friendsLoad();
}
async function friendsOpen(){
 fSure='';$('fmsg').textContent='';$('fIn').value='';if(!$('friends').open)$('friends').showModal();
 $('fShare').hidden=!navigator.share;friendsDraw();await friendsLoad();friendsDraw();
 clearInterval(ftimer);ftimer=setInterval(async()=>{if(!$('friends').open){clearInterval(ftimer);return}if(document.hidden)return;await friendsLoad();if(!fSure)friendsDraw()},8000);
}
$('friendsB').onclick=friendsOpen;
$('fSign').onclick=()=>{$('friends').close();account()};
$('fAddF').onsubmit=async e=>{e.preventDefault();const c=$('fIn').value.trim();if(!c){$('fmsg').textContent='Type your friend’s code first.';return}
 $('fAddB').disabled=true;await fact({action:'friend_add',code:c});$('fAddB').disabled=false;if(/sent|accepted/.test($('fmsg').textContent))$('fIn').value=''};
$('fCopy').onclick=async()=>{try{await navigator.clipboard.writeText(FR.code);$('fCopy').textContent='Copied';setTimeout(()=>$('fCopy').textContent='Copy code',1600)}catch{}};
$('fShare').onclick=()=>navigator.share({title:'Thaw',text:`Add me on Thaw and let’s duel! My friend code is ${FR.code}`}).catch(()=>{});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)friendsLoad()});

(async()=>{
 try{B=window.THAW_BACKEND||realBackend()}catch(e){console.error(e);$('say').textContent='Thaw isn’t connected yet';return}
 // Google can send the player back with an error. Read it before anything tidies the address.
 const back_=location.search+location.hash,failed=/[?#&]error=/.test(back_)&&!/error_code=(identity_already_exists|email_exists)/.test(back_);
 if(failed)history.replaceState(null,'',location.pathname);
 const start=location.hash;
 B.resume?.();
 B.onRecovery?.(choosePassword);
 $('gbtn').onclick=async()=>{fresh(true);const m=$('emsg');m.textContent='Opening Google…';
  // Still here after a while: offer a plain link to press.
  clearTimeout(gwait);gwait=setTimeout(()=>{if(!B.googleURL||m.textContent!=='Opening Google…')return;const a=document.createElement('a');a.href=B.googleURL;a.textContent='Continue to Google';a.style.color='inherit';m.replaceChildren('Taking too long? ',a)},8000);
  try{await B.google()}catch(e){console.error(e);m.textContent='Google sign-in didn’t start. Try again.'}};
 // Coming back with the Back button restores the old page: drop the waiting message.
 addEventListener('pageshow',e=>{if(e.persisted){clearTimeout(gwait);$('emsg').textContent=''}});
 let gwait;
 const load=async()=>{const n=await send({action:'state',mode});if(n==='offline'&&!G)$('say').textContent=NOTES.offline};
 let resumed=false;
 if(dget()&&!/^#duel=/.test(location.hash))try{const d=await B.call({action:'duel_state',code:dget()});if(d.note==='noduel')dsave('');else if(d.round&&!d.round.over){take(d);draw();resumed=true}}catch(e){}
 if(!resumed)await load();
 friendsLoad();remindLoad();
 {const m=/^#duel=([A-Za-z0-9]{6})$/.exec(location.hash);
  if(m){history.replaceState(null,'',location.pathname);const n=await send({action:'duel_join',code:m[1]},true);if(n)note(NOTES[n]||NOTES.failed);else if(G?.mode==='duel')dsave(G.duel.code)}}
 if(failed){account();$('emsg').textContent='Google sign-in didn’t finish, so you’re not signed in yet. Please try again later.'}else{
  let pw='';try{pw=localStorage.getItem('thaw.setpw')||''}catch(e){}
  // Back from the link that confirms a guest's new account: choose the password now.
  if(pw&&ME?.email===pw){try{localStorage.removeItem('thaw.setpw')}catch(e){}fresh(true);choosePassword('Set your password')}
  welcome();
  if(!/^#(paid|duel=)/.test(start))invite();
 }
 // Signing in or out mid-question waits for that question to finish.
 B.onChange?.(async()=>{while(busy)await new Promise(r=>setTimeout(r,100));mode='daily';await load();friendsLoad();welcome()});
 // Payment takes a moment to reach us after Stripe sends the player back.
 if(location.hash==='#paid'){history.replaceState(null,'',location.pathname);for(let i=0;i<8&&!(ME?.unlimited||ME?.duels);i++){note('Thanks! Unlocking your plan…');await new Promise(r=>setTimeout(r,2000));await load()}note(ME?.unlimited||ME?.duels?'Your plan is on. Have fun!':'Your payment is still going through. Refresh in a minute.')}
})();


// Result card: a picture to share. It never shows the secret word.
const CARD_TIERS=['#123c8c','#2469b0','#9ad7e0','#ffc94d','#f58438','#b81219'],CARD_LOST=['#6fa3ff','#4f8fe0','#9ad7e0','#ffc94d','#f58438','#e8434a'];
function cardCanvas(d){
 const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),F='Fredoka,Nunito,system-ui,sans-serif';
 const rr=(a,b,w,h,r)=>{x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()};
 // Dark navy for every card. Solving it in 3 turns or fewer lights it up in gold.
 const gold=d.won&&d.used<=3;
 const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#14294f');g.addColorStop(1,'#060d1f');
 x.fillStyle=g;x.fillRect(0,0,W,H);
 const glow=x.createRadialGradient(W/2,560,60,W/2,560,620);glow.addColorStop(0,gold?'rgba(255,200,60,.62)':'rgba(90,170,255,.28)');glow.addColorStop(.5,gold?'rgba(255,170,30,.2)':'rgba(90,170,255,.08)');glow.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=glow;x.fillRect(0,0,W,H);
 if(gold){x.save();rr(28,28,W-56,H-56,48);x.strokeStyle='#ffd23f';x.lineWidth=8;x.shadowColor='#ffb300';x.shadowBlur=46;x.stroke();x.stroke();x.restore()}
 const ink='#fff';
 x.fillStyle='#ffffff14';[[120,140,60],[940,200,36],[80,640,28],[990,700,48],[200,1180,34],[900,1240,52]].forEach(p=>{x.beginPath();x.arc(p[0],p[1],p[2],0,7);x.fill()});
 // Title, drawn as thick rounded letters
 x.save();x.translate(240,50);x.scale(1.7,1.7);x.lineCap='round';x.lineJoin='round';
 [['M8 14H62M35 14V78',16],['M14 6V78M14 52C14 34 56 34 56 52V78',101],['M10 58a20 20 0 1 0 40 0a20 20 0 1 0-40 0M50 38V78',186],['M6 36L20 78L35 48L50 78L64 36',271]].forEach(l=>{x.save();x.translate(l[1],12);const p=new Path2D(l[0]);x.strokeStyle='#0d2a3a';x.lineWidth=26;x.stroke(p);x.strokeStyle='#fff';x.lineWidth=13;x.stroke(p);x.restore()});
 x.restore();
 x.textAlign='center';x.fillStyle=ink;x.font='600 46px '+F;x.fillText(d.title,W/2,290);
 // Cube
 const cx=540,cy=560,S=360;
 x.fillStyle='#02060f99';x.beginPath();x.ellipse(cx,cy+S/2+24,S*.62,26,0,0,7);x.fill();
 const cg=x.createLinearGradient(0,cy-S/2,0,cy+S/2);cg.addColorStop(0,'#f4feff');cg.addColorStop(1,'#a9e3f5');
 rr(cx-S/2,cy-S/2,S,S,100);x.save();x.shadowColor=gold?'#ffc233':'#6fc3ff';x.shadowBlur=gold?90:40;x.fillStyle=cg;x.fill();x.restore();x.lineWidth=14;x.strokeStyle=gold?'#ffe38a':'#fff';x.stroke();
 x.strokeStyle='#fff';x.lineWidth=16;x.lineCap='round';x.beginPath();x.moveTo(cx-S/2+40,cy-S/2+110);x.quadraticCurveTo(cx-S/2+34,cy-S/2+58,cx-S/2+84,cy-S/2+44);x.stroke();
 const ey=cy-10;x.fillStyle=d.won?'#ff9fb8':'#9fc8ff';x.globalAlpha=.7;[cx-100,cx+100].forEach(px=>{x.beginPath();x.ellipse(px,ey+62,34,20,0,0,7);x.fill()});x.globalAlpha=1;
 x.strokeStyle='#0d2a3a';x.lineWidth=11;x.lineCap='round';
 if(d.won){[cx-70,cx+70].forEach(px=>{x.beginPath();x.moveTo(px-30,ey+6);x.quadraticCurveTo(px,ey-44,px+30,ey+6);x.stroke()});x.fillStyle='#b81219';x.beginPath();x.moveTo(cx-48,ey+48);x.quadraticCurveTo(cx,ey+128,cx+48,ey+48);x.closePath();x.fill();x.stroke()}
 else{x.fillStyle='#0d2a3a';[cx-70,cx+70].forEach(px=>{x.beginPath();x.ellipse(px,ey+4,22,27,0,0,7);x.fill()});x.fillStyle='#fff';[cx-70,cx+70].forEach(px=>{x.beginPath();x.arc(px-8,ey-6,9,0,7);x.fill();x.beginPath();x.arc(px+8,ey+14,4.5,0,7);x.fill()});
  x.lineWidth=12;x.beginPath();x.moveTo(cx-60,ey+102);x.quadraticCurveTo(cx,ey+50,cx+60,ey+102);x.stroke();
  x.beginPath();x.moveTo(cx-104,ey-36);x.lineTo(cx-46,ey-62);x.moveTo(cx+104,ey-36);x.lineTo(cx+46,ey-62);x.stroke();
  x.fillStyle='#bfeaf8';x.strokeStyle='#6dc4e6';x.lineWidth=5;x.beginPath();x.moveTo(cx+104,ey+36);x.quadraticCurveTo(cx+80,ey+80,cx+104,ey+90);x.quadraticCurveTo(cx+128,ey+80,cx+104,ey+36);x.fill();x.stroke();x.strokeStyle='#0d2a3a'}

 // Score
 x.font='700 150px '+F;if(d.won){x.lineJoin='round';x.lineWidth=14;x.strokeStyle='#0d2a3a';x.strokeText(d.pts+' pts',W/2,900);if(gold){x.shadowColor='#ffb300';x.shadowBlur=50}const tg=x.createLinearGradient(0,790,0,910);tg.addColorStop(0,'#fff6c2');tg.addColorStop(.5,'#ffd23f');tg.addColorStop(1,'#ff9f1c');x.fillStyle=tg}else x.fillStyle=ink;x.fillText(d.won?d.pts+' pts':'Not this time',W/2,900);x.shadowBlur=0;x.fillStyle=ink;
 x.font='600 52px '+F;x.fillText((d.won?d.used:'X')+'/'+d.max+' turns',W/2,972);
 if(d.badge){x.font='700 40px '+F;const bw=x.measureText(d.badge).width+80;rr(W/2-bw/2,1004,bw,72,36);x.fillStyle='#ffc233';x.fill();x.lineWidth=5;x.strokeStyle='#3a1d00';x.stroke();x.fillStyle='#3a1d00';x.fillText(d.badge,W/2,1054)}
 // Temperature row
 const n=Math.min(d.seq.length,9),sz=n>7?74:88,gap=14,tw=n*sz+(n-1)*gap;let sx=(W-tw)/2;
 d.seq.slice(0,n).forEach(t=>{rr(sx,1120,sz,sz,20);x.fillStyle=typeof t==='number'?(d.won?CARD_TIERS:CARD_LOST)[t]:t==='win'?'#ffd84d':t==='hint'?'#fff3c4':'#8a97a3';x.fill();x.lineWidth=5;x.strokeStyle='#ffffffcc';x.stroke();sx+=sz+gap});
 x.fillStyle=ink;x.font='600 38px '+F;x.fillText(d.where||'Can you melt it too?',W/2,1280);
 // Shine: a glossy sheen across the whole card and a few sparkles
 const sh=x.createLinearGradient(0,0,W,H);sh.addColorStop(0,'rgba(255,255,255,0)');sh.addColorStop(.38,'rgba(255,255,255,0)');sh.addColorStop(.48,'rgba(255,255,255,.07)');sh.addColorStop(.52,'rgba(255,255,255,.1)');sh.addColorStop(.58,'rgba(255,255,255,0)');sh.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=sh;x.fillRect(0,0,W,H);
 const star=(px,py,r)=>{x.save();x.translate(px,py);x.fillStyle=gold?'#ffe38a':'#fff';x.shadowColor=gold?'#ffb300':'#bff3ff';x.shadowBlur=r;x.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,rad=i%2?r*.28:r;x.lineTo(Math.cos(a)*rad,Math.sin(a)*rad)}x.closePath();x.fill();x.restore()};
 [[250,420,34],[840,380,26],[800,690,40],[215,760,24],[800,250,22],[930,930,28],[160,1000,30]].forEach(s=>star(s[0],s[1],s[2]));
 return c;
}
function openCard(d){
 const c=cardCanvas(d),dlg=document.getElementById('card'),img=document.getElementById('cardImg'),msg=document.getElementById('cardMsg');
 img.src=c.toDataURL('image/png');msg.textContent='';
 const mk=cb=>c.toBlob(b=>b?cb(new File([b],'thaw-result.png',{type:'image/png'})):0,'image/png');
 document.getElementById('cardShare').onclick=()=>mk(async f=>{try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text:d.text||''});return}}catch(e){if(e&&e.name==='AbortError')return}
  try{const dl=window.claude&&claude.use?await claude.use('downloads'):null;if(dl){await dl.save({filename:'thaw-result.png',data:f});msg.textContent='Saved.';return}}catch(e){if(e&&e.code==='declined')return}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download='thaw-result.png';document.body.append(a);a.click();a.remove();msg.textContent='Saved. If nothing downloaded, press and hold the picture to save it.'}catch(e){msg.textContent='Press and hold the picture to save it.'}});
 document.getElementById('cardX').onclick=()=>dlg.close();
 dlg.showModal();
}



const sndShow=()=>{$('sndB').setAttribute('aria-pressed',SFX.on);$('sndT').textContent=SFX.on?'Sound':'Muted';$('sndI').setAttribute('href',SFX.on?'#i-vol':'#i-mute')};
$('sndB').onclick=()=>{SFX.toggle();sndShow()};sndShow();

})();
