import { ART_IDS, PALETTE, scoreDrawing } from '../public/art.js';
import { makeBotPlan, botProgress } from './bots.js';

const ROUND_MS=60_000, REVEAL_MS=10_000, GRACE_MS=2_500, TTL=6*60*60*1000;
const WIDTHS=[.012,.025,.045,.075];
const MODES=['random','classic','memory','chaos','onecolor','speed'];
const PRESENCE_TTL=25000;
const TWISTS=['memory','chaos','onecolor','speed'];
const BOT_NAMES=['Alex','Jamie','Taylor','Sam','Jordan','Casey','Robin','Morgan','Avery','Charlie','Riley','Cameron'];
const randomInt=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n;
const duration=g=>g.mode==='speed'?15_000:ROUND_MS;
const json=(data,status=200)=>new Response(JSON.stringify(data),{
  status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}
});
const fail=(message,status=400)=>json({error:message},status);
const cleanName=v=>typeof v==='string'?v.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,18):'';
const uid=()=>crypto.randomUUID();
// Display IDs are random and separate from room codes and session credentials.
const publicId=()=> 'DD-'+uid().replace(/-/g,'').slice(0,10).toUpperCase();
function roomCode(){
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%alphabet.length]).join('');
}
async function readBody(request) {
  if(Number(request.headers.get('content-length')||0)>180000)throw new Error('Request too large');
  const raw=await request.text();
  if(raw.length>180000)throw new Error('Request too large');
  try {const value=JSON.parse(raw||'{}');if(!value || typeof value!=='object' || Array.isArray(value))throw 0;return value;}
  catch{throw new Error('Invalid request');}
}
function validDrawing(strokes) {
  if(!Array.isArray(strokes)||strokes.length>120)return null;
  let count=0;const result=[];
  for(const s of strokes){
    if(!s || !PALETTE.includes(s.color)||!WIDTHS.includes(s.width)||!Array.isArray(s.points)||!s.points.length)return null;
    count+=s.points.length;if(count>3000)return null;
    const points=[];
    for(const p of s.points){
      if(!Array.isArray(p)||p.length!==2||!p.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1))return null;
      points.push(p.map(n=>Math.round(n*10000)/10000));
    }
    if(s.fill!==undefined && (s.fill!==true || points.length!==1))return null;
    result.push({color:s.color,width:s.width,points,...(s.fill?{fill:true}:{})});
  }
  return result;
}
function player(name){
  return {id:uid(),token:uid()+uid(),name,total:0,submitted:false,strokes:[],rev:-1,scores:[]};
}
function shuffleArt(){
  const a=[...ART_IDS];
  for(let i=a.length-1;i>0;i--){const n=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[a[i],a[n]]=[a[n],a[i]];}
  return a.slice(0,5);
}
function beginRound(g,now){
  g.phase='drawing';g.ends=now+duration(g);
  g.roundColor=g.mode==='onecolor'?PALETTE[1+randomInt(10)]:null;
  for(const p of g.players){
    p.strokes=[];p.submitted=false;p.rev=-1;
    if(p.bot)p.plan=makeBotPlan(g.art[g.round],randomInt(0xffffffff),g.roundColor);
  }
}
function fillQuickSeats(g){
  const used=new Set(g.players.map(p=>p.name.toLowerCase()));
  const names=BOT_NAMES.filter(n=>!used.has(n.toLowerCase()));
  while(g.players.length<4&&names.length){
    const name=names.splice(randomInt(names.length),1)[0];
    g.players.push({id:uid(),publicId:publicId(),name,bot:true,total:0,scores:[],strokes:[]});
  }
}
function advance(g,now){
  if(g.phase==='lobby'&&g.quick&&now>=g.quickStartsAt){
    fillQuickSeats(g);
    g.mode=TWISTS[randomInt(TWISTS.length)];g.art=shuffleArt();g.round=0;g.matchId=uid();g.leaderboardSaved=false;
    beginRound(g,now);return true;
  }
  let changed=false;
  if(g.phase==='drawing'){
    const fraction=(now-(g.ends-duration(g)))/duration(g);
    for(const p of g.players)if(p.bot&&p.plan){p.strokes=botProgress(p.plan,fraction);changed=true;}
  }
  if(g.phase==='drawing' && now>=g.ends+GRACE_MS){
    for(const p of g.players){
      const score=scoreDrawing(g.art[g.round],p.strokes,g.roundColor);
      p.scores.push(score);p.total+=score;p.submitted=true;
      if(p.bot)delete p.plan;
    }
    g.phase='results';g.ends=now+REVEAL_MS;return true;
  }
  if(g.phase==='results' && now>=g.ends){
    if(g.round===4){g.phase='finished';g.ends=0;}
    else {g.round++;beginRound(g,now);}
    return true;
  }
  return changed;
}
function snapshot(g,p,now,includeDraft=false){
  const reveal=g.phase==='results'||g.phase==='finished';
  return {
    code:g.code,phase:g.phase,round:g.round+1,rounds:5,mode:g.mode||'random',art:g.phase==='lobby'?null:g.art[g.round],
    ends:g.ends,now,hostId:g.hostId,you:p.id,isHost:g.hostId===p.id,quick:!!g.quick,
    quickStartsAt:g.quickStartsAt||0,duration:duration(g),roundColor:g.roundColor||null,
    players:g.players.map(x=>({id:x.id,name:x.name,total:x.total,submitted:x.submitted})),
    results:reveal?g.players.map(x=>({id:x.id,name:x.name,score:x.scores[g.round]??0,total:x.total,
      scores:x.scores,strokes:x.strokes})).sort((a,b)=>b.score-a.score||b.total-a.total):null,
    ...(includeDraft?{draft:p.strokes,rev:p.rev,submitted:p.submitted}:{})
  };
}
export default {
  async fetch(request,env){
    const u=new URL(request.url);
    if(!u.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
    if(request.method!=='GET' && request.method!=='POST')return fail('Method not allowed',405);
    const origin=request.headers.get('origin');
    if(origin && origin!==u.origin)return fail('Invalid origin',403);
    if(u.pathname==='/api/sponsor' && request.method==='GET'){
      const text=typeof env.SPONSOR_TEXT==='string'?env.SPONSOR_TEXT.trim().slice(0,100):'';
      let url;try{url=new URL(env.SPONSOR_URL);}catch{}
      const enabled=String(env.ADS_ENABLED??'true').toLowerCase()!=='false';
      const sponsor=enabled&&text&&url?.protocol==='https:'&&!url.username&&!url.password?{text,url:url.href}:null;
      return json({sponsor});
    }
    if(u.pathname==='/api/leaderboard'&&request.method==='GET'){
      return env.LEADERBOARD.get(env.LEADERBOARD.idFromName('global')).fetch('https://leaderboard/list');
    }
    if(u.pathname==='/api/online'&&request.method==='GET'){
      return env.PRESENCE.get(env.PRESENCE.idFromName('global')).fetch('https://presence/list');
    }
    if(u.pathname==='/api/online/heartbeat'&&request.method==='POST'){
      let b;try{b=await readBody(request);}catch(e){return fail(e.message);}
      if(typeof b.visitorId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.visitorId))return fail('Invalid visitor.');
      let details=null;
      if(typeof b.code==='string'&&/^[A-Z2-9]{6}$/.test(b.code)&&request.headers.get('authorization')){
        const room=env.ROOMS.get(env.ROOMS.idFromName(b.code));
        const res=await room.fetch('https://room/presence',{headers:{authorization:request.headers.get('authorization')}});
        if(res.ok)details=await res.json();
      }
      return env.PRESENCE.get(env.PRESENCE.idFromName('global')).fetch('https://presence/heartbeat',{
        method:'POST',body:JSON.stringify({visitorId:b.visitorId,details})
      });
    }
    if(u.pathname==='/api/create' && request.method==='POST'){
      let body;try{body=await readBody(request);}catch(e){return fail(e.message);}
      for(let i=0;i<5;i++){
        const code=roomCode(),stub=env.ROOMS.get(env.ROOMS.idFromName(code));
        const res=await stub.fetch('https://room/create',{method:'POST',body:JSON.stringify({name:body.name,code})});
        if(res.status!==409)return res;
      }
      return fail('Could not create a room. Try again.',503);
    }
    if(u.pathname==='/api/quick' && request.method==='POST'){
      let body;try{body=await readBody(request);}catch(e){return fail(e.message);}
      if(!cleanName(body.name))return fail('Enter a name.');
      return env.MATCHMAKER.get(env.MATCHMAKER.idFromName('public')).fetch('https://match/quick',{
        method:'POST',body:JSON.stringify({name:body.name})
      });
    }
    if(u.pathname==='/api/join' && request.method==='POST'){
      let body;try{body=await readBody(request);}catch(e){return fail(e.message);}
      const code=String(body.code||'').trim().toUpperCase();
      if(!/^[A-Z2-9]{6}$/.test(code))return fail('Enter a six-character room code.');
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/join',{
        method:'POST',body:JSON.stringify({code,name:body.name})
      });
    }
    const match=u.pathname.match(/^\/api\/room\/([A-Z2-9]{6})\/(state|start|draft|submit|leave)$/);
    if(!match)return fail('Not found',404);
    const [,code,action]=match;
    if((action==='state')!==(request.method==='GET'))return fail('Method not allowed',405);
    const stub=env.ROOMS.get(env.ROOMS.idFromName(code));
    return stub.fetch(new Request('https://room/'+action+u.search,request));
  }
};

