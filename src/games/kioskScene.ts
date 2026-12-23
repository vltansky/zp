import * as T from 'three'
import {random,type World} from '../geography.ts'
import {places,trayRoom,type Food,type Guest,type Kiosk} from './kiosk.ts'
import {Kit,discard,patch} from './kit.ts'

// The shawarma row on Peremohy Street by the hospital stop. The booth is
// ts/1346 of the city's kiosk register. Its window is seen from inside, so
// the counter below is staged just in front of the mapped facade.
export const booth={x:611.47,z:1030.95,angle:3.82725}
export const boothPoint=(u:number,v:number):[number,number]=>{
  const c=Math.cos(booth.angle),s=Math.sin(booth.angle)
  return [booth.x+u*c-v*s,booth.z+u*s+v*c]
}
// The lens stays outside the mapped facade. The staged counter begins far
// enough away for the buttons below it not to cover the food.
const eye={y:1.66,z:1.5},line=4.35,stand=1
const foods:Food[]=['pie','kvass','coffee','shawarma']
const shirts=[0x3e6b8f,0xb5523b,0x5a7d4c,0xd9c9a3,0x7a5a86,0x2f3f52,0xc98a2e,0x9aa7ad],hairs=[0x2a211c,0x4b3526,0x7a5a38,0xb59a6b,0x5b2f22],skins=[0xe0ac86,0xd49c74,0xeebf9d,0xc98f6a]

// Looks follow the name on the ticket, the rest is up to the seed.
const looks:{[name:string]:{woman?:boolean;cap?:boolean;grey?:boolean;shirt?:number}}={
  Студент:{},Медсестра:{woman:true,shirt:0xdfe9ea},Таксист:{cap:true},'Пані з песиком':{woman:true},Школярка:{woman:true},Металург:{shirt:0x2f4a66},
  Дачник:{cap:true},Бібліотекарка:{woman:true,grey:true},Рибалка:{cap:true,shirt:0x4f5b3c},Двірник:{shirt:0xd9772b},Бабуся:{woman:true,grey:true},'Кур’єр':{cap:true}
}
function person(look:number,name:string){
  const r=random(look+91),k=new Kit(),{woman=false,cap=false,grey=false,shirt:own}=looks[name]??{}
  for(let i=0;i<8;i++)r()
  const pick=(list:number[])=>list[Math.floor(r()*list.length)]
  const skin=pick(skins),shirt=own??pick(shirts),hair=grey?0x9b9994:pick(hairs),wide=.92+r()*.2
  const body=new T.LatheGeometry([[.12,.17],[.158,.18],[.155,.25],[.15,.33],[.185,.5],[.2,.6],[.17,.69],[.07,.735],[.055,.75]].map(([x,y])=>new T.Vector2(x,y)),18)
  k.shape(body,[0,.86,0],shirt,[1.12*wide,1,.72*wide])
  k.shape(new T.CylinderGeometry(.052,.06,.13,12),[0,1.62,0],skin)
  k.shape(new T.SphereGeometry(.108,20,16),[0,1.765,0],skin,[.9,1.18,.98])
  k.shape(new T.SphereGeometry(.05,12,8),[0,1.675,-.035],skin,[1.1,.8,1])
  // Face towards the window, which is at -z from here.
  for(const s of [-1,1]){
    k.shape(new T.SphereGeometry(.0165,8,6),[s*.037,1.782,-.091],0xf6f2ea,[1.2,.8,.6])
    k.shape(new T.SphereGeometry(.0085,8,6),[s*.037,1.782,-.1005],0x2b2320)
    k.box([s*.037,1.808,-.097],[.034,.006,.012],hair,[0,s*.25,s*-.08])
    k.shape(new T.SphereGeometry(.02,8,6),[s*.098,1.765,.004],skin,[.5,1.2,.9])
    // Sleeve, forearm and hand resting towards the counter.
    k.shape(new T.CapsuleGeometry(.05,.2,4,10),[s*.225*wide,1.4,0],shirt,[1,1,1],[.12,0,s*.14])
    k.shape(new T.CapsuleGeometry(.036,.2,4,10),[s*.235*wide,1.2,-.11],skin,[1,1,1],[1.05,0,0])
    k.shape(new T.SphereGeometry(.042,10,8),[s*.225*wide,1.145,-.235],skin,[.85,.65,1.2])
  }
  k.shape(new T.ConeGeometry(.0165,.05,8),[0,1.758,-.108],skin,[1,1,1],[-.35,0,0])
  k.shape(new T.TorusGeometry(.03,.0042,6,12,1.5),[0,1.742,-.094],0xa8574c,[1,1,1],[.2,0,-Math.PI/2-.75])
  k.shape(new T.SphereGeometry(.116,20,12,0,Math.PI*2,0,Math.PI*.52),[0,1.785,.012],hair,[.95,1.13,1.02],[.32,0,0])
  if(woman)k.shape(new T.CapsuleGeometry(.09,.13,5,14),[0,1.7,.055],hair,[1.05,1,.6])
  if(cap)k.shape(new T.SphereGeometry(.12,18,10,0,Math.PI*2,0,Math.PI/2),[0,1.8,.004],pick(shirts),[.98,.95,1.02]).box([0,1.812,-.135],[.15,.012,.11],0x2f3f52,[-.12,0,0])
  // Trousers show below the counter only from far away.
  for(const s of [-1,1])k.shape(new T.CylinderGeometry(.09,.055,1.06,10),[s*.075,.53,0],0x39424d)
  return k
}
const dish:{[k in Food]:(k:Kit)=>Kit}={
  pie:k=>k.shape(new T.SphereGeometry(.05,14,10),[0,.032,0],0xc98a3c,[1.5,.62,.9]).shape(new T.TorusGeometry(.045,.007,5,14),[0,.055,0],0xa86c28,[1.4,.5,.4]),
  kvass:k=>k.shape(new T.CylinderGeometry(.04,.032,.13,16),[0,.066,0],0x5a2c14).shape(new T.CylinderGeometry(.041,.041,.018,16),[0,.137,0],0xe9d7b4),
  coffee:k=>k.shape(new T.CylinderGeometry(.036,.027,.09,16),[0,.045,0],0xe9e4d8).shape(new T.CylinderGeometry(.033,.033,.004,16),[0,.0895,0],0x3a2013).shape(new T.CylinderGeometry(.0375,.034,.04,16),[0,.052,0],0xa5673b),
  shawarma:k=>k.shape(new T.CapsuleGeometry(.036,.13,5,14),[0,.04,0],0xd9b27c,[1,1,1],[0,0,Math.PI/2]).shape(new T.CylinderGeometry(.039,.039,.09,14),[-.05,.04,0],0xe7e4db,[1,1,1],[0,0,Math.PI/2]).box([.015,.076,0],[.05,.004,.03],0x8a5a2b)
}

