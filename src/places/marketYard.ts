import {shopMark} from '../chains.ts'
import {poster} from '../chainFront.ts'
import {bayDepth,bays,garageId,guardId,innerLine,phoneShop,phoneShopId,portalId,shedId,shopPoint,wineId,yardPoint} from './scenery/marketYard.ts'
import {Face,type Batches} from '../masonry.ts'
import type {Building,Elevation,Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'

type Draw=(b:Batches,building:Building,elevation:Elevation,lod:number)=>void
const heights=(p:Point[],e:Elevation)=>{const h=p.map(q=>e(...q));return [Math.min(...h)-.3,Math.max(...h)]}
const faces=(p:Point[],b:Batches)=>p.map((q,i)=>new Face(q,p[(i+1)%p.length],b))

function shell(b:Batches,building:Building,elevation:Elevation,h:number,col:number,roof:number){
  const p=building.p,[low,y]=heights(p,elevation),fs=faces(p,b)
  for(const f of fs)f.panel(f.length/2,low,f.length,y+h-low,0,col)
  const [f,g]=fs,L=f.length,D=g.length
  f.poly([-.15,y+h,.25],[L+.15,y+h,.25],[L+.15,y+h+.25,-D-.15],[-.15,y+h+.25,-D-.15],roof)
  for(const e of fs)e.box(e.length/2,y+h-.12,e.length+.3,.14,.2,.22,roof)
  return {fs,y,low}
}

// Blue profiled sheet with the hardware shop's hand-made boards.
const hardware:Draw=(b,building,elevation,lod)=>{
  const h=4.3,{fs,y}=shell(b,building,elevation,h,0x3f86bd,0x6d7f8a),f=fs[0]
  if(lod<2)for(const e of fs)for(let x=.2,n=0;x<e.length;x+=lod?.8:.4,n++)e.box(x,y+.05,.07,h-.2,.03,.03,n%2?0x357aae:0x4d93c9)
  f.box(3.9,y+1.5,3,2,.09,.05,0xb3241e);f.box(7,y+1.5,1.5,2.4,.09,.05,0xd9c23a);f.box(4.6,y+3.6,5.2,.5,.09,.05,0xe0b53c)
  if(lod===2)return
  for(const [i,s] of ['СЕТКА','ГВОЗДИ','САМОРЕЗЫ'].entries())f.text(s,3.9,y+2.9-i*.58,.34,.13,0xf6f2e4,true)
  f.text('Метизы',7,y+3.2,.32,.13,0x8a1c16,true);f.text('Все для ремонту',4.6,y+3.68,.3,.13,0x8a1c16,true)
  f.box(11.5,y,1.7,2.3,.07,.06,0x2c5f8c)
}

// Low brick stores with blue doors on the north half of the frontage.
const stores:Draw=(b,building,elevation,lod)=>{
  const {fs,y}=shell(b,building,elevation,3.2,0x8f8377,0x5f5f5d),f=fs[0],n=6,step=f.length/n
  for(let i=0;i<n;i++){
    f.box(step*(i+.5),y,step-.5,2.5,.06,.06,i%3===2?0x3d6d93:0x2f6fa6)
    if(!lod)f.box(step*(i+.5),y,.03,2.45,.1,.02,0x1f4a70)
  }
}

// The gate with a pointed niche. The paintwork covers it in round flowers.
const portal:Draw=(b,building,elevation,lod)=>{
  const h=6.6,{fs,y}=shell(b,building,elevation,h,0xa9917f,0x4d4038),f=fs[0],L=f.length,m=L/2
  f.box(m,y+h+.15,L*.55,.5,.1,2.2,0x3b3330)
  if(lod<2)for(const e of [f,fs[1],fs[3]])for(let y0=0;y0<h/.82-.5;y0++)for(let x0=0;x0<e.length/.82-.4;x0++){
    const x=(x0+.5)*.82,k=(x0*7+y0*5)%6,r=.3+.06*(k%2),at=y+(y0+.5)*.82,col=[0xd2b45a,0x5f9f9a,0xb9606a,0x7f9f5c,0x5a83b5,0xcf9560][k]
    e.poly([x-r,at,.02],[x,at-r,.02],[x+r,at,.02],[x,at+r,.02],col)
    if(!lod)e.poly([x-r*.5,at-r*.5,.025],[x+r*.5,at-r*.5,.025],[x+r*.5,at+r*.5,.025],[x-r*.5,at+r*.5,.025],k%2?0xeadfb8:0x8a3f5e)
  }
  for(const [w,s,t,d,col] of [[1.75,2.6,4.9,.05,0x5b3f35],[1.5,2.55,4.65,.07,0xc9b9ae]])
    f.poly([m-w,y+s,d],[m,y+s,d],[m,y+t,d],[m-w*.62,y+s+(t-s)*.62,d],col),
    f.poly([m,y+s,d],[m+w,y+s,d],[m+w*.62,y+s+(t-s)*.62,d],[m,y+t,d],col),
    f.panel(m,y,w*2,s,d,col)
  if(!lod)for(let i=0;i<4;i++)f.box(m-1.1+i*.73,y+.1,.66,2.1,.1,.04,i%2?0x9d7d8b:0xd9cfc4)
  // The Pepsi parasol in front, open for the whole summer.
  const [x,z]=yardPoint(-4.6,14.9),g=elevation(x,z),p=new Face(yardPoint(-3.6,14.9),yardPoint(-5.6,14.9),b),r=2.15,c=p.length/2
  p.box(c,g,.06,2.75,.03,.06,0xd7d9da,true);p.box(c,g,.7,.12,.35,.7,0xb9bcbb,true)
  const ring=[[-r,r],[r,r],[r,-r],[-r,-r]]
  for(const [i,[u,d]] of ring.entries()){
    const [s,e]=ring[(i+1)%4]
    p.poly([c+u,g+2.35,d],[c+s,g+2.35,e],[c,g+3.15,0],[c,g+3.15,0],0x2a62b4)
    p.poly([c+s,g+2.36,e],[c+u,g+2.36,d],[c,g+3.13,0],[c,g+3.13,0],0x1f4c8e,.8)
    p.poly([c+u,g+2.08,d],[c+s,g+2.08,e],[c+s,g+2.36,e],[c+u,g+2.36,d],0x1d4f9e)
    p.poly([c+s,g+2.08,e],[c+u,g+2.08,d],[c+u,g+2.36,d],[c+s,g+2.36,e],0x1d4f9e)
  }
  if(lod<2)p.text('pepsi',c,g+2.12,.18,r+.02,0xffffff,true)
}

const wine:Draw=(b,building,elevation,lod)=>{
  const {fs,y}=shell(b,building,elevation,3,0xdedbd2,0x8b8a86),f=fs[0],L=f.length
  f.box(L/2,y+3,L,1.2,.06,.12,0x6b4a2c);f.box(L/2,y+1.05,L-1.3,1.15,.05,.05,0x4b4a48)
  if(lod===2)return
  f.text('РОЗЛИВ',L/2,y+3.35,.5,.1,0xf0dfb4,true)
  for(let k=0;k<3;k++)f.pane(L/2+(k-1)*1,y+1.12,.92,1,.08,3+k,0x9fb0b8)
}

const guard:Draw=(b,building,elevation)=>{
  const {fs,y}=shell(b,building,elevation,2.35,0xe4e3dd,0x9a9994)
  for(const f of fs)f.box(f.length/2,y+1,f.length-.7,.95,.04,.04,0x53606a)
}

// Painted bays with a short foot, as on the asphalt in 2016.
function paint(b:Batches,elevation:Elevation){
  const white=0xd9d8d0
  const strip=(a0:number,n0:number,a1:number,n1:number)=>{
    const q=[yardPoint(a1,n0),yardPoint(a0,n0),yardPoint(a0,n1),yardPoint(a1,n1)],f=new Face(q[0],q[1],b)
    const at=(p:Point):[number,number,number]=>[(p[0]-f.x)*f.u+(p[1]-f.z)*f.v,elevation(...p)+.035,-(p[0]-f.x)*f.v+(p[1]-f.z)*f.u]
    f.poly(at(q[0]),at(q[1]),at(q[2]),at(q[3]),white)
  }
  for(const [i,a] of bays.entries()){
    if(i%9===6)continue
    for(let k=0;k<3;k++)strip(a-.05,innerLine-.5-bayDepth+k*bayDepth/3,a+.05,innerLine-.5-bayDepth+(k+1)*bayDepth/3)
    strip(a-.3,innerLine-.5-bayDepth-.1,a+.3,innerLine-.5-bayDepth)
  }
}

// The «Алло» shop stands over the lower end of the underpass stairs.
const phones:Draw=(b,_building,elevation,lod)=>{
  const {left,right,front,back}=phoneShop
  const p:Point[]=[shopPoint(left,front),shopPoint(right,front),shopPoint(right,back),shopPoint(left,back)]
  const [low,y0]=heights(p.slice(0,2),elevation),y=y0+.1,brick=0x74382c,granite=0x8d4a3a,red=0xd0252a,fs=faces(p,b),[f,g,h,k]=fs
  const wall=3.25,top=4.45
  // The back leaves the stairs open between their cover and the roof.
  for(const e of [f,g,k])e.panel(e.length/2,low,e.length,y+wall-low,0,0x54545a)
  for(const [a,z] of [[left,-2.95],[2.95,right]])h.panel(right-(a+z)/2,low,z-a,y+wall-low,0,0x8b8078)
  for(const e of fs){
    const L=e.length
    // A red band leaning out over the walls on every side.
    e.poly([-.35,y+wall,.35],[L+.35,y+wall,.35],[L+.62,y+top,.62],[-.62,y+top,.62],red)
    e.poly([0,y+wall,0],[L,y+wall,0],[L+.35,y+wall,.35],[-.35,y+wall,.35],0x9c1b20,.7)
    e.poly([-.62,y+top,.62],[L+.62,y+top,.62],[L,y+top-.1,0],[0,y+top-.1,0],0x8f8e8c)
  }
  const D=g.length
  f.poly([0,y+top-.1,0],[f.length,y+top-.1,0],[f.length,y+top-.1,-D],[0,y+top-.1,-D],0x77756f)
  for(const e of [f,g,k]){
    e.box(e.length/2,low,e.length+.1,y+.85-low,.08,.1,granite)
    for(const x of [.4,e.length-.4])e.box(x,y+.8,.8,wall-.8,.07,.08,brick)
  }
  // Keep the lettering parallel to the sloping red canopy, including its return over the stairs.
  const slope=(.62-.35)/(top-wall)
  for(const e of fs){
    const count=e.length>12?3:2
    for(let i=0;i<count;i++)shopMark(e,'allo',e.length*(i+.5)/count,y+wall+.23,3.24,.74,.365+.23*slope,slope)
  }
  if(lod<2){
    // Phone posters behind the glass, four on the avenue.
    for(let i=0;i<5;i++){
      const x=1.9+i*2.05
      f.box(x,y+.95,1.95,2.15,.05,.05,0xd8dadb);f.pane(x,y+1.03,1.78,2,.08,3+i%4,0x8d9da6)
      if(i<4)poster(f,i%2?'headset':'allo',x,y+1.2,1.04,1.62,.105)
      if(!lod)f.box(x,y+.93,2,.075,.19,.18,0xb6b5ae)
    }
    // Glass door by the corner, then the posters above the steps.
    g.box(1.9,y+.1,1.9,2.9,.06,.06,0xc9302f)
    g.pane(1.9,y+.18,1.6,2.7,.09,4,0x74848d)
    g.panel(1.9,y+2.32,1.65,.083,.108,red)
    g.panel(1.9,y+.16,.065,2.2,.109,red)
    if(!lod)for(const dx of [-.12,.12])g.box(1.9+dx,y+.92,.036,.49,.17,.07,0xd7d6d3)
    for(const [i,x] of [4.4,6.7,9].entries()){
      g.box(x,y+.95,2.1,2.1,.05,.05,0xe8e8e6)
      g.pane(x,y+1.03,1.94,1.94,.08,3+i,0x8d9da6)
      poster(g,i===1?'headset':'allo',x,y+1.18,1.04,1.62,.105)
    }
  }
}

const one=(id:number,draw:Draw,extra?:(b:Batches,e:Elevation)=>void):readonly [number,BuildingHooks]=>
  [id,{replace:({b,building,elevation,lod})=>{draw(b,building,elevation,lod);if(lod<2)extra?.(b,elevation);return true}}]
export const place:Place={name:'marketYard',buildings:[one(shedId,hardware,paint),one(garageId,stores),one(portalId,portal),
  one(wineId,wine),one(guardId,guard),one(phoneShopId,phones)]}
