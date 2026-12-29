import type {WireSpan} from './trolley.ts'
import {centreTie} from './thinWires.ts'
import {damMastInset} from './dniproHesPlan.ts'
import {lens} from './lampGlow.ts'
import type {World,Edge} from './geography.ts'
import type {Batch} from './street.ts'

type Mount=(x:number,z:number,dx:number,dz:number,h:number,avenue:boolean,grey:boolean)=>boolean|undefined

export function drawOverhead(batch:Batch,w:World,e:Edge,lod:number,inside:(x:number,z:number)=>boolean,mount:Mount){
  if(!e.wires)return
  const {a,b,len,r}=e,dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
  // Rods under wireLimit keep a pixel of width at any distance (thinWires.ts).
  const steel=0x464441
  const hydro=w.damCrossings.get(r.id)
  const deck=wireDeck(w,e)
  // Near and distant tiles must use the same span subdivision for ownership.
  // A different step in the distance can remove a piece at an LOD boundary.
  const steps=Math.ceil(len/9)
  for(const span of e.wires){
    const height=spanHeight(deck,span)
    const get=(i:number,t:number,k:number)=>span.a[i][k]*(1-t)+span.b[i][k]*t
    for(let j=0;j<steps;j++){
      const t=j/steps,u=(j+1)/steps
      if(!inside(get(0,(t+u)/2,0),get(0,(t+u)/2,1)))continue
      const low=height(t),high=height(u)
      for(const i of [0,1])batch.rod(get(i,t,0),low,get(i,t,1),get(i,u,0),high,get(i,u,1),.021,0x37312e)
    }
    if(hydro&&lod<2){
      for(const s of hydro.masts()){
        if(s<e.start||s>=e.start+len)continue
        const [x,y,z]=hydro.pos(s,-hydro.profile.half+damMastInset,6.65)
        const t=(s-e.start)/len
        const j=Math.min(steps-1,Math.floor(t*steps)),f=t*steps-j
        const h=height(j/steps)*(1-f)+height((j+1)/steps)*f
        // Attach both catenaries to the authored mast and interpolate
        // against the same chords used by the rendered contact wires.
        const mounts=[0,1].map(i=>[get(i,t,0),get(i,t,1)] as const)
        const [[a,b],[c,d]]=mounts,px=(a+c)/2,pz=(b+d)/2
        const [fx,fz]=[(x+px)/2,(z+pz)/2]
        if(!inside(fx,fz))continue
        batch.rod(x,y,z,px,h+.48,pz,.023,steel)
        batch.rod(a,h+.16,b,c,h+.16,d,.048,steel)
        for(const [u,v] of mounts)batch.rod(u,h,v,u,h+.16,v,.026,steel)
      }
    }
    if(lod>1||r.bridge)continue
    const nx=dz*span.side,nz=-dx*span.side
    // The conductors are straight chords between samples, even above a
    // change in road grade. Attach hardware to the same interpolated height.
    const onWire=(t:number)=>{
      const j=Math.min(steps-1,Math.floor(t*steps)),f=t*steps-j
      return height(j/steps)*(1-f)+height((j+1)/steps)*f
    }
    for(const {x,z,t,tie} of span.poles){
      if(!inside(x,z))continue
      const y=onWire(t)
      // Frame 191 shows a grey finish at the restaurant junction. The
      // coloured avenue standards continue across the other carriageway.
      const grey=r.name==='проспект Металургів'&&Math.hypot(x+405.45,z+929.975)<35
      if(!mount(x,z,nx,nz,y+2.28-w.ground(x,z),r.name==='Соборний проспект',grey))continue
      if(tie){
        // Each mast owns the half up to the shared low point. Keep the
        // main silhouette at both LODs, including on opposite tile edges.
        const {mid,grips}=tie
        const [l,r]=grips.map(({i,t})=>[get(i,t,0),onWire(t),get(i,t,1)] as const)
        const cx=(l[0]+r[0])/2,cz=(l[2]+r[2])/2,cy=(l[1]+r[1])/2
        const high=cy+.74
        batch.rod(x,y+1.36,z,cx,high,cz,.025,steel)
        batch.rod(cx,high,cz,...mid,centreTie,steel)
        batch.rod(l[0],l[1]+.17,l[2],r[0],r[1]+.17,r[2],.052,steel)
        for(const [u,v,q] of [l,r]){
          batch.rod(u,v,q,u,v+.18,q,.031,steel)
          batch.rod(u,v+.17,q,cx,high,cz,.022,steel)
          if(lod===0){
            batch.block(u,v+.105,q,.104,.084,.104,0x4e4237)
            batch.block(u,v+.026,q,.119,.052,.122,0x353533)
          }
        }
        if(lod===0){
          batch.block(cx,high,cz,.165,.117,.129,0x3e3934)
          batch.block(x,y+1.36,z,.244,.089,.244,steel)
        }
      }else{
        const cx=(get(0,t,0)+get(1,t,0))/2,cz=(get(0,t,1)+get(1,t,1))/2
        batch.rod(x,y+.47,z,cx+nx*.64,y+.41,cz+nz*.64,.049,steel)
        batch.rod(x,y+1.53,z,cx,y+.41,cz,.026,steel)
        for(const i of [0,1]){
          const u=get(i,t,0),v=get(i,t,1)
          batch.rod(u,y,v,u,y+.43,v,.025,steel)
          if(lod===0){
            batch.block(u,y+.24,v,.087,.117,.087,0x574c3b)
            batch.block(u,y+.035,v,.107,.055,.095,0x45433e)
          }
        }
      }
    }
  }
}

