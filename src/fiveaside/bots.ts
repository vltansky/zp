import {pitch,side,toward,type Input,type Man,type Match} from './rules.ts'

// Bots fill the places nobody took and always keep goal. They see only what is
// on the pitch and answer with the same input as a person.

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
const shape=[[0,0],[-7.5,0],[1,-8],[1,8],[7.5,0]] as const
const quiet=():Input=>({u:0,v:0,sprint:false,pass:false,tackle:false,shoot:0})

/** Run to a point, easing off on arrival. */
function go(c:Input,m:Man,u:number,v:number,hurry:boolean){
  const du=u-m.u,dv=v-m.v,d=Math.hypot(du,dv)
  if(d<.25)return c
  const pace=Math.min(1,d/1.6)
  c.u=du/d*pace;c.v=dv/d*pace;c.sprint=hurry&&d>2.5
  return c
}
/** Where a man running flat out first meets the loose ball, and when. */
function meeting(m:Match,o:Man){
  const b=m.ball,pace=Math.hypot(b.vu,b.vv)
  let u=b.u,v=b.v,left=pace
  for(let t=0;t<3;t+=.1){
    if(Math.hypot(o.u-u,o.v-v)<.5+6.2*t)return {t,u,v}
    left=Math.max(0,left-(1.5+.16*left+.012*left**2)*.1)
    if(pace>0){u+=b.vu/pace*left*.1;v+=b.vv/pace*left*.1}
    // The boards send it back; running to the board is close enough.
    u=clamp(u,-pitch.side+.5,pitch.side-.5);v=clamp(v,-pitch.half+.5,pitch.half-.5)
  }
  return {t:3+Math.hypot(o.u-u,o.v-v)/6.2,u,v}
}
/** The narrowest gap between opponents and the line of a ball. */
function lane(m:Match,team:0|1,u:number,v:number,tu:number,tv:number,keeper=true){
  const du=tu-u,dv=tv-v,l=du*du+dv*dv||1
  let gap=Infinity
  for(const o of m.men)if(o.team!==team&&(keeper||o.place)){
    const t=clamp(((o.u-u)*du+(o.v-v)*dv)/l,0,1)
    if(t>.04)gap=Math.min(gap,Math.hypot(o.u-u-du*t,o.v-v-dv*t)-t*.6)
  }
  return gap
}

function keeper(m:Match,i:number):Input{
  const c=quiet(),o=m.men[i],b=m.ball,d=toward(o.team),line=-d*pitch.half
  if(m.owner===i){
    if(o.held<.9)return c
    let best=-1,top=-Infinity
    for(let j=i+1;j<i+side;j++){
      const q=m.men[j],open=Math.min(3,m.nearest(o.team,q.u,q.v)),clear=Math.min(1.5,lane(m,o.team,o.u,o.v,q.u,q.v))
      const score=open+clear*1.5+(q.calls>m.time?1.5:0)
      if(score>top){top=score;best=j}
    }
    if(top>2||o.held>2.6)m.passTo(i,best)
    return c
  }
  const closing=-d*b.vv
  if(m.owner===undefined&&closing>7){
    // A shot: step or dive to where it crosses his line.
    const t=(Math.abs(b.v-o.v)-.2)/closing,u=b.u+b.vu*t,h=b.h+b.vh*t-4.9*t*t
    if(t>0&&t<1.1&&Math.abs(u)<pitch.goal+.4&&h<pitch.bar+.3){
      // He needs a moment to read it.
      if(o.next<=0){o.next=m.time+.13+.1*m.random();return c}
      if(m.time<o.next)return c
      const across=u-o.u
      if(o.state==='free'&&Math.abs(across)>.55&&t<.55){
        o.state='dive';o.left=.75;o.vv=0
        o.vu=Math.sign(across)*Math.min(5.6,Math.abs(across)/Math.max(t,.12))
        return c
      }
      return go(c,o,u,o.v,true)
    }
  }
  o.next=0
  if(m.owner===undefined&&Math.hypot(b.u,b.v-line)<7){
    const mine=meeting(m,o),rival=Math.min(...m.men.filter(q=>q.team!==o.team).map(q=>meeting(m,q).t))
    if(mine.t<rival-.1)return go(c,o,mine.u,mine.v,true)
  }
  // Between the ball and the middle of the goal, further out as it comes closer.
  const far=Math.hypot(b.u,b.v-line)||1,out=clamp(3.2-far*.08,.8,2.6)
  return go(c,o,b.u/far*out,line+d*Math.max(.5,Math.abs(b.v-line)/far*out),false)
}

