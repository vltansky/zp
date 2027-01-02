import {Face, type Batches, type Vertex} from '../masonry.ts'
import type {Place} from './place.ts'

// The small roof lantern is reported by the player. Its size and position
// are estimates because the street views do not show the roof surface.
function roofLantern(b:Batches,y:number,lod:number){
  const x=-1370,z=-793,r=2.75,h=1.65,frame=0x777c79
  const corners:Array<[number,number]>=[[x-r,z-r],[x-r,z+r],[x+r,z+r],[x+r,z-r]]
  for(const [i,a] of corners.entries()){
    const f=new Face(a,corners[(i+1)%4],b),w=f.length
    f.box(w/2,y-.22,w+.3,.22,.16,.32,frame,true)
    const at=(s:number,t:number,d=0):Vertex=>[s,y+h*t,d-r*t]
    const n=b.plain.positions.length/3
    for(const v of [at(0,0),at(w,0),at(w/2,1)])f.vertex(b.plain,v,[0x78969b,0x8ca6a9,0x667f88,0x829ca2][i],0,0)
    b.plain.indices.push(n,n+1,n+2)
    f.box(w/2,y-.12,w+.06,.14,.02,.04,frame)
    if(lod===2)continue
    for(const s of [0,w/2,w]){
      const t=s===w/2?1:0
      f.poly(at(s-.035,0,.04),at(s+.035,0,.04),at(w/2+.035,1,.04),at(w/2-.035,1,.04),frame)
    }
    const t=.48,l=w*t/2
    f.poly(at(l,t,.04),at(w-l,t,.04),at(w-l-.02,t+.02,.04),at(l+.02,t+.02,.04),frame)
  }
}
type XY=[number,number]
type Section={a:XY;c:XY;kind:'wall'|'return'|'back';edge:number}
const brick=0xe0ddd2,trim=0xb4b0a4,base=0x88857e

function along(f:Face,s:number,d:number):XY{
  return [f.x+s*f.u-d*f.v,f.z+s*f.v+d*f.u]
}

// Recess the open balcony bays into the wall. Their backs and returns
// continue to the roof, giving the tower its stepped silhouette.
function sections(ring:XY[],original:XY[],b:Batches){
  const result:Section[]=[]
  for(const [i,a] of ring.entries()){
    const c=ring[(i+1)%ring.length],ia=original.indexOf(a),ic=original.indexOf(c)
    const edge=(ia+1)%original.length===ic?ia:ic
    const f=new Face(a,c,b),w=f.length
    if(![1,3,7].includes(edge)||w<16){
      result.push({a,c,kind:'wall',edge})
      continue
    }
    const mid=w*.5,l=mid-2.05,r=mid+2.05,d=1.7
    const pts=[a,along(f,l,0),along(f,l,-d),along(f,r,-d),along(f,r,0),c]
    for(let k=0;k<5;k++)result.push({a:pts[k],c:pts[k+1],kind:k===2?'back':k===1||k===3?'return':'wall',edge})
  }
  return result
}

function balconyFront(f:Face,x:number,y:number,width:number,depth:number,seed:number,closed:boolean,lod:number){
  const pts:XY[]=[]
  for(let k=0;k<=8;k++){
    const t=k*Math.PI/8
    pts.push(along(f,x-width/2+width*k/8,depth*Math.sin(t)))
  }
  for(let k=0;k<8;k++){
    const e=new Face(pts[k],pts[k+1],f.batches),w=e.length
    e.panel(w/2,y,w+.014,.86,0,brick,f.batches.brick,3.64)
    e.box(w/2,y-.13,w+.02,.14,.02,.07,trim)
    if(closed){
      e.panel(w/2,y+.86,w+.01,1.53,0,0xaaa79e)
      e.pane(w/2,y+.91,w-.025,1.43,.018,seed%12)
    }
  }
  if(lod<2)f.box(x,y-.13,width,.14,depth,depth+1.75,trim)
}

// The player counts 16 floors. OSM currently records 18.
// The roof lantern size and the concealed sides are estimates.
export const place:Place={name:'lobanovskoho30',buildings:[[425134368,{
  shell({b,ring,building,y,bottom,cap,lod}){
    const floors=16,rise=3,top=y+floors*rise+.66
    const parts=sections(ring,building.p,b)
    cap(b,parts.map(p=>p.a),top,0x77736b)
    roofLantern(b,top+.02,lod)
    for(const {a,c,kind,edge} of parts){
      const f=new Face(a,c,b),w=f.length
      const tone=kind==='back'?0xb4b0a4:brick
      f.panel(w/2,bottom,w,top-bottom,0,tone,b.brick,3.64)
      f.panel(w/2,bottom,w,y+.48-bottom,.015,base,b.basement)
      f.box(w/2,top-.22,w,.22,.12,.23,trim)
      if(kind==='return'||w<2.5)continue
      if(kind==='back'){
        for(let floor=0;floor<floors;floor++){
          const h=y+.48+floor*rise
          f.panel(w/2,h+.12,2.65,2.53,.024,0x858078)
          f.pane(w/2,h+.21,2.45,2.36,.04,(edge+floor*7)%12)
        }
        continue
      }
      const bays=Math.max(1,Math.floor(w/3.25)),pitch=w/bays
      const rounded=[0,2,6].includes(edge)&&w>=5&&w<=14
      for(let floor=0;floor<floors;floor++){
        const h=y+.48+floor*rise
        for(let j=0;j<bays;j++){
          const x=(j+.5)*pitch,seed=edge*97+j*19+floor*7
          if(rounded&&j===Math.floor(bays/2)&&floor>=2){
            const width=Math.min(3.35,pitch-.18)
            f.pane(x,h+.24,width-.18,2.28,.041,seed%12)
            balconyFront(f,x,h+.03,width,.94,seed,floor%7!==3,lod)
          }else{
            const ww=Math.min(1.48,pitch*.56)
            f.panel(x,h+.72,ww+.16,1.67,.022,0xa7a49a)
            f.roomWindow(x,h+.79,ww,1.51,.038,seed%12)
            if(lod===0)f.box(x,h+.71,ww+.2,.06,.12,.14,trim)
          }
        }
      }
    }
    // The balcony fronts sit in the recessed bays, clear of the side walls.
    for(const [i,a] of ring.entries()){
      const c=ring[(i+1)%ring.length],ia=building.p.indexOf(a),ic=building.p.indexOf(c)
      const edge=(ia+1)%building.p.length===ic?ia:ic
      const f=new Face(a,c,b)
      if(![1,3,7].includes(edge)||f.length<16)continue
      for(let floor=1;floor<floors;floor++)
        balconyFront(f,f.length/2,y+.48+floor*rise,3.95,.25,edge+floor,false,lod)
    }
    return true
  }
}]]}