// The 2015 city hall photograph shows a high curved road arm above
// two shorter lights. Keep the lower hanger independent of the mast top.
export function avenueLight(batch:Batch,pole:import('three').BufferGeometry,x:number,y:number,z:number,dx:number,dz:number,h:number,hasSleeve:boolean){
  const top=y+h,steel=0x595d5c,heading=-Math.atan2(dz,dx)
  batch.block(x,y+h/2,z,.197,h,.197,0xa8a69c,0,pole)
  if(!hasSleeve){
    batch.block(x,y+.52,z,.3,1.08,.3,0xe1ae18,0,pole)
    batch.block(x,y+1.46,z,.262,.81,.262,0x235a99,0,pole)
  }
  batch.block(x,top-.14,z,.249,.134,.249,steel,0,pole)
  for(const reach of [2.49,1.63,-1.63]){
    const upper=reach>2,u=x+dx*reach,v=z+dz*reach
    const level=top+(upper?.58:-.17)
    if(upper){
      const a=x+dx*.71,b=z+dz*.71
      batch.rod(x,top-1.24,z,a,top+.17,b,.081,steel)
      batch.rod(a,top+.17,b,u,level,v,.074,steel)
    }else batch.rod(x,top-.32,z,u,level,v,.073,steel)
    batch.block(u,level,v,.71,.144,.32,0x535758,heading)
    batch.block(u,level-.083,v,.58,.08,.26,0xfff0d5,heading)
    lens(batch,u,level-.147,v,upper?3.15:2.15)
  }
}

function wireDeck(w:World,e:Edge){
  const {a,b,len,r}=e,dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
  const hydro=w.damCrossings.get(r.id)
  return (t:number)=>{
    if(hydro)return hydro.top(e.start+t*len)
    const y=w.height(a[0]+dx*len*t,a[1]+dz*len*t)
    return r.bridge?Math.max(y,w.deck(e,t)+.14):y
  }
}

function spanHeight(deck:(t:number)=>number,span:WireSpan){
  // Blend height corrections into the last approach span only. The
  // custom deck has surveyed end heights independent of the DEM.
  const left=span.baseA===undefined?0:span.baseA-deck(0),right=span.baseB===undefined?0:span.baseB-deck(1)
  return (t:number)=>6.12+deck(t)+left*(1-t)+right*t
}

export function wireHeight(w:World,e:Edge,span:WireSpan){
  return spanHeight(wireDeck(w,e),span)
}
