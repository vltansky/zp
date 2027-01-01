import {hoistFlag} from './flagCloth.ts'
import * as T from 'three'
import {aisle,aisles,arenaCentre,arenaDisplay,arenaFence,arenaLevel,arenaTilt,boxes,columnGap,flight,flightLength,galleries,galleryPosts,
  masts,office,rise,rowsEnd,seatTop,shelters,standPoint,stands,tread,walkway,type ScoreInfo,type Stand} from './arenaPlan.ts'
import {device} from './deviceProfile.ts'
import {goal,pitchPaint} from './football.ts'
import type {World} from './geography.ts'
import type {Site} from './landmarks.ts'
import type {Point} from './types.ts'
import {texture} from './surface.ts'
import plaster from '../assets/plaster_wall_diffuse.png'
import {uploadOnce} from './uploadOnce.ts'

const concreteGrey=0xb6b1a6,steel=0x7d8386,truss=0x8a4a44,blue=0x1f5fb4,yellow=0xd39a35
// Rails and struts: five open sides and no shadow pass.
const pipe=new T.CylinderGeometry(.5,.5,1,5,1,true)
const thin=new T.MeshStandardMaterial({roughness:.6});thin.userData.noShadow=true
const small=new T.BoxGeometry()
function rod(site:Site,p:V3,q:V3,d:number,tint:number){
  const base=site.coating
  site.coating=thin;site.bar(...p,...q,d,tint,pipe);site.coating=base
}
type V3=[x:number,y:number,z:number]

// Large sheets merge into one mesh per material. Texture coordinates are metres.
class Sheets {
  private p:number[]=[];private uv:number[]=[];private c:number[]=[]
  private tint=new T.Color()
  quad(a:V3,b:V3,c:V3,d:V3,tint:number,uv?:[number,number,number,number]){
    const w=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),h=Math.hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2])
    const [l,t,r,m]=uv??[0,0,w,h]
    this.tint.set(tint)
    for(const [q,u,v] of [[a,l,t],[b,r,t],[c,r,m],[a,l,t],[c,r,m],[d,l,m]] as [V3,number,number][]){
      this.p.push(...q);this.uv.push(u,v);this.c.push(this.tint.r,this.tint.g,this.tint.b)
    }
  }
  mesh(material:T.Material,shadow=true){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.computeVertexNormals();g.computeBoundingSphere()
    const m=new T.Mesh(g,material)
    m.position.set(arenaCentre[0],arenaLevel,arenaCentre[1]);m.rotation.y=arenaTilt
    m.castShadow=shadow;m.receiveShadow=true
    return m
  }
}
function canvasMap(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void,repeat?:Point){
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d')!
  const scale=w>512?Math.min(1,device.textureSize/2048):1
  canvas.width=w*scale;canvas.height=h*scale;g.scale(scale,scale)
  draw(g)
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,device.anisotropy)
  if(repeat){map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(...repeat)}
  return map
}
const sheet=(map:T.Texture|null,roughness:number,metalness=0)=>
  new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness,metalness})

// Profiled steel, ribs along the first texture axis every 25 cm.
const ribs=()=>canvasMap(8,64,g=>{
  for(let i=0;i<64;i++){
    const k=i%32,v=k<4?168:k<18?250:k<22?205:228
    g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(0,i,8,1)
  }
},[1,2])
// Facade cassettes 1.2 × 0.6 m with dark joints.
const cassettes=()=>canvasMap(128,64,g=>{
  g.fillStyle='#fff';g.fillRect(0,0,128,64)
  g.fillStyle='#e9ecee';g.fillRect(64,0,64,64)
  g.fillStyle='#8b9094';g.fillRect(0,62,128,2);g.fillRect(62,0,2,64);g.fillRect(126,0,2,64)
},[.42,.84])
const glazing=()=>canvasMap(128,128,g=>{
  const sky=g.createLinearGradient(0,0,0,128)
  sky.addColorStop(0,'#5c7588');sky.addColorStop(1,'#26333d')
  g.fillStyle=sky;g.fillRect(0,0,128,128)
  g.fillStyle='#c5cacc';g.fillRect(0,0,128,5);g.fillRect(0,0,5,128);g.fillRect(0,86,128,3)
},[1/1.5,1/1.7])
// One seat with the gap to its neighbour. The cutout stays solid in the distance.
const seatMap=()=>canvasMap(64,64,g=>{
  const shade=g.createLinearGradient(0,0,0,64)
  shade.addColorStop(0,'#fff');shade.addColorStop(.7,'#d5d5d5');shade.addColorStop(1,'#8f8f8f')
  g.fillStyle=shade;g.beginPath();g.roundRect(4,0,56,64,10);g.fill()
},[1/.52,1])