function withBall(m:Match,i:number):Input{
  const c=quiet(),o=m.men[i],d=toward(o.team),goal=d*pitch.half,far=Math.hypot(o.u,goal-o.v),close=m.nearest(o.team,o.u,o.v)
  if(m.time>=o.next){
    o.next=m.time+.14+.1*m.random()
    const corner=(m.random()<.5?-1:1),gap=lane(m,o.team,o.u,o.v,corner*1.4,goal,false)
    const wish=far<7?.5:far<11?.22:far<16?.05:0
    if(m.random()<wish*(gap>.7?1:.15)){
      c.shoot=clamp(.3+far*.028+.15*m.random(),.2,.85);c.u=corner;c.v=d*.4
      return c
    }
    let best=-1,top=-Infinity
    for(let j=o.team*side;j<o.team*side+side;j++)if(j!==i){
      const q=m.men[j],gain=(q.v-o.v)*d,clear=lane(m,o.team,o.u,o.v,q.u,q.v)
      if(clear<.75||Math.hypot(q.u-o.u,q.v-o.v)<3)continue
      const score=Math.min(3.5,m.nearest(o.team,q.u,q.v))+gain*.12+(q.calls>m.time?3.5:0)+(q.person?.6:0)-(q.place?0:3)
      if(score>top){top=score;best=j}
    }
    if(best>=0){
      const asked=m.men[best].calls>m.time
      const settled=o.held>.55,pressed=!settled?0:close<1.7?.2:close<3?.06:.015
      if(m.random()<pressed+(asked?.5:0)+Math.min(.3,Math.max(0,o.held-2.2)*.07)+(settled&&top>4.6?.06:0)){m.passTo(i,best);return c}
    }
  }
  // At the goal, round whoever is in the way.
  let u=-o.u/far*(Math.abs(o.v-goal)<9?1:.35),v=(goal-o.v)/far
  for(const q of m.men)if(q.team!==o.team){
    const du=o.u-q.u,dv=o.v-q.v,r=Math.hypot(du,dv)||1
    if(r>4.2||dv*d>.8)continue
    const turn=(du||o.drift-3)>0?1:-1,k=(4.2-r)/4.2
    u+=turn*k*1.5;v-=d*k*.35
  }
  if(Math.abs(o.u)>pitch.side-2)u-=Math.sign(o.u)*.9
  const l=Math.hypot(u,v)||1
  c.u=u/l;c.v=v/l;c.sprint=close>2.5&&o.stamina>.35&&far>8
  return c
}

export function bot(m:Match,i:number):Input{
  const o=m.men[i],c=quiet(),b=m.ball,d=toward(o.team)
  if(m.phase==='goal'){
    if(o.team!==m.lastGoal!.team||!o.place)return c
    // To the scorer.
    const s=m.men[m.lastGoal!.man]
    return m.lastGoal!.man===i||m.lastGoal!.own?go(c,o,Math.sign(o.u||1)*9,d*15,false):go(c,o,s.u+Math.sin(i*2)*1.4,s.v+Math.cos(i*2)*1.4,true)
  }
  if(!o.place)return keeper(m,i)
  if(m.owner===i)return m.phase==='play'?withBall(m,i):c
  const mates=m.men.filter(q=>q.team===o.team&&q.place)
  const has=m.owner===undefined?undefined:m.men[m.owner]
  if(!has){
    const mine=meeting(m,o)
    if(m.meant===i)return go(c,o,mine.u,mine.v,mine.t>.5)
    // The first of the team goes. A person who is clearly first is left to it, unless they stand still.
    const slow=Math.hypot(b.vu,b.vv)<2.5
    const first=mates.every(q=>q===o||meeting(m,q).t>=mine.t||q.person&&slow&&Math.hypot(q.vu,q.vv)<1)
    if(first&&(m.meant===undefined||m.men[m.meant].team!==o.team))return go(c,o,mine.u,mine.v,true)
  }
  const a=b.v*d,wave=Math.sin(m.time*.8+o.drift)
  const [ahead,across]=shape[o.place]
  if(has?has.team===o.team:m.last===o.team){
    // Open for a pass, in the shape of the team and off the nearest opponent.
    let u=across*(1+.12*wave)+(o.place===4?-Math.sign(b.u||1)*3.2+wave*2:b.u*.15),v=clamp(a+ahead+wave*1.4,-15,17.5)*d
    for(const q of m.men)if(q!==o){
      const du=u-q.u,dv=v-q.v,r=Math.hypot(du,dv)||1,room=q.team===o.team?4.5:2.6
      if(r<room){u+=du/r*(room-r)*.7;v+=dv/r*(room-r)*.7}
    }
    return go(c,o,clamp(u,-pitch.side+1,pitch.side-1),v,o.place===4||a>0)
  }
  // Defending. The nearest presses, the others stay between their man and the goal.
  const ours=mates.filter(q=>!q.person||Math.hypot(q.u-b.u,q.v-b.v)<2)
  const first=ours.every(q=>q===o||Math.hypot(q.u-b.u,q.v-b.v)>=Math.hypot(o.u-b.u,o.v-b.v))
  const home=-d*pitch.half
  if(first&&!m.hands){
    const gu=-b.u,gv=home-b.v,g=Math.hypot(gu,gv)||1,near=Math.hypot(o.u-b.u,o.v-b.v)
    if(near<1.5&&m.phase==='play'&&m.random()<.05*(has&&has.held<.5?.3:1))c.tackle=true
    return go(c,o,b.u+gu/g*(near<2?.55:1.1),b.v+gv/g*(near<2?.55:1.1),near>3)
  }
  const man=m.men[(1-o.team)*side+[0,4,3,2,1][o.place]],gu=-man.u,gv=home-man.v,g=Math.hypot(gu,gv)||1
  const u=(man.u+gu/g*1.7)*.75+(b.u*.4+across*.5)*.25,v=(man.v+gv/g*1.7)*.75+clamp(a-5+ahead*.5,-17,8)*d*.25
  return go(c,o,u,v,Math.hypot(u-o.u,v-o.v)>5)
}
