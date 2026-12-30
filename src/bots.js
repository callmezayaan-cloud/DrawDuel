import { ART, artColor } from '../public/art.js';

// Bots sketch each shape with slightly different proportions, pauses and omissions.
// The server reveals their strokes over the course of the round.
export function makeBotPlan(id,seed,mono){
  let n=seed>>>0;
  const rand=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
  const skill=.55+rand()*.4, jitter=(1-skill)*.085;
  const dx=(rand()-.5)*jitter,dy=(rand()-.5)*jitter;
  const clamp=x=>Math.max(.005,Math.min(.995,Math.round(x*10000)/10000));
  const plan=[];
  for(const s of ART[id]||[]){
    const xs=s.points.map(p=>p[0]),ys=s.points.map(p=>p[1]);
    const small=(Math.max(...xs)-Math.min(...xs))*(Math.max(...ys)-Math.min(...ys))<.012;
    if(small&&rand()>(.52+skill*.43))continue;
    // Thin sampled curves and perturb vertices while keeping closed outlines closed.
    const original=s.points.length>20?s.points.filter((_,i)=>i%2===0):s.points;
    const points=original.map(([x,y])=>[clamp(x+dx+(rand()-.5)*jitter),clamp(y+dy+(rand()-.5)*jitter)]);
    if(s.closed)points.push(points[0]);
    if(s.fill&&s.closed){
      const fill=artColor(s.fill,mono,true,!!s.stroke);
      // Draw a closed boundary in the fill color, then fill its widest interior span.
      plan.push({color:fill,width:.025,points});
      const y=(Math.min(...points.map(p=>p[1]))+Math.max(...points.map(p=>p[1])))/2;
      const cuts=[];
      for(let i=1;i<points.length;i++){
        const [a,b]=points[i-1],[c,d]=points[i];
        if((b>y)!==(d>y))cuts.push(a+(y-b)*(c-a)/(d-b));
      }
      cuts.sort((a,b)=>a-b);let best=null;
      for(let i=0;i+1<cuts.length;i+=2)if(!best||cuts[i+1]-cuts[i]>best[1]-best[0])best=[cuts[i],cuts[i+1]];
      if(best&&best[1]-best[0]>.035)plan.push({color:fill,width:.025,points:[[clamp((best[0]+best[1])/2),clamp(y)]],fill:true});
    }
    if(s.stroke)plan.push({color:artColor(s.stroke,mono),width:.012,points});
  }
  return plan.slice(0,115);
}
export function botProgress(plan,fraction){
  const progress=Math.max(0,Math.min(1,(fraction-.04)/.91));
  const amount=progress*plan.length, full=Math.floor(amount), out=plan.slice(0,full);
  const next=plan[full];
  if(next&&!next.fill&&next.points.length>1&&amount>full){
    const count=Math.max(1,Math.ceil(next.points.length*(amount-full)));
    out.push({...next,points:next.points.slice(0,count)});
  }
  return out;
}
