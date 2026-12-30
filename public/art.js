// Shared reference artwork and drawing/scoring helpers. Coordinates are 0–1.
export const PALETTE = [
  '#17233b','#e64b55','#ff8b38','#ffd34d','#47b879','#1b9ca8',
  '#4385e8','#8059cf','#ef77ab','#936446','#8493a8','#ffffff'
];
const [ink,red,orange,yellow,green,teal,blue,purple,pink,brown,gray,white] = PALETTE;
const pts = a => a.map(([x,y]) => [x/100,y/100]);
const poly = (a,fill,stroke=ink) => ({points:pts(a),fill,stroke,width:.012,closed:true});
const line = (a,stroke=ink,width=.018) => ({points:pts(a),fill:null,stroke,width,closed:false});
function oval(x,y,rx,ry,fill,stroke=ink) {
  const a = Array.from({length:40},(_,i) => {
    const t=i*Math.PI*2/40;
    return [x+rx*Math.cos(t),y+ry*Math.sin(t)];
  });
  return poly(a,fill,stroke);
}
const box = (x,y,w,h,c) => poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],c);
export const ART = {
  house: [
    box(23,43,54,39,yellow),poly([[15,44],[50,15],[85,44]],red),
    box(44,58,15,24,brown),box(28,51,12,13,blue),box(62,51,10,13,blue),
    line([[16,83],[84,83]])
  ],
  flower: [
    line([[50,83],[50,46]],green,.045),poly([[50,70],[32,59],[23,60],[31,72],[50,75]],green),
    poly([[50,63],[64,53],[76,54],[66,66],[50,70]],green),
    ...[[50,22],[69,31],[69,47],[50,53],[31,47],[31,31]].map(([x,y])=>oval(x,y,10,11,pink)),
    oval(50,37,12,12,yellow)
  ],
  sailboat: [
    line([[16,81],[33,78],[50,82],[68,78],[84,81]],blue,.028),
    poly([[18,64],[82,64],[70,76],[30,76]],orange),line([[50,19],[50,65]]),
    poly([[46,23],[46,58],[22,58]],blue),poly([[54,28],[75,58],[54,58]],yellow)
  ],
  mushroom: [
    poly([[40,46],[60,46],[65,79],[58,84],[42,84],[35,79]],yellow),
    poly([[15,48],[20,33],[31,22],[50,17],[69,22],[80,33],[85,48],[76,53],[24,53]],red),
    oval(35,34,6,5,white),oval(58,28,6,4,white),oval(69,42,6,4,white)
  ],
  cat: [
    poly([[24,42],[22,18],[41,31],[59,31],[78,18],[76,43],[80,57],[74,70],[60,79],[40,79],[26,70],[20,57]],orange),
    poly([[27,24],[29,38],[37,33]],pink),poly([[73,24],[63,33],[71,38]],pink),
    oval(37,49,4,6,ink),oval(63,49,4,6,ink),
    poly([[45,57],[55,57],[50,63]],pink),
    line([[50,63],[44,68],[40,67]]),line([[50,63],[56,68],[60,67]]),
    line([[30,59],[15,55]]),line([[29,65],[14,66]]),line([[70,59],[85,55]]),line([[71,65],[86,66]])
  ],
  icecream: [
    poly([[32,47],[68,47],[50,86]],orange),
    line([[37,57],[57,73]],brown),line([[42,69],[62,53]],brown),
    oval(50,36,21,17,pink),oval(50,23,7,6,red)
  ],
  rainbow: [
    ...[red,orange,yellow,green,blue,purple].map((c,i)=>{
      const r=34-i*4, a=[];
      for(let j=0;j<=24;j++){let t=Math.PI+j*Math.PI/24;a.push([50+r*Math.cos(t),63+r*Math.sin(t)]);}
      for(let j=24;j>=0;j--){let t=Math.PI+j*Math.PI/24;a.push([50+(r-4)*Math.cos(t),63+(r-4)*Math.sin(t)]);}
      return poly(a,c,null);
    }),
    oval(20,66,11,7,white),oval(79,66,11,7,white)
  ],
  cactus: [
    poly([[41,65],[41,27],[44,20],[50,17],[56,20],[59,27],[59,43],[67,43],[67,34],[73,30],[78,34],[78,49],[73,54],[59,54],[59,65]],green),
    poly([[41,50],[29,50],[23,45],[23,34],[28,30],[33,34],[33,40],[41,40]],green),
    poly([[32,64],[68,64],[63,83],[37,83]],orange),
    line([[50,29],[50,59]],teal,.012)
  ],
  planet: [
    oval(50,49,24,24,purple),
    poly([[14,63],[20,55],[31,48],[28,55],[26,61],[38,60],[61,50],[77,39],[75,36],[67,37],[72,32],[82,32],[87,37],[84,45],[73,56],[51,68],[29,74],[18,72]],yellow),
    oval(42,36,5,3,pink),oval(57,42,4,3,pink)
  ],
  mountains: [
    oval(72,26,10,10,yellow),poly([[12,75],[43,23],[74,75]],blue),
    poly([[31,43],[43,23],[55,44],[47,41],[42,46],[38,40]],white),
    poly([[49,75],[70,42],[90,75]],teal),poly([[63,53],[70,42],[77,54],[69,51]],white),
    line([[13,76],[89,76]],ink,.018)
  ],
  cup: [
    oval(70,48,12,12,blue),oval(70,48,6,6,white),
    poly([[24,35],[65,35],[62,63],[55,70],[35,70],[27,63]],blue),
    oval(44,35,20,5,brown),line([[22,75],[67,75]],ink,.025),
    line([[36,26],[32,20],[36,14]],gray),line([[51,26],[47,20],[51,14]],gray)
  ],
  fish: [
    poly([[64,49],[85,31],[83,49],[85,67]],orange),
    poly([[38,34],[49,21],[58,35]],yellow),oval(43,49,25,17,orange),
    oval(31,45,4,5,white),oval(30,45,2,3,ink),
    poly([[46,48],[57,43],[54,56]],yellow)
  ],
  rocket: [poly([[39,60],[50,90],[61,60]],orange),poly([[36,43],[23,63],[37,59]],red),poly([[64,43],[77,63],[63,59]],red),poly([[38,60],[36,37],[41,23],[50,12],[59,23],[64,37],[62,60]],white),oval(50,36,9,9,blue),line([[38,58],[62,58]],red,.025)],
  umbrella: [line([[50,43],[50,75],[45,82],[38,82],[34,76]],brown,.025),poly([[15,48],[20,34],[32,23],[50,18],[68,23],[80,34],[85,48],[72,44],[61,49],[50,44],[39,49],[28,44]],purple),line([[50,19],[39,31],[37,45]],pink),line([[50,19],[61,31],[63,45]],pink)],
  apple: [poly([[50,32],[38,25],[25,31],[20,44],[24,63],[35,79],[44,81],[50,77],[56,81],[65,79],[76,63],[80,44],[75,31],[62,25]],red),line([[50,32],[48,20],[52,13]],brown,.025),poly([[51,22],[60,13],[73,14],[65,22]],green)],
  robot: [line([[50,26],[50,16]],ink),oval(50,14,4,4,red),box(24,27,52,43,gray),box(18,39,6,17,orange),box(76,39,6,17,orange),oval(38,43,6,6,blue),oval(62,43,6,6,blue),box(38,56,24,7,white),box(34,71,12,11,teal),box(54,71,12,11,teal)],
  pizza: [poly([[24,27],[76,27],[50,85]],yellow),poly([[20,27],[27,19],[50,16],[73,19],[80,27],[76,33],[50,29],[24,33]],brown),oval(40,40,6,6,red),oval(61,39,6,6,red),oval(50,59,6,6,red)],
  butterfly: [oval(32,35,16,18,blue),oval(68,35,16,18,blue),oval(35,64,13,15,pink),oval(65,64,13,15,pink),oval(50,51,5,23,purple),line([[48,30],[40,19]]),line([[52,30],[60,19]])],
  lighthouse: [poly([[38,78],[43,33],[57,33],[62,78]],white),poly([[40,55],[59,51],[60,61],[39,66]],red),box(40,25,20,10,yellow),poly([[36,25],[50,15],[64,25]],red),line([[25,79],[75,79]],teal,.025)],
  balloon: [line([[50,58],[45,68],[53,75],[48,86]],gray),poly([[50,55],[44,64],[56,64]],red),oval(50,35,21,24,red),oval(42,26,5,8,pink)],
  guitar: [poly([[45,43],[53,42],[71,18],[78,22],[59,48],[62,58],[59,71],[49,79],[37,81],[27,74],[25,61],[30,51],[39,49]],orange),oval(44,61,7,7,brown),line([[44,62],[74,20]],ink,.012),poly([[70,20],[78,12],[85,17],[78,25]],brown)],
  star: [poly([[50,13],[59,38],[86,39],[65,55],[73,82],[50,66],[27,82],[35,55],[14,39],[41,38]],yellow),oval(43,47,2,3,ink),oval(57,47,2,3,ink),line([[43,56],[50,60],[57,56]])]
};
export const ART_IDS = Object.keys(ART);
export const artColor=(c,mono,isFill=false,hasStroke=false)=>{
  if(!mono||c===white)return c;
  if(isFill&&hasStroke&&c!==ink)return white;
  return mono;
};
export function paintArt(ctx,id,size,mono) {
  for (const s of ART[id] || []) {
    ctx.beginPath();
    s.points.forEach(([x,y],i)=>i?ctx.lineTo(x*size,y*size):ctx.moveTo(x*size,y*size));
    if(s.closed) ctx.closePath();
    if(s.fill){ctx.fillStyle=artColor(s.fill,mono,true,!!s.stroke);ctx.fill();}
    if(s.stroke){ctx.strokeStyle=artColor(s.stroke,mono);ctx.lineWidth=s.width*size;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();}
  }
}
export function paintStrokes(ctx,strokes,size) {
  for(const s of strokes || []) {
    if(!s.points.length) continue;
    if(s.fill){
      const canvas=ctx.canvas, w=canvas.width, h=canvas.height;
      const image=ctx.getImageData(0,0,w,h), data=image.data;
      const [x,y]=s.points[0], start=Math.min(h-1,Math.floor(y*h))*w+Math.min(w-1,Math.floor(x*w));
      const color=parseInt(s.color.slice(1),16), r=color>>16, g=(color>>8)&255, b=color&255;
      const p=start*4, old=[data[p],data[p+1],data[p+2]];
      if(old[0]===r&&old[1]===g&&old[2]===b)continue;
      const seen=new Uint8Array(w*h), queue=new Int32Array(w*h);let head=0,tail=0;
      const add=i=>{if(seen[i])return;seen[i]=1;const k=i*4;
        if(Math.abs(data[k]-old[0])+Math.abs(data[k+1]-old[1])+Math.abs(data[k+2]-old[2])<=60)queue[tail++]=i;};
      add(start);
      while(head<tail){const i=queue[head++], k=i*4;data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
        const col=i%w;if(col>0)add(i-1);if(col<w-1)add(i+1);if(i>=w)add(i-w);if(i<w*(h-1))add(i+w);}
      ctx.putImageData(image,0,0);continue;
    }
    ctx.beginPath();ctx.strokeStyle=s.color;ctx.fillStyle=s.color;
    ctx.lineWidth=s.width*size;ctx.lineCap='round';ctx.lineJoin='round';
    const [x,y]=s.points[0];
    if(s.points.length===1){ctx.arc(x*size,y*size,s.width*size/2,0,Math.PI*2);ctx.fill();}
    else {ctx.moveTo(x*size,y*size);for(const [a,b] of s.points.slice(1))ctx.lineTo(a*size,b*size);ctx.stroke();}
  }
}
const rgb = c => parseInt(c.slice(1),16);
const RES=96, whitePixel=0xffffff, referenceCache=new Map();
function segment(buf,a,b,width,color) {
  const ax=a[0]*RES, ay=a[1]*RES, bx=b[0]*RES, by=b[1]*RES, r=width*RES/2;
  const dx=bx-ax,dy=by-ay,d=dx*dx+dy*dy;
  const x0=Math.max(0,Math.floor(Math.min(ax,bx)-r)),x1=Math.min(RES-1,Math.ceil(Math.max(ax,bx)+r));
  const y0=Math.max(0,Math.floor(Math.min(ay,by)-r)),y1=Math.min(RES-1,Math.ceil(Math.max(ay,by)+r));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const t=d?Math.max(0,Math.min(1,((x+.5-ax)*dx+(y+.5-ay)*dy)/d)):0;
    if((x+.5-ax-t*dx)**2+(y+.5-ay-t*dy)**2<=r*r)buf[y*RES+x]=color;
  }
}
function pathStroke(buf,points,width,color,closed=false) {
  if(points.length===1)segment(buf,points[0],points[0],width,color);
  for(let i=1;i<points.length;i++)segment(buf,points[i-1],points[i],width,color);
  if(closed && points.length>1)segment(buf,points.at(-1),points[0],width,color);
}
function fillPoly(buf,points,color) {
  for(let y=0;y<RES;y++){
    const yy=(y+.5)/RES, cuts=[];
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const [xi,yi]=points[i],[xj,yj]=points[j];
      if((yi>yy)!==(yj>yy))cuts.push(xi+(yy-yi)*(xj-xi)/(yj-yi));
    }
    cuts.sort((a,b)=>a-b);
    for(let i=0;i+1<cuts.length;i+=2){
      const l=Math.max(0,Math.ceil(cuts[i]*RES-.5)),r=Math.min(RES-1,Math.floor(cuts[i+1]*RES-.5));
      for(let x=l;x<=r;x++)buf[y*RES+x]=color;
    }
  }
}
function reference(id,mono) {
  const key=id+(mono||'');
  if(referenceCache.has(key))return referenceCache.get(key);
  const buf=new Uint32Array(RES*RES).fill(whitePixel);
  for(const s of ART[id] || []){
    if(s.fill)fillPoly(buf,s.points,rgb(artColor(s.fill,mono,true,!!s.stroke)));
    if(s.stroke)pathStroke(buf,s.points,s.width,rgb(artColor(s.stroke,mono)),s.closed);
  }
  referenceCache.set(key,buf);return buf;
}
export function scoreDrawing(id,strokes,mono) {
  if(!ART[id])return 0;
  const target=reference(id,mono), drawn=new Uint32Array(RES*RES).fill(whitePixel);
  for(const s of strokes){
    if(s.fill){
      const [x,y]=s.points[0], start=Math.min(RES-1,Math.floor(y*RES))*RES+Math.min(RES-1,Math.floor(x*RES));
      const old=drawn[start], color=rgb(s.color);if(old===color)continue;
      const queue=new Int32Array(RES*RES);let head=0,tail=0;
      const add=i=>{if(drawn[i]===old){drawn[i]=color;queue[tail++]=i;}};add(start);
      while(head<tail){const i=queue[head++], col=i%RES;
        if(col>0)add(i-1);if(col<RES-1)add(i+1);if(i>=RES)add(i-RES);if(i<RES*(RES-1))add(i+RES);}
    }else pathStroke(drawn,s.points,s.width,rgb(s.color));
  }
  let sum=0,union=0;
  for(let i=0;i<target.length;i++){
    const a=target[i],b=drawn[i];
    if(a===whitePixel && b===whitePixel)continue;
    union++;
    if(a===whitePixel || b===whitePixel)continue;
    const dist=Math.hypot((a>>16)-(b>>16),((a>>8)&255)-((b>>8)&255),(a&255)-(b&255));
    sum+=Math.max(0,1-dist/220);
  }
  return union?Math.round(100*sum/union):0;
}
