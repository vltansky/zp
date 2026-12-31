import {motorcycleBody} from '../src/motorcycleBody.ts'
import {responseBody} from '../src/responseBody.ts'
import * as T from 'three'
import {terrainY} from '../src/lawnField.ts'
import {garage} from '../src/garage.ts'
import {compactSedan} from '../src/compactSedan.ts'
import {trafficModel} from '../src/streetFleet.ts'
import {trafficCarPose,WheelSupport,playerFleet,tracks} from '../src/vehiclePose.ts'
import {NitroTank} from '../src/nitro.ts'
import {RoadContact} from '../src/roadContact.ts'

let diagonal=false,bend=0,grade=0,bank=0,yaw=0
// Way 539949004 near (-2730.719,3423.360). The four-metre grid
// straddles the grade break. Heights are relative to the simulation floor.
const elevations=[.07504,-.11616,-.11629,1.28304,.28827,-.10906,3.27703,1.88276,.56921]
const patch=(x,z)=>terrainY(x+5.281319,z+3.359996,2,k=>elevations[k])
const world={ground:(x,z)=>diagonal?patch(x,z):bend*Math.abs(x*Math.sin(yaw)-z*Math.cos(yaw))+grade*(x*Math.sin(yaw)-z*Math.cos(yaw))+bank*(x*Math.cos(yaw)+z*Math.sin(yaw))}
const point=new T.Vector3()
function contacts(){
  const lowest=[Infinity,Infinity,Infinity,Infinity]
  function visit(g,m){
    // The flexible strip trails behind the axle and can brush the road
    // in a dip. Keep every rigid part in the four corner measurements.
    if(g.name==='Earth strap')return
    const pos=g.attributes.position
    // The Lada shares vertex buffers between wheels. Only referenced
    // vertices count, otherwise each hub appears to carry all four tyres.
    for(let i=0;i<(g.index?.count??pos.count);i++){
      const {x,y,z}=point.fromBufferAttribute(pos,g.index?g.index.getX(i):i).applyMatrix4(m)
      const right=x*Math.cos(yaw)+z*Math.sin(yaw),ahead=x*Math.sin(yaw)-z*Math.cos(yaw)
      const corner=(right>0?1:0)+(ahead>0?2:0)
      lowest[corner]=Math.min(lowest[corner],y-world.ground(x,z))
    }
  }
  return {visit,error:()=>Math.max(...lowest.map(Math.abs))}
}

