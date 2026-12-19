import * as T from 'three'
import {modernBridgeIds,preobWestStubs} from './bridgePlan.ts'
import {bridgePalette} from './bridgeMaterials.ts'
import {distance,isDrive,isRail,nearest,type Cell,type Edge,type World} from './geography.ts'
import {Batch,box,metal,up} from './streetBatch.ts'
import {bridgeShoulder} from './tramPlan.ts'
import type {Point} from './types.ts'

// Modern bridges draw their own deck in modernBridges.ts; street skips them.
export const ownsDeck=(id:number)=>modernBridgeIds.has(id)

// Rail beds and bridge decks along one street edge, stamped every ~6 m.
export function railAndDeck(batch:Batch,w:World,c:Cell,e:Edge,near:boolean,inside:(x:number,z:number)=>boolean){
  const {a,b,len,r,start}=e
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ang=-Math.atan2(dz,dx)
  const at=(d:number,offset:number):Point=>[a[0]+dx*d-dz*offset,a[1]+dz*d+dx*offset]
  const pal=bridgePalette()
  const yawQ=new T.Quaternion().setFromAxisAngle(up,ang)
  const upright=(x:number,y:number,z:number,sx:number,sy:number,sz:number,col:number,mat:T.Material)=>
    batch.stamp(box,mat,x,y,z,sx,sy,sz,yawQ,col)
  const n=Math.ceil(len/6)
  for(let j=0;j<n;j++){
    const mid=at((j+.5)*len/n,0)
    if(!inside(...mid))continue
    const pos=(side:number,i:number)=>{
      const [x,z]=at(i*len/n,side)
      const y=r.bridge?Math.max(w.height(x,z),w.deck(e,i/n)+.14):w.height(x,z)
      return new T.Vector3(x,y,z)
    }
    const bar=(offset:number,h:number,d:number,col:number,width=d,mat:T.Material=metal)=>{
      const l=pos(offset,j),t=pos(offset,j+1)
      const v=t.clone().sub(l)
      const q=new T.Quaternion().setFromEuler(new T.Euler(0,ang,Math.asin(Math.max(-1,Math.min(1,v.y/v.length()))),'YXZ'))
      batch.stamp(box,mat,(l.x+t.x)/2,(l.y+t.y)/2+h,(l.z+t.z)/2,v.length()+.04,d,width,q,col)
    }
    if(r.bridge){
      if(preobWestStubs.has(r.id)){
        // Ground-level junction apron stubs at Preobrazhensky I Khortytsia fork:
        // keep flush textured asphalt with no elevated box or protruding rails.
        bar(0,-.04,.12,0xb4b4b0,r.w+.4,pal.asphalt)
        continue
      }
      const left=bridgeShoulder(w,e,...mid,-1),right=bridgeShoulder(w,e,...mid,1)
      const lo=left.width,hi=right.width
      const totalW=r.w+lo+hi,shift=(hi-lo)*.5
      const drive=isDrive(r)
      // Concrete structural deck slab & underside beam
      bar(shift,-.42,.74,0x969188,totalW,pal.concrete)
      if(drive){
        bar(0,-.04,.11,0xb6b6b2,r.w,pal.asphalt)
        bar(0,-.96,.68,0x7d7972,Math.max(2.6,r.w*.72),pal.concrete)
        // Raised concrete sidewalks & kerbs on each side that carries a shoulder
        for(const sign of [-1,1]){
          const sw=sign<0?lo:hi
          if(sw>.45){
            bar(sign*(r.w*.5+sw*.5),.04,.22,0xc2bdb4,sw,pal.sidewalk)
            bar(sign*(r.w*.5+.11),.08,.18,0xa39e94,.22,pal.concrete)
          }
        }
        // Crisp white traffic markings
        bar(0,.016,.014,0xe0dcd0,.12,pal.paint)
        for(const sign of [-1,1])bar(sign*(r.w*.5-.18),.016,.014,0xd8d4c8,.10,pal.paint)
      }else if(r.type==='rail'){
        bar(0,-.03,.18,0x857c70,r.w+.5,pal.ballast)
      }else{
        bar(0,-.03,.12,0xc2bdb4,totalW,pal.sidewalk)
      }
      for(const sign of [-1,1]){
        if(!(sign<0?left:right).guard)continue
        const o=sign*(r.w*.5+1.59),p=pos(o,j)
        bar(o,.96,.085,0x6e7880,.085,pal.galvanized)
        bar(o,.54,.052,0x7c868e,.052,pal.galvanized)
        bar(o,.24,.052,0x7c868e,.052,pal.galvanized)
        upright(p.x,p.y+.48,p.z,.10,1.02,.10,0x626c74,pal.galvanized)
        if(near&&drive){
          // Highway W-beam curb guardrail on drivable overpasses & viaducts
          bar(sign*(r.w*.5+.22),.58,.24,0xbcc3c9,.065,pal.galvanized)
          const q=pos(sign*(r.w*.5+.22),j)
          upright(q.x,q.y+.34,q.z,.08,.68,.08,0x7d858c,pal.galvanized)
        }
      }
      // Concrete viaduct/overpass support piers wherever the deck rises well above
      // terrain and no lower road or railway passes directly underneath.
      const station=start+(j+.5)*len/n
      if(drive&&j%5===2){
        const [px,pz]=mid
        const deckY=Math.max(w.height(px,pz),w.deck(e,(j+.5)/n)+.14)
        const terrY=w.height(px,pz),clear=deckY-terrY
        const roadBelow=c.edges.some(o=>o.r!==r&&(isDrive(o.r)||isRail(o.r))&&!o.r.bridge&&
          distance(nearest(px,pz,o.a,o.b),[px,pz])<o.r.w*.5+2.4)
        if(clear>2.6&&!roadBelow&&station>6&&station<e.total-6){
          const colH=clear+.8
          const spread=r.w>7.5?r.w*.34:0
          // Pier cap beam
          upright(px,deckY-1.45,pz,1.55,.88,Math.max(2.6,r.w*.82),0xbab5ab,pal.concrete)
          if(spread>0){
            for(const sign of [-1,1]){
              const [cx,cz]=at((j+.5)*len/n,sign*spread)
              upright(cx,terrY+colH*.5-.9,cz,1.25,colH,1.25,0xc0bbb1,pal.concrete)
            }
          }else{
            upright(px,terrY+colH*.5-.9,pz,1.35,colH,1.85,0xc0bbb1,pal.concrete)
          }
        }
      }
    }
    if(r.type==='rail')for(const o of [-.76,.76])bar(o,.085,.12,0x787c80,.09,pal.galvanized)
    if(r.type==='tram'&&r.tramPower==='contact_line')bar(0,6.2,.022,0x34332e)
  }
}
