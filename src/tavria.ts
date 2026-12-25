import * as T from 'three'
import {coat,plate} from './carFinish.ts'
import {Fittings,type FinishName} from './carFittings.ts'
import {fitWheel} from './carWheels.ts'
import {loadModel} from './models.ts'
import {fleetPlates} from './regPlates.ts'

const tavriaName='ЗАЗ-1102 Таврія'
// Pale grey-green enamel of the player's car. Traffic paints its own.
const enamel=0x7c9790
// Axles as in `tracks` of vehiclePose.ts.
const radius=.272,FRONT=-1.17,REAR=1.15

// The model is our own (data/tavria.py) and already stands in garage
// coordinates. `fit-` materials name a finish, so all trim shares one draw.
export async function tavriaCar(url:string){
  const {scene}=await loadModel(url)
  const car=new T.Group(),trim=new Fittings()
  car.name=tavriaName
  // Traffic needs a third of the triangles, see trafficModel().
  car.userData.near=.003
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
    const look=o.material.name
    if(look==='Wheel'||look==='Disc')return
    const g=metres(o)
    if(look.startsWith('fit-')){trim.add(g,look.slice(4) as FinishName);return}
    const mesh=new T.Mesh(g,o.material.clone())
    mesh.castShadow=mesh.receiveShadow=true
    if(look==='Glass')coat(mesh.material,'glass')
    else{
      mesh.material.color.setHex(enamel)
      coat(mesh.material,'paint')
    }
    car.add(mesh)
  })
  for(const s of [-1,1])trim.box('rubber',s*.655,.19,REAR+.335,.165,.23,.009,.003,-.09)
  // The aerial of the period stands on the driver's front wing.
  trim.box('plastic',-.60,.868,-.80,.022,.014,.022,.006)
  trim.add(new T.CylinderGeometry(.0015,.0026,.74,5,1,true).translate(0,.37,0).rotateX(.42).translate(-.60,.87,-.80),'steel')
  car.add(trim.mesh())
  const front=plate(fleetPlates[tavriaName]),rear=front.clone()
  front.position.set(0,.507,-1.8565);front.rotation.y=Math.PI
  rear.position.set(0,.687,1.8175)
  car.add(front,rear)
  for(const [end,z] of [['Front',FRONT],['Rear',REAR]] as const)for(const [side,x] of [['Left',-.655],['Right',.655]] as const){
    const pivot=new T.Group()
    pivot.name='Wheel'+end+side
    pivot.position.set(x,radius,z)
    car.add(pivot)
    fitWheel(pivot,'tavria',new T.Box3(new T.Vector3(x-.0775,0,z-radius),new T.Vector3(x+.0775,radius*2,z+radius)))
  }
  return {car,radius}
}

// The file stores whole numbers. The occlusion bake, the simplifier and the
// trim merge all want plain metres.
function metres(o:T.Mesh<T.BufferGeometry>){
  const g=new T.BufferGeometry().setIndex(o.geometry.index)
  for(const name of ['position','normal']){
    const from=o.geometry.getAttribute(name),to=new Float32Array(from.count*3)
    for(let i=0;i<from.count;i++){to[i*3]=from.getX(i);to[i*3+1]=from.getY(i);to[i*3+2]=from.getZ(i)}
    g.setAttribute(name,new T.BufferAttribute(to,3))
  }
  g.applyMatrix4(o.matrixWorld).computeBoundingBox()
  return g
}
