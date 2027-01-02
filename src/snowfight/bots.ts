import {blocks,covered,crosses,frozen,toward,type Fight,type Input,type Man} from './rules.ts'

// Bots fill the places nobody took. They see only what is on the pitch and answer
// with the same input as a person.

/** What a man needs to pass beside a wall. */
const room=.38
/** Towards a point, round the corner of whatever wall is in the way. */
function go(m:Man,u:number,v:number,near=.4):Input{
  let tu=u,tv=v
  // The nearest of the walls in the way.
  let wall:typeof blocks[number]|undefined,first=Infinity
  for(const b of blocks){
    const d=Math.hypot(b.u-m.u,b.v-m.v)
    if(d<first&&crosses(b,m.u,m.v,u,v,room)){first=d;wall=b}
  }
  if(wall){
    let top=Infinity
    for(const x of [-1,1])for(const y of [-1,1]){
      const cu=wall.u+x*(wall.a+.7),cv=wall.v+y*(wall.b+.7),here=Math.hypot(cu-m.u,cv-m.v)
      // A corner he stands on already leads nowhere, and one behind the wall is out of reach.
      if(here<.35||crosses(wall,m.u,m.v,cu,cv,room))continue
      const d=here+Math.hypot(u-cu,v-cv)
      if(d<top){top=d;tu=cu;tv=cv}
    }
  }
  const du=tu-m.u,dv=tv-m.v,d=Math.hypot(du,dv)
  return d<near?{u:0,v:0,throw:false}:{u:du/d,v:dv/d,throw:false}
}

export function bot(f:Fight,i:number):Input{
  const m=f.men[i]
  if(f.phase!=='play'||frozen(m))return {u:0,v:0,throw:false}
  let foe:Man|undefined,far=Infinity
  for(const o of f.men)if(o.team!==m.team&&!frozen(o)){
    const d=Math.hypot(o.u-m.u,o.v-m.v)
    if(d<far){far=d;foe=o}
  }
  if(!foe)return {u:0,v:0,throw:false}
  // A frozen mate nearer to me than to any other who could go.
  const mates=f.men.filter(o=>o.team===m.team)
  const cold=mates.filter(frozen).map(o=>({o,d:Math.hypot(o.u-m.u,o.v-m.v)})).sort((a,b)=>a.d-b.d)
    .find(({o,d})=>d<(m.hits>1?6:13)&&mates.every(k=>k===m||frozen(k)||Math.hypot(k.u-o.u,k.v-o.v)>=d))?.o
  const ready=f.time>=m.next
  if(ready){m.next=f.time+.7+f.random()*1.1;if(f.random()<.4)m.turn=-m.turn}
  // Everybody keeps a distance of their own, closer when most of the others are frozen.
  const left=f.men.filter(o=>o.team!==m.team&&!frozen(o)).length
  const keep=left<=2?6:8.5+m.place*1.2-Math.min(4,f.clock*.08),du=(foe.u-m.u)/far,dv=(foe.v-m.v)/far,behind=covered(m.u,m.v,foe.u,foe.v,1.2)
  let c:Input
  if(cold)c=go(m,cold.u,cold.v,1.2)
  else if(far>keep+1.5||behind)c=go(m,foe.u-du*keep*.6+dv*m.turn*3,foe.v-dv*keep*.6-du*m.turn*3)
  else{
    // Sideways, a little back when he is too near.
    const back=far<keep-2?-.6:0
    c=go(m,m.u+(-dv*m.turn+du*back)*2,m.v+(du*m.turn+dv*back)*2,.2)
    if(Math.abs(m.u)>10.8&&Math.sign(m.u)===Math.sign(c.u))m.turn=-m.turn
  }
  if(ready&&!behind&&far<20){
    // Half a look at the target is enough: the throw finds it from there.
    c={u:c.u*.35+du*.65,v:c.v*.35+dv*.65,throw:true}
    const along=m.fu*du+m.fv*dv
    if(along<.55){c.throw=false;m.next=f.time+.08}
  }
  // Nobody runs into the other side's corner alone.
  if(m.v*toward(m.team)>12)c.v=Math.min(c.v*toward(m.team),0)*toward(m.team)
  return c
}
