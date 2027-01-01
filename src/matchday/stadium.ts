import {aisle,aisles,arenaLevel,arenaPoint,arenaTilt,rise,standPoint,stands,tread,walkway,type Stand} from '../arenaPlan.ts'
import type {PoseName} from './poses.ts'

// Who stands where at the Super Cup of 4 July 2010, a neutral final in
// Zaporizhzhia. Every seat of the four stands gets a fan, in front of the seat
// on the tread. The north end holds Shakhtar's ultras: everybody stands, jumps
// and sings there. Tavriya's supporters fill the south stand under the score
// screen; the long sides are mostly Shakhtar, with summer neutrals and a
// blue and white cluster towards the south end.

export const orange=0xf26522,black=0x15120f,blue=0x1b57b5,white=0xf3f5f8
export type Group='man'|'manPlain'|'woman'|'womanPlain'
/** 0 neutral, 1 Shakhtar, 2 Tavriya: which side's mood the fan follows. */
type Side=0|1|2
export type Look={group:Group;shirt:number;trim:number;pattern:number;word:number;pose:PoseName;scarf:0|1|2;crown:number;kind:number;side:Side}
export type Slot={x:number;y:number;z:number;yaw:number;stand:Stand['name'];row:number;sector:number;a:number;d:number;
  look:number;phase:number;rate:number;jump:number;side:Side;scale:number;seed:number}

