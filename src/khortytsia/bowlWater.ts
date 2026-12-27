import * as T from 'three'
import {winter} from '../season.ts'
import {random} from '../geography.ts'
import type {Boulder} from '../talus.ts'

// The pool is trapped above the river. Its patchy summer surface follows
// the archival view. Winter ice is an estimate, fixed for the session.
export function bowlWater(rock:Boulder){
  const size=128,pixels=new Uint8Array(size*size*4)
  const rng=random(514)
  // Clumps of different sizes break up the duckweed, with a larger clear
  // patch toward the centre. Bake once so the speckles do not crawl.
  const cover=new Float32Array(size*size)
  for(let n=0;n<128;n++){
    const angle=rng()*Math.PI*2,d=(.1+.37*rng())*size
    const x=size/2+d*Math.cos(angle),y=size/2+d*Math.sin(angle)
    const r=1.5+10*rng()**2
    for(let a=Math.max(0,Math.floor(x-r));a<Math.min(size,x+r);a++){
      for(let b=Math.max(0,Math.floor(y-r));b<Math.min(size,y+r);b++){
        const weight=1-((a-x)**2+(b-y)**2)/(r*r)
        cover[b*size+a]+=Math.max(0,weight)
      }
    }
  }
  const dark=new T.Color(winter?0x556772:0x34473d)
  const light=new T.Color(winter?0x99acb4:0x8ba557)
  const color=new T.Color()
  for(let i=0;i<size*size;i++){
    const u=(i%size)/size-.5,v=Math.floor(i/size)/size-.5
    const edge=Math.hypot(u,v)
    const amount=cover[i]+.62*rng()-.78
    color.copy(dark).lerp(light,T.MathUtils.smoothstep(amount,-.11,.14))
    color.multiplyScalar((.76+.28*rng())*(1-.69*T.MathUtils.smoothstep(edge,.32,.5)))
    pixels.set([255*color.r,255*color.g,255*color.b,255],4*i)
  }
  const map=new T.DataTexture(pixels,size,size)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  const water=new T.Mesh(new T.CircleGeometry(.96,24),new T.MeshStandardMaterial({map,roughness:winter?.68:.43}))
  water.position.set(rock.x,rock.y+rock.height-.28,rock.z)
  water.rotation.x=-Math.PI/2
  return water
}