window.measure=async()=>{
  const rig=await garage()
  let sample=contacts()
  // The shadow-only proxy hull is not a contact surface.
  const street=[rig.classic,...rig.models,compactSedan(),responseBody(11),responseBody(12),motorcycleBody()]
  const fleet=street.map(car=>trafficModel(car,(g,m)=>new T.InstancedMesh(g,m,1),
    (batch,m)=>{if(batch.layers.isEnabled(0))sample.visit(batch.geometry,m)},new T.BoxGeometry(.1,.1,.1)))
  const player={x:0,y:0,z:0,world,drive:true,model:0,speed:7,lean:0,dive:0,steer:0,handbrake:false,braking:false,tank:new NitroTank(),roadContact:new RoadContact()}
  const rows=[]
  for(const mode of ['traffic','player']){
    const models=mode==='traffic'?street:rig.choices
    for(const [index,car] of models.entries()){
      let worst=0,shadow=0
      const planes=[[0,0,0],[.1,.12,0],[-.1,-.12,1.1],[.08,-.1,-2.3]]
      planes.push([0,0,0,.08],[0,0,-1.1,-.08])
      planes.push([0,0,-1.568599,0,true])
      for(const [slope,cross,heading,transition=0,uneven=false] of planes){
        diagonal=uneven
        const support=new WheelSupport()
        bend=transition
        grade=slope;bank=cross;yaw=heading
        for(const braking of [false,true]){
          sample=contacts()
          if(mode==='traffic'){
            // ZAZ-965 and Lanos reserve axle slots 8 and 9 for the player.
            const model=index>=8?index+2:index
            const pose=trafficCarPose(new T.Matrix4(),world,{x:0,z:0,u:Math.sin(yaw),v:-Math.cos(yaw)},model,world.ground,support)
            const [front,rear,half]=tracks[model]
            for(const side of [-1,1])for(const axle of [front,-rear]){
              const x=axle*Math.sin(yaw)+side*half*Math.cos(yaw),z=-axle*Math.cos(yaw)+side*half*Math.sin(yaw)
              const gap=support.contact(axle,side)-world.ground(x,z)
              shadow=Math.max(shadow,gap>0?gap:Infinity)
            }
            fleet[index](pose,new T.Color(),braking?.92:.37,0,0,0,support.twist)
          }else{
            Object.assign(player,{model:index,yaw,braking,handbrake:braking,dive:braking?-.035:0,lean:braking?.04:0,steer:braking?.19:0})
            rig.frame(player,true,.04,world.ground)
            rig.car.updateMatrixWorld(true)
            const shade=rig.car.getObjectByName('Underbody')
            const {position,uv}=shade.geometry.attributes
            // Match the four contact peaks painted into the canvas.
            const [front,rear,half]=tracks[playerFleet[index]]
            for(const side of [-1,1])for(const axle of [front,-rear]){
              let error=Infinity
              for(let i=0;i<uv.count;i++){
                if(Math.abs(uv.getX(i)-.5-side*63/256)>.001||Math.abs(uv.getY(i)-.5-Math.sign(axle)*113/512)>.001)continue
                const {x,y,z}=point.fromBufferAttribute(position,i).applyMatrix4(shade.matrixWorld)
                const gap=y-world.ground(x,z)
                if(gap>0)error=Math.min(error,Math.max(gap,Math.abs(x*Math.cos(yaw)+z*Math.sin(yaw)-side*half),Math.abs(x*Math.sin(yaw)-z*Math.cos(yaw)-axle)))
              }
              shadow=Math.max(shadow,error)
            }
            car.traverse(o=>{if(o instanceof T.Mesh)sample.visit(o.geometry,o.matrixWorld)})
          }
          worst=Math.max(worst,sample.error())
        }
      }
      rows.push({mode,name:car.name,mm:Math.round(worst*1000),shadow:Math.round(shadow*1000)})
    }
  }
  // At zero yaw the model faces -Z. Compare each part with its straight
  // pose so exporters' local wheel axes cannot hide a reversed turn.
  diagonal=false
  yaw=grade=bank=bend=0
  const level=new T.Matrix4().makeRotationY(Math.PI/2)
  for(const [index,draw] of fleet.entries()){
    const centers=[]
    const snapshot=(curvature,sweep)=>{
      const parts=[]
      sample={visit:(g,m)=>{
        if(!curvature&&!sweep){
          const vertices=g.index?g.toNonIndexed():g
          vertices.computeBoundingBox()
          centers.push(vertices.boundingBox.getCenter(new T.Vector3()).applyMatrix4(m))
        }
        parts.push(m.clone())
      }}
      draw(level,new T.Color(),.37,0,curvature,sweep)
      return parts
    }
    const straight=snapshot(0,0)
    for(const sign of [-1,1]){
      const steered=snapshot(sign*.1,0),rolled=snapshot(0,sign*.1)
      if(street[index].name==='Road motorcycle'){
        const front=centers.findIndex(c=>Math.abs(c.z+.7)<.01&&c.y<.4)
        const rear=centers.findIndex(c=>Math.abs(c.z-.7)<.01&&c.y<.4)
        const turn=i=>steered[i].clone().multiply(straight[i].clone().invert()).elements[8]
        rows[index].steers=front>=0&&rear>=0&&turn(front)*sign<-.1&&Math.abs(turn(rear))<1e-6
        if(!rows[index].steers)break
        continue
      }
      const corners=new Set()
      straight.forEach((m,i)=>{
        const inverse=m.clone().invert()
        const turn=steered[i].multiply(inverse).elements
        const spin=rolled[i].multiply(inverse).elements
        if(Math.abs(spin[6])<.01&&Math.abs(turn[8])<.01)return
        const {x,z}=centers[i]
        if(spin[6]*sign*x<=0)return
        if(z<0?turn[8]*sign<-.1:Math.abs(turn[8])<1e-6)corners.add(Math.sign(z)+':'+Math.sign(x))
      })
      rows[index].steers=corners.size===4
      if(!rows[index].steers)break
    }
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,800/420,.1,100)
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(800,420);document.body.append(renderer.domElement)
  scene.background=new T.Color(0xb3c9df)
  const ground=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x65686c}))
  const sun=new T.DirectionalLight(0xfff4df,2)
  sun.position.set(-3,6,-4)
  scene.add(ground,sun,new T.HemisphereLight(0xffffff,0x999999,2),rig.car)
  yaw=grade=0;bank=.12
  ground.rotation.z=Math.atan(bank)
  Object.assign(player,{model:4,yaw,speed:0,braking:false,handbrake:false,dive:0,lean:0,steer:0})
  rig.frame(player,true,0,world.ground)
  const ramp=ground.clone(),body=new T.Group()
  ramp.rotation.z=0
  ramp.geometry=new T.PlaneGeometry(40,40,1,2).rotateX(-Math.PI/2)
  const pos=ramp.geometry.attributes.position
  bend=.08;bank=0
  for(let i=0;i<pos.count;i++)pos.setY(i,world.ground(pos.getX(i),pos.getZ(i)))
  ramp.geometry.computeVertexNormals()
  scene.add(ramp,body)
  const draw=trafficModel(rig.models.at(-1),(g,m)=>new T.Mesh(g,m.clone()),(mesh,m,color)=>{
    mesh.matrixAutoUpdate=false
    mesh.matrix.copy(m)
    mesh.material.color.multiply(color)
    body.add(mesh)
  },new T.BoxGeometry(.1,.1,.1))
  draw(trafficCarPose(new T.Matrix4(),world,{x:0,z:0,u:0,v:-1},7),new T.Color(0xd39b50),.37)
  window.showCar=(side,traffic)=>{
    ramp.visible=body.visible=traffic
    ground.visible=rig.car.visible=!traffic
    camera.position.set(-3.6,.64,side*4.35);camera.lookAt(0,.62,0)
    renderer.render(scene,camera)
  }
  return rows
}