// Printed boards share one sheet: 16 sector plates, the beer board of 2015 and the score.
const cells={board:[0,.5,.75,.75],crest:[0,.75,.5,1],score:[.5,.75,1,1],poster:[.75,.5,1,.75],fans:[0,.125,1,.25],letters:[0,0,1,.125]} as const
const plate=(n:number)=>[(n%8)/8,.25+Math.floor(n/8)*.125,(n%8+1)/8,.375+Math.floor(n/8)*.125] as const
function drawPrints(g:CanvasRenderingContext2D,home=0,away=0,info?:ScoreInfo){
  g.fillStyle='#fff';g.fillRect(0,0,1024,1024)
  g.textAlign='center';g.textBaseline='middle'
  const box=([l,t,r,b]:readonly [number,number,number,number],fill:string)=>{
    g.fillStyle=fill;g.fillRect(l*1024,(1-b)*1024,(r-l)*1024,(b-t)*1024)
    return [(l+r)*512,(1-(t+b)/2)*1024] as const
  }
  for(let n=0;n<16;n++){
    const [x,y]=box(plate(n),'#f3f4f0'),ink=n<8?'#2f9462':'#2c70b8'
    g.fillStyle=ink;g.beginPath();g.arc(x,y,44,0,7);g.fill()
    g.fillStyle='#fff';g.font='bold 56px Arial';g.fillText(String(n+1),x,y+3)
  }
  let [x,y]=box(cells.board,'#1c56a8')
  g.fillStyle='#fff';g.font='bold 66px Arial';g.fillText('АРЕНА ГАРНОГО',x+90,y-42);g.fillText('НАСТРОЮ',x+90,y+44)
  g.fillStyle='#10294f';g.fillRect(24,y-70,176,140)
  g.fillStyle='#e6d9a4';g.font='italic bold 38px Georgia';g.fillText('Славутич',112,y-18)
  g.font='bold 32px Arial';g.fillText('АРЕНА',112,y+32)
  ;[x,y]=box(cells.crest,'#4b4038')
  g.fillStyle='#e9dfbd';g.font='italic bold 104px Georgia';g.fillText('Славутич',x,y-44)
  g.fillStyle='#4f8d8a';g.fillRect(x-200,y+30,400,78)
  g.fillStyle='#e9dfbd';g.font='bold 70px Arial';g.fillText('АРЕНА',x-20,y+71)
  ;[x,y]=box(cells.score,'#0b0d0f')
  if(info){
    // A scripted match: both names, the score, and the clock or the break below.
    g.fillStyle='#e8a33a';g.font='bold 44px Arial'
    g.fillText(info.homeName??'',x-124,y-84,220);g.fillText(info.awayName??'',x+124,y-84,220)
    g.fillStyle='#fff';g.font='bold 104px Arial';g.fillText(home+' : '+away,x,y+2)
    g.fillStyle='#e8a33a';g.font='bold 46px Arial';g.fillText(info.clock??'',x,y+84,460)
    if(info.subtitle){g.fillStyle='#8d959c';g.font='bold 20px Arial';g.fillText(info.subtitle,x,y+117,480)}
  }else{
    g.fillStyle='#e8a33a';g.font='bold 46px Arial';g.fillText('МЕТАЛУРГ',x-120,y-64);g.fillText('ГОСТІ',x+140,y-64)
    g.font='bold 120px Arial';g.fillText(home+' : '+away,x,y+40)
  }
  ;[x,y]=box(cells.poster,'#4a3f9c')
  g.fillStyle='#fff';g.font='italic bold 52px Georgia';g.fillText('Славутич',x,y-26)
  g.font='bold 34px Arial';g.fillText('АРЕНА',x,y+34)
  // Cloths of the home supporters: yellow on black, and red and yellow fields.
  // Drawn afresh from match photographs of 2015, without the club's crest.
  ;[x,y]=box(cells.fans,'#15120f')
  g.fillStyle='#e8c22a';g.font='bold 104px Arial';g.fillText('МЕТАЛУРГ НАЗАВЖДИ',x,y+6,980)
  g.fillRect(0,y-64,1024,7);g.fillRect(0,y+57,1024,7)
  ;[x,y]=box(cells.letters,'#15120f')
  for(const [i,c] of [...'ФКМЗ'].entries()){
    g.fillStyle=i%2?'#e8c22a':'#b3201f';g.fillRect(6+i*256,y-58,244,116)
    g.fillStyle='#15120f';g.font='bold 100px Arial';g.fillText(c,128+i*256,y+6)
  }
}
function prints(w:World){
  const map=canvasMap(1024,1024,drawPrints),canvas=map.image as HTMLCanvasElement,width=canvas.width
  arenaDisplay.set(w,(home,away,info)=>{
    // uploadOnce clears mobile canvases. Restore the same scaled sheet
    // for the score change and release its pixels again after upload.
    if(!canvas.width){
      canvas.width=canvas.height=width
      canvas.getContext('2d')!.scale(width/1024,width/1024)
      uploadOnce(map)
    }
    drawPrints(canvas.getContext('2d')!,home,away,info)
    map.needsUpdate=true
  })
  return map
}

