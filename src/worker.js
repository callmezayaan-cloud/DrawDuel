import { ART_IDS, PALETTE, scoreDrawing } from '../public/art.js';

const ROUND_MS=60_000, REVEAL_MS=10_000, GRACE_MS=2_500, TTL=6*60*60*1000;
const WIDTHS=[.012,.025,.045,.075];
const json=(data,status=200)=>new Response(JSON.stringify(data),{
  status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}
});
const fail=(message,status=400)=>json({error:message},status);
const cleanName=v=>typeof v==='string'?v.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,18):'';
const uid=()=>crypto.randomUUID();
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
  g.phase='drawing';g.ends=now+ROUND_MS;
  for(const p of g.players){p.strokes=[];p.submitted=false;p.rev=-1;}
}
function advance(g,now){
  if(g.phase==='drawing' && now>=g.ends+GRACE_MS){
    for(const p of g.players){
      const score=scoreDrawing(g.art[g.round],p.strokes);
      p.scores.push(score);p.total+=score;p.submitted=true;
    }
    g.phase='results';g.ends=now+REVEAL_MS;return true;
  }
  if(g.phase==='results' && now>=g.ends){
    if(g.round===4){g.phase='finished';g.ends=0;}
    else {g.round++;beginRound(g,now);}
    return true;
  }
  return false;
}
function snapshot(g,p,now,includeDraft=false){
  const reveal=g.phase==='results'||g.phase==='finished';
  return {
    code:g.code,phase:g.phase,round:g.round+1,rounds:5,mode:g.mode||'random',art:g.phase==='lobby'?null:g.art[g.round],
    ends:g.ends,now,hostId:g.hostId,you:p.id,isHost:g.hostId===p.id,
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
      const sponsor=text&&url?.protocol==='https:'&&!url.username&&!url.password?{text,url:url.href}:null;
      return json({sponsor});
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

export class GameRoom {
  constructor(state,env){this.state=state;this.tail=Promise.resolve();this.game=undefined;}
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
      g={code:b.code,phase:'lobby',round:0,ends:0,hostId:p.id,players:[p],art:[]};
      await save();await store.setAlarm(now+TTL);
      return json({code:g.code,token:p.token,state:snapshot(g,p,now,true)});
    }
    if(!g)return fail('Room not found or expired.',404);
    if(advance(g,now))await save();
    if(action==='join'){
      let b;try{b=await readBody(request);}catch(e){return fail(e.message);}
      const name=cleanName(b.name);
      if(!name)return fail('Enter a name.');
      if(g.phase!=='lobby')return fail('This match has already started.',409);
      if(g.players.length>=8)return fail('This room is full.',409);
      const p=player(name);g.players.push(p);await save();
      return json({code:g.code,token:p.token,state:snapshot(g,p,now,true)});
    }
    const token=(request.headers.get('authorization')||'').replace(/^Bearer /,'');
    const p=g.players.find(x=>x.token===token);
    if(!p)return fail('Session expired. Join or create a room again.',401);
    if(action==='state')return json(snapshot(g,p,now,u.searchParams.get('draft')==='1'));
    if(action==='leave'){
      g.players=g.players.filter(x=>x.id!==p.id);
      if(!g.players.length){await store.deleteAlarm();await store.deleteAll();this.game=null;}
      else {if(g.hostId===p.id)g.hostId=g.players[0].id;await save();}
      return json({ok:true});
    }
    if(action==='start'){
      if(p.id!==g.hostId)return fail('Only the host can start.',403);
      if(g.phase!=='lobby' && g.phase!=='finished')return fail('A match is already running.',409);
      let b;try{b=await readBody(request);}catch(e){return fail(e.message);}
      if(b.mode!==undefined&&!['random','classic'].includes(b.mode))return fail('Invalid game mode.');
      g.mode=b.mode||'random';g.round=0;g.art=g.mode==='random'?shuffleArt():ART_IDS.slice(0,5);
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
      p.strokes=strokes;p.rev=b.rev;
      if(action==='submit')p.submitted=true;
      await save();
      return json({ok:true});
    }
    return fail('Not found',404);
  }
}
