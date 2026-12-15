import * as T from 'three'
import type {Player} from './motion.ts'

export function walker(scene:T.Scene){
  const body=new T.Group()
  scene.add(body)
  const jacket=new T.MeshStandardMaterial({color:0x455750,roughness:.86})
  const trousers=new T.MeshStandardMaterial({color:0x293640,roughness:.92})
  const skin=new T.MeshStandardMaterial({color:0xc38c65,roughness:.91})
  const shoes=new T.MeshStandardMaterial({color:0x302a25,roughness:.94})
  const hair=new T.MeshStandardMaterial({color:0x40362c,roughness:.98})
  const seams=new T.MeshStandardMaterial({color:0x303f39,roughness:.93})
  const box=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,9)
  const part=(group:T.Group,geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const mesh=new T.Mesh(geometry,material)
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
  }
  part(body,sphere,jacket,0,1.20,0,.245,.32,.135)
  part(body,box,trousers,0,.90,0,.33,.14,.20)
  part(body,sphere,skin,0,1.50,0,.068,.10,.066)
  part(body,sphere,skin,0,1.63,-.012,.115,.151,.117)
  part(body,sphere,hair,0,1.686,.015,.119,.105,.115)
  part(body,sphere,skin,0,1.63,-.117,.027,.035,.034)
  part(body,sphere,seams,0,1.461,.023,.118,.065,.098)

  const arms:T.Group[]=[],legs:T.Group[]=[],knees:T.Group[]=[]
  for(const side of [-1,1]){
    const arm=new T.Group(),leg=new T.Group(),knee=new T.Group()
    arm.position.set(side*.215,1.413,0);arm.rotation.z=side*.13
    leg.position.set(side*.087,.93,0)
    knee.position.y=-.43
    body.add(arm,leg);leg.add(knee)
    part(arm,sphere,jacket,0,-.205,0,.072,.264,.082)
    part(arm,sphere,skin,0,-.456,0,.043,.068,.047)
    part(leg,sphere,trousers,0,-.23,0,.081,.254,.087)
    part(knee,sphere,trousers,0,-.21,0,.069,.255,.071)
    part(knee,box,shoes,0,-.461,-.039,.135,.080,.232)
    arms.push(arm);legs.push(leg);knees.push(knee)
  }
  return (p:Player,visible:boolean)=>{
    body.visible=visible&&!p.drive
    if(!body.visible)return
    const pace=Math.min(1,Math.hypot(p.speed,p.side)/2.5)
    const swing=Math.sin(p.stride)*pace
    body.position.set(p.x,p.y+.025*Math.abs(swing),p.z)
    body.rotation.y=-p.yaw
    for(const [i,leg] of legs.entries()){
      const step=i===0?swing:-swing
      leg.rotation.x=step*.63
      knees[i].rotation.x=Math.max(0,-step)*.72
      arms[i].rotation.x=-step*.54
    }
  }
}