function terraces(s:Stand,site:Site,solid:Sheets,seats:Sheets,metal:Sheets){
  const at=(a:number,h:number,d:number):V3=>{const [u,v]=standPoint(s,a,d);return [u,h,v]}
  const steps=aisles(s),end=rowsEnd(s),top=seatTop(s),{half}=s
  // Front wall, walkway, treads and risers run the full length.
  solid.quad(at(-half,0,0),at(half,0,0),at(half,s.base,0),at(-half,s.base,0),0xc4c0b6)
  solid.quad(at(-half,s.base,0),at(half,s.base,0),at(half,s.base,walkway),at(-half,s.base,walkway),0x93908a)
  for(let r=0;r<s.rows;r++){
    const d=walkway+r*tread,h=s.base+r*rise
    solid.quad(at(-half,h,d),at(half,h,d),at(half,h+rise,d),at(-half,h+rise,d),0xa29e95)
    solid.quad(at(-half,h+rise,d),at(half,h+rise,d),at(half,h+rise,d+tread),at(-half,h+rise,d+tread),0x9a968e)
  }
  if(s.back>end)solid.quad(at(-half,top,end),at(half,top,end),at(half,top,s.back),at(-half,top,s.back),0x93908a)
  // The rake is closed at both ends, up to the steel skin of the outer side.
  const shell=s.back-1.2
  for(const side of [-half,half])for(let r=0;r<s.rows;r+=3){
    const d=walkway+r*tread,e=Math.min(end,shell,d+3*tread),h=s.base+r*rise,g=s.base+Math.min(s.rows,r+3)*rise
    solid.quad(at(side,0,d),at(side,0,e),at(side,g+.9,e),at(side,h+.9,d),0xaeb0ae)
  }
  for(const side of [-half,half])if(shell>end)solid.quad(at(side,0,end),at(side,0,shell),at(side,top+.9,shell),at(side,top+.9,end),0xaeb0ae)
  const cream=0xe7dab0,orange=0xd56f45,west=s.name==='west'
  for(let k=1;k<steps.length;k++){
    const l=steps[k-1]+aisle/2,r=steps[k]-aisle/2,n=Math.floor((r-l)/.52),half=n*.26,m=(l+r)/2
    for(let j=0;j<s.rows;j++){
      const d=walkway+j*tread+.3,h=s.base+(j+1)*rise
      const tint=west&&j<10&&Math.abs(m-boxes.middle)<14?orange:cream
      const w=n*.52,uv=(t:number,b:number):[number,number,number,number]=>[0,t,w,b]
      seats.quad(at(m-half,h+.40,d),at(m+half,h+.40,d),at(m+half,h+.43,d+.4),at(m-half,h+.43,d+.4),tint,uv(.45,.95))
      seats.quad(at(m-half,h+.43,d+.4),at(m+half,h+.43,d+.4),at(m+half,h+.82,d+.47),at(m-half,h+.82,d+.47),tint,uv(.3,1))
    }
  }
  // Painted half steps and their handrails.
  for(const a of steps){
    for(let r=0;r<s.rows;r++)for(const j of [0,1]){
      const [u,v]=standPoint(s,a,walkway+r*tread+(j+.5)*tread/2)
      const h=s.base+(r+1+j/2)*rise
      if(west||s.name==='east')site.put(u,h-.12,v,tread/2,.26,aisle-.16,yellow)
      else site.put(u,h-.12,v,aisle-.16,.26,tread/2,yellow)
    }
    for(const side of [-.7,.7])for(let r=1;r<s.rows-1;r+=3){
      const p=at(a+side,s.base+r*rise+.95,walkway+r*tread),q=at(a+side,s.base+(r+2)*rise+.95,walkway+(r+2)*tread)
      rod(site,p,q,.05,0x4e565c)
      rod(site,[p[0],p[1]-.9,p[2]],p,.05,0x4e565c)
      rod(site,[q[0],q[1]-.9,q[2]],q,.05,0x4e565c)
    }
  }
  // Rail along the front wall, open where a flight comes up from the track.
  const rail=(a:number,b:number,d:number,h=s.base,h2=h)=>{
    const n=Math.max(1,Math.round(Math.abs(b-a)/2.6))
    for(const up of [.55,1.05]){const p=at(a,h+up,d),q=at(b,h2+up,d);rod(site,p,q,.045,0x59636a)}
    for(let i=0;i<=n;i++){const t=i/n,y=h+(h2-h)*t,p=at(a+(b-a)*t,y,d);rod(site,p,[p[0],y+1.05,p[2]],.045,0x59636a)}
  }
  let from=-half
  for(const k of s.stairs){
    const a=steps[k],foot=a+.8+flightLength(s),count=Math.round(s.base/.17)
    rail(from,a-.8,0);from=a+.8
    solid.quad(at(a-.8,s.base,-1.5),at(a+.8,s.base,-1.5),at(a+.8,s.base,0),at(a-.8,s.base,0),0x93908a)
    solid.quad(at(a-.8,0,-1.5),at(a+.8,0,-1.5),at(a+.8,s.base,-1.5),at(a-.8,s.base,-1.5),0xbab6ac)
    solid.quad(at(a-.8,0,-1.5),at(a-.8,0,0),at(a-.8,s.base,0),at(a-.8,s.base,-1.5),0xbab6ac)
    for(let i=0;i<count;i++){
      const h=s.base-(i+.5)*s.base/count,b=a+.8+(i+.5)*(foot-a-.8)/count,[u,v]=standPoint(s,b,-.75),run=(foot-a-.8)/count
      if(west||s.name==='east')site.put(u,h/2,v,1.5,h,run,0xaaa69c)
      else site.put(u,h/2,v,run,h,1.5,0xaaa69c)
    }
    rail(a-.8,a+.8,-1.5);rail(a+.8,foot,-1.5,s.base,0)
  }
  rail(from,half,0)
  // The outer side: a low service floor, columns and a bulging steel skin.
  const cap=west?17.2:s.name==='east'?18.4:16.4,out=s.back
  solid.quad(at(-half,0,shell),at(half,0,shell),at(half,4,shell),at(-half,4,shell),0xb9bcbd)
  metal.quad(at(-half,4,shell+.05),at(half,4,shell+.05),at(half,5.8,shell+.05),at(-half,5.8,shell+.05),blue)
  const skin:[number,number][]=[[shell+.06,4.9],[out-.5,5.9],[out+.1,7.6],[out+.5,9.9],[out+.76,12.6],[out+.8,cap-.2]]
  for(const [i,[d,h]] of skin.entries()){
    if(!i)continue
    const [e,g]=skin[i-1]
    metal.quad(at(-half,g,e),at(half,g,e),at(half,h,d),at(-half,h,d),0xa2a3a1)
    for(const side of [-half,half])metal.quad(at(side,g,e),at(side,g,shell),at(side,h,shell),at(side,h,d),0xa2a3a1)
  }
  if(!west){
    metal.quad(at(-half,top,out),at(half,top,out),at(half,cap,out),at(-half,cap,out),0xa9aaa8)
    for(const side of [-half,half])metal.quad(at(side,top,shell),at(side,top,out),at(side,cap,out),at(side,top+1.6,shell),0xa9aaa8)
  }
  const gap=columnGap(s),n=Math.round((2*half-1.2)/gap)
  for(let i=0;i<=n;i++){
    const a=-half+.6+i*gap
    if(west&&Math.abs(a-boxes.middle)<boxes.half+2)continue
    const [u,,v]=at(a,0,out+.8)
    site.put(u,5,v,.62,10,.62,concreteGrey);site.put(u,1.1,v,1.25,2.2,1.25,0xc2bdb1)
    for(let j=2;j<skin.length;j++){
      const [d,h]=skin[j],[e,g]=skin[j-1]
      rod(site,at(a,g,e+.06),at(a,h,d+.06),.42,0x3b3d3f)
    }
  }
  return {at,cap,columns:n,gap}
}

