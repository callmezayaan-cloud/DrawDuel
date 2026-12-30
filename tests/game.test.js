import test from 'node:test';
import assert from 'node:assert/strict';
import { ART, ART_IDS, scoreDrawing } from '../public/art.js';
import { runIntegration } from './helpers.js';
import worker from '../src/worker.js';

test('reference pictures and blank score',()=>{
  assert.ok(ART_IDS.length>=5);
  for(const id of ART_IDS){assert.ok(ART[id].length);assert.equal(scoreDrawing(id,[]),0);}
});
test('room lifecycle and five rounds',()=>runIntegration());

test('bucket fills and erases the canvas',()=>{
  const fill={color:'#e64b55',width:.025,points:[[.5,.5]],fill:true};
  assert.ok(scoreDrawing('house',[fill])>0);
  assert.equal(scoreDrawing('house',[fill,{...fill,color:'#ffffff'}]),0);
});

test('sponsor banners require a safe configured link',async()=>{
  const request=()=>new Request('https://example.test/api/sponsor');
  assert.equal((await (await worker.fetch(request(),{})).json()).sponsor,null);
  assert.equal((await (await worker.fetch(request(),{SPONSOR_TEXT:'Example',SPONSOR_URL:'javascript:alert(1)'})).json()).sponsor,null);
  assert.equal((await (await worker.fetch(request(),{SPONSOR_TEXT:'Example',SPONSOR_URL:'https://example.com/'})).json()).sponsor.text,'Example');
});
