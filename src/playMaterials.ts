import {LinearFilter,LinearMipmapLinearFilter,Color,DataTexture,MeshStandardMaterial,PlaneGeometry,RepeatWrapping} from 'three'
import {random} from './geography.ts'

// Keep the paint in local UVs. Anchoring it to the camera or time
// would move the chipped edges when a page changes detail level.
function enamel(){
  const rnd=random(1966),n=128,data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4
    const scuff=Math.sin(x*.18+y*.32)+.73*Math.cos(y*.41-x*.2)+.46*Math.sin(.92*x+.39*y)
    const chip=scuff+rnd()>(Math.min(x,n-x,y,n-y)<8?1.78:2.89)
    const tone=186+Math.floor(55*rnd()+6*scuff)
    data.set(chip?[101,74,59,255]:[tone,tone,tone,255],i)
  }
  const map=new DataTexture(data,n,n)
  map.wrapT=map.wrapS=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return new MeshStandardMaterial({map,metalness:.14,roughness:.68})
}
export const painted=enamel()
export const sandMaterial=new MeshStandardMaterial({roughness:1,vertexColors:true})

function looseSand(){
  const mesh=new PlaneGeometry(1,1,34,34).rotateX(-Math.PI/2)
  const v=mesh.attributes.position,colors=v.clone(),rnd=random(913)
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),z=v.getZ(i)
    const mound=(x:number,z:number,r:number)=>Math.exp(-(x*x+z*z)/(r*r))
    const h=.113*mound(x-.19,z-.19,.169)+.059*mound(x+.23,z+.17,.15)-.039*mound(x+.11,z-.13,.073)
    const grain=.69+rnd()*.35
    v.setY(i,h+.018*rnd())
    const tint=new Color(0xceb485).multiplyScalar(grain*(1+h))
    colors.setXYZ(i,tint.r,tint.g,tint.b)
  }
  mesh.setAttribute('color',colors)
  mesh.computeVertexNormals()
  mesh.name='play-sand'
  return mesh
}
export const sand=looseSand()
