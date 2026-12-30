import test from 'node:test';
import assert from 'node:assert/strict';
import { ART, ART_IDS, scoreDrawing } from '../public/art.js';
import { runIntegration } from './helpers.js';

test('reference pictures and blank score',()=>{
  assert.ok(ART_IDS.length>=5);
  for(const id of ART_IDS){assert.ok(ART[id].length);assert.equal(scoreDrawing(id,[]),0);}
});
test('room lifecycle and five rounds',()=>runIntegration());
