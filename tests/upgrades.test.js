import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{GameRoom,GameMatchmaker} from '../src/worker.js';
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
  env.MATCHMAKER={idFromName:n=>n,get:()=>matcher};return env;
}
test('new artwork and imperfect, progressive bot drawings',()=>{
  assert.ok(ART_IDS.length>=20);
  const a=makeBotPlan('house',123),b=makeBotPlan('house',456);
  assert.notDeepEqual(a,b);assert.equal(botProgress(a,0).length,0);
  assert.ok(botProgress(a,.5).length< a.length);
  assert.deepEqual(botProgress(a,1),a);
  assert.ok(scoreDrawing('house',a)>0);assert.ok(scoreDrawing('house',a)<100);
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
    assert.equal(s.phase,'drawing');assert.equal(s.players.filter(p=>p.bot).length,2);
    now+=s.duration+3000;
    s=(await call(quickPath('state'),undefined,first.token)).data;
    assert.equal(s.phase,'results');assert.ok(s.results.some(p=>p.bot&&p.strokes.length&&p.score>0));
  }finally{Date.now=originalNow;}
  const one=(await call('quick',{name:'One'})).data;
  const two=(await call('quick',{name:'Two'})).data;
  assert.equal(one.code,two.code);assert.notEqual(one.token,two.token);
});
