import * as T from 'three'
import type {Cell,World} from '../../geography.ts'
import type {Seat} from '../../types.ts'
import type {Batch,Blocker} from '../../streetBatch.ts'
import {shrubs} from '../../barriers.ts'
import {graniteGrain} from '../../graniteGrain.ts'
import {squareSpruce} from '../../squareSpruce.ts'
import {winter} from '../../season.ts'
import {spruces,stone,tree,treeHeight} from './biriukPlan.ts'

const yaw=-1.21,s=Math.sin(yaw),c=Math.cos(yaw)
const face=new T.PlaneGeometry(),bush=new T.IcosahedronGeometry(.5,1),up=new T.Vector3(0,1,0)
const tilt=(a:number)=>new T.Quaternion().setFromAxisAngle(up,a)
let granite:ReturnType<typeof chippedBlock>|undefined
function chippedBlock(){
  const geo=new T.BoxGeometry(.93,1.26,.64,6,8,4).toNonIndexed()
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const cut=Math.sin(x*57+y*33+z*61)
    p.setXYZ(i,x*(.94+.08*cut)+Math.max(0,y-.18)*Math.max(0,x)*.79,
      y+.042*cut+.061*x,z*(.91+.08*cut))
  }
  geo.computeVertexNormals()
  const map=new T.DataTexture(graniteGrain(128),128,128)
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
  return {geo,material:new T.MeshLambertMaterial({map})}
}
let lettering:T.MeshLambertMaterial|undefined
function inscription(){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=512
  const g=canvas.getContext('2d')!
  g.fillStyle='#161c20';g.fillRect(0,0,512,512)
  g.fillStyle='#eee7d8';g.textAlign='center'
  for(const [i,line] of ['Сквер імені','Олександра','Бірюка'].entries()){
    g.font='italic '+(i===2?91:72)+'px Georgia, serif'
    g.fillText(line,256,152+i*126,475)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshLambertMaterial({map})
}

type Bench=(x:number,z:number,a:number,seat:Seat)=>void
export function biriukSquare(b:Batch,w:World,cell:Cell,lod:number,blocks:Blocker[],owns:(x:number,z:number)=>boolean,bench:Bench){
  if(cell.i!==32||cell.j< -35||cell.j> -34)return
  for(const [x,z,h] of spruces)if(owns(x,z)){
    squareSpruce(b,w,x,z,h,lod)
    blocks.push([x,z,.12])
  }
  // The winter district renderer supplies the entire decorated tree and collider.
  if(!winter&&owns(...tree)){
    squareSpruce(b,w,...tree,treeHeight,lod)
    blocks.push([...tree,.16])
  }
  if(!owns(...stone))return
  const [x,z]=stone,y=w.height(x,z)
  // The dark plaque faces the tram. The right shoulder flares out.
  blocks.push([x,z,.53])
  if(lod===2){b.block(x,y+.55,z,.93,1.26,.64,0x898987,yaw);return}
  granite??=chippedBlock()
  b.stamp(granite.geo,granite.material,x,y+.55,z,1,1,1,tilt(yaw),0xb6b7b9)
  b.block(x+s*.325,y+.71,z+c*.325,.61,.61,.13,0x232528,yaw)
  lettering??=inscription()
  b.stamp(face,lettering,x+.393*s,y+.71,z+.393*c,.59,.59,1,tilt(yaw),0xffffff)
  b.shadow(x,y,z,1.7)
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18,u=x+2.65*Math.cos(a),v=z+2.65*Math.sin(a)
    b.block(u,w.height(u,v),v,.46,.13,.1,0xafa99f,Math.PI/2-a)
  }
  for(const a of [yaw+Math.PI,yaw-1.03,yaw+1.03])for(let j=-2;j<=2;j++){
    const u=x+1.81*Math.sin(a)+j*.23*Math.cos(a),v=z+1.81*Math.cos(a)-j*.23*Math.sin(a)
    b.stamp(bush,shrubs,u,w.height(u,v)+.18,v,.56,.61-.1*Math.abs(j),.82,tilt(a-j*.32),j%2?0x9cb398:0x94a78c)
  }
  for(const side of [-1,1]){
    const u=x+side*7*c,v=z-side*7*s
    bench(u,v,yaw-side*Math.PI/2,{backrest:true,armrest:true,bin:true})
  }
}
