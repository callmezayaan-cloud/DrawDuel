// Generate the PNG app icons with Node's built-in modules only.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const table=Array.from({length:256},(_,n)=>{
  let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;
});
function crc(b){let c=0xffffffff;for(const n of b)c=table[(c^n)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function chunk(type,data){
  const t=Buffer.from(type),len=Buffer.alloc(4),sum=Buffer.alloc(4);len.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc(Buffer.concat([t,data])));return Buffer.concat([len,t,data,sum]);
}
const polygon=[[135,355],[160,272],[322,110],[404,192],[242,354],[158,379]];
function inside(x,y,points){
  let yes=false;for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [a,b]=points[i],[c,d]=points[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;
  }return yes;
}
function distance(x,y,a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/d));
  return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);
}
function pixel(x,y){
  let c=[23,35,59];
  if(inside(x,y,polygon))c=[255,211,77];
  for(let i=0;i<polygon.length;i++)if(distance(x,y,polygon[i],polygon[(i+1)%polygon.length])<7)c=[255,255,255];
  if(distance(x,y,[289,143],[371,225])<8||distance(x,y,[160,272],[242,354])<8)c=[23,35,59];
  if(distance(x,y,[130,408],[385,408])<7)c=[255,255,255];
  return c;
}
for(const size of [192,512]){
  const raw=Buffer.alloc((size*4+1)*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const sum=[0,0,0];
    for(const oy of [.25,.75])for(const ox of [.25,.75]){
      const c=pixel((x+ox)*512/size,(y+oy)*512/size);
      for(let k=0;k<3;k++)sum[k]+=c[k];
    }
    const n=y*(size*4+1)+1+x*4;
    for(let k=0;k<3;k++)raw[n+k]=Math.round(sum[k]/4);
    raw[n+3]=255;
  }
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=6;
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
  writeFileSync(fileURLToPath(new URL('../public/icon-'+size+'.png',import.meta.url)),png);
}
