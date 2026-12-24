import * as T from 'three'
import type {World} from '../geography.ts'
import type {Motorist} from '../traffic.ts'
import {nightPower} from '../lampGlow.ts'
import {Kit,canvas,discard} from './kit.ts'

const red=0xff2a22,blue=0x2a62ff
// The light bar and stripes that turn a traffic Octavia into a patrol car,
// and an arrow above the runaway.
export function chaseMarks(scene:T.Scene,world:World,calm:boolean){
  const group=new T.Group(),bar=new T.Group(),arrow=new T.Group()
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.5})
  const kit=new Kit().box([-.1,1.455,0],[.24,.05,1.05],0x1d2024)
  bar.add(kit.mesh(skin))
  // Door stripes with the service's name, one drawing for both sides.
  const livery=new T.MeshStandardMaterial({map:canvas(512,96,g=>{
    g.fillStyle='#1c4aa6';g.fillRect(0,0,512,70);g.fillStyle='#f2c52e';g.fillRect(0,70,512,26)
    g.fillStyle='#fff';g.font='bold 58px Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('ПОЛІЦІЯ',256,37)
  }),roughness:.45})
  for(const s of [-1,1]){
    const door=new T.Mesh(new T.PlaneGeometry(1.75,.33),livery)
    door.position.set(-.12,.68,s*.872);door.rotation.y=s>0?0:Math.PI
    bar.add(door)
  }
  const soft=canvas(64,64,g=>{
    const fade=g.createRadialGradient(32,32,2,32,32,32)
    fade.addColorStop(0,'#fff');fade.addColorStop(.4,'#6666');fade.addColorStop(1,'#0000')
    g.fillStyle=fade;g.fillRect(0,0,64,64)
  })
  const lamps=[red,blue].map((color,i)=>{
    const m=new T.MeshBasicMaterial({color}),mesh=new T.Mesh(new T.BoxGeometry(.22,.1,.46),m)
    mesh.position.set(-.1,1.52,i?.29:-.29)
    // The flash on the road, seen from far off and at night.
    const glow=new T.MeshBasicMaterial({color,map:soft,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4})
    const pool=new T.Mesh(new T.PlaneGeometry(9,9).rotateX(-Math.PI/2),glow)
    pool.position.set(0,.05,i?1.7:-1.7)
    bar.add(mesh,pool)
    return {m,glow,color}
  })
  const tip=new T.Mesh(new T.ConeGeometry(.42,.8,4).rotateX(Math.PI),new T.MeshBasicMaterial({color:0xffc64d}))
  arrow.add(tip)
  group.add(bar,arrow);group.name='Chase marks'
  scene.add(group)
  let t=0
  const place=(o:T.Object3D,c:Motorist)=>{
    const nose=world.ground(c.x+c.u*1.3,c.z+c.v*1.3,undefined,true),tail=world.ground(c.x-c.u*1.3,c.z-c.v*1.3,undefined,true)
    o.position.set(c.x,(nose+tail)/2,c.z)
    o.rotation.set(0,-Math.atan2(c.v,c.u),Math.atan2(nose-tail,2.6),'YZX')
  }
  return {
    frame(dt:number,thief:Motorist,police?:Motorist){
      t+=dt
      place(arrow,thief);arrow.rotation.set(0,0,0);arrow.position.y+=2.7+(calm?0:.18*Math.sin(t*4))
      bar.visible=!!police
      if(!police)return
      place(bar,police)
      // Two short flashes a side. Reduced motion keeps both lamps lit.
      lamps.forEach(({m,glow,color},i)=>{
        const k=(t*1.5+i*.5)%1,on=calm||k<.12||k>.2&&k<.32
        m.color.setHex(color).multiplyScalar(on?1.6:.22)
        glow.opacity=on?.1+.55*nightPower.value:0
      })
    },
    dispose(){discard(group)}
  }
}
