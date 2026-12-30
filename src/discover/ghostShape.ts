import {CapsuleGeometry,MeshBasicMaterial,SphereGeometry,type BufferGeometry,type Mesh} from 'three'
import {Kit,type Vec} from '../games/kit.ts'
import {ghost} from '../games/raceRun.ts'

// The car is the one of the city races. The walker is its plain counterpart.
export function shape(drive:boolean):Mesh<BufferGeometry,MeshBasicMaterial>{
  const pale=0x9df5cc
  if(drive)return ghost(pale) as Mesh<BufferGeometry,MeshBasicMaterial>
  const kit=new Kit(),limb=(r:number,len:number,at:Vec,turn?:Vec)=>kit.shape(new CapsuleGeometry(r,len,4,12),at,pale,[1,1,1],turn)
  // Mid-stride, leaning a little into the run.
  kit.shape(new SphereGeometry(.125,16,12),[0,1.68,-.07],pale)
  kit.shape(new CapsuleGeometry(.17,.34,5,14),[0,1.2,0],pale,[1.15,1,.72],[-.12,0,0])
  for(const side of [-1,1]){
    limb(.075,.66,[side*.1,.47,side*-.13],[side*.32,0,0])
    limb(.05,.44,[side*.25,1.17,side*.1],[side*-.42,0,side*.1])
  }
  return kit.mesh(new MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.5,depthWrite:false})) as Mesh<BufferGeometry,MeshBasicMaterial>
}
