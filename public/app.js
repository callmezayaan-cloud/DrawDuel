import { PALETTE, paintArt, paintStrokes } from './art.js';
const $=id=>document.getElementById(id);
const widths=[.012,.025,.045,.075];
const modeNames={random:'Random pictures',classic:'Classic',memory:'Memory Mode',chaos:'Chaos Mode',onecolor:'One Color',speed:'Speed Round'};
const modeHelp={memory:'Remember the picture. It disappears after 5 seconds!',chaos:'Your brush size changes as you draw!',onecolor:'Everyone uses the same color this round.',speed:'Draw as fast as you can. You have 15 seconds!'};
let session=null,state=null,view='',color=PALETTE[0],width=widths[1];
let strokes=[],rev=0,pointCount=0,active=null,pointer=null,locked=false;
let savedRev=-1,sending=false,submitting=false,polling=false,busy=false,offset=0,lastNow=0;
let paintPending=false,installPrompt=null,epoch=0,renderKey='';
let tool='brush';
const storeKey='draw-duel-session-v1';
function readSession(){try{return JSON.parse(sessionStorage.getItem(storeKey)||'null');}catch{return null;}}
function saveSession(s){session=s;try{if(s)sessionStorage.setItem(storeKey,JSON.stringify(s));else sessionStorage.removeItem(storeKey);}catch{}}
function elem(tag,txt,cls){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;}
function show(id){for(const x of ['home','lobby','game','results'])$(x).hidden=x!==id;view=id;}
function error(message=''){$('global-error').textContent=message;}
function homeError(message=''){$('home-error').textContent=message;}
async function api(path,body,auth=true){
  const headers={};
  if(body!==undefined)headers['content-type']='application/json';
  if(auth&&session)headers.authorization='Bearer '+session.token;
  const res=await fetch('/api/'+path,{method:body===undefined?'GET':'POST',headers,
    ...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store'});
  let data;try{data=await res.json();}catch{throw new Error('Server unavailable. Try again.');}
  if(!res.ok){const e=new Error(data.error||'Request failed.');e.status=res.status;throw e;}
  return data;
}
const roomPath=action=>'room/'+session.code+'/'+action;
function white(canvas){const c=canvas.getContext('2d');c.fillStyle='#ffffff';c.fillRect(0,0,canvas.width,canvas.height);return c;}
function art(canvas,id,mono){paintArt(white(canvas),id,canvas.width,mono);}
function draw(canvas,ss){paintStrokes(white(canvas),ss,canvas.width);}
function repaint(){
  if(paintPending)return;paintPending=true;
  requestAnimationFrame(()=>{paintPending=false;draw($('drawing'),strokes);});
}
function sample(){
  art($('sample-reference'),'house');
  const c=white($('sample-copy'));c.save();c.translate(4,2);c.scale(.97,.97);
  paintArt(c,'house',320);c.restore();
}
function tools(){
  $('colors').replaceChildren();
  PALETTE.forEach((c,i)=>{
    if(state?.mode==='onecolor'&&state.roundColor&&c!==state.roundColor&&c!=='#ffffff')return;
    const b=elem('button',undefined,'swatch'+(c===color?' selected':''));
    b.type='button';b.style.background=c;b.title=c==='#ffffff'?'White / eraser':'Color '+(i+1);
    b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(c===color));
    b.onclick=()=>{color=c;tools();};$('colors').append(b);
  });
  $('sizes').replaceChildren();
  $('sizes').hidden=state?.mode==='chaos';
  widths.forEach((w,i)=>{
    const b=elem('button',undefined,'size-btn'+(w===width?' selected':''));
    b.type='button';b.title='Brush size '+(i+1);b.setAttribute('aria-label',b.title);
    b.setAttribute('aria-pressed',String(w===width));
    const d=elem('span');d.style.width=d.style.height=(4+i*4)+'px';b.append(d);
    b.onclick=()=>{width=w;tools();};$('sizes').append(b);
  });
}
function canDraw(){return state?.phase==='drawing'&&!locked&&!submitting&&Date.now()+offset<state.ends;}
function selectTool(t){tool=t;for(const name of ['brush','fill']){
  $(name+'-tool').setAttribute('aria-pressed',String(name===t));
  $(name+'-tool').classList.toggle('selected',name===t);
}}
$('brush-tool').onclick=()=>selectTool('brush');
$('fill-tool').onclick=()=>selectTool('fill');
function position(e){
  const r=$('drawing').getBoundingClientRect();
  const clamp=n=>Math.round(Math.max(0,Math.min(1,n))*10000)/10000;
  return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)];
}
function changed(){rev++;repaint();}
function stopPointer(){active=null;pointer=null;}
$('drawing').addEventListener('pointerdown',e=>{
  if(!canDraw()||pointer!==null||strokes.length>=120||pointCount>=3000)return;
  if(tool==='fill'){
    e.preventDefault();strokes.push({color,width,points:[position(e)],fill:true});pointCount++;changed();return;
  }
  e.preventDefault();pointer=e.pointerId;$('drawing').setPointerCapture(e.pointerId);
  const w=state?.mode==='chaos'?widths[Math.floor(Math.random()*widths.length)]:width;
  active={color,width:w,points:[position(e)]};strokes.push(active);pointCount++;changed();
});
$('drawing').addEventListener('pointermove',e=>{
  if(e.pointerId!==pointer||!active||!canDraw()||pointCount>=3000)return;
  const p=position(e),q=active.points.at(-1);
  if(Math.hypot(p[0]-q[0],p[1]-q[1])<.003)return;
  if(state?.mode==='chaos'&&strokes.length<120&&Math.random()<.20){
    const w=widths[Math.floor(Math.random()*widths.length)];
    active={color,width:w,points:[q]};strokes.push(active);pointCount++;
  }
  active.points.push(p);pointCount++;changed();
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])
  $('drawing').addEventListener(event,e=>{if(e.pointerId===pointer)stopPointer();});
