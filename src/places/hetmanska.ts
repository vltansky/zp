import {Face} from '../masonry.ts'
import {insetRing} from '../shevchenkoPlan.ts'
import type {Place} from './place.ts'

// The bent street frontage and short courtyard return share a continuous
// ridge. The acute eastern corner needs a shorter overhang than hipRoof.
export const place:Place={name:'hetmanska',buildings:[[164433950,{
  facade:({b,building,ring,top,y,lod,cap})=>{
    if(building.roof||ring.length!==10)return false
    const eaves=insetRing(ring,-.34),ridge=insetRing(ring,5.4)
    if(!eaves||!ridge)return false
    const peak=top+2.55,slate=0x807c75,mesh=b.plain
    for(const [i,[x,z]] of eaves.entries()){
      const j=(i+1)%ring.length,start=mesh.positions.length/3
      const [u,v]=eaves[j],[a,c]=ridge[j],[d,e]=ridge[i]
      mesh.vertex(x,top-.06,z,slate,0,0)
      mesh.vertex(u,top-.06,v,slate,0,0)
      mesh.vertex(a,peak,c,slate,0,0)
      mesh.vertex(d,peak,e,slate,0,0)
      mesh.indices.push(start,start+1,start+2,start,start+2,start+3)
    }
    cap(b,ridge,peak,slate)
    // The Peremohy panorama shows a red plinth around the corner and
    // shop windows under the enclosed balcony. Keep the courtyard untouched.
    for(const i of [4,5,6,7]){
      const f=new Face(ring[i],ring[i+1],b),mid=f.length/2
      f.box(mid,y-.55,f.length,.98,.14,.16,0x963f38)
      if(i===4)continue
      f.box(mid,y+.42,f.length,2.97,.15,.17,0xc8b899)
      const bays=i===5?4:3,step=f.length/bays
      for(let j=0;j<bays;j++){
        const x=(j+.5)*step,door=i!==5&&j===1
        const sill=door?.04:.54,w=door?1.52:step-.52
        f.panel(x,y+sill,w,2.67-sill,.17,0xe2dace)
        f.panel(x,y+sill+.09,w-.18,2.49-sill,.19,0x364953)
        if(lod<2){
          f.panel(x,y+sill+.09,.07,2.49-sill,.21,0xd5d0bf)
          f.panel(x,y+2.09,w-.16,.07,.21,0xd5d0bf)
          if(door)f.panel(x+.13,y+.95,.05,.4,.22,0xe5d9aa)
        }
      }
      const band=[0x44637b,0x844139,0x356568][i-5]
      f.box(mid,y+2.72,f.length-.42,.59,.24,.12,band)
      if(i!==6)continue
      f.box(mid,y+3.36,6.85,.16,1.12,1.15,0xbab0a0)
      f.box(mid,y+3.52,6.58,2.88,1,1.03,0xd4cfc1)
      f.panel(mid,y+4.47,6.34,1.78,1.02,0x43545a)
      if(lod<2)for(let k=-3;k<=3;k++)f.panel(mid+k*.79,y+4.47,.06,1.78,1.04,0xe0daca)
      f.box(mid,y+6.4,6.8,.16,1.12,1.15,0x645d55)
    }
    return false // retain upper windows and courtyard entrances
  },
}]]}
