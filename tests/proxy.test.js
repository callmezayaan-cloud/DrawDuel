import test from 'node:test';
import assert from 'node:assert/strict';
import { makeLocalServer } from '../tools/local-server.js';

test('HTTPS public origin works behind a reverse proxy',async()=>{
  const server=makeLocalServer({publicOrigin:'https://example.onrender.com'});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const url=`http://127.0.0.1:${server.address().port}/api/create`;
    const response=await fetch(url,{method:'POST',headers:{origin:'https://example.onrender.com','content-type':'application/json'},body:JSON.stringify({name:'Player'})});
    assert.equal(response.status,200);
    assert.ok((await response.json()).code);
    const rejected=await fetch(url,{method:'POST',headers:{origin:'https://other.example','content-type':'application/json'},body:JSON.stringify({name:'Player'})});
    assert.equal(rejected.status,403);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
