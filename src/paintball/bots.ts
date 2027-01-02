import {arena,blocks,cover,hopper,lowMuzzle,mostly,muzzle,pitchTo,speed,toward,type Block,type Game,type Input,type Man} from './rules.ts'

// Bots fill the places nobody took. They know only what a man on the field could
// see, and answer with the same input as a person: from bunker to bunker, hide,
// look out, shoot, and run for the flag when the way is open.

/** What a man needs to pass beside a bunker. */
const room=.42
const turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
function blocked(b:Block,u:number,v:number,tu:number,tv:number){
  const du=tu-u,dv=tv-v
  let from=0,to=1
  for(const [p,d,r] of [[u-b.u,du,b.a+room],[v-b.v,dv,b.b+room]]){
    if(Math.abs(d)<1e-9){if(Math.abs(p)>=r)return false;continue}
    const x=(-r-p)/d,y=(r-p)/d
    from=Math.max(from,Math.min(x,y));to=Math.min(to,Math.max(x,y))
  }
  return from<to
}
/** Towards a point, round the corner of whatever is in the way. */
function go(m:Man,u:number,v:number,near:number){
  let tu=u,tv=v,wall:Block|undefined,first=Infinity
  for(const b of blocks){
    const d=Math.hypot(b.u-m.u,b.v-m.v)
    if(d<first&&blocked(b,m.u,m.v,u,v)){first=d;wall=b}
  }
  if(wall){
    let top=Infinity
    for(const x of [-1,1])for(const y of [-1,1]){
      const cu=wall.u+x*(wall.a+.62),cv=wall.v+y*(wall.b+.62),here=Math.hypot(cu-m.u,cv-m.v)
      if(here<.3||Math.abs(cu)>arena.side-.3||blocked(wall,m.u,m.v,cu,cv))continue
      const d=here+Math.hypot(u-cu,v-cv)
      if(d<top){top=d;tu=cu;tv=cv}
    }
  }
  const du=tu-m.u,dv=tv-m.v,d=Math.hypot(du,dv)
  return d<near?{u:0,v:0}:{u:du/d,v:dv/d}
}
/** Whether a ball of his could reach this man now. */
function sees(m:Man,o:Man){
  const h=m.crouch?lowMuzzle:muzzle,to=mostly(o)*.72
  return !cover(m.u,m.v,h,o.u-m.u,o.v-m.v,to-h)
}
export function bot(g:Game,i:number):Input{
  const m=g.men[i],k=m.mind,d=toward(m.team),now=g.time,{random}=g
  if(m.out||g.phase!=='play'){k.until=0;return {u:0,v:0,fire:false,crouch:false,load:false,yaw:m.yaw,pitch:0}}
  if(now>=k.look){
    k.look=now+.14+random()*.06
    let foe=-1,far=26
    g.men.forEach((o,j)=>{
      if(o.team===m.team||o.out)return
      const s=Math.hypot(o.u-m.u,o.v-m.v)
      if(s<far&&sees(m,o)){far=s;foe=j}
    })
    if(foe!==k.foe){
      k.foe=foe
      // Nobody shoots the moment a head shows.
      k.since=now+.5+random()*.7
    }
    k.near=far
    // The hand wanders, less the longer he follows one man.
    const shake=.2*Math.max(.4,1-Math.max(0,now-k.since)*.22)
    k.miss=(random()+random()-1)*shake;k.rise=(random()+random()-1)*shake*.5
  }
  const {flag}=g,mine=g.men[flag.by],ahead=g.alive(m.team)-g.alive((1-m.team) as 0|1)
  if(!k.patience)k.patience=12+random()*22
  // One of each side runs for the flag when he is tired of waiting, sooner with more men left.
  const runner=flag.by<0&&g.clock>k.patience-ahead*4&&!g.men.some((o,j)=>j!==i&&o.team===m.team&&!o.out&&o.mind.post===-2)
  let to:{u:number,v:number}|undefined,crouch=false
  if(m.flag)to={u:Math.max(-2.5,Math.min(2.5,m.u)),v:d*(arena.half-1.5)}
  else if(mine&&mine.team!==m.team&&g.clock>3)to={u:mine.u,v:mine.v-toward(mine.team)*-4}
  else if(runner||k.post===-2&&flag.by<0){k.post=-2;to=flag}
  else if(k.post===-2)k.post=-1
  let move={u:0,v:0}
  if(to)move=go(m,to.u,to.v,.3)
  else{
    if(k.post<0||k.step!=='go'&&k.peeks<=0&&now>k.until){
      // The next bunker: a little further on, never one a team mate has.
      let best=-1,top=-Infinity
      const deep=Math.min(5,-11+g.clock*.3+ahead*2)
      blocks.forEach((b,j)=>{
        const x=b.v*d
        if(x>deep||j===k.post||g.men.some(o=>o!==m&&!o.out&&o.team===m.team&&o.mind.post===j))return
        const far=Math.hypot(b.u-m.u,b.v-m.v),score=x*.55-far*.5+random()*6
        if(score>top){top=score;best=j}
      })
      k.post=Math.max(0,best);k.step='go';k.peeks=1+Math.floor(random()*3);k.side=random()<.5?-1:1;k.until=now+6
    }
    const b=blocks[k.post],low=b.h<1.3,hide={u:b.u,v:b.v-d*(b.b+.5)}
    if(k.step==='go'){
      move=go(m,hide.u,hide.v,.25)
      if(Math.hypot(hide.u-m.u,hide.v-m.v)<.35||now>k.until){k.step='hide';k.until=now+.4+random()*.9}
    }else if(now>k.until){
      if(k.step==='peek'){k.step='hide';k.peeks--;k.until=now+.6+random()*1.1;if(random()<.4)k.side=-k.side}
      else if(m.loading<=0){k.step='peek';k.until=now+.9+random()*1.5}
    }
    if(k.step==='hide'){move=go(m,hide.u,hide.v,.12);crouch=true}
    // Over a low one he stands up, from behind a tall one he leans out.
    if(k.step==='peek'&&!low)move=go(m,b.u+k.side*(b.a+.5),hide.v,.12)
  }
  const foe=g.men[k.foe]
  let yaw=d>0?0:Math.PI,pitch=0,fire=false
  if(foe){
    // Ahead of his run, but not all of it: whoever changes direction gets away.
    const t=k.near/speed*.7,du=foe.u+foe.vu*t-m.u,dv=foe.v+foe.vv*t-m.v,flat=Math.hypot(du,dv)
    yaw=Math.atan2(du,dv)+k.miss
    pitch=pitchTo(flat,mostly(foe)*.68-(m.crouch?lowMuzzle:muzzle))+k.rise
    fire=now>k.since&&!m.loading&&Math.abs(turned(yaw-m.yaw))<.09
    if(k.step!=='hide'&&!to&&now>k.since)move={u:move.u*.6,v:move.v*.6}
  }else if(Math.hypot(move.u,move.v)>.3)yaw=Math.atan2(move.u,move.v)
  const turn=turned(yaw-m.yaw)
  return {...move,fire,crouch:crouch&&!fire,load:!foe&&m.paint<hopper*.35,yaw:m.yaw+Math.max(-.11,Math.min(.11,turn*.3)),pitch}
}
