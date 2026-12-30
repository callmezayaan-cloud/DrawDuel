import process from 'node:process';
import { makeLocalServer } from './local-server.js';
const port=Number(process.env.PORT||8787);
const host=process.env.HOST||'127.0.0.1';
makeLocalServer({publicOrigin:process.env.PUBLIC_ORIGIN||process.env.RENDER_EXTERNAL_URL||''}).listen(port,host,()=>{
  console.log('Draw Duel is running at http://'+host+':'+port);
  console.log('Press Ctrl+C to stop.');
});
