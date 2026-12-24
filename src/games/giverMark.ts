import * as T from 'three'
import type {World} from '../geography.ts'
import type {Point} from '../types.ts'
import {canvas} from './kit.ts'

const head=2.42
// A gold star over the closest person with a task: one small quad, drawn
// only within sight of them. It keeps a readable size from across the road.
export function giverMark(scene:T.Scene,world:World,calm:boolean,compile:(group:T.Object3D)=>Promise<unknown>){
  let mark:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>|undefined,ready=false,shown:Point|undefined,base=0,t=0
  const build=()=>{
    const map=canvas(128,128,g=>{
      g.fillStyle='#152321';g.beginPath();g.arc(64,64,56,0,Math.PI*2);g.fill()
      g.lineWidth=7;g.strokeStyle='#ffc64d';g.stroke()
      g.fillStyle='#ffc64d';g.beginPath()
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5-Math.PI/2,r=i%2?16:38
        g.lineTo(64+Math.cos(a)*r,66+Math.sin(a)*r)
      }
      g.fill()
    })
    mark=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
    mark.name='Task mark';mark.visible=false
    scene.add(mark)
    void compile(mark).catch(()=>{}).then(()=>{ready=true})// It also compiles on first draw.
  }
  return {
    at(p:Point|undefined){
      if(p===shown)return
      shown=p
      if(!p)return
      if(!mark)build()
      base=world.ground(...p)+head
    },
    frame(dt:number,camera:T.PerspectiveCamera){
      if(!mark)return
      mark.visible=ready&&!!shown
      if(!mark.visible)return
      t+=dt
      const [x,z]=shown!,d=Math.hypot(x-camera.position.x,z-camera.position.z)
      const size=.42*Math.max(1,Math.min(d,90)/13)
      mark.scale.setScalar(size)
      mark.position.set(x,base+size/2+(calm?0:.05*Math.sin(t*2.4)),z)
      mark.quaternion.copy(camera.quaternion)
    }
  }
}
