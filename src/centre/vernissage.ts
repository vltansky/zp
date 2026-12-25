import * as T from 'three'
import {device} from '../deviceProfile.ts'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {uploadOnce} from '../uploadOnce.ts'
import {boards,toyCars,toyTent} from './plan.ts'

const round=new T.CylinderGeometry(.5,.5,1,10)
const side=new T.Quaternion().setFromEuler(new T.Euler(0,0,Math.PI/2))
const cols=4,rows=4
let saved:T.MeshStandardMaterial|undefined

// Sixteen invented landscapes of the kinds sold here: the river, fields,
// birches, flowers. No real artist's picture is copied.
function pictures(){
  if(saved)return saved
  const scale=Math.min(1,device.textureSize/1024),c=document.createElement('canvas')
  c.width=c.height=Math.round(512*scale)
  const g=c.getContext('2d')!,cell=c.width/cols,noise=(i:number)=>{const v=Math.sin(i*127.1)*43758.5;return v-Math.floor(v)}
  const skies=['#9fc3dc','#f0c48d','#c7d5dc','#e9a27e'],lands=['#6f8d3f','#c9a83e','#4f7448','#a08a55']
  for(let i=0;i<cols*rows;i++){
    g.save();g.translate(i%cols*cell,Math.floor(i/cols)*cell);g.scale(cell/100,cell/100)
    g.beginPath();g.rect(0,0,100,100);g.clip()
    const n=(k:number)=>noise(i*41+k)
    if(i%4===3){
      // Flowers in a vase.
      g.fillStyle=['#5a4438','#7a8a80','#3e4d5c','#8c7452'][i>>2];g.fillRect(0,0,100,100)
      g.fillStyle='#8f7a5e';g.fillRect(0,74,100,26)
      g.fillStyle='#d8dde0';g.fillRect(41,58,18,28)
      for(let k=0;k<34;k++){
        g.fillStyle=k%3?['#e8e2ee','#d45a4a','#e7c64c','#b98ad0'][i>>2]:'#4d7040'
        g.beginPath();g.arc(50+(n(k)-.5)*58,38+(n(k+50)-.5)*44,5+n(k+90)*5,0,7);g.fill()
      }
    }else{
      const sky=g.createLinearGradient(0,0,0,55)
      sky.addColorStop(0,skies[(i>>2)%4]);sky.addColorStop(1,'#f3ead2')
      g.fillStyle=sky;g.fillRect(0,0,100,100)
      const h=40+n(1)*14
      g.fillStyle='#7f96a0';g.beginPath();g.moveTo(0,h)
      for(let x=0;x<=100;x+=10)g.lineTo(x,h-4-n(x+2)*9)
      g.lineTo(100,h+2);g.lineTo(0,h+2);g.fill()
      g.fillStyle=lands[(i*3)%4];g.fillRect(0,h,100,100-h)
      if(i%4===0){
        g.fillStyle='#7fa6bd';g.beginPath();g.moveTo(46,h);g.lineTo(58,h);g.lineTo(96,100);g.lineTo(8,100);g.fill()
        for(let k=0;k<16;k++){g.fillStyle='#e4eff388';g.fillRect(30+n(k+7)*42,h+6+k*3,10,1.4)}
      }
      for(let k=0;k<(i%4===1?9:5);k++){
        const x=n(k+20)*100,y=h+8+n(k+30)*34,t=14+n(k+40)*16
        g.fillStyle=i%4===1?'#e9e6dc':'#5b4634';g.fillRect(x-1,y-t,2,t)
        g.fillStyle=['#4e7a3c','#c58a2e','#3f6a48','#8fa04a'][(i+k)%4]
        for(let q=0;q<4;q++){g.beginPath();g.arc(x+(n(k*9+q)-.5)*13,y-t-(n(k*9+q+4))*10,5,0,7);g.fill()}
      }
    }
    g.restore()
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return saved=new T.MeshStandardMaterial({map,roughness:.72})
}

function stands(w:World,s:Site,out:T.Group){
  const position:number[]=[],uv:number[]=[],frame=0x5b4028
  for(const [i,[x,z,yaw]] of boards.entries()){
    const y=w.ground(x,z),c=Math.cos(yaw),v=Math.sin(yaw)
    s.at(x,y,z,yaw)
    s.put(0,1.12,0,2.3,1.85,.05,i%4===2?0x6d7f6b:0xcdbb9a)
    for(const d of [-1,1]){
      s.put(d*1.08,1,0,.07,2.1,.07,0x7a5c3e)
      s.put(d*1.08,.04,0,.08,.08,.75,0x7a5c3e)
    }
    // Two rows on each board, now and then one large canvas.
    const large=i%5===1
    const hung=large?[[0,1.2,1.5,1.1]]:[[-.72,1.62,.62,.5],[.02,1.62,.7,.54],[.76,1.6,.6,.62],[-.6,.86,.84,.66],[.5,.86,1,.68]]
    for(const [k,[a,h,l,t]] of hung.entries()){
      if((i*7+k*3)%11===0)continue
      const n=(i*5+k*3)%(cols*rows)
      s.put(a,h,.045,l,t,.04,(i+k)%3?frame:0xb8923f)
      const [px,py,d]=[l/2-.045,t/2-.045,.07],q=[[-px,-py],[px,-py],[px,py],[-px,py]]
      for(const j of [0,1,2,0,2,3]){
        const lx=a+q[j][0],ly=h+q[j][1]
        position.push(x+lx*c+d*v,y+ly,z-lx*v+d*c)
        uv.push((n%cols+(j===1||j===2?.99:.01))/cols,1-(Math.floor(n/cols)+(j>1?.01:.99))/rows)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,pictures())
  mesh.receiveShadow=true
  out.add(mesh)
}

function rides(w:World,s:Site){
  for(const [x,z,yaw,tint] of toyCars){
    s.at(x,w.ground(x,z),z,yaw)
    s.put(0,.3,0,.56,.2,1.12,tint);s.put(0,.45,-.38,.5,.14,.32,tint);s.put(0,.43,.4,.5,.08,.3,tint)
    s.put(0,.44,-.14,.4,.3,.08,0x2a2a2c);s.put(0,.55,.2,.44,.16,.02,0x9fb4bd)
    for(const a of [-1,1])for(const b of [-1,1])s.put(a*.28,.15,b*.36,.3,.1,.3,0x202123,round,undefined,0,side)
  }
  const [x,z]=toyTent
  s.at(x,w.ground(x,z),z,.6)
  s.put(0,1.15,0,.05,2.3,.05,0xd9dcdd,round)
  s.put(0,2.25,0,2.5,.45,2.5,0xc23a34,shade)
  s.put(.5,.36,0,.5,.72,.5,0xd8d3c6)
}
const shade=new T.ConeGeometry(.5,1,8)

export function vernissage(w:World,s:Site,out:T.Group){stands(w,s,out);rides(w,s)}