// One public queue coordinates players across rooms on the same deployment.
export class GameMatchmaker {
  constructor(state,env){this.state=state;this.env=env;this.tail=Promise.resolve();}
  fetch(request){
    const run=()=>this.match(request);
    const result=this.tail.then(run,run);this.tail=result.catch(()=>{});return result;
  }
  async match(request){
    let b;try{b=await readBody(request);}catch(e){return fail(e.message);}
    const name=cleanName(b.name);if(!name)return fail('Enter a name.');
    const rooms=this.env.ROOMS,store=this.state.storage;
    const call=(code,action,data)=>rooms.get(rooms.idFromName(code)).fetch('https://room/'+action,{
      method:'POST',body:JSON.stringify({name,code,...data})
    });
    const waiting=await store.get('waiting');
    if(waiting&&waiting.until>Date.now()){
      const res=await call(waiting.code,'join',{});
      if(res.ok)return res;
      if(res.status>=500)return res;
    }
    for(let i=0;i<5;i++){
      const code=roomCode(),res=await call(code,'create',{quick:true});
      if(res.status===409)continue;
      if(res.ok)await store.put('waiting',{code,until:Date.now()+10000});
      return res;
    }
    return fail('Could not find a match. Try again.',503);
  }
}

// Store completed human scores only. Match IDs make retries safe.
export class GameLeaderboard {
  constructor(state,env){this.state=state;this.tail=Promise.resolve();}
  fetch(request){
    const run=()=>this.handle(request),result=this.tail.then(run,run);
    this.tail=result.catch(()=>{});return result;
  }
  async handle(request){
    const store=this.state.storage,entries=(await store.get('entries'))||[];
    if(new URL(request.url).pathname==='/list'&&request.method==='GET')
      return json({entries:entries.slice(0,50).map(({name,score,at})=>({name,score,at}))});
    if(new URL(request.url).pathname!=='/record'||request.method!=='POST')return fail('Not found',404);
    let b;try{b=await readBody(request);}catch(e){return fail(e.message);}
    if(typeof b.matchId!=='string'||!Array.isArray(b.players))return fail('Invalid record.');
    const byId=new Map(entries.map(e=>[e.id,e]));
    for(const p of b.players.slice(0,8)){
      const name=cleanName(p.name),id=b.matchId+':'+p.id;
      if(name&&typeof p.id==='string'&&Number.isInteger(p.total)&&p.total>0&&p.total<=500&&!byId.has(id))
        byId.set(id,{id,name,score:p.total,at:Date.now()});
    }
    const next=[...byId.values()].sort((a,b)=>b.score-a.score||a.at-b.at).slice(0,100);
    await store.put('entries',next);return json({ok:true});
  }
}

