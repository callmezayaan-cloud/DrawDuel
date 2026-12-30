import assert from 'node:assert/strict';
import worker, { GameRoom } from '../src/worker.js';
import { ART_IDS, scoreDrawing } from '../public/art.js';

export async function runIntegration(implementation={worker,GameRoom}){
  const {worker:gameWorker,GameRoom:Room}=implementation;
  const rooms=new Map();
  const env={
    ROOMS:{
      idFromName:n=>n,
      get(id){
        if(!rooms.has(id)){
          const data=new Map();
          const storage={
            async get(k){return structuredClone(data.get(k));},
            async put(k,v){data.set(k,structuredClone(v));},
            async setAlarm(){},async deleteAlarm(){},
            async deleteAll(){data.clear();}
          };
          const room=new Room({storage},{});
          rooms.set(id,{fetch:(input,init)=>room.fetch(input instanceof Request?input:new Request(input,init))});
        }
        return rooms.get(id);
      }
    },
    ASSETS:{fetch:()=>new Response('asset')}
  };
  async function call(path,body,token){
    const headers={};
    if(token)headers.authorization='Bearer '+token;
    if(body!==undefined)headers['content-type']='application/json';
    const r=await gameWorker.fetch(new Request('https://example.test/api/'+path,{
      method:body===undefined?'GET':'POST',headers,
      ...(body===undefined?{}:{body:JSON.stringify(body)})
    }),env);
    return {status:r.status,data:await r.json()};
  }
  assert.equal(scoreDrawing(ART_IDS[0],[]),0);
  const created=await call('create',{name:'Host'});
  assert.equal(created.status,200);
  const {code,token}=created.data;
  const joined=await call('join',{code,name:'Guest'});
  assert.equal(joined.status,200);
  const guest=joined.data.token, path=a=>'room/'+code+'/'+a;
  assert.equal((await call(path('start'),{},guest)).status,403);
  assert.equal((await call(path('start'),{mode:'invalid'},token)).status,400);
  assert.equal((await call(path('state'),undefined,'bad')).status,401);
  const started=await call(path('start'),{mode:'random'},token);
  assert.equal(started.data.mode,'random');
  assert.equal(started.data.phase,'drawing');
  assert.equal(started.data.round,1);
  assert.equal(started.data.results,null);
  assert.equal((await call('join',{code,name:'Late'})).status,409);
  const drawing=[{color:'#17233b',width:.025,points:[[.3,.3],[.7,.7]]}];
  assert.equal((await call(path('draft'),{round:1,rev:1,strokes:drawing},token)).status,200);
  assert.equal((await call(path('draft'),{round:1,rev:0,strokes:[]},token)).status,409);
  assert.equal((await call(path('submit'),{round:1,rev:2,strokes:drawing},token)).status,200);
  assert.equal((await call(path('draft'),{round:1,rev:3,strokes:[]},token)).status,409);
  const privateState=await call(path('state')+'?draft=1',undefined,guest);
  assert.equal(privateState.data.draft.length,0);
  assert.equal(privateState.data.results,null);
  const originalNow=Date.now;
  let now=originalNow();
  try{
    Date.now=()=>now;
    for(let round=1;round<=5;round++){
      now+=63000;
      let r=await call(path('state'),undefined,token);
      assert.equal(r.data.phase,'results');
      assert.equal(r.data.round,round);
      assert.equal(r.data.results.length,2);
      assert.equal(r.data.results.find(p=>p.name==='Guest').score,0);
      now+=11000;
      r=await call(path('state'),undefined,token);
      assert.equal(r.data.phase,round===5?'finished':'drawing');
    }
    const replay=await call(path('start'),{mode:'classic'},token);
    assert.equal(replay.data.mode,'classic');
    assert.equal(replay.data.phase,'drawing');
    assert.equal(replay.data.round,1);
    assert.equal(replay.data.players[0].total,0);
    assert.equal((await call(path('leave'),{},token)).status,200);
    assert.equal((await call(path('state'),undefined,guest)).data.isHost,true);
    assert.equal((await call(path('leave'),{},guest)).status,200);
    assert.equal((await call(path('state'),undefined,guest)).status,404);
  }finally{Date.now=originalNow;}
  return 'Five rounds, scoring, privacy, replay, and room controls passed.';
}
