import { ART, PALETTE, artColor } from '../public/art.js';

// Low-skill opponents sketch a few large shapes and often miss small details.
export function makeBotPlan(id,seed,mono){
  let n=seed>>>0;
  const rand=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
  const scale=.66+rand()*.22, dx=(rand()-.5)*.20, dy=(rand()-.5)*.20;
  const skew=(rand()-.5)*.35, wobble=.018+rand()*.025;
  const clamp=x=>Math.max(.005,Math.min(.995,Math.round(x*10000)/10000));
  const plan=[];
  for(const s of ART[id]||[]){
    const xs=s.points.map(p=>p[0]),ys=s.points.map(p=>p[1]);
    const area=(Math.max(...xs)-Math.min(...xs))*(Math.max(...ys)-Math.min(...ys));
    if(area<.025 || (plan.length && rand()<.32))continue;
    const source=s.points.length>12?s.points.filter((_,i)=>i%5===0):s.points;
    const points=source.map(([x,y])=>[
      clamp(.5+(x-.5)*scale+dx+skew*(y-.5)+(rand()-.5)*wobble),
      clamp(.5+(y-.5)*scale+dy+(rand()-.5)*wobble)
    ]);
    if(s.closed)points.push(points[0]);
    let color=s.stroke?artColor(s.stroke,mono):mono||PALETTE[1];
    if(!mono&&rand()<.28)color=PALETTE[1+Math.floor(rand()*10)];
    plan.push({color,width:rand()<.5?.025:.045,points});
    if(s.closed&&s.fill&&rand()<.30){
      const fill=artColor(s.fill,mono,true,!!s.stroke);
      const y=(Math.min(...points.map(p=>p[1]))+Math.max(...points.map(p=>p[1])))/2;
      const cuts=[];
      for(let i=1;i<points.length;i++){
        const [a,b]=points[i-1],[c,d]=points[i];
        if((b>y)!==(d>y))cuts.push(a+(y-b)*(c-a)/(d-b));
      }
      cuts.sort((a,b)=>a-b);
      if(cuts.length>=2&&cuts[1]-cuts[0]>.04)
        plan.push({color:fill,width:.025,points:[[clamp((cuts[0]+cuts[1])/2),clamp(y)]],fill:true});
    }
  }
  return plan;
}
export function botProgress(plan,fraction){
  const progress=Math.max(0,Math.min(1,(fraction-.07)/.86));
  const amount=progress*plan.length,full=Math.floor(amount),out=plan.slice(0,full),next=plan[full];
  if(next&&!next.fill&&next.points.length>1&&amount>full)
    out.push({...next,points:next.points.slice(0,Math.max(1,Math.ceil(next.points.length*(amount-full))))});
  return out;
}