// Visitors expire shortly after their browser stops sending heartbeats.
export class GamePresence {
  constructor(state,env){this.state=state;this.tail=Promise.resolve();}
  fetch(request){
    const run=()=>this.handle(request),result=this.tail.then(run,run);
    this.tail=result.catch(()=>{});return result;
  }
  async handle(request){
    const store=this.state.storage,now=Date.now(),all=(await store.get('visitors'))||{};
    for(const [id,v] of Object.entries(all))if(now-v.seen>PRESENCE_TTL)delete all[id];
    const path=new URL(request.url).pathname;
    if(path==='/heartbeat'&&request.method==='POST'){
      let b;try{b=await readBody(request);}catch(e){return fail(e.message);}
      if(typeof b.visitorId!=='string'||!/^[-0-9a-f]{36}$/i.test(b.visitorId))return fail('Invalid visitor.');
      if(!all[b.visitorId]&&Object.keys(all).length>=2000)return fail('Online list is full.',503);
      all[b.visitorId]={seen:now,publicId:all[b.visitorId]?.publicId||publicId(),details:b.details||null};
      await store.put('visitors',all);return json({ok:true,publicId:all[b.visitorId].publicId});
    }
    if(path==='/list'&&request.method==='GET'){
      const names=[],bots=new Map(),people=new Set(),entries=[];let anonymous=0;
      for(const [visitorId,v] of Object.entries(all)){
        const person=v.details?.playerId||visitorId;
        if(people.has(person))continue;people.add(person);
        entries.push({name:v.details?.name||null,publicId:v.publicId});
        if(v.details?.name)names.push(v.details.name);else anonymous++;
        for(const bot of v.details?.bots||[])bots.set(bot.id,{name:bot.name,publicId:bot.publicId||null});
      }
      return json({players:names.slice(0,50),anonymous,playerCount:names.length+anonymous,
        computers:[...bots.values()].slice(0,50).map(b=>b.name),computerCount:bots.size,
        entries:entries.slice(0,50),computerEntries:[...bots.values()].slice(0,50)});
    }
    return fail('Not found',404);
  }
}

