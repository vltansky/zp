import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {uploadOnce} from '../uploadOnce.ts'

export const box=new T.BoxGeometry(),rod=new T.CylinderGeometry(.5,.5,1,6),ring=new T.TorusGeometry(.5,.08,5,14)
// Open ends are hidden inside the fence posts.
export const pole=new T.CylinderGeometry(.5,.5,1,5,1,true)
export const disc=new T.CylinderGeometry(.5,.5,1,14)
// One pointed palisade log, 1 m tall and 1 m thick before scaling.
export const stake=new T.LatheGeometry([[.5,0],[.5,.9],[0,1]].map(([r,y])=>new T.Vector2(r,y)),5)

function shape(points:number[],uv:number[]){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}
type V=readonly [number,number,number]
class Faces {
  points:number[]=[]
  uv:number[]=[]
  colors:number[]=[]
  quad(a:V,b:V,c:V,d:V,t:readonly number[]=[0,0,1,0,1,1,0,1],shade=1){
    this.points.push(...a,...b,...c,...a,...c,...d)
    this.uv.push(t[0],t[1],t[2],t[3],t[4],t[5],t[0],t[1],t[4],t[5],t[6],t[7])
    for(let i=0;i<6;i++)this.colors.push(shade,shade,shade*.97)
  }
  finish(){return shape(this.points,this.uv)}
}

/** Unit roof: eaves at y 0, ridge along x at y 1. Half ridge .5 gives a gable. */
function roof(half:number){
  const f=new Faces(),l:V=[-half,1,0],r:V=[half,1,0]
  const a:V=[-.5,0,.5],b:V=[.5,0,.5],c:V=[.5,0,-.5],d:V=[-.5,0,-.5]
  const top=.5-half,t=[0,0,2,0,2-2*top,1,2*top,1]
  f.quad(a,b,r,l,t);f.quad(c,d,l,r,t)
  f.quad(b,c,r,r,[0,0,1,0,.5,1,.5,1]);f.quad(d,a,l,l,[0,0,1,0,.5,1,.5,1])
  f.quad(d,c,b,a,[0,0,.1,0,.1,.1,0,.1])
  return f.finish()
}
export const hipped=roof(.3),gabled=roof(.5)

