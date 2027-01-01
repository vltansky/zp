import {railSupport,retainingWidth} from './railCollision.ts'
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
  const {a,b,r,start}=e
  const stairs=w.deckProfiles.get(r)?.stairs,inset=stairs?.inset
  const len=inset?e.len-inset[0]-inset[1]:e.len
  const dx=(b[0]-a[0])/e.len,dz=(b[1]-a[1])/e.len,ang=-Math.atan2(dz,dx)
  const at=(d:number,offset:number):Point=>[a[0]+dx*(d+(inset?.[0]??0))-dz*offset,a[1]+dz*(d+(inset?.[0]??0))+dx*offset]
  const pal=bridgePalette()
  const yawQ=new T.Quaternion().setFromAxisAngle(up,ang)
  const upright=(x:number,y:number,z:number,sx:number,sy:number,sz:number,col:number,mat:T.Material)=>
    batch.stamp(box,mat,x,y,z,sx,sy,sz,yawQ,col)
  const n=Math.ceil(len/6),segLen=len/n
  const landing=stairs&&(stairs.end?start+len===e.total:start===0)
  if(stairs&&landing)for(const end of inset?[0,1]:[stairs.end]){
    if(!inside(...at(end?len:0,0)))continue
    const top=w.deck(e,end)+.17
    const [x,z]=at(end?len+.9:-.9,0)
    upright(x,top-.42,z,1.82,.84,r.w+3.5,0x969188,pal.concrete)
    upright(x,w.height(x,z)+(top-w.height(x,z))*.5,z,.86,top-w.height(x,z),1.15,0x969188,pal.concrete)
    const back=end?len+1.71:-1.71,half=r.w/2+1.59
    const [bx,bz]=at(back,0)
    if(stairs.inline){
      // Keep the stair mouth open across the back of the landing.
      for(const side of [-half,half]){
        const [px,pz]=at((back+(end?len:0))*.5,side)
        for(const h of [.24,.54,.96])upright(px,top+h,pz,1.75,.075,.075,0x6e7880,pal.galvanized)
      }
    }else for(const h of [.24,.54,.96])upright(bx,top+h,bz,.075,.075,2*half,0x6e7880,pal.galvanized)
    for(const side of stairs.inline?[-half,half]:[-half,0,half]){
      const [px,pz]=at(back,side)
      upright(px,top+.48,pz,.1,1.02,.1,0x626c74,pal.galvanized)
    }
    for(const flight of inset?[stairs.flights[end]]:stairs.flights){
      const {turn}=flight
      if(turn){
        const {toe,u,v,width,base}=flight,{depth,offset}=turn
        const q=new T.Quaternion().setFromAxisAngle(up,-Math.atan2(v,u))
        const point=(s:number,t:number):Point=>[toe[0]-s*u+t*v,toe[1]-s*v-t*u]
        const [mx,mz]=point(depth/2,offset/2)
        batch.stamp(box,pal.concrete,mx,base-.21,mz,depth,.42,width+offset,q,0xb5afa4)
        const ground=w.height(mx,mz)
        batch.stamp(box,pal.concrete,mx,(base+ground)/2,mz,.65,base-ground,1.5,q,0x969188)
        const lo=-width/2+.05,hi=offset-lo
        for(const t of [lo,hi]){
          const [x,z]=point(depth,t),[a,b]=point(0,t)
          batch.stamp(box,pal.galvanized,x,base+.5,z,.07,1.06,.07,q,0x626c74)
          for(const h of [.55,1.04])batch.rod(a,base+h,b,x,base+h,z,.07,0x6e7880)
        }
        const [x,z]=point(depth,lo),[a,b]=point(depth,hi)
        for(const h of [.55,1.04])batch.rod(a,base+h,b,x,base+h,z,.07,0x6e7880)
      }
      for(const f of turn?[flight,turn.lower]:[flight]){
        const {toe,u,v,run,width,base,rise,count}=f
        const q=new T.Quaternion().setFromAxisAngle(up,-Math.atan2(v,u))
        const tread=run/count,riser=rise/count
        for(let i=0;i<count;i++){
          const s=(i+.5)*tread,y=base+(i+1)*riser
          batch.stamp(box,pal.concrete,toe[0]+s*u,y-.2,toe[1]+s*v,tread+.02,.4,width,q,0xb5afa4)
          if(i%6===0||i===count-1)for(const side of [-1,1]){
            const t=side*(width/2-.05)
            batch.stamp(box,pal.galvanized,toe[0]+s*u-t*v,y+.47,toe[1]+s*v+t*u,.07,1,.07,q,0x626c74)
          }
        }
        for(const side of [-1,1]){
          const t=side*(width/2-.05),x=toe[0]-t*v,z=toe[1]+t*u
          // Link both stair handrails to the landing despite the skew
          // between the mapped stair axis and the deck.
          const outer=(-v*dx+u*dz)*side*(end?1:-1)>0
          const join=outer?back:end?len-1.8:1.8
          const [jx,jz]=stairs.inline?at(back,side*half*(end?-1:1)):at(join,Math.sign(u*dz-v*dx)*half)
          for(const h of [.55,1.04]){
            batch.rod(x,base+h,z,x+u*run,base+rise+h,z+v*run,.07,0x6e7880)
            if(f!==flight)continue
            batch.rod(x+u*run,top+h,z+v*run,jx,top+h-.06,jz,.07,0x6e7880)
          }
        }
      }
    }
  }
  const railOver=r.bridge&&r.type==='rail'
  const roadAt=(pt:Point,margin:number)=>c.edges.some(o=>o.r!==r&&!o.r.bridge&&(isDrive(o.r)||o.r.type==='track'||o.r.type==='footway'||o.r.type==='path'||isRail(o.r))&&
    distance(nearest(pt[0],pt[1],o.a,o.b),pt)<o.r.w*.5+margin)
  for(let j=0;j<n;j++){
    const mid=at((j+.5)*segLen,0)
    if(!inside(...mid))continue
    const pos=(side:number,i:number)=>{
      const [x,z]=at(i*segLen,side)
      const y=r.type==='rail'?w.railHeight(e,i/n):r.bridge?Math.max(w.height(x,z),w.deck(e,i/n)+.14):w.height(x,z)
      return new T.Vector3(x,y,z)
    }
    const bar=(offset:number,h:number,d:number,col:number,width=d,mat:T.Material=metal)=>{
      // Leave an opening for the mapped flights at the end landing.
      const trim=landing&&!stairs.inline&&h>0?Math.min(.8,1.8/segLen):0
      const l=pos(offset,j+(stairs?.end===0&&j===0?trim:0)),t=pos(offset,j+1-(stairs?.end===1&&j===n-1?trim:0))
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
      const leftApron=left.apron??0,rightApron=right.apron??0
      const lo=railOver?.35:left.width+leftApron,hi=railOver?.35:right.width+rightApron
      const totalW=r.w+lo+hi,shift=(hi-lo)*.5
      const drive=isDrive(r)
      // Concrete structural deck slab & underside beam
      bar(shift,-.42,.74,0x969188,totalW,pal.concrete)
      if(drive){
        bar((rightApron-leftApron)*.5,-.04,.11,0xb6b6b2,r.w+leftApron+rightApron,pal.asphalt)
        bar(0,-.96,.68,0x7d7972,Math.max(2.6,r.w*.72),pal.concrete)
        // Raised concrete sidewalks & kerbs on each side that carries a shoulder
        for(const sign of [-1,1]){
          const sw=sign<0?left.width:right.width
          if(sw>.45){
            bar(sign*(r.w*.5+sw*.5),.04,.22,0xc2bdb4,sw,pal.sidewalk)
            bar(sign*(r.w*.5+.11),.08,.18,0xa39e94,.22,pal.concrete)
          }
        }
        // Crisp white traffic markings
        bar(0,.016,.014,0xe0dcd0,.12,pal.paint)
        for(const sign of [-1,1]){
          if(!(sign<0?left:right).apron)bar(sign*(r.w*.5-.18),.016,.014,0xd8d4c8,.10,pal.paint)
        }
      }else if(railOver){
        bar(0,-.03,.18,0x857c70,r.w+.5,pal.ballast)
        // Steel plate side girders along the railway span instead of wide pedestrian railings.
        for(const sign of [-1,1]){
          const gx=sign*(r.w*.5+.34)
          bar(gx,.18,1.02,0x555d65,.22,pal.galvanized)
          bar(gx,.72,.10,0x6d757d,.30,pal.galvanized)
        }
      }else{
        bar(0,-.03,.12,0xc2bdb4,totalW,pal.sidewalk)
      }
      if(!railOver)for(const sign of [-1,1]){
        if(!(sign<0?left:right).guard)continue
        const o=sign*(r.w*.5+1.59),p=pos(o,j+(landing&&!stairs.inline&&stairs.end===0&&j===0?Math.min(.8,1.8/segLen):0))
        bar(o,.96,.085,0x6e7880,.085,pal.galvanized)
        bar(o,.54,.052,0x7c868e,.052,pal.galvanized)
        bar(o,.24,.052,0x7c868e,.052,pal.galvanized)
        upright(p.x,p.y+.48,p.z,.10,1.02,.10,0x626c74,pal.galvanized)
        if(stairs?.inline&&j===n-1){
          const q=pos(o,n)
          upright(q.x,q.y+.48,q.z,.10,1.02,.10,0x626c74,pal.galvanized)
        }
        if(near&&drive){
          // Highway W-beam curb guardrail on drivable overpasses & viaducts
          bar(sign*(r.w*.5+.22),.58,.24,0xbcc3c9,.065,pal.galvanized)
          const q=pos(sign*(r.w*.5+.22),j)
          upright(q.x,q.y+.34,q.z,.08,.68,.08,0x7d858c,pal.galvanized)
        }
      }
      // Concrete viaduct/overpass support piers wherever the deck rises well above
      // terrain and no lower road or railway passes directly underneath.
      const station=start+(j+.5)*segLen
      if(railOver){
        const [px,pz]=mid
        const deckY=w.railHeight(e,(j+.5)/n)
        const terrY=w.height(px,pz),clear=deckY-terrY
        const support=railSupport(c,e,j,mid,clear)
        if(support){
          const colH=clear+.9
          if(support==='end'){
            // Solid concrete abutment wall + angled haunch wing anchoring the span.
            upright(px,terrY+colH*.5-.9,pz,segLen+.22,colH,r.w+1.1,0xb4aea4,pal.concrete)
            upright(px,deckY-.78,pz,segLen+.42,.46,r.w+1.35,0xc4beb4,pal.concrete)
            const inward=station<6.5?1:-1
            const [hx,hz]=at((j+.5)*segLen+inward*(segLen*.5+.55),0)
            upright(hx,deckY-1.14,hz,1.2,.68,r.w+.88,0xb0aaa0,pal.concrete)
          }else{
            // Intermediate concrete pier + haunched cap beam between carriageways.
            upright(px,deckY-1.12,pz,2.1,.72,r.w+1.0,0xc0bab0,pal.concrete)
            upright(px,deckY-1.64,pz,1.5,.46,r.w+.72,0xb4aea4,pal.concrete)
            upright(px,terrY+colH*.5-.9,pz,1.25,colH,r.w+.45,0xb0aaa0,pal.concrete)
          }
        }
      }else if(stairs&&(j%4===0||stairs.inline&&j===n-2)&&!roadAt(mid,1.6)){
        const y=w.height(...mid),h=w.deck(e,(j+.5)/n)-y
        if(h>1)upright(mid[0],y+h/2-.35,mid[1],.82,h,1.35,0xb4aea4,pal.concrete)
      }else if(drive&&j%5===2){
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
              const [cx,cz]=at((j+.5)*segLen,sign*spread)
              upright(cx,terrY+colH*.5-.9,cz,1.25,colH,1.25,0xc0bbb1,pal.concrete)
            }
          }else{
            upright(px,terrY+colH*.5-.9,pz,1.35,colH,1.85,0xc0bbb1,pal.concrete)
          }
        }
      }
    }else if(r.type==='rail'){
      const lift=w.railHeight(e,(j+.5)/n)-w.height(...mid)
      if(lift>.25){
        // Stepped ballast & concrete retaining embankment under raised approaches.
        bar(0,-.04,.18,0x8c8376,r.w+.5,pal.ballast)
        bar(0,-lift*.3-.14,lift*.6+.25,0xb8b2a7,r.w+1.1+Math.min(1.6,lift*.26),pal.concrete)
        if(lift>1.2)bar(0,-lift*.72-.18,lift*.6+.5,0xa7a296,retainingWidth(r.w,lift),pal.concrete)
      }
    }
    if(r.type==='rail')for(const o of [-.76,.76])bar(o,.085,.12,0x787c80,.09,pal.galvanized)
    if(r.type==='tram'&&r.tramPower==='contact_line')bar(0,6.2,.022,0x34332e)
  }
}
