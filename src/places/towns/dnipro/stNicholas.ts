import {inward} from '../../../classicalParts.ts'
import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import {domeCross,prism,tangent,turned,type Axis} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {keel} from './parts/keel.ts'
import {arch,archivolt,band,bays,gable,mass,type Span} from './parts/massing.ts'

// Church of St Nicholas on Monastyrskyi island, from one photo taken across the
// water. Heights follow the mapped plan; the sides the photo hides repeat the seen ones.
const white=0xf3f3ee,shade=0xdcdcd4,green=0x2e9450,gold=0xd4af37,dark=0x40464a,wood=0x5b4030,stone=0x9a9892

type Lod=0|1|2

function dome(f:Face,at:Axis,y:number,lod:Lod){
  // The gilding is in flat plates, so the onion keeps its facets.
  const r=1.95,profile=([[.9,0],[1.06,.5],[1.1,1],[1.03,1.5],[.8,2],[.5,2.45],[.25,2.95],[.12,3.6]] as const).map(([q,h])=>[q*r,y+h] as const)
  prism(f,at,lod===2?profile.filter((_,i)=>i%2===0||i===7):profile,lod===0?16:10,0,gold)
  domeCross(f,at,y+3.5,y+7.3,8,gold)
}

export const place:Place={name:'dnipro-st-nicholas',buildings:[[329763861,{replace({b,building:{p},elevation,lod}){
  // The porch is on the west-north-west side.
  const f=new Face(p[0],p[3],b),w=f.length,deep=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),span:Span=[0,w],far=lod===2
  const y=Math.max(...p.map(q=>elevation(...q)),elevation(...inward(f,w/2,2.4)))+.5,at:Axis=[w/2,-deep/2]
  const walls=mass(f,span,0,-deep,y-3,y+9.2,white,green)
  band(f,span,0,-deep,y-3,3.5,.2,stone)
  band(f,span,0,-deep,y+6.3,.3,.14,shade)
  band(f,span,0,-deep,y+8.9,.35,.3,white)
  for(const [side,g] of walls.entries()){
    for(const [i,x] of bays(.1,g.length-.1,3).entries()){
      const middle=i===1,h=middle?3.9:3,wide=(g.length-.2)/3
      keel(g,x,y+9.25,wide-.06,h,.12,middle?3.8:2.6,white,green,far)
      arch(g,x,y+9.9,middle?1.1:.75,middle?1.7:1,.16,middle?0x8a7a58:dark,far?3:8)
      if(!middle||side)arch(g,x,y+2.2,.85,3.2,.05,dark,far?3:8)
      if(far)continue
      archivolt(g,x,y+(middle?11.05:10.52),middle?.56:.39,middle?.76:.55,.3,.2,white,8)
      if(!middle||side){archivolt(g,x,y+4.97,.44,.64,.2,.2,white,8);for(const s of [-.54,.54])g.box(x+s,y+2,.2,3,.2,.2,white)}
      if(lod===0)for(let q=-1;q<=1;q+=.5)arch(g,x+q*.95,y+6.75,.34,1.7,.05,shade,6)
    }
    for(let i=0;i<4;i++)g.box(.3+i*(g.length-.6)/3,y+.5,.55,8.4,.2,.2,white)
  }
  // The roof climbs to an eight-sided tier with its own ring of gables.
  prism(f,at,[[w*.7,y+9.3],[3.3,y+12.6]],4,Math.PI/4,green)
  prism(f,at,[[3.05,y+12],[3.05,y+15]],8,Math.PI/8,white)
  for(let i=0;i<8;i++){
    const g=tangent(f,at,3.05*Math.cos(Math.PI/8),i*Math.PI/4)
    keel(g,0,y+15,2.3,1.7,.05,1.1,white,green,far)
    arch(g,0,y+13.6,.8,1.4,.12,dark,far?3:8)
    if(!far)archivolt(g,0,y+14.6,.41,.58,.24,.2,white,8)
  }
  prism(f,at,[[2.8,y+15],[1.7,y+16.6]],8,Math.PI/8,green)
  const seg=far?10:28
  turned(f,at,[[1.8,y+15],[1.8,y+20.5]],seg,white)
  turned(f,at,[[1.8,y+19.9],[1.98,y+20.1],[1.98,y+20.5],[1.7,y+20.6]],seg,shade)
  for(let i=0;i<8;i++)tangent(f,at,1.8,i*Math.PI/4).panel(0,y+17.4,.24,1.7,.05,dark)
  dome(f,at,y+20.5,lod)
  // A porch on two stout posts under a steep green roof.
  const c=w/2
  for(const s of [-1.55,1.55])f.box(c+s,y-2.5,.7,5.5,2.4,.7,white,true)
  f.box(c,y-2.5,4.2,2.5,2.6,2.6,stone);f.box(c,y-2.5,3.4,2.3,3,.5,stone);f.box(c,y-2.5,3.4,2.15,3.4,.5,stone)
  f.box(c,y+2.9,3.9,.5,2.5,2.5,white)
  gable(f,[c-1.95,c+1.95],2.4,0,y+3.4,1.7,white,green,.35)
  arch(f,c,y,1.5,2.7,.08,wood,far?4:10)
  if(lod===0)markDoor(f,'door',c,y,{name:'Храм Святителя Миколая'})
  return true
}}]]}