function canvas(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d')!)
  const map=uploadOnce(new T.CanvasTexture(c))
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
// Repeatable noise. The pictures must not change between visits.
const noise=(i:number)=>{const v=Math.sin(i*127.1)*43758.5;return v-Math.floor(v)}
const grey=(v:number)=>`rgb(${v|0},${v|0},${v*.98|0})`

/** Ten log courses per texture height. */
export const logs=new T.MeshStandardMaterial({roughness:.93,map:canvas(128,160,g=>{
  for(let i=0;i<10;i++)for(let y=0;y<16;y++){
    const round=Math.sin((y+.5)/16*Math.PI)
    g.fillStyle=grey(70+round*140-noise(i)*35);g.fillRect(0,i*16+y,128,1)
  }
  for(let i=0;i<260;i++){
    g.fillStyle=i%3?'#2a1f1830':'#fff2dc22';g.fillRect(noise(i)*128,noise(i+300)*160,8+noise(i+600)*34,1)
  }
})})
export const planks=new T.MeshStandardMaterial({roughness:.93,map:canvas(128,128,g=>{
  for(let i=0;i<8;i++){
    g.fillStyle=grey(165+noise(i+9)*65);g.fillRect(i*16,0,16,128)
    g.fillStyle='#2e241c';g.fillRect(i*16,0,1,128)
  }
  for(let i=0;i<200;i++){g.fillStyle='#2a1f1828';g.fillRect(noise(i)*128,noise(i+300)*128,1,8+noise(i+600)*40)}
})})
export const thatch=new T.MeshStandardMaterial({roughness:1,map:canvas(256,128,g=>{
  g.fillStyle='#b9b4a8';g.fillRect(0,0,256,128)
  for(let i=0;i<2600;i++){
    g.fillStyle=i%2?'#4a443a55':'#fffaec55'
    g.fillRect(noise(i)*256,noise(i+5000)*128,1,5+noise(i+9000)*16)
  }
  // Each course of straw ends in a shaded lip.
  for(let y=0;y<128;y+=16){g.fillStyle='#3a2e2044';g.fillRect(0,y+13,256,3)}
})})
export const matte=new T.MeshStandardMaterial({roughness:.9})
export const steel=new T.MeshStandardMaterial({roughness:.62,metalness:.25})
export const corrugated=new T.MeshStandardMaterial({roughness:.58,metalness:.3,side:T.DoubleSide,map:canvas(128,8,g=>{
  for(let x=0;x<128;x++){
    g.fillStyle=grey(185+60*Math.sin(x/16*Math.PI*2));g.fillRect(x,0,1,8)
  }
})})
export const hullWood=new T.MeshStandardMaterial({roughness:.88,vertexColors:true,side:T.DoubleSide})

const signs=['Кінний театр «Запорозькі козаки»','Музей судноплавства','Корчма']
export const signboard=new T.MeshStandardMaterial({roughness:.9,map:canvas(512,192,g=>{
  g.textAlign='center';g.textBaseline='middle'
  signs.forEach((title,i)=>{
    g.fillStyle=i===1?'#e6e4da':'#6b4d31';g.fillRect(0,i*64,512,64)
    g.strokeStyle=i===1?'#33567c':'#d9bd86';g.lineWidth=4;g.strokeRect(5,i*64+5,502,54)
    g.fillStyle=i===1?'#24466c':'#f3dfb2';g.font=`bold ${i?40:28}px Georgia`
    g.fillText(title,256,i*64+33,480)
  })
})})
export const boards=signs.map((_,i)=>{
  const g=new T.PlaneGeometry(),uv=g.attributes.uv
  for(let k=0;k<4;k++)uv.setY(k,1-(i+1-uv.getY(k))/3)
  return g
})

/** Shell in metres: x along the ridge from the door end, floor at y 0. */
export function hangarShell({length:l,width:w,eave,ridge,door,lintel}:Record<'length'|'width'|'eave'|'ridge'|'door'|'lintel',number>){
  const f=new Faces(),low=-1.5,h=w/2
  const sheet=(a:V,b:V,c:V,d:V,span:number)=>f.quad(a,b,c,d,[0,0,span/2,0,span/2,1,0,1])
  for(const z of [-h,h])sheet([0,low,z],[l,low,z],[l,eave,z],[0,eave,z],l)
  for(const s of [-1,1])sheet([-.5,eave-.12,s*(h+.35)],[l+.5,eave-.12,s*(h+.35)],[l+.5,ridge,0],[-.5,ridge,0],l+1)
  sheet([l,low,-h],[l,low,h],[l,eave,h],[l,eave,-h],w)
  for(const s of [-1,1])sheet([0,low,s*h],[0,low,s*door],[0,eave,s*door],[0,eave,s*h],h-door)
  sheet([0,lintel,-door],[0,lintel,door],[0,eave,door],[0,eave,-door],door*2)
  for(const x of [0,l]){
    const at=(z:number):V=>[x,eave+(ridge-eave)*(1-Math.abs(z)/h),z]
    sheet([x,eave,-h],[x,eave,0],at(0),at(-h),h);sheet([x,eave,0],[x,eave,h],at(h),at(0),h)
  }
  return f.finish()
}

/** Unit wooden hull with its bow at +x. A gap leaves ribs where planks are lost. */
export function hull(gaps:boolean){
  const f=new Faces(),n=18,strakes=10
  const at=(i:number,k:number,side:number,out=1):V=>{
    const t=i/n*2-1,q=k/strakes,end=Math.abs(t)
    const beam=.5*(1-(t>0?.94:.42)*Math.pow(end,t>0?2.4:4)),keel=.3*Math.pow(end,5),rail=.82+.18*t*t
    return [t/2,keel+(rail-keel)*Math.pow(q,1.5),side*beam*Math.pow(q,.5)*out]
  }
  for(const side of [-1,1]){
    for(let i=0;i<n;i++)for(let k=0;k<strakes;k++){
      if(gaps&&i>4&&i<16&&(k>3&&k<7||k===7&&i>9))continue
      f.quad(at(i,k,side),at(i+1,k,side),at(i+1,k+1,side),at(i,k+1,side),undefined,k<4?.3+noise(k)*.14:.5+noise(k*3+(i+k*2>>2)*7)*.5)
    }
    for(let i=1;i<n;i+=2)for(let k=0;k<strakes;k++){
      const a=at(i,k,side,.95),b=at(i,k+1,side,.95),lift=k===strakes-1?.12:0
      f.quad(a,[a[0]+.016,a[1],a[2]],[b[0]+.016,b[1]+lift,b[2]],[b[0],b[1]+lift,b[2]],undefined,.42)
    }
  }
  // Flat stern of planks closes the after end.
  for(let k=0;k<strakes;k++)f.quad(at(0,k,-1),at(0,k,1),at(0,k+1,1),at(0,k+1,-1),undefined,.4+noise(k+50)*.25)
  const g=f.finish()
  g.setAttribute('color',new T.Float32BufferAttribute(f.colors,3))
  return g
}

export const sand=new T.MeshStandardMaterial({roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,map:canvas(256,256,g=>{
  g.fillStyle='#a8967a';g.fillRect(0,0,256,256)
  for(let i=0;i<5200;i++){
    g.fillStyle=i%2?'#6f5f4840':'#d8c8a840'
    g.fillRect(noise(i)*256,noise(i+7000)*256,1+noise(i+3000)*4,1+noise(i+11000)*2)
  }
})})
/** Grid draped on the ground. `at` maps two unit steps to a world point about the centre. */
export function drape(columns:number,rows:number,at:(a:number,b:number)=>V){
  const points:number[]=[],uv:number[]=[],index:number[]=[]
  for(let i=0;i<=columns;i++)for(let j=0;j<=rows;j++){
    const p=at(i/columns,j/rows)
    points.push(...p);uv.push(p[0]/5,p[2]/5)
    if(i&&j){
      const d=points.length/3-1,c=d-1,b=d-rows-1,a=b-1
      index.push(a,d,b,a,c,d)
    }
  }
  const g=shape(points,uv)
  g.setIndex(index);g.computeVertexNormals()
  return g
}
