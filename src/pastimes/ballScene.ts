import * as T from 'three'
import type {Ball} from './ball.ts'
import {radius} from './ball.ts'
import {winter} from '../season.ts'

// The skins are drawn once from the direction of each texel, so there is no
// seam and no picture to download.
function skin(kind:'foot'|'basket'){
  const w=256,h=128,data=new Uint8Array(w*h*4),corners:T.Vector3[]=[],faces:T.Vector3[]=[]
  const g=(1+Math.sqrt(5))/2,k=1/g
  for(const a of [-1,1])for(const b of [-1,1]){
    corners.push(new T.Vector3(0,a,b*g),new T.Vector3(a,b*g,0),new T.Vector3(b*g,0,a))
    faces.push(new T.Vector3(0,a*k,b*g),new T.Vector3(a*k,b*g,0),new T.Vector3(b*g,0,a*k))
    for(const c of [-1,1])faces.push(new T.Vector3(a,b,c))
  }
  for(const v of [...corners,...faces])v.normalize()
  const d=new T.Vector3()
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=(i+.5)/w*Math.PI*2,b=(j+.5)/h*Math.PI
    d.set(-Math.cos(a)*Math.sin(b),-Math.cos(b),Math.sin(a)*Math.sin(b))
    let color:number[]
    if(kind==='foot'){
      // Twelve black patches, twenty white ones, a seam where two are as near.
      let first=-1,second=-1,black=false
      for(const c of corners){const t=d.dot(c)-.012;if(t>first){second=first;first=t;black=true}else second=Math.max(second,t)}
      for(const c of faces){const t=d.dot(c)-.04;if(t>first){second=first;first=t;black=false}else second=Math.max(second,t)}
      // On snow the game is played with an orange ball.
      color=black?[34,35,37]:first-second<.012?[120,120,116]:winter?[226,96,28]:[222,221,213]
    }else{
      const seam=Math.min(Math.abs(d.x),Math.abs(d.y),Math.abs(Math.hypot(d.z,d.y*.35)-.62))
      color=seam<.022?[38,29,25]:[186,92,43]
      // Pebbled leather.
      if(seam>=.022&&(i*7+j*13)%5<2)color=[174,83,38]
    }
    data.set([...color,255],(j*w+i)*4)
  }
  const map=new T.DataTexture(data,w,h)
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
  return new T.MeshStandardMaterial({map,roughness:kind==='foot'?.5:.78})
}
export function ballScene(){
  const group=new T.Group(),shape=new T.SphereGeometry(1,28,18),skins:Partial<Record<'foot'|'basket',T.Material>>={}
  const shown=new Map<Ball,{mesh:T.Mesh;x:number;z:number;turn:number}>(),axis=new T.Vector3(),q=new T.Quaternion()
  group.name='balls'
  return {
    group,
    frame(balls:Iterable<Ball>,eye:{x:number;z:number}){
      const now=new Set(balls)
      for(const [ball,s] of shown)if(!now.has(ball)){group.remove(s.mesh);shown.delete(ball)}
      for(const ball of now){
        let s=shown.get(ball)
        if(!s){
          const {kind}=ball.court,mesh=new T.Mesh(shape,skins[kind]??=skin(kind))
          mesh.scale.setScalar(radius[kind]);mesh.castShadow=mesh.receiveShadow=true
          shown.set(ball,s={mesh,x:ball.x,z:ball.z,turn:ball.turn})
          group.add(mesh)
        }
        const {mesh}=s,dx=ball.x-s.x,dz=ball.z-s.z,d=Math.hypot(dx,dz)
        mesh.visible=Math.hypot(ball.x-eye.x,ball.z-eye.z)<90
        mesh.position.set(ball.x,ball.y,ball.z)
        if(d>1e-4)mesh.quaternion.premultiply(q.setFromAxisAngle(axis.set(dz/d,0,-dx/d),Math.min(2.6,ball.turn-s.turn)))
        s.x=ball.x;s.z=ball.z;s.turn=ball.turn
      }
    }
  }
}
