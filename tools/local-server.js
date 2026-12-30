// Local-only Node adapter for the same game worker used in production.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
import worker, { GameRoom, GameMatchmaker, GameLeaderboard, GamePresence } from '../src/worker.js';
const publicDir=resolve(fileURLToPath(new URL('../public/',import.meta.url)));
const types={
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.json':'application/json',
  '.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8',
  '.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'
};
export function makeLocalServer({publicOrigin=''}={}){
  const externalOrigin=publicOrigin?new URL(publicOrigin).origin:'';
  const rooms=new Map();
  const env={ADS_ENABLED:process.env.ADS_ENABLED,SPONSOR_TEXT:process.env.SPONSOR_TEXT,SPONSOR_URL:process.env.SPONSOR_URL,ROOMS:{
    idFromName:n=>n,
    get(id){
      if(!rooms.has(id)){
        const data=new Map();let timer;
        const storage={
          async get(k){return structuredClone(data.get(k));},
          async put(k,v){data.set(k,structuredClone(v));},
          async setAlarm(t){clearTimeout(timer);timer=setTimeout(()=>{data.clear();rooms.delete(id);},Math.max(0,t-Date.now()));timer.unref();},
          async deleteAlarm(){clearTimeout(timer);},
          async deleteAll(){data.clear();}
        };
        const room=new GameRoom({storage},env);
        rooms.set(id,{fetch:(input,init)=>room.fetch(input instanceof Request?input:new Request(input,init))});
      }
      return rooms.get(id);
    }
  }};
  const matchData=new Map();
  const matcher=new GameMatchmaker({storage:{
    async get(k){return structuredClone(matchData.get(k));},
    async put(k,v){matchData.set(k,structuredClone(v));}
  }},env);
  env.MATCHMAKER={idFromName:n=>n,get:()=>({fetch:(input,init)=>matcher.fetch(input instanceof Request?input:new Request(input,init))})};
  const boardData=new Map();
  const board=new GameLeaderboard({storage:{
    async get(k){return structuredClone(boardData.get(k));},
    async put(k,v){boardData.set(k,structuredClone(v));}
  }},env);
  env.LEADERBOARD={idFromName:n=>n,get:()=>({fetch:(input,init)=>board.fetch(input instanceof Request?input:new Request(input,init))})};
  const presenceData=new Map();
  const presence=new GamePresence({storage:{
    async get(k){return structuredClone(presenceData.get(k));},
    async put(k,v){presenceData.set(k,structuredClone(v));}
  }},env);
  env.PRESENCE={idFromName:n=>n,get:()=>({fetch:(input,init)=>presence.fetch(input instanceof Request?input:new Request(input,init))})};
  return createServer(async(req,res)=>{
    try{
      const u=new URL(req.url,externalOrigin||'http://'+(req.headers.host||'localhost'));
      if(u.pathname.startsWith('/api/')){
        const chunks=[];let size=0;
        for await(const chunk of req){
          size+=chunk.length;
          if(size>180000){res.writeHead(413);res.end('Request too large');return;}
          chunks.push(chunk);
        }
        const body=Buffer.concat(chunks);
        const request=new Request(u,{method:req.method,headers:req.headers,
          ...(body.length?{body}: {})});
        const response=await worker.fetch(request,env);
        res.writeHead(response.status,Object.fromEntries(response.headers));
        res.end(Buffer.from(await response.arrayBuffer()));return;
      }
      if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
      let path;
      try{path=resolve(publicDir,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));}
      catch{res.writeHead(400);res.end();return;}
      if(!path.startsWith(publicDir+sep)){res.writeHead(403);res.end();return;}
      let content;try{content=await readFile(path);}catch{res.writeHead(404);res.end('Not found');return;}
      res.writeHead(200,{'content-type':types[extname(path)]||'application/octet-stream','cache-control':'no-cache'});
      res.end(req.method==='HEAD'?undefined:content);
    }catch(err){
      if(!res.headersSent)res.writeHead(500,{'content-type':'application/json'});
      res.end(JSON.stringify({error:'Local server error.'}));
      console.error(err);
    }
  });
}
