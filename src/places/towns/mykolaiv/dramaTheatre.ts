import {markDoor} from '../../../doorways.ts'
import type {Face} from '../../../masonry.ts'
import {halfDisc,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {arched,entablature,giant,pediment,pilaster} from './parts/classical.ts'
import {hipped} from './parts/roofs.ts'
import {bays,belt,edge,opening,parallel,plot,walls} from './parts/walls.ts'

const cream=0xebe2c4,white=0xf3f0e4,granite=0x5b443c,oak=0x76472f,glass=0x77838b
const mauve=0xb7a9a9,roof=0x5d3c3c,pipe=0x7a3f34,poster=0xd8d2c8
const upper=6.1,eave=11.6,back=-4.1

/** Statue niche between two slim shafts: an anonymous white figure. */
function niche(g:Face,x:number,y:number,lod:number){
  g.panel(x,y,1.2,2.3,.04,0xcfc39d)
  halfDisc(g,x,y+2.3,.6,.04,0xcfc39d,[8,5,3][lod])
  for(const s of [-1,1])g.box(x+s*.85,y-.2,.24,2.9,.2,.2,white)
  g.box(x,y+2.95,2.2,.25,.3,.3,white)
  if(lod===2)return
  turned(g,[x,.28],[[.34,y-.1],[.34,y+.2],[.27,y+.25],[.2,y+1],[.27,y+1.45],[.1,y+1.68],[.14,y+1.85],[0,y+2.02]],lod?5:8,white)
  g.box(x,y-.35,1,.3,.6,.6,white)
}

function smallGable(g:Face,x:number,y:number,w:number,lod:number){
  g.box(x,y,w,.9,.2,.6,cream)
  g.box(x,y+.9,w+.4,.2,.4,.8,white)
  pediment(g,x,y+1.1,w+.2,.95,.25,.75,white,cream,white)
  if(!lod)halfDisc(g,x,y+.1,w*.22,.24,0xcfc39d,8)
}

/** The long street side: posters below, arched lights above, three statue groups. */
function longSide(g:Face,y:number,lod:number){
  const count=17
  bays(0,g.length,count,(x,i,s)=>{
    const group=i%6===1||i%6===2
    if(i%4===3){
      g.panel(x,y+.35,1.7,3,.06,oak)
      if(!lod)markDoor(g,'door',x,y+.3)
    }else if(lod<2){
      g.box(x,y+1.5,1.7,2.5,.1,.1,white)
      g.panel(x,y+1.65,1.4,2.2,.12,i%3?poster:0x8b5960)
    }else g.panel(x,y+1.6,1.5,2.3,.06,0xb5a79f)
    if(group)niche(g,x,y+upper+1.15,lod)
    else for(const k of lod?[0]:[-1,1])arched(g,x+k*.72,y+upper+.9,lod?1.9:1,3.1,Math.max(1,lod),white,4,glass)
    if(lod<2)pilaster(g,x-s/2,y+upper+.3,y+eave-1,.32,.16,Math.max(1,lod),white)
    if(i%6===1)smallGable(g,x+s/2,y+eave,s*1.9,lod)
    if(!lod&&i&&i%6===3)g.box(x-s/2+.35,y+.3,.16,eave+.9,.34,.16,pipe)
  })
}

export const place:Place={name:'mykolaivDramaTheatre',buildings:[[142476098,{
  shell({building,b,y,bottom,elevation,cap,lod}){
    const p=building.p
    if(p.length!==12)return false
    const f=edge(p,1,b)
    // The mapped front bends by half a metre behind the columns. One straight wall replaces it.
    const ring=[p[0],plot(f,-2.3,0,back-1,back)[0],...p.slice(5)],top=y+eave
    const faces=walls(b,ring,bottom,top,cream)
    cap(b,ring,top,roof)
    belt(faces,bottom,y+.95-bottom,.1,granite)
    belt(faces,y+upper-.35,.3,.22,white)
    belt(faces,top-1,.35,.15,white)
    belt(faces,top-.45,.5,.5,white)
    if(!lod)for(const g of faces)if(g.length>10)for(const h of [1.9,2.7,3.5,4.3,5.1])g.panel(g.length/2,y+h,g.length,.05,.012,0xcfc6a6)
    for(const g of faces){
      if(g.length>60){longSide(g,y,lod);continue}
      const front=Math.abs(g.u-f.u)+Math.abs(g.v-f.v)<.1
      if(front||g.length<8)continue
      bays(1,g.length-1,Math.round((g.length-2)/3.6),x=>{
        opening(g,x,y+1.6,1.3,2.1,lod,white,4,glass)
        opening(g,x,y+upper+.9,1.3,2.5,lod,white,5,glass)
      })
    }
    // Side bays of the front, then the wall behind the columns.
    const q=parallel(f,back)
    for(const x of [-1.1,18.3,22.2,26.1,30]){
      q.box(x,y+1.5,1.5,2.5,.14,.14,white)
      q.panel(x,y+1.65,1.2,2.2,.17,x<20?0x8b5960:0x55606a)
      opening(q,x,y+upper+.9,1.35,2.6,lod,white,4,glass,.1)
      if(lod<2)q.box(x,y+upper+3.75,2,.25,.4,.4,white)
    }
    const l=.75,r=15.75,step=(r-l)/5,high=y+10.7
    const floor=Math.max(y,elevation(f.x+f.u*8,f.z+f.v*8))+.25
    f.box(8.25,bottom,17,floor-bottom,.25,4.7,granite)
    for(let i=0;i<6;i++)giant(f,l+step*i,-.7,floor,high,.52,lod,0xeee6cb,1.5)
    for(let i=0;i<5;i++){
      const x=l+step*(i+.5)
      q.panel(x,floor,1.9,3.5,.1,oak)
      if(!lod){
        q.panel(x,floor+.1,.06,3.3,.12,0x4a2b1e)
        for(const k of [-1,1])for(const h of [.4,1.9])q.panel(x+k*.47,floor+h,.62,1.2,.12,0x8b5a3c)
        markDoor(q,'door',x,floor)
      }
      opening(q,x,y+upper+.7,1.5,2.9,lod,white,4,0x626d76,.1)
    }
    f.box(8.25,high,17,.02,0,4.5,white)
    entablature(f,-.1,16.6,high,2.3,-.05,.75,lod,white,cream)
    for(const s of [0,1])f.box(s?16.35:.15,high,.3,2.3,0,4.5,cream)
    pediment(f,8.25,high+2.3,18,3.5,.45,12,white,cream,roof)
    smallGable(q,-.7,top,2.8,lod)
    hipped(f,-1.4,32.8,-37,-15.6,top,2.3,lod,roof)
    // The bare stage box towers over the decorated walls behind it.
    const stage=plot(f,2,26,-61,-38)
    const box=walls(b,stage,y+8,y+17.2,mauve)
    cap(b,stage,y+17.2,roof)
    belt(box,y+16.9,.35,.25,0x7c6b6b)
    hipped(f,6,22,-58,-41,y+17.2,2.2,lod,roof)
    return true
  }
}]]}
