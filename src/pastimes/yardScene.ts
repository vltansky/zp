import * as T from 'three'
import {frame,fromSpot,type YardSpot} from './yard.ts'
import {device} from '../deviceProfile.ts'
import type {World} from '../geography.ts'

// The player's own carpet on an empty frame, the beater and the dust. One
// draw call for the dust, one each for the carpet and the beater in use.
function weave(){
  const c=document.createElement('canvas')
  c.width=256;c.height=192
  const g=c.getContext('2d')!
  // The factory pattern of the seventies: a border, a field, three medallions.
  g.fillStyle='#7a2f2b';g.fillRect(0,0,256,192)
  g.strokeStyle='#d9b581';g.lineWidth=5;g.strokeRect(12,12,232,168)
  g.strokeStyle='#22312f';g.lineWidth=9;g.strokeRect(21,21,214,150)
  g.strokeStyle='#c69e6c';g.lineWidth=2;g.strokeRect(29,29,198,134)
  for(let i=0;i<22;i++)for(const y of [16,176]){g.fillStyle=i%2?'#d9b581':'#22312f';g.fillRect(16+i*10.4,y-2,5,5)}
  for(const x of [68,128,188])for(const [r,color] of [[34,'#d3b58a'],[27,'#22312f'],[19,'#a8483b'],[9,'#e0c795']] as const){
    g.fillStyle=color;g.beginPath()
    for(let k=0;k<16;k++){
      const a=k*Math.PI/8,d=r*(k%2?.74:1)
      g.lineTo(x+Math.cos(a)*d*.78,96+Math.sin(a)*d*1.45)
    }
    g.fill()
  }
  // Pile and wear.
  for(let i=0;i<5200;i++){
    g.fillStyle=i%2?'#0000001c':'#ffffff12'
    g.fillRect(Math.random()*256,Math.random()*192,1+Math.random()*2,1)
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
const drop=1.12
// A cloth over the rail: both halves hang and swing about it.
function cloth(){
  const g=new T.PlaneGeometry(1.7,drop*2,8,24),p=g.getAttribute('position')
  g.userData.flat=Float32Array.from({length:p.count},(_,i)=>p.getY(i))
  return g
}
function beater(){
  const group=new T.Group(),cane=new T.MeshStandardMaterial({color:0xb98a4e,roughness:.6})
  const tube=(points:T.Vector3[],closed:boolean,r:number)=>
    group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points,closed),closed?48:6,r,6,closed),cane))
  tube([new T.Vector3(0,-.02,0),new T.Vector3(0,.42,0)],false,.013)
  // The trefoil of a wicker beater, one cane woven round.
  tube(Array.from({length:24},(_,i)=>{
    const a=i/24*Math.PI*2,r=.075+.055*Math.cos(3*a)
    return new T.Vector3(Math.sin(a)*r*1.25,.55+Math.cos(a)*r*1.25,Math.sin(a*3)*.008)
  }),true,.009)
  tube(Array.from({length:16},(_,i)=>new T.Vector3(Math.sin(i/8*Math.PI)*.1,.55+Math.cos(i/8*Math.PI)*.125,0)),true,.008)
  return group
}
type Puff={x:number;y:number;z:number;vx:number;vy:number;vz:number;age:number;size:number}
const most=120
export function yardScene(world:World){
  const group=new T.Group()
  const rug=new T.Mesh(cloth(),new T.MeshStandardMaterial({map:weave(),roughness:1,side:T.DoubleSide}))
  rug.name='hung carpet';rug.visible=false;rug.castShadow=rug.receiveShadow=true
  // Held close to the lens, so it is smaller than a real one.
  const tool=beater();tool.visible=false;tool.scale.setScalar(.55)
  const dust=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.17,alphaMap:puffMap(),color:0xb4a48c}),most)
  dust.name='carpet dust';dust.count=0
  const bounds=new T.Box3(),round=dust.boundingSphere=new T.Sphere()
  dust.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(rug,tool,dust)
  const puffs:Puff[]=[],m=new T.Matrix4(),p=new T.Vector3(),s=new T.Vector3()
  let hung:YardSpot|undefined,sway=0,push=0,dir=1
  const shape=()=>{
    const at=rug.geometry.getAttribute('position') as T.BufferAttribute,flat=rug.geometry.userData.flat as Float32Array
    for(let i=0;i<at.count;i++){
      // Along the cloth from the rail down, on either side of it.
      const y=flat[i],side=Math.sign(y)||1,d=Math.max(0,Math.abs(y)-.06),lean=sway*dir*Math.min(1,d/drop)**1.4
      const ripple=Math.sin(d*7+at.getX(i)*3)*.006
      at.setXYZ(i,at.getX(i),.045-d*Math.cos(lean*.6),side*.05*Math.min(1,d/.05+.2)+lean*.34+ripple)
    }
    at.needsUpdate=true;rug.geometry.computeVertexNormals()
  }
  shape()
  return {
    group,tool,
    get hung(){return hung?.id},
    hang(spot:YardSpot){
      hung=spot
      rug.position.set(spot.p[0],world.height(...spot.p)+frame.height,spot.p[1])
      rug.rotation.y=-spot.angle
      rug.updateMatrixWorld();rug.visible=true
    },
    hit(spot:YardSpot,u:number,y:number,from:number,cloud:number,power:number){
      dir=-from;push+=2+3*power
      const [nx,nz]=[-Math.sin(spot.angle)*from,Math.cos(spot.angle)*from]
      for(let i=0;i<6+cloud*210&&puffs.length<most;i++){
        // Some of it comes back in the beater's face.
        const side=Math.random()<.35?1:-1,[x,z]=fromSpot(spot,u+(Math.random()-.5)*.7,from*side*.12)
        const pace=.25+Math.random()*(.7+power)
        puffs.push({x,z,y:world.height(...spot.p)+y+(Math.random()-.5)*.6,vx:nx*side*pace,vz:nz*side*pace,vy:.12+Math.random()*.25,age:0,size:.07+Math.random()*.13})
      }
    },
    frame(dt:number,cam:T.Camera){
      if(rug.visible&&(Math.abs(push)>.01||Math.abs(sway)>.004)){
        push+=(-38*sway-3.4*push)*dt;sway=Math.max(-.9,Math.min(.9,sway+push*dt));shape()
      }
      let i=0
      bounds.makeEmpty()
      for(let k=puffs.length;k--;){
        const f=puffs[k]
        f.age+=dt
        if(f.age>2.6){puffs[k]=puffs.at(-1)!;puffs.pop();continue}
        const drag=Math.exp(-dt*1.7)
        f.vx*=drag;f.vz*=drag;f.vy=f.vy*drag-.03*dt
        f.x+=(f.vx+.12)*dt;f.y+=f.vy*dt;f.z+=f.vz*dt
        // One material fades nothing on its own, so a cloud thins by shrinking late.
        const life=f.age/2.6,grow=f.size*(1+life*3.6)*Math.min(1,(1-life)*2.4)
        dust.setMatrixAt(i++,m.compose(p.set(f.x,f.y,f.z),cam.quaternion,s.setScalar(grow)));bounds.expandByPoint(p)
      }
      dust.count=i;dust.visible=i>0
      if(!i)return
      dust.instanceMatrix.needsUpdate=true
      bounds.getBoundingSphere(round).radius+=1.2
    }
  }
}
function puffMap(){
  const c=document.createElement('canvas')
  c.width=c.height=64
  const g=c.getContext('2d')!
  g.fillStyle='#000';g.fillRect(0,0,64,64)
  g.globalCompositeOperation='lighter'
  for(let i=0;i<9;i++){
    const a=i*2.4,x=32+Math.cos(a)*i*1.3,y=32+Math.sin(a)*i*1.3,f=g.createRadialGradient(x,y,1,x,y,17)
    f.addColorStop(0,'#3a3a3a');f.addColorStop(1,'#000')
    g.fillStyle=f;g.fillRect(0,0,64,64)
  }
  return new T.CanvasTexture(c)
}