$('undo').onclick=()=>{
  if(!canDraw()||!strokes.length)return;stopPointer();
  pointCount-=strokes.pop().points.length;changed();
};
$('clear').onclick=()=>{
  if(!canDraw()||!strokes.length)return;
  if(!confirm('Clear your drawing?'))return;
  stopPointer();strokes=[];pointCount=0;changed();
};
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&view==='game'&&canDraw()){
    e.preventDefault();$('undo').click();
  }
});
function resetDrawing(draft=[],r=0,submitted=false){
  stopPointer();strokes=draft;rev=Math.max(0,r);savedRev=rev;
  pointCount=strokes.reduce((n,s)=>n+s.points.length,0);locked=submitted;submitting=false;sending=false;
  draw($('drawing'),strokes);
}
function renderLobby(){
  $('lobby-code').textContent=state.code;
  $('player-count').textContent=state.players.length+' / '+(state.quick?4:8);
  const list=$('lobby-players');list.replaceChildren();
  for(const p of state.players){
    const li=elem('li');li.append(elem('strong',p.name));
    li.append(elem('span',p.id===state.hostId?'Host':p.id===state.you?'You':'Ready','pill'));list.append(li);
  }
  $('start').hidden=!state.isHost||state.quick;
  $('mode-controls').hidden=!state.isHost||state.quick;
  $('mode-note').textContent=state.quick?'A random special mode will be chosen.':state.isHost?'Choose a mode before starting.':'The host chooses the game mode.';
  $('lobby-note').textContent=state.quick?'Looking for players…':state.isHost?'Start when everyone is ready. You can also play alone to practice.':'Waiting for the host to start.';
}
function renderResults(){
  const finished=state.phase==='finished';
  $('result-kicker').textContent=finished?'MATCH COMPLETE':'ROUND '+state.round+' OF 5 COMPLETE';
  const total=[...state.players].sort((a,b)=>b.total-a.total);
  const winners=total.filter(p=>p.total===total[0]?.total).map(p=>p.name);
  $('result-title').textContent=finished?(winners.length===1?winners[0]+' wins!':'It’s a tie!'):'Round results';
  $('result-cards').replaceChildren();
  for(const [i,p] of (state.results||[]).entries()){
    const card=elem('article',undefined,'result-card'+(i===0?' winner':''));
    const canvas=elem('canvas');canvas.width=320;canvas.height=320;draw(canvas,p.strokes);
    card.append(canvas,elem('h3',p.name+(p.id===state.you?' (you)':'')),elem('div',p.score+'%','score'));
    $('result-cards').append(card);
  }
  $('standings').replaceChildren();
  total.forEach((p,i)=>{
    const li=elem('li');li.append(elem('strong',(i+1)+'. '+p.name),elem('span',p.total+' pts','pill'));$('standings').append(li);
  });
  $('replay').hidden=!(finished&&state.isHost);
}
function applyState(next){
  if(!session||next.now<lastNow)return;
  const old=state,oldKey=old?old.phase+':'+old.round:'';
  const key=next.phase+':'+next.round;
  state=next;lastNow=next.now;offset=next.now-Date.now();error();
  if(next.phase==='lobby'){show('lobby');renderLobby();}
  else if(next.phase==='drawing'){
    if(key!==oldKey){
      resetDrawing(next.draft||[],next.rev??0,!!next.submitted);
      if(next.mode==='onecolor')color=next.roundColor;
      tools();art($('reference'),next.art,next.mode==='onecolor'?next.roundColor:null);
    }
    const me=next.players.find(p=>p.id===next.you);
    if(me?.submitted){locked=true;stopPointer();}
    show('game');$('round-kicker').textContent='ROUND '+next.round+' OF 5';
    $('mode-banner').textContent=modeNames[next.mode]+' · '+(modeHelp[next.mode]||'Copy the reference as closely as you can.');updateTimer();
  }else{
    stopPointer();show('results');
    const k=key+':'+next.players.map(p=>p.id+':'+p.total).join(',');
    if(k!==renderKey){renderKey=k;renderResults();}
    updateTimer();
  }
}
function updateTimer(){
  if(!state)return;
  if(state.phase==='lobby'&&state.quick){
    const n=Math.max(0,Math.ceil((state.quickStartsAt-(Date.now()+offset))/1000));
    $('lobby-note').textContent=n?'Match starts in '+n+'s.':'Starting match…';return;
  }
  const left=Math.max(0,state.ends-(Date.now()+offset));
  if(state.phase==='drawing'){
    const seconds=Math.ceil(left/1000);
    $('time').textContent=String(seconds).padStart(2,'0');
    $('time-bar').style.width=Math.min(100,100*left/(state.duration||60000))+'%';
    const hidden=state.mode==='memory'&&left<=(state.duration||60000)-5000;
    $('reference').hidden=hidden;$('memory-cover').hidden=!hidden;
    document.querySelector('.timer').classList.toggle('urgent',seconds<=10);
    $('draw-status').textContent=locked?'SUBMITTED':submitting?'SENDING':'DRAW';
    $('submit').disabled=locked||submitting||left<=0;
    $('submit').textContent=locked?'Submitted — waiting':'Submit drawing';
    $('undo').disabled=$('clear').disabled=locked||submitting||left<=0;
    if(left<=0&&!locked&&!submitting)submitDrawing();
  }else if(state.phase==='results'){
    $('result-note').textContent='Next screen in '+Math.ceil(left/1000)+'s.';
  }else if(state.phase==='finished'){
    $('result-note').textContent='Five rounds complete. '+(state.isHost?'Start another match whenever you’re ready.':'The host can start another match.');
  }
}
async function poll(includeDraft=false){
  if(!session||polling)return;
  polling=true;const e=epoch;
  try{
    const next=await api(roomPath('state')+(includeDraft?'?draft=1':''));
    if(e===epoch){applyState(next);$('game-connection').textContent='Connected';}
  }catch(err){
    if(e!==epoch)return;
    if(err.status===401||err.status===404){resetHome();homeError(err.message);}
    else {$('game-connection').textContent='Connection interrupted. Retrying…';if(view!=='game')error('Connection interrupted. Retrying…');}
  }finally{polling=false;}
}
async function autosave(){
  if(!session||state?.phase!=='drawing'||locked||submitting||sending||rev===savedRev||!canDraw())return;
  const r=rev,round=state.round,e=epoch;sending=true;
  try{
    await api(roomPath('draft'),{round,rev:r,strokes});
    if(e===epoch&&state?.round===round)savedRev=r;
  }catch{$('game-connection').textContent='Saving interrupted. Retrying…';}
  finally{sending=false;}
}
async function submitDrawing(){
  if(!session||state?.phase!=='drawing'||locked||submitting)return;
  stopPointer();submitting=true;const round=state.round,e=epoch;
  try{
    await api(roomPath('submit'),{round,rev,strokes});
    if(e===epoch&&state?.phase==='drawing'&&state.round===round){locked=true;savedRev=rev;}
  }catch(err){
    if(e===epoch&&err.status!==409)$('game-connection').textContent='Submit interrupted. Retrying…';
    if(e===epoch&&err.status===409)poll();
  }finally{if(e===epoch){submitting=false;updateSubmitLabel();}}
}
function updateSubmitLabel(){
  if(state?.phase==='drawing')$('draw-status').textContent=locked?'SUBMITTED':submitting?'SENDING':'DRAW';
}
function resetHome(){
  epoch++;saveSession(null);state=null;lastNow=0;renderKey='';locked=false;submitting=false;
  stopPointer();show('home');error();
}
async function enter(kind){
  if(busy)return;
  const name=$('name').value.trim();homeError();
  if(!name){$('name').reportValidity();$('name').focus();return;}
  const code=$('code').value.trim().toUpperCase();
  if(kind==='join'&&!/^[A-Z2-9]{6}$/.test(code)){homeError('Enter a six-character room code.');return;}
  busy=true;$('create').disabled=$('join').disabled=$('quick').disabled=true;
  try{
    const data=await api(kind,{name,...(kind==='join'?{code}:{})},false);
    epoch++;lastNow=0;saveSession({code:data.code,token:data.token});applyState(data.state);
  }catch(err){homeError(err.message||'Could not connect.');}
  finally{busy=false;$('create').disabled=$('join').disabled=$('quick').disabled=false;}
}
$('room-form').onsubmit=e=>{e.preventDefault();enter('create');};
$('quick').onclick=()=>enter('quick');
$('join-form').onsubmit=e=>{e.preventDefault();enter('join');};
$('code').oninput=()=>{$('code').value=$('code').value.toUpperCase().replace(/[^A-Z2-9]/g,'');};
async function start(){
  if(busy||!session)return;busy=true;$('start').disabled=$('replay').disabled=true;
  try{applyState(await api(roomPath('start'),{mode:$('match-mode').value}));}catch(err){error(err.message);}
  finally{busy=false;$('start').disabled=$('replay').disabled=false;}
}
$('start').onclick=start;$('replay').onclick=start;
document.querySelectorAll('.leave').forEach(b=>b.onclick=async()=>{
  if(!session||busy||!confirm('Leave this room?'))return;
  busy=true;
  try{await api(roomPath('leave'),{});resetHome();}
  catch(err){if(err.status===401||err.status===404)resetHome();else error(err.message);}
  finally{busy=false;}
});
$('submit').onclick=()=>submitDrawing();
$('copy-code').onclick=async()=>{
  try{await navigator.clipboard.writeText(state.code);$('copy-code').textContent='Copied';setTimeout(()=>$('copy-code').textContent='Copy code',1800);}
  catch{prompt('Room code',state?.code||'');}
};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
$('install').onclick=async()=>{
  if(installPrompt){await installPrompt.prompt();installPrompt=null;}
  else $('install-dialog').showModal();
};
$('close-install').onclick=()=>$('install-dialog').close();
let visitorId,onlineBusy=false,myPublicId='',lastOnline=null,showIds=false;
try{showIds=localStorage.getItem('draw-duel-show-ids')==='true';}catch{}
function syncIdOptions(){
  document.querySelectorAll('.show-public-ids').forEach(input=>input.checked=showIds);
  document.querySelectorAll('.own-public-id').forEach(p=>{
    p.hidden=!showIds||!myPublicId;p.textContent=myPublicId?'Your temporary ID is '+myPublicId:'';
  });
}
document.querySelectorAll('.show-public-ids').forEach(input=>input.onchange=()=>{
  showIds=input.checked;try{localStorage.setItem('draw-duel-show-ids',String(showIds));}catch{}
  syncIdOptions();if(lastOnline)renderOnline(lastOnline);
});
try{visitorId=sessionStorage.getItem('draw-duel-visitor');}catch{}
if(!visitorId){
  visitorId=globalThis.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
    const r=Math.floor(Math.random()*16);return (c==='x'?r:(r&3)|8).toString(16);
  });
  try{sessionStorage.setItem('draw-duel-visitor',visitorId);}catch{}
}
function renderOnline(data){
  lastOnline=data;syncIdOptions();
  for(const target of [$('home-online-list'),$('dialog-online-list')]){
    target.replaceChildren();
    for(const group of [
      {title:'Real players and visitors',count:data.playerCount,names:data.players,extra:data.anonymous?data.anonymous+' anonymous visitor'+(data.anonymous===1?'':'s'):''},
      {title:'Computer players',count:data.computerCount,names:data.computers,extra:''}
    ]){
      const section=elem('section',undefined,'online-group'),head=elem('h3',group.title);
      head.append(elem('span',String(group.count),'pill'));section.append(head);
      const names=elem('div',undefined,'online-names');
      if(showIds&&data.entries&&data.computerEntries){
        const entries=group.title==='Computer players'?data.computerEntries:data.entries;
        for(const entry of entries){
          const chip=elem('span',undefined,'online-name');chip.append(document.createTextNode(entry.name||'Anonymous'));
          if(entry.publicId)chip.append(document.createTextNode(' · '),elem('span',entry.publicId,'public-id'));
          names.append(chip);
        }
      }else{
        for(const name of group.names)names.append(elem('span',name,'online-name'));
        if(group.extra)names.append(elem('span',group.extra,'online-name'));
      }
      if(!group.count)names.append(elem('span','None online right now.','muted'));
      const displayed=showIds&&data.entries?(group.title==='Computer players'?data.computerEntries.length:data.entries.length):group.names.length+(group.extra?data.anonymous:0);
      if(group.count>displayed)names.append(elem('span','More online…','muted'));
      section.append(names);target.append(section);
    }
  }
}
async function updateOnline(){
  if(onlineBusy)return;onlineBusy=true;
  try{
    const heartbeat=await api('online/heartbeat',{visitorId,...(session?{code:session.code}:{})});
    myPublicId=heartbeat.publicId||'';
    renderOnline(await api('online',undefined,false));
  }catch{
    for(const target of [$('home-online-list'),$('dialog-online-list')])target.textContent='Online activity unavailable. Retrying…';
  }finally{onlineBusy=false;}
}
$('open-online').onclick=()=>{$('online-dialog').showModal();updateOnline();};
$('close-online').onclick=()=>$('online-dialog').close();
async function loadLeaderboard(){
  const list=$('board-list'),status=$('board-status');
  list.replaceChildren();status.textContent='Loading rankings…';$('refresh-leaderboard').disabled=true;
  try{
    const {entries}=await api('leaderboard',undefined,false);
    status.textContent=entries.length?'':'No completed scores yet. Finish a match to appear here.';
    entries.forEach((entry,i)=>{
      const li=elem('li');li.append(elem('span','#'+(i+1),'board-rank'),elem('strong',entry.name),elem('span',entry.score+' pts','pill'));list.append(li);
    });
  }catch{status.textContent='Could not load rankings. Try refreshing.';}
  finally{$('refresh-leaderboard').disabled=false;}
}
function openLeaderboard(){
  const dialog=$('leaderboard-dialog');
  if(dialog.open||$('install-dialog').open)return;
  dialog.showModal();loadLeaderboard();
}
$('open-leaderboard').onclick=openLeaderboard;
$('close-leaderboard').onclick=()=>$('leaderboard-dialog').close();
$('refresh-leaderboard').onclick=loadLeaderboard;
document.addEventListener('keydown',e=>{
  if(e.key!=='Tab'||e.shiftKey||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
  if(e.target instanceof Element&&e.target.closest('input,select,textarea,[contenteditable="true"]'))return;
  e.preventDefault();openLeaderboard();
});
sample();tools();show('home');
// Sponsor banners are optional and do not load third-party scripts or trackers.
let showSponsor=true,sponsorMessage=null;
try{showSponsor=localStorage.getItem('draw-duel-show-sponsor')!=='false';}catch{}
function renderSponsor(){
  for(const [box,link] of [['sponsor','sponsor-link'],['result-sponsor','result-sponsor-link']]){
    $(box).hidden=!showSponsor||!sponsorMessage;
    if(sponsorMessage){$(link).textContent=sponsorMessage.text;$(link).href=sponsorMessage.url;}
  }
}
$('show-sponsor').checked=showSponsor;
$('show-sponsor').onchange=()=>{
  showSponsor=$('show-sponsor').checked;try{localStorage.setItem('draw-duel-show-sponsor',String(showSponsor));}catch{}
  renderSponsor();
};
api('sponsor',undefined,false).then(({sponsor})=>{
  if(!sponsor)return;
  const url=new URL(sponsor.url);if(url.protocol!=='https:')return;
  sponsorMessage={text:sponsor.text,url:url.href};renderSponsor();
}).catch(()=>{});
session=readSession();
if(session?.code&&session?.token)poll(true);else saveSession(null);
updateOnline();setInterval(updateOnline,8000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateOnline();});
setInterval(()=>poll(),2200);
setInterval(autosave,4000);
setInterval(updateTimer,150);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();else autosave();});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