export function random(seed:number){
  return ()=>{
    seed=seed+0x6d2b79f5|0
    let t=Math.imul(seed^seed>>>15,1|seed)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
function pick<X>(r:()=>number,options:readonly (readonly [X,number])[]):X{
  let sum=0
  for(const [,w] of options)sum+=w
  let x=r()*sum
  for(const [value,w] of options)if((x-=w)<=0)return value
  return options[options.length-1][0]
}

// Cycles per second and hop height of each pose.
const tempo:Record<PoseName,[number,number]>={idle:[.12,0],bounce:[1.55,.17],clap:[1.8,.03],scarf:[.5,.02],pump:[1.1,.03],wave:[.9,.02],seated:[.1,0],seatClap:[1.7,0],jog:[0,0],run:[0,0],kick:[0,0],celebrate:[0,0],dive:[0,0]}

// Light summer clothes of a July evening.
const neutral=[0xf0eee8,0x33456b,0x7d8a63,0x6d6f73,0x2b2d31,0x7fa9cc,0xdfe0dc,0xc98a4b]
type Crowd='ultras'|'shakhtar'|'tavriya'|'neutral'
function looks(count:number,seed:number,crowd:Crowd):Omit<Look,'kind'>[]{
  const r=random(seed),out:Omit<Look,'kind'>[]=[]
  const standing=crowd==='ultras'
  for(let i=0;i<count;i++){
    const pose:PoseName=standing?pick(r,[['bounce',.3],['scarf',.2],['clap',.22],['pump',.12],['wave',.06],['idle',.1]] as const):
      crowd==='tavriya'?pick(r,[['seated',.28],['seatClap',.2],['clap',.2],['scarf',.14],['bounce',.1],['idle',.08]] as const):
      pick(r,[['seated',.5],['seatClap',.3],['idle',.12],['clap',.08]] as const)
    const group:Group=standing?pick(r,[['man',.72],['manPlain',.1],['woman',.13],['womanPlain',.05]] as const):
      pick(r,[['man',.42],['manPlain',.2],['woman',.2],['womanPlain',.18]] as const)
    const side:Side=crowd==='neutral'?0:crowd==='tavriya'?2:1
    let shirt:number,trim:number,pattern=0,word=0
    if(side===1){
      // Orange and black, the striped home shirt often enough.
      shirt=pick(r,[[orange,.5],[black,.36],[white,.06],[0xf0eee8,.08]] as const)
      trim=shirt===orange?black:orange
      pattern=pick(r,[[0,.3],[5,.34],[1,.1],[2,.1],[3,.16]] as const)
      word=r()<(standing?.7:.45)?1+Math.floor(r()*3):0
    }else if(side===2){
      // White with the blue band over the chest, or plain blue.
      shirt=pick(r,[[white,.56],[blue,.36],[0xf0eee8,.08]] as const)
      trim=shirt===blue?white:blue
      pattern=shirt===blue?pick(r,[[0,.6],[3,.4]] as const):pick(r,[[6,.6],[1,.25],[0,.15]] as const)
      word=r()<.5?4:0
    }else{
      shirt=neutral[Math.floor(r()*neutral.length)];trim=shirt
    }
    out.push({group,shirt,trim,pose,pattern,word,side,
      scarf:side&&pose==='scarf'?2:side&&(standing?r()<.5:r()<.25)?1:0,
      crown:[0x2a1d15,0x3b2a1e,0x15110f,0x5a412c][Math.floor(r()*4)]})
  }
  return out
}

export type Layout={slots:Slot[];looks:Omit<Look,'kind'>[];home:number}
/** Shakhtar's ultras come first, `home` of them; the rest dress the other
 * stands: Tavriya's supporters, Shakhtar's seated fans and neutrals. */
export function layout(homeLooks:number,awayLooks:number):Layout{
  const nt=Math.round(awayLooks*.4),ns=Math.round(awayLooks*.35),nn=awayLooks-nt-ns
  const all=[...looks(homeLooks,17,'ultras'),...looks(nt,29,'tavriya'),...looks(ns,31,'shakhtar'),...looks(nn,37,'neutral')]
  const tavriya=homeLooks,shakhtar=homeLooks+nt,neutrals=shakhtar+ns
  const slots:Slot[]=[]
  const r=random(5)
  for(const s of stands){
    const steps=aisles(s),north=s.name==='north'
    // Bodies face the pitch: +z of a figure turns to the stand's inner side.
    const yaw=arenaTilt+s.turn+Math.PI
    for(let k=1;k<steps.length;k++){
      const l=steps[k-1]+aisle/2,right=steps[k]-aisle/2,n=Math.floor((right-l)/.52),m=(l+right)/2
      for(let j=0;j<s.rows;j++)for(let i=0;i<n;i++){
        if(!north&&r()<.04)continue
        const a=m+(i-(n-1)/2)*.52+(r()-.5)*(north?.12:.04)
        const d=walkway+j*tread+(north?.18+(r()-.5)*.08:.12)
        const [u,v]=standPoint(s,a,d),[x,z]=arenaPoint(u,v)
        const seed=Math.floor(r()*1e9)
        // Middle sectors of the north stand sing the hardest.
        const core=north&&k>1&&k<steps.length-1
        const among=(from:number,to:number)=>from+Math.floor(r()*(to-from))
        // The long sides turn blue and white towards Tavriya's end.
        const blueSide=s.name==='south'||v>30&&r()<.55+.3*Math.min(1,(v-30)/20)
        let look=north?among(0,homeLooks):blueSide?among(tavriya,shakhtar):r()<.62?among(shakhtar,neutrals):among(neutrals,all.length)
        if(north&&!core&&all[look].pose==='bounce'&&r()<.6)look=among(0,homeLooks)
        const pose=all[look].pose,[rate,jump]=tempo[pose]
        // Each end jumps to one beat, drifting slowly along the rows.
        const phase=pose==='bounce'?(a*.012+j*.02+(r()-.5)*.1+10)%1:r()
        slots.push({x,y:arenaLevel+s.base+(j+1)*rise,z,yaw:yaw+(r()-.5)*(north?.35:.2),stand:s.name,row:j,sector:k,a,d,
          look,phase,rate:pose==='bounce'?rate:rate*(.92+.16*r()),jump:jump*(.7+.5*r()),side:all[look].side,scale:.94+.1*r(),seed})
      }
    }
  }
  return {slots,looks:all,home:homeLooks}
}
