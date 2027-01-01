import * as T from 'three'
import type {World} from '../geography.ts'
import {spots} from './checkpointSpots.ts'
import type {Course} from './course.ts'

// Only the checkpoints around the player are in the mesh. Further ones are on the map.
const sight=900,again=40
const radius=5,tall=9,colour='#ffc24d'
// A column of light that fades upwards, with a brighter band at the road.
function column(){
  const shape=new T.CylinderGeometry(radius,radius,tall,48,24,true).translate(0,tall/2,0)
  const at=shape.attributes.position,tint=new T.Color(colour),paint=new Float32Array(at.count*4)
  for(let i=0;i<at.count;i++){
    const up=at.getY(i)/tall
    // Both walls are seen at once, so each is faint: the road behind must stay readable.
    paint.set([tint.r,tint.g,tint.b,up?.34*(1-up)**1.8:.85],i*4)
  }
  shape.setAttribute('color',new T.BufferAttribute(paint,4))
  return shape
}
/** Checkpoints on the road: one instanced mesh for the whole run. */
export function checkpointField(scene:T.Scene,world:World,compile:(group:T.Object3D)=>Promise<unknown>){
  let mesh:T.InstancedMesh|undefined,ready=false,shown:Course|undefined,version=-1,x=Infinity,z=Infinity
  const build=()=>{
    mesh=new T.InstancedMesh(column(),new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}),spots.length)
    mesh.name='Rally checkpoints'
    mesh.count=0
    mesh.visible=false
    scene.add(mesh)
    void compile(mesh).catch(()=>{}).then(()=>{ready=true})// It also compiles on first draw.
  }
  const place=new T.Matrix4()
  return {
    get drawn(){return mesh?.visible?mesh.count:0},
    /** Draws what is left of the run, or nothing when there is none. */
    show(course:Course|undefined,p:{x:number,z:number}){
      if(!course){
        if(mesh)mesh.visible=false
        shown=undefined
        return
      }
      if(!mesh)build()
      mesh!.visible=ready&&mesh!.count>0
      if(course===shown&&course.version===version&&Math.hypot(p.x-x,p.z-z)<again)return
      shown=course;version=course.version;x=p.x;z=p.z
      let count=0
      for(const [i,[sx,sz]] of spots.entries()){
        if(Math.hypot(sx-x,sz-z)>sight||!course.left(i))continue
        mesh!.setMatrixAt(count++,place.makeTranslation(sx,world.ground(sx,sz,undefined,true),sz))
      }
      mesh!.count=count
      mesh!.instanceMatrix.needsUpdate=true
      mesh!.computeBoundingSphere()
    }
  }
}
export type CheckpointField=ReturnType<typeof checkpointField>