export function kioskScene(scene:T.Scene,world:World,game:Kiosk){
  const root=new T.Group(),paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.06})
  root.name='Kiosk game'
  root.position.set(booth.x,world.ground(...boothPoint(0,3)),booth.z);root.rotation.y=-booth.angle
  const add=(k:Kit,parent:T.Object3D=root)=>{const mesh=k.mesh(paint);parent.add(mesh);return mesh}
  const panel=0xdad6c8,trim=0x3f7a66,metal=0xaeb4b4
  // Window frame, counter and the shelf the food stands on.
  const front=new T.Group();front.position.z=stand;root.add(front)
  const k=new Kit()
  k.box([0,.98,2.18],[4.4,.05,.66],0xc7b48e).box([0,1.012,2.5],[4.4,.018,.05],metal).box([0,.5,2.44],[4.4,.95,.06],panel)
  for(const x of [-2.05,2.05])k.box([x,1.7,2.46],[.36,1.6,.09],panel).box([x*.912,1.7,2.43],[.03,1.6,.06],trim)
  k.box([0,2.62,2.46],[4.4,.42,.09],panel).box([0,2.415,2.43],[3.75,.03,.06],trim)
  // Striped canvas over the window.
  for(let i=0;i<18;i++)k.box([-2.04+i*.24,2.42,3],[.24,.012,1.15],i%2?0xf1ede0:0xb8402f,[.22,0,0])
  for(let i=0;i<18;i++)k.box([-2.04+i*.24,2.245,3.565],[.24,.13,.012],i%2?0xf1ede0:0xb8402f)
  // Warm case with pies.
  k.box([.98,1.03,2.2],[.62,.05,.4],0x51585a).box([.98,1.37,2.2],[.64,.03,.42],0x51585a)
  for(const x of [.68,1.28])for(const z of [2.01,2.39])k.rod([x,1.05,z],[x,1.36,z],.009,metal,6)
  for(let i=0;i<12;i++)k.shape(new T.SphereGeometry(.045,12,8),[.76+(i%4)*.145,1.082,2.1+Math.floor(i/4)*.1],i%5?0xc98a3c:0xb87a30,[1.35,.7,.85])
  // Kvass keg with a tap.
  k.shape(new T.CylinderGeometry(.17,.17,.42,22),[1.62,1.22,2.16],0xd6a62c).shape(new T.CylinderGeometry(.175,.175,.03,22),[1.62,1.1,2.16],0x8b6a1c).shape(new T.CylinderGeometry(.175,.175,.03,22),[1.62,1.34,2.16],0x8b6a1c)
  k.rod([1.62,1.1,2],[1.62,1.1,1.92],.016,metal,8).rod([1.62,1.1,1.925],[1.62,1.05,1.925],.013,metal,8).box([1.62,1.14,1.94],[.014,.07,.014],0x23282a)
  // Coffee machine.
  k.box([-.95,1.21,2.24],[.5,.4,.34],0x33383b).box([-.95,1.43,2.24],[.52,.04,.36],metal).box([-.95,1.03,2.08],[.44,.03,.2],metal).box([-.95,1.35,2.065],[.42,.07,.02],0x9b2f24)
  for(const x of [-1.07,-.83])k.shape(new T.CylinderGeometry(.03,.026,.05,12),[x,1.22,2.045],metal).rod([x,1.21,2.04],[x,1.205,1.93],.012,0x201a17,8)
  const grills=game.day.foods.includes('shawarma')
  if(grills)k.box([-1.62,1.04,2.2],[.42,.06,.36],metal).box([-1.62,1.38,2.4],[.4,.66,.03],0x4a4f51).rod([-1.62,1.05,2.18],[-1.62,1.78,2.18],.01,metal,8)
  for(let i=0;i<4;i++)if(grills)k.box([-1.62,1.17+i*.14,2.375],[.32,.02,.014],0xff8a3c)
  add(k,front)
  const spit=grills?new T.Group():undefined
  if(spit){
    const meat=new Kit()
    for(let i=0;i<11;i++)meat.shape(new T.CylinderGeometry(.085+i*.0055,.08+i*.0055,.05,13),[0,1.14+i*.047,0],i%2?0x8a4a28:0xa65c33,[1,1,1],[0,i*1.3,0])
    spit.position.set(-1.62,0,2.18);add(meat,spit);front.add(spit)
  }
  // Tray for finished orders.
  add(new Kit().box([0,1.012,2.1],[.86,.016,.3],0x6f7c80).box([0,1.022,1.955],[.86,.02,.012],metal).box([0,1.022,2.245],[.86,.02,.012],metal),front)
  const dishes=foods.map(f=>Array.from({length:trayRoom},(_,i)=>{
    const mesh=add(dish[f](new Kit()),front)
    mesh.position.set(.3-i*.2,1.02,2.1);mesh.visible=false
    return mesh
  }))
  scene.add(root)

  const people=new Map<number,{mesh:T.Mesh;shade:ReturnType<typeof patch>;x:number;leave:number}>()
  let gap=.95,t=0
  const drop=(id:number)=>{
    const p=people.get(id)!
    people.delete(id)
    p.mesh.geometry.dispose();p.mesh.removeFromParent();discard(p.shade)
  }
  const at=(g:Guest)=>-(g.place-(places-1)/2)*gap
  const from=new T.Vector3(),to=new T.Vector3()
  return {
    root,
    frame(dt:number,calm:boolean){
      t+=dt
      if(spit)spit.rotation.y=calm?0:t*.5
      foods.forEach((f,n)=>dishes[n].forEach((mesh,i)=>{mesh.visible=game.tray[i]===f}))
      const here=new Set<number>()
      for(const g of game.queue)if(g){
        here.add(g.id)
        let p=people.get(g.id)
        if(!p){
          p={mesh:add(person(g.look,g.name)),shade:patch([.9,.7]),x:calm?at(g):g.place>1?-3.4:3.4,leave:0}
          root.add(p.shade);people.set(g.id,p)
        }
        p.x+=(at(g)-p.x)*(1-Math.exp(-dt*(calm?60:4)))
        const hurry=1-g.wait/g.patience
        p.mesh.position.set(p.x,calm?0:.008*Math.sin(t*2+g.id),line)
        // Impatient guests start to look around.
        p.mesh.rotation.y=Math.atan2(p.x,line-eye.z)+(calm||hurry>.4?0:.28*Math.sin(t*3+g.id))
        p.shade.position.set(p.x,.03,line)
      }
      for(const [id,p] of people)if(!here.has(id)){
        p.leave+=dt
        p.x+=dt*(p.x>=0?2.1:-2.1);p.mesh.position.x=p.x;p.shade.position.x=p.x
        p.mesh.rotation.y=p.x>=0?-Math.PI/2:Math.PI/2
        if(calm||p.leave>1.8)drop(id)
      }
    },
    look(camera:T.PerspectiveCamera){
      const wide=camera.aspect>1,fov=wide?56:72
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
      // A phone held upright sees a narrow slice, so the queue closes up.
      gap=Math.min(.95,Math.tan(fov*Math.PI/360)*camera.aspect*(line-eye.z)*.7)
      from.set(0,eye.y,eye.z);to.set(0,wide?1.42:1.3,line)
      camera.position.copy(root.localToWorld(from));camera.lookAt(root.localToWorld(to))
    },
    dispose(){
      for(const id of [...people.keys()])drop(id)
      discard(root)
    }
  }
}