function roof(at:(a:number,h:number,d:number)=>V3,metal:Sheets,site:Site,a0:number,a1:number,front:Point,back:Point,rib=6.8){
  const [d0,h0]=front,[d1,h1]=back,thick=.22
  // Ribs run with the slope: hand the quad over with its first edge along it.
  const strip=(h:number,tint:number)=>metal.quad(at(a0,h1+h,d1),at(a0,h0+h,d0),at(a1,h0+h,d0),at(a1,h1+h,d1),tint)
  strip(thick,blue);strip(0,0xa8a596)
  metal.quad(at(a0,h0-.25,d0),at(a1,h0-.25,d0),at(a1,h0+.35,d0),at(a0,h0+.35,d0),0x8f9698)
  metal.quad(at(a0,h1-.1,d1),at(a1,h1-.1,d1),at(a1,h1+.3,d1),at(a0,h1+.3,d1),blue)
  const n=Math.max(2,Math.round((a1-a0)/rib)),slope=(d:number)=>h0+(h1-h0)*(d-d0)/(d1-d0)
  for(let i=0;i<=n;i++){
    const a=a0+(a1-a0)*i/n,mid=(d0+d1)/2,low=1.7
    rod(site,at(a,h0-.15,d0),at(a,h1-.15,d1),.2,truss)
    rod(site,at(a,h0-.15,d0),at(a,slope(mid)-low,mid),.14,truss)
    rod(site,at(a,slope(mid)-low,mid),at(a,h1-low,d1),.16,0x555a5d)
    for(let k=0;k<4;k++){
      const p=mid+(d1-mid)*k/4,q=mid+(d1-mid)*(k+1)/4
      rod(site,at(a,slope(p)-(k%2?.15:low),p),at(a,slope(q)-(k%2?low:.15),q),.09,0x555a5d)
    }
  }
  for(let k=1;k<6;k++){const d=d0+(d1-d0)*k/6;rod(site,at(a0,slope(d)-.12,d),at(a1,slope(d)-.12,d),.1,truss)}
  // Guard rail and the lamp groups on the leading edge.
  for(const up of [.6,1.1])rod(site,at(a0,h0+up,d0+.4),at(a1,h0+up,d0+.4),.05,0xc6cacb)
  for(let a=a0;a<=a1;a+=2)rod(site,at(a,h0+.2,d0+.4),at(a,h0+1.1,d0+.4),.05,0xc6cacb)
  for(let i=0;i<n;i++)for(const j of [-1.1,0,1.1]){
    const [u,h,v]=at(a0+(a1-a0)*(i+.5)/n+j,h0+1.5,d0+.2)
    site.put(u,h,v,.62,.62,.62,0xd9dbd6,small,thin)
  }
}

