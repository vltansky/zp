import {paint} from './startupPaint.ts'
import * as T from 'three'
import type {Site} from './landmarks.ts'
import {random,type World} from './geography.ts'

// Seeded mottling in object UVs. White instance tint preserves the layers of
// yellow and bare timber under the green paint on the 2011 seat.
function finish(seat:boolean){
  const n=256,bytes=new Uint8Array(n*n*4),rnd=random(seat?407:928)
  paint(draw(bytes,n,rnd,seat))
  const map=new T.DataTexture(bytes,n,n)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:seat?.0016:.002,roughness:seat?.77:.48,metalness:seat?.04:.33})
}
export const forged=finish(false),flaking=finish(true)

// Ridged fallen leaves picked out against the bare soil. A single shared
// geometry catches light on one fold without a transparent leaf texture.
const leaf=new T.BufferGeometry()
leaf.setAttribute('position',new T.Float32BufferAttribute([
  0,0,-.5,-.5,.4,-.09,0,.8,-.12,.5,.2,.05,0,.16,.5,
],3))
leaf.setIndex([0,1,2,0,2,3,1,4,2,2,4,3])
leaf.computeVertexNormals()
const dryLeaf=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1})
dryLeaf.userData.noShadow=true
export function fall(s:Site,w:World,x:number,z:number,rx:number,rz:number,count:number){
  const rnd=random(Math.round(x*100+z))
  s.at(0,0,0)
  for(let i=0;i<count;i++){
    const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())
    const u=x+rx*r*Math.cos(a),v=z+rz*r*Math.sin(a),length=.063+rnd()*.113
    const c=[0x87613a,0x73603c,0x58492e,0xb18e52,0x80733b][i%5]
    s.put(u,w.height(u,v)+.008,v,length*.57,.018+rnd()*.02,length,c,leaf,dryLeaf,rnd()*6.28)
  }
}

function* draw(bytes:Uint8Array,n:number,rnd:()=>number,seat:boolean){
  const field=Float32Array.from({length:n*n},()=>rnd()-.5)
  function noise(x:number,y:number,scale:number){
    const u=x/scale,v=y/scale,a=Math.floor(u),b=Math.floor(v),m=n/scale
    const sample=(i:number,j:number)=>field[i%m+(j%m)*n]
    const row=(j:number)=>sample(a,j)*(1-u+a)+sample(a+1,j)*(u-a)
    return row(b)*(1-v+b)+row(b+1)*(v-b)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    if(!x&&y%32===0)yield
    const v=y+2*Math.sin(.043*x+y*.15)
    const grain=Math.sin(v*2.7)*.04+rnd()*.18
    const clouds=noise(x,y,32)*2.7+noise(x,y,8)*2.4+noise(x,y,2)*1.6
    const wear=clouds+rnd()*1.4+Math.max(0,1-Math.min(x,y,n-x,n-y)/12)
    const c=seat?(wear>3.4?0x856243:wear>2.22?0xdfb531:0x268066):0xffffff
    const l=Math.min(1,.72+grain+.088*clouds)
    bytes.set([((c>>16)*l)|0,((c>>8&255)*l)|0,((c&255)*l)|0,255],4*(x+y*n))
  }
}
