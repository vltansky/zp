import * as T from 'three'
import type {Pool,Stage} from './busFleet.ts'
import {Fittings,type Finish} from './carFittings.ts'

// The T3 shell, windows and door offsets come from data/makeTram.mjs.
// Approximate the lining and furniture inside those dimensions, +X forward.
// Only the occupied tram needs a furnished cabin and clear window openings.
export function tramInterior(pool:Pool,stage:Stage){
  const f=new Fittings(),lights=new Fittings()
  const colour=(hex:number):Finish=>[hex,.8,0,0,0]
  const lining=colour(0xc8b59b),floor=colour(0x625856),rail=colour(0xe5a33a),dash=colour(0x35403e)
  const tube=(x:number,y:number,z:number,length:number,overhead=false)=>{
    const g=new T.CylinderGeometry(.018,.018,length,8)
    if(overhead)g.rotateZ(Math.PI/2)
    f.add(g.translate(x,y,z),rail)
  }
  f.box(floor,0,.905,0,12,.06,2.42)
  for(const end of [-1,1]){
    f.box(floor,end*6.32,.905,0,.66,.06,1.78)
    f.box(lining,end*6.69,1.17,0,.06,.67,1.25)
  }
  f.box(lining,0,2.93,0,11.7,.04,1.42)
  for(const side of [-1,1]){
    f.box('steel',0,2.89,side*.55,11.6,.045,.18)
    for(let i=-2;i<=2;i++)lights.box('white',i*2.25,2.859,side*.55,2.08,.026,.12)
    f.box('plastic',0,.938,side*.38,11.55,.005,.034)
    tube(-.45,2.53,side*.46,10.62,true)
    for(const x of [-5.7,-4.46,-.68,.68,4.46]){
      tube(x,1.69,side*.46,1.73)
      f.box('steel',x,.96,side*.46,.08,.07,.08)
      f.box('steel',x,2.69,side*.46,.043,.37,.043)
    }
    for(const x of [-3.77,-2.82,-1.87,1.87,2.82,3.77]){
      f.box('bumper',x,2.43,side*.46,.038,.19,.025)
      f.add(new T.TorusGeometry(.085,.012,6,14).rotateY(Math.PI/2).translate(x,2.28,side*.46),'ivory')
    }
  }
  for(const [a,b,side] of [[-5.84,5.84,-1],[-4.59,-.61,1],[.61,4.59,1]]){
    f.box(lining,(a+b)/2,1.17,side*1.21,b-a,.66,.038)
    f.box('steel',(a+b)/2,1.505,side*1.185,b-a,.028,.055)
  }
  // Driver's half partition, two window posts and an instrument console.
  f.box(lining,4.65,1.16,-.48,.055,.64,1.39)
  for(const z of [-1.1,.18])f.box('pipe',4.65,1.94,z,.045,2.1,.05)
  f.box('pipe',4.65,1.48,-.46,.055,.03,1.35)
  f.box(dash,6.36,1.28,-.18,.58,.4,1.62,.04)
  f.box('plastic',6.15,1.49,-.47,.18,.17,.69,.025)
  for(const z of [-.62,-.35]){
    f.add(new T.CylinderGeometry(.072,.072,.012,20).rotateZ(Math.PI/2).translate(6.06,1.5,z),'ivory')
    f.add(new T.BoxGeometry(.006,.06,.006).rotateX(-.55).translate(6.05,1.52,z-.012),'plastic')
  }
  for(let i=0;i<6;i++)f.box(i===0?'red':'bumper',6.18,1.495,-.045+i*.062,.056,.04,.042)
  f.box('plastic',5.66,1.19,-.94,.65,.41,.25,.025)
  f.box('steel',5.64,1.49,-.94,.025,.2,.025)
  f.box('plastic',5.64,1.6,-.94,.14,.045,.055,.015)
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.82})
  const batch=pool(f.geometry(),material,1,false,true),white=new T.Color()
  const lamps=pool(lights.geometry(),new T.MeshBasicMaterial(),1,false)
  const glow=new T.Color()
  return (pose:T.Matrix4,night:number)=>{
    material.emissive.setRGB(night*.068,night*.05,night*.028)
    stage(batch,pose,white)
    stage(lamps,pose,glow.setRGB(.57+night*1.5,.56+night*1.3,.47+night*.9))
  }
}
