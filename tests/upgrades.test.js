import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{GameRoom,GameMatchmaker,GameLeaderboard,GamePresence} from '../src/worker.js';
import {ART_IDS,PALETTE,scoreDrawing} from '../public/art.js';
import {makeBotPlan,botProgress} from '../src/bots.js';

function environment(){
  const storage=()=>{const data=new Map();return {
    async get(k){return structuredClone(data.get(k));},async put(k,v){data.set(k,structuredClone(v));},
    async setAlarm(){},async deleteAlarm(){},async deleteAll(){data.clear();}
  };};
  const rooms=new Map(),wrap=obj=>({fetch:(r,i)=>obj.fetch(r instanceof Request?r:new Request(r,i))});
  const env={ROOMS:{idFromName:n=>n,get(n){
    if(!rooms.has(n))rooms.set(n,wrap(new GameRoom({storage:storage()},env)));
    return rooms.get(n);
  }}};
  const matcher=wrap(new GameMatchmaker({storage:storage()},env));
  env.MATCHMAKER={idFromName:n=>n,get:()=>matcher};
  const board=wrap(new GameLeaderboard({storage:storage()},env));
  env.LEADERBOARD={idFromName:n=>n,get:()=>board};
  const presence=wrap(new GamePresence({storage:storage()},env));
  env.PRESENCE={idFromName:n=>n,get:()=>presence};return env;
}
test('new artwork and imperfect, progressive bot drawings',()=>{
  assert.ok(ART_IDS.length>=20);
  const a=makeBotPlan('house',123),b=makeBotPlan('house',456);
  assert.notDeepEqual(a,b);assert.equal(botProgress(a,0).length,0);
  assert.ok(botProgress(a,.5).length< a.length);
  assert.deepEqual(botProgress(a,1),a);
  assert.ok(scoreDrawing('house',a)<50);assert.ok(scoreDrawing('house',b)<50);
});
test('special modes, quick matchmaking and solo bots',async()=>{
  const env=environment();
  const call=async(path,body,token)=>{
    const res=await worker.fetch(new Request('https://example.test/api/'+path,{
      method:body===undefined?'GET':'POST',headers:token?{authorization:'Bearer '+token}:{},
      ...(body===undefined?{}:{body:JSON.stringify(body)})
    }),env);return {status:res.status,data:await res.json()};
  };
  const created=(await call('create',{name:'Host'})).data;
  const path=a=>'room/'+created.code+'/'+a;
  for(const mode of ['memory','chaos','onecolor','speed']){
    const c=(await call('create',{name:'Host'})).data;
    const start=await call('room/'+c.code+'/start',{mode},c.token);
    assert.equal(start.data.mode,mode);assert.equal(start.data.duration,mode==='speed'?15000:60000);
    if(mode==='onecolor'){
      assert.ok(PALETTE.includes(start.data.roundColor));
      const bad=PALETTE.find(x=>x!==start.data.roundColor&&x!=='#ffffff');
      assert.equal((await call('room/'+c.code+'/draft',{round:1,rev:1,strokes:[{color:bad,width:.025,points:[[.5,.5]]}]},c.token)).status,400);
    }
  }
  const first=(await call('quick',{name:'Solo'})).data;
  const originalNow=Date.now;let now=originalNow();
  try{
    Date.now=()=>now;now+=11000;
    const quickPath=a=>'room/'+first.code+'/'+a;
    let s=(await call(quickPath('state'),undefined,first.token)).data;
    assert.equal(s.phase,'drawing');assert.equal(s.players.length,4);
    assert.ok(s.players.every(p=>!('bot' in p)));
    now+=s.duration+3000;
    s=(await call(quickPath('state'),undefined,first.token)).data;
    assert.equal(s.phase,'results');assert.ok(s.results.some(p=>p.name!=='Solo'&&p.strokes.length&&p.score>0));
    assert.ok(s.results.filter(p=>p.name!=='Solo').every(p=>p.score<60));
  }finally{Date.now=originalNow;}
  const one=(await call('quick',{name:'One'})).data;
  const two=(await call('quick',{name:'Two'})).data;
  assert.equal(one.code,two.code);assert.notEqual(one.token,two.token);
  try{
    Date.now=()=>now+4000;
    const s=(await call('room/'+one.code+'/state',undefined,one.token)).data;
    assert.equal(s.phase,'drawing');assert.equal(s.players.length,4);
    assert.ok(s.players.some(p=>p.name==='One')&&s.players.some(p=>p.name==='Two'));
  }finally{Date.now=originalNow;}
});
test('leaderboard records completed human matches once',async()=>{
  const env=environment();
  const call=async(path,body,token)=>{
    const r=await worker.fetch(new Request('https://example.test/api/'+path,{
      method:body===undefined?'GET':'POST',headers:token?{authorization:'Bearer '+token}:{},
      ...(body===undefined?{}:{body:JSON.stringify(body)})
    }),env);return await r.json();
  };
  const c=await call('create',{name:'Artist'}),path=a=>'room/'+c.code+'/'+a;
  await call(path('start'),{mode:'classic'},c.token);
  await call(path('submit'),{round:1,rev:1,strokes:[{color:'#e64b55',width:.025,points:[[.2,.4],[.5,.15],[.85,.44]]}]},c.token);
  const originalNow=Date.now;let now=originalNow();
  try{
    Date.now=()=>now;
    for(let i=0;i<5;i++){now+=63000;await call(path('state'),undefined,c.token);now+=11000;await call(path('state'),undefined,c.token);}
    let board=await call('leaderboard');assert.equal(board.entries.length,1);assert.equal(board.entries[0].name,'Artist');
    await call(path('state'),undefined,c.token);board=await call('leaderboard');assert.equal(board.entries.length,1);
  }finally{Date.now=originalNow;}
});
test('online activity separates real visitors, private rooms and computer players',async()=>{
  const env=environment();
  const call=async(path,body,token)=>{
    const r=await worker.fetch(new Request('https://example.test/api/'+path,{
      method:body===undefined?'GET':'POST',headers:token?{authorization:'Bearer '+token}:{},
      ...(body===undefined?{}:{body:JSON.stringify(body)})
    }),env);return await r.json();
  };
  const privateRoom=await call('create',{name:'PrivateName'});
  const quick=await call('quick',{name:'PublicName'});
  const privateId=crypto.randomUUID(),publicId=crypto.randomUUID();
  const heartbeat=await call('online/heartbeat',{visitorId:privateId,code:privateRoom.code},privateRoom.token);
  assert.match(heartbeat.publicId,/^DD-[A-F0-9]{10}$/);
  assert.equal((await call('online/heartbeat',{visitorId:privateId,code:privateRoom.code},privateRoom.token)).publicId,heartbeat.publicId);
  await call('online/heartbeat',{visitorId:publicId,code:quick.code},quick.token);
  const originalNow=Date.now;let now=originalNow();
  try{
    Date.now=()=>now;now+=11000;
    await call('online/heartbeat',{visitorId:publicId,code:quick.code},quick.token);
    await call('online/heartbeat',{visitorId:crypto.randomUUID(),code:quick.code},quick.token);
    const list=await call('online');
    assert.equal(list.playerCount,2);assert.equal(list.anonymous,1);
    assert.deepEqual(list.players,['PublicName']);assert.equal(list.computerCount,3);
    assert.ok(!JSON.stringify(list).includes('PrivateName'));
    assert.ok(list.entries.some(e=>e.name===null&&e.publicId===heartbeat.publicId));
    assert.ok(list.computerEntries.every(e=>/^DD-[A-F0-9]{10}$/.test(e.publicId)));
    for(const secret of [privateId,privateRoom.token,privateRoom.code,quick.token])assert.ok(!JSON.stringify(list).includes(secret));
    now+=26000;assert.equal((await call('online')).playerCount,0);
  }finally{Date.now=originalNow;}
});
test('sponsor ads can be disabled and require a safe link',async()=>{
  const request=()=>new Request('https://example.test/api/sponsor');
  const env={SPONSOR_TEXT:'Art supplies',SPONSOR_URL:'https://example.com/'};
  assert.equal((await (await worker.fetch(request(),{...env,ADS_ENABLED:'false'})).json()).sponsor,null);
  assert.equal((await (await worker.fetch(request(),{...env,ADS_ENABLED:'true'})).json()).sponsor.text,'Art supplies');
  assert.equal((await (await worker.fetch(request(),{...env,SPONSOR_URL:'javascript:alert(1)'})).json()).sponsor,null);
});