export class GameRoom {
  constructor(state,env){this.state=state;this.env=env;this.tail=Promise.resolve();this.game=undefined;}
  // Serialize mutations, including requests that await storage.
  queue(fn){
    const result=this.tail.then(fn,fn);
    this.tail=result.catch(()=>{this.game=undefined;});
    return result;
  }
  fetch(request){return this.queue(()=>this.handle(request));}
  alarm(){return this.queue(async()=>{await this.state.storage.deleteAll();this.game=null;});}
  async handle(request){
    const u=new URL(request.url),action=u.pathname.slice(1),now=Date.now(),store=this.state.storage;
    if(this.game===undefined)this.game=(await store.get('game'))||null;
    let g=this.game;
    const save=async()=>{await store.put('game',g);this.game=g;};
    if(action==='create'){
      if(g)return fail('Room already exists',409);
      let b;try{b=await readBody(request);}catch(e){return fail(e.message);}
      const name=cleanName(b.name);
      if(!name || !/^[A-Z2-9]{6}$/.test(b.code))return fail('Enter a name.');
      const p=player(name);
      g={code:b.code,phase:'lobby',round:0,ends:0,hostId:p.id,players:[p],art:[],
        quick:b.quick===true,publicMatch:b.quick===true,quickStartsAt:b.quick===true?now+10000:0};
      await save();await store.setAlarm(now+TTL);
      return json({code:g.code,token:p.token,state:snapshot(g,p,now,true)});
    }
    if(!g)return fail('Room not found or expired.',404);
    if(advance(g,now))await save();
    if(g.phase==='finished'&&!g.leaderboardSaved&&this.env?.LEADERBOARD){
      g.matchId ||= uid();
      try{
        const board=this.env.LEADERBOARD.get(this.env.LEADERBOARD.idFromName('global'));
        const res=await board.fetch('https://leaderboard/record',{method:'POST',body:JSON.stringify({
          matchId:g.matchId,players:g.players.filter(x=>!x.bot).map(({id,name,total})=>({id,name,total}))
        })});
        if(res.ok){g.leaderboardSaved=true;await save();}
      }catch{/* Retry on the next room request. */}
    }
    if(action==='join'){
      let b;try{b=await readBody(request);}catch(e){return fail(e.message);}
      const name=cleanName(b.name);
      if(!name)return fail('Enter a name.');
      if(g.phase!=='lobby')return fail('This match has already started.',409);
      if(g.players.length>=(g.quick?4:8))return fail('This room is full.',409);
      const p=player(name);g.players.push(p);
      if(g.quick)g.quickStartsAt=Math.min(g.quickStartsAt,now+3000);
      await save();
      return json({code:g.code,token:p.token,state:snapshot(g,p,now,true)});
    }
    const token=(request.headers.get('authorization')||'').replace(/^Bearer /,'');
    const p=g.players.find(x=>x.token===token);
    if(!p)return fail('Session expired. Join or create a room again.',401);
    if(action==='presence')return json({playerId:p.id,name:g.publicMatch||g.quick?p.name:null,
      bots:g.phase==='lobby'?[]:g.players.filter(x=>x.bot).map(({id,name,publicId})=>({id,name,publicId}))});
    if(action==='state')return json(snapshot(g,p,now,u.searchParams.get('draft')==='1'));
    if(action==='leave'){
      g.players=g.players.filter(x=>x.id!==p.id);
      if(!g.players.some(x=>!x.bot))g.players=[];
      if(!g.players.length){await store.deleteAlarm();await store.deleteAll();this.game=null;}
      else {if(g.hostId===p.id)g.hostId=g.players[0].id;await save();}
      return json({ok:true});
    }
    if(action==='start'){
      if(p.id!==g.hostId)return fail('Only the host can start.',403);
      if(g.phase!=='lobby' && g.phase!=='finished')return fail('A match is already running.',409);
      let b;try{b=await readBody(request);}catch(e){return fail(e.message);}
      if(b.mode!==undefined&&!MODES.includes(b.mode))return fail('Invalid game mode.');
      g.quick=false;g.mode=b.mode||'random';g.round=0;g.art=g.mode==='classic'?ART_IDS.slice(0,5):shuffleArt();
      g.matchId=uid();g.leaderboardSaved=false;
      for(const x of g.players){x.total=0;x.scores=[];}
      beginRound(g,now);await save();
      return json(snapshot(g,p,now,true));
    }
    if(action==='draft'||action==='submit'){
      let b;try{b=await readBody(request);}catch(e){return fail(e.message);}
      if(g.phase!=='drawing'||b.round!==g.round+1)return fail('Round has ended.',409);
      if(p.submitted)return fail('Drawing already submitted.',409);
      if(now>g.ends+(action==='submit'?GRACE_MS:0))return fail('Time is up.',409);
      if(!Number.isSafeInteger(b.rev)||b.rev<0||b.rev>1000000||b.rev<p.rev)return fail('Old drawing revision.',409);
      const strokes=validDrawing(b.strokes);
      if(!strokes)return fail('Invalid drawing.');
      if(g.mode==='onecolor'&&strokes.some(s=>s.color!==g.roundColor&&s.color!==PALETTE[11]))return fail('Use the round color.');
      p.strokes=strokes;p.rev=b.rev;
      if(action==='submit')p.submitted=true;
      await save();
      return json({ok:true});
    }
    return fail('Not found',404);
  }
}