export function slavutychArena(w:World,site:Site,out:T.Group){
  const solid=new Sheets(),metal=new Sheets(),seats=new Sheets(),glass=new Sheets(),panels=new Sheets(),print=new Sheets(),ground=new Sheets()
  site.at(arenaCentre[0],arenaLevel,arenaCentre[1],arenaTilt)
  // Terracotta track surround, then the pitch with its long axis north to south.
  ground.quad([-42,.03,-62],[42,.03,-62],[42,.03,62],[-42,.03,62],0xa9512f)
  site.at(arenaCentre[0],arenaLevel,arenaCentre[1],arenaTilt+Math.PI/2)
  site.put(0,.06,0,111,1,72,0xffffff,new T.PlaneGeometry().rotateX(-Math.PI/2),pitchPaint(55.5,36,false))
  for(const side of [-1,1])goal(site,side*52.5,3.66,side,false)
  for(const x of [-52.5,52.5])for(const z of [-34,34]){
    site.bar(x,.04,z,x,1.6,z,.04,0xe7ded1);site.put(x+.16,1.46,z,.32,.26,.03,0xed7a32)
  }
  site.at(arenaCentre[0],arenaLevel,arenaCentre[1],arenaTilt)

  for(const s of stands){
    const {at,cap,columns,gap}=terraces(s,site,solid,seats,metal),back=s.back
    if(s.name==='west'){
      const l=boxes.middle-boxes.half,r=boxes.middle+boxes.half,top=seatTop(s),end=rowsEnd(s)
      for(const [a,b] of [[-s.half,l],[r,s.half]] as const){
        solid.quad(at(a,top,end),at(b,top,end),at(b,top+2.9,end),at(a,top+2.9,end),0xbfbbb1)
        solid.quad(at(a,top+2.9,end),at(b,top+2.9,end),at(b,top+2.9,end+.35),at(a,top+2.9,end+.35),0xaaa69c)
        roof(at,metal,site,a,b,[2.5,22.3],[back+1,17.6])
      }
      // Two glazed storeys of boxes under the raised middle roof.
      solid.quad(at(l,top,end),at(r,top,end),at(r,20,end),at(l,20,end),0xb8b4a8)
      for(const a of [l,r])solid.quad(at(a,top,end),at(a,top,back),at(a,20,back),at(a,20,end),0xb8b4a8)
      glass.quad(at(l+5,top+.5,end-.6),at(r-5,top+.5,end-.6),at(r-5,top+2.6,end-.6),at(l+5,top+2.6,end-.6),0xffffff)
      solid.quad(at(l+4,top+2.7,end-1),at(r-4,top+2.7,end-1),at(r-4,top+2.9,end),at(l+4,top+2.9,end),0x83878a)
      for(let k=0;k<8;k++){
        const a=l+2+k*6.3
        glass.quad(at(a,16,end-.05),at(a+4.6,16,end-.05),at(a+4.6,17.9,end-.05),at(a,17.9,end-.05),0xffffff)
      }
      roof(at,metal,site,l-1,r+1,[1.5,25.2],[back+1,20.8])
      for(const a of [l-1,r+1])metal.quad(at(a,17.6,back+1),at(a,22.3,2.5),at(a,25.2,1.5),at(a,20.8,back+1),0x98a0a4)
      // Players' tunnel and the two club boards on the front wall.
      const [tu,,tv]=at(boxes.middle,0,-1.2)
      site.put(tu,1.35,tv,2.6,2.7,3.4,0x9aa2a6);site.put(tu+1.32,1.2,tv,.06,2.3,2.6,0x17191b)
      for(const a of [-s.half+7,s.half-7])print.quad(at(a+6,.7,-.1),at(a-6,.7,-.1),at(a-6,3.3,-.1),at(a+6,3.3,-.1),0xffffff,[...cells.board])
      for(let k=0;k<5;k++){
        const a=-40+k*19,[pl,pt,pr,pb]=plate(k),h=k===0||k===4?14:15.3
        print.quad(at(a+.7,h-.7,end-1.05),at(a-.7,h-.7,end-1.05),at(a-.7,h+.7,end-1.05),at(a+.7,h+.7,end-1.05),0xffffff,[pl,pt,pr,pb])
      }
    }else if(s.name==='east')roof(at,metal,site,-s.half,s.half,[8,23],[back+1.6,18.5])
    else roof(at,metal,site,-s.half,s.half,[back-1.4,17.1],[back+2.6,16.5],7)
    if(s.name!=='west'){
      // Sector plates on the columns and three groups of posters under the cap.
      const signs=s.name==='south'?[1,2,3,16,15,0,14]:s.name==='east'?[0,13,0,0,12,0,0,11,0,0,10,0,0,9]:[0,8,0,0,7,0,0,0,6]
      for(let i=0;i<=columns;i++)if(signs[i]){
        const a=-s.half+.6+i*gap,[l,t,r,b]=plate(signs[i]-1)
        print.quad(at(a-.75,6.7,back+1.15),at(a+.75,6.7,back+1.15),at(a+.75,8.2,back+1.15),at(a-.75,8.2,back+1.15),0xffffff,[l,t,r,b])
      }
      for(const i of s.name==='east'?[1,2,7,8,12,13]:[3,4,7,8]){
        const a=-s.half+.6+(i+.5)*gap
        print.quad(at(a-2.9,cap-4.6,back+.92),at(a+2.9,cap-4.6,back+.92),at(a+2.9,cap-.7,back+.92),at(a-2.9,cap-.7,back+.92),0xffffff,[...cells.poster])
      }
    }
    if(s.name==='north'){
      // The supporters' end. Which end it was is a guess; the cloths are not.
      const h=Math.min(3.1,s.base-.15)
      print.quad(at(8.6,h-2.15,-.12),at(-8.6,h-2.15,-.12),at(-8.6,h,-.12),at(8.6,h,-.12),0xffffff,[...cells.fans])
      for(const a of [-16.4,16.4])print.quad(at(a+7,h-1.7,-.12),at(a-7,h-1.7,-.12),at(a-7,h,-.12),at(a+7,h,-.12),0xffffff,[...cells.letters])
    }
    if(s.name==='south'){
      // Score screen: dark towards the pitch, white sheet towards the street.
      const d=back-1
      for(const a of [-6.5,6.5])for(const e of [d-.5,d+.9])metal.quad(at(a,17,d-.6),at(a,17,d+1),at(a,24.4,d+1),at(a,24.4,d-.6),e>d?0xf1f2f0:0xdfe1df)
      metal.quad(at(-6.5,17,d+1),at(-6.5,24.4,d+1),at(6.5,24.4,d+1),at(6.5,17,d+1),0xf4f5f3)
      metal.quad(at(-6.5,24.4,d-.6),at(6.5,24.4,d-.6),at(6.5,24.4,d+1),at(-6.5,24.4,d+1),0xe4e6e4)
      print.quad(at(6.5,17,d-.65),at(-6.5,17,d-.65),at(-6.5,24.4,d-.65),at(6.5,24.4,d-.65),0xffffff,[...cells.score])
    }
  }

  // Curved corner galleries: steel outside, terracotta inside, on round posts.
  for(const g of galleries)for(let i=1;i<g.length;i++){
    const [[a,b],[c,d]]=[g[i-1],g[i]],inner=(p:Point):Point=>{const l=Math.hypot(...p);return [p[0]*(1-2.4/l),p[1]*(1-2.4/l)]}
    const [e,f]=inner([a,b]),[j,k]=inner([c,d])
    metal.quad([a,3.3,b],[a,6.4,b],[c,6.4,d],[c,3.3,d],0xb4b7b8)
    solid.quad([a*.999,3.3,b*.999],[c*.999,3.3,d*.999],[c*.999,6.4,d*.999],[a*.999,6.4,b*.999],0xa8523a)
    solid.quad([e,3.3,f],[j,3.3,k],[j,4.6,k],[e,4.6,f],0xa8523a)
    solid.quad([a,3.3,b],[c,3.3,d],[j,3.3,k],[e,3.3,f],0x8d8a83)
  }
  for(const [u,v] of galleryPosts)site.bar(u*.985,0,v*.985,u*.985,3.3,v*.985,.45,0x8b9195)

  // Office block: cassettes, ribbon glazing in the middle bays, arched canopy.
  office.forEach((p,i)=>{
    if(!i)return
    const q=office[i-1],mid=i>=4&&i<=8,h=mid||i===3||i===9?20.6:18.4,w=Math.hypot(p[0]-q[0],p[1]-q[1])
    panels.quad([q[0],0,q[1]],[p[0],0,p[1]],[p[0],h,p[1]],[q[0],h,q[1]],0xc3c9cd)
    const n:Point=[(p[1]-q[1])/w*-.06,(p[0]-q[0])/w*.06]
    const pane=(s:number,t:number,y0:number,y1:number)=>{
      const f=(k:number,y:number):V3=>[q[0]+(p[0]-q[0])*k+n[0],y,q[1]+(p[1]-q[1])*k+n[1]]
      glass.quad(f(s,y0),f(t,y0),f(t,y1),f(s,y1),0xffffff)
    }
    if(i===6)pane(.02,.98,.3,17.4)
    else if(i===5||i===7)for(let k=0;k<5;k++)pane(.02,.98,1+k*3.6,2.9+k*3.6)
    else if(i===2||i===10)for(let k=1;k<5;k++)for(const s of [.3,.68])pane(s,s+.13,1.2+k*3.4,2.9+k*3.4)
  })
  for(const [v0,v1,u0,h] of [[-27,-15.3,-71,18.4],[16.1,28,-71,18.4],[-15.3,16.1,-78,20.6]] as const)
    solid.quad([u0,h-.5,v0],[-61,h-.5,v0],[-61,h-.5,v1],[u0,h-.5,v1],0x77797a)
  for(const v of [-15.3,16.1])panels.quad([-74.5,18,v],[-61,18,v],[-61,20.6,v],[-74.5,20.6,v],0xc3c9cd)
  print.quad([-78.4,17.3,-3.6],[-78.4,17.3,4.4],[-78.4,21.5,4.4],[-78.4,21.5,-3.6],0xffffff,[...cells.crest])
  site.put(-78.2,19.4,.4,.25,4.3,8.1,0x5a5f62)
  for(let k=0;k<10;k++){
    const t=(x:number):Point=>[Math.cos(x/10*Math.PI)*5.6+.4,2.9+Math.sin(x/10*Math.PI)*2.3]
    const [z,h]=t(k),[y,g]=t(k+1)
    glass.quad([-84,h,z],[-84,g,y],[-78,g,y],[-78,h,z],0xb9cdd2)
    for(const u of [-84,-81,-78.2])site.bar(u,h,z,u,g,y,.12,0x6d7478)
  }
  for(const z of [-5.2,6])site.bar(-83.8,0,z,-83.8,2.9,z,.2,0x8b9195)
  for(const [i,c] of [0x2b63b7,0xb8232f,0x2f9462].entries()){
    const v=-9+i*9.5
    site.bar(-85.5,0,v,-85.5,11.5,v,.1,0xd8dbdc)
    hoistFlag(site,-85.5,11.3,v,1.8,1.2,i?[c]:[c,0xf0c419],i)
  }

  // Team shelters beside the tunnel.
  for(const v of shelters){
    for(let j=0;j<9;j++)site.put(-41.2,.5,v-2.4+j*.6,.45,.5,.5,0xe9ebe8)
    site.put(-41.75,1.1,v,.05,2.1,6,0xa7bac0);site.put(-41,2.15,v,1.5,.05,6,0xa7bac0)
  }
  // Four masts, their red frames tilted to the pitch.
  for(const [u,v] of masts){
    const l=Math.hypot(u,v),f:Point=[-u/l,-v/l],r:Point=[-f[1],f[0]]
    site.put(u,.4,v,1.1,.9,1.1,concreteGrey)
    site.bar(u,0,v,u,31.5,v,.62,0xc9cdce)
    for(let h=2;h<31;h+=2.4)rod(site,[u+.5,h,v],[u+.5,h+1.7,v],.07,0x9da3a5)
    for(let k=0;k<6;k++){
      const h=31+k*1.15,o=k*.42
      const x=u+f[0]*o,z=v+f[1]*o
      site.bar(x-r[0]*1.6,h,z-r[1]*1.6,x+r[0]*1.6,h,z+r[1]*1.6,.14,0xb5333a)
      for(const j of [-1.2,-.4,.4,1.2])site.put(x+r[0]*j+f[0]*.3,h+.35,z+r[1]*j+f[1]*.3,.6,.62,.6,0xc9594f)
    }
    for(const j of [-1.6,1.6])site.bar(u+r[0]*j,30.8,v+r[1]*j,u+r[0]*j+f[0]*2.2,37.2,v+r[1]*j+f[1]*2.2,.13,0xb5333a)
  }
  // White lamp heads on the street fence posts.
  site.at(0,0,0)
  for(const line of arenaFence)for(let i=1;i<line.length;i++){
    const [a,b]=[line[i-1],line[i]],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/6))
    for(let k=0;k<n;k++){
      const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n,y=w.height(x,z)
      site.put(x,y+1.3,z,.1,2.6,.1,steel);site.put(x,y+2.85,z,.17,.55,.17,0xf4f4ee)
    }
  }
  const concrete=texture(plaster)
  concrete.repeat.set(.3,.3)
  out.add(solid.mesh(sheet(concrete,.93)),ground.mesh(sheet(concrete,.95),false),metal.mesh(sheet(ribs(),.55,.25)),
    panels.mesh(sheet(cassettes(),.42,.35)),glass.mesh(sheet(glazing(),.16,.45)),print.mesh(sheet(prints(w),.6),false))
  const cut=sheet(seatMap(),.6);cut.alphaTest=.5
  out.add(seats.mesh(cut))
}
