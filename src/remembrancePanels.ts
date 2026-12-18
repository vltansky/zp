import * as T from 'three'
import type {Cell,World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import {remembrance} from './remembrance.ts'
import {uploadOnce} from './uploadOnce.ts'

const plane=new T.PlaneGeometry()
let enamel:T.MeshStandardMaterial|undefined
function panelMaterial(){
  // One atlas shared across streamed pages. Portraits and personal data
  // are intentionally represented by a small abstract commemorative motif.
  if(enamel)return enamel
  const c=document.createElement('canvas')
  c.width=2016;c.height=576
  const g=c.getContext('2d')!
  g.fillStyle='#e3e4df'
  g.fillRect(0,0,c.width,c.height)
  for(let i=0;i<21;i++)for(let j=0;j<4;j++){
    const x=i*96+48,y=j*144+62
    if(i<20&&j<3)g.clearRect(x+28,y+59,40,22)
    g.fillStyle=['#46575c','#45504c','#585853','#5c6253'][(i*7+j*3+i*j)%4]
    g.fillRect(x-30,y-47,60,80)
    g.fillStyle='#c6b692'
    g.beginPath()
    g.arc(x,y-19,13,0,Math.PI*2)
    g.fill()
    g.beginPath()
    g.ellipse(x,y+24,25,22,0,Math.PI,2*Math.PI)
    g.fill()
    g.fillRect(x-25,y+23,50,9)
    g.fillStyle='#393f43'
    g.fillRect(x-28,y+39,56,4)
    g.fillRect(x-15,y+47,30,3)
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  enamel=new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.4})
  return enamel
}

export function remembrancePanels(batch:Batch,w:World,c:Cell,near:boolean,blocks:Blocker[]){
  for(const {x,z,dx,dz,way} of remembrance(w,c)){
    const a=-Math.atan2(dz,dx),side=way===1531883634?1:-1
    const y=w.height(x,z)
    const frame=0x777b7b
    const part=(u:number,h:number,v:number,width:number,height:number,depth:number,color:number)=>{
      batch.block(x+dx*u-dz*v*side,y+h,z+dz*u+dx*v*side,width,height,depth,color,a)
    }
    batch.stamp(plane,panelMaterial(),x,y+1.37,z,7.35,2.1,1,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a),0xffffff)
    for(const h of [.29,2.45])part(0,h,0,7.46,.065,.115,frame)
    for(const sign of [-1,1]){
      part(sign*3.71,1.08,0,.075,2.78,.105,frame)
      part(sign*3.52,.02,0,.54,.25,.46,0x757670)
    }
    if(!near)continue
    batch.shadow(x,y,z,4,.62,a)
    for(let i=-15;i<=15;i++)blocks.push([x+dx*i*.24,z+dz*i*.24,.145])
    for(const u of [-2.24,.6]){
      part(u,.42,.33,1.8,.065,.48,0x393d40)
      for(const sign of [-1,1])part(u+sign*.82,.17,.33,.04,.53,.04,frame)
      for(let i=0;i<5;i++){
        const k=u-.62+i*.19
        part(k,.515,.38,.106,.135,.106,i%2?0x972924:0xe6af3d)
        part(k,.592,.38,.115,.026,.115,0xdcc99c)
      }
      for(let i=0;i<9;i++){
        const v=.23+i%3*.094
        part(u+.33,.48,v,.78,.042,.033,0x375b30)
        part(u+.49+i%4*.082,.53+Math.floor(i/3)*.045,v,.105,.096,.093,[0xd7a431,0x3863ad,0xe5dfce][i%3])
      }
      for(let i=-3;i<=3;i++)blocks.push([x+dx*(u+i*.24)-dz*.31*side,z+dz*(u+i*.24)+dx*.31*side,.24])
    }
  }
}
