import {hash,Face,type Batches} from '../masonry.ts'
import {insetRing} from '../shevchenkoPlan.ts'
import type {Place} from './place.ts'

// Гетьманська, 1/2 (Перемоги, 2/1): grey silicate brick, three storeys, a
// pedimented bay with a pillared recess on the square and shops round the bend.
// Read from the August 2016 panoramas, see docs/places/hetmanska.md.
const brick=0xd6c9b0,shade=0xb5a892,stone=0xd0c5b0,red=0x8d352d,frame=0xe4e2da,iron=0x3c3f40,slate=0x807c75
type Opening='window'|'door'|'balcony'|'loggia'
type Bay=[x:number,upper:Opening,middle:Opening]

function window(f:Face,x:number,y:number,w:number,h:number,seed:number,lod:number){
  f.panel(x,y-.05,w+.12,h+.1,.02,0x7d7569)
  f.roomWindow(x,y,w,h,.04,Math.floor(hash(seed)*11.9),hash(seed+3)>.35?0xf2f0ea:0xb9a894)
  if(lod<2)f.box(x,y-.1,w+.24,.08,.12,.14,stone)
}
function balcony(f:Face,x:number,y:number,w:number,lod:number,cloth?:number){
  f.box(x,y-.16,w,.14,.95,1,stone,true)
  f.box(x,y+.92,w,.04,.93,.04,iron)
  if(cloth)f.box(x,y,w-.08,.86,.95,.03,cloth,true)
  else if(!lod)for(let u=-w/2+.06;u<w/2;u+=.13)f.panel(x+u,y,.025,.92,.92,iron)
  else f.panel(x,y+.3,w,.05,.92,iron)
  for(const s of [-1,1])f.box(x+s*(w/2-.02),y,.04,.95,.93,.93,iron)
}
function balusters(f:Face,x:number,y:number,w:number,d:number,lod:number){
  f.box(x,y,w,.12,d,.16,stone);f.box(x,y+.8,w,.12,d,.18,stone)
  if(lod<2)for(let u=-w/2+.14;u<w/2;u+=.26)f.box(x+u,y+.12,.13,.68,d-.02,.1,stone)
}
function loggia(f:Face,x:number,y:number,h:number,lod:number){
  f.panel(x,y,1.75,h,.02,0x3a3732)
  f.panel(x+.2,y+.05,.75,h-.45,.03,0x5b5a55)
  balusters(f,x,y,1.75,.14,lod)
}
function shell(f:Face,bottom:number,top:number,tone=brick){
  f.panel(f.length/2,bottom,f.length,top-bottom,0,tone,f.batches.brick,2.6,.9)
}
function cornice(f:Face,top:number,lod:number){
  const w=f.length
  f.box(w/2,top-.62,w,.14,.08,.1,shade)
  f.box(w/2,top-.24,w+.2,.24,.42,.5,shade)
  if(!lod)for(let x=.35;x<w-.1;x+=.62)f.box(x,top-.44,.24,.2,.32,.34,stone)
}
function storeys(f:Face,bays:Bay[],y:number,rise:number,seed:number,lod:number){
  for(const [i,[t,upper,middle]] of bays.entries())for(const [k,kind] of [[1,middle],[2,upper]] as const){
    const x=t*f.length,base=y+rise*k,id=seed+i*17+k*5
    if(kind==='loggia'){loggia(f,x,base+.15,2.55,lod);continue}
    if(kind==='window')window(f,x,base+.85,1.35,1.75,id,lod)
    else{
      window(f,x,base+.2,1.2,2.35,id,lod)
      if(kind==='balcony')balcony(f,x,base+.12,2.7,lod)
    }
    if(lod<2&&hash(id+9)>.72)f.box(x+1.15,base+1.1,.72,.5,.34,.32,0xd8d7cf,true)
  }
}
const banner=(f:Face,s:string,x:number,y:number,w:number,h:number,d:number,back:number,ink:number,size=h*.5)=>{
  f.box(x,y,w,h,d,.05,back,true);f.text(s,x,y+(h-size)/2,size,d+.012,ink)
}

// Перемоги: red-framed arched shop windows, a white door, balconies above.
function peremohy(f:Face,y:number,rise:number,lod:number){
  const w=f.length
  storeys(f,[[.07,'window','window'],[.21,'balcony','balcony'],[.38,'window','window'],[.53,'balcony','balcony'],[.72,'window','window'],[.91,'loggia','loggia']],y,rise,11,lod)
  for(const [i,t] of [.24,.39,.55].entries()){
    const x=t*w,h=2.15
    for(const [a,d,c] of [[1.95,.05,red],[1.65,.07,[0xd9cfd6,0xb9d3cb,0xd8c4cc][i]]]){
      const r=a/2,n=lod?4:8,b=y+.55
      f.panel(x,b,a,h-.35,d,c)
      for(let k=0;k<n;k++){
        const p=(j:number):[number,number,number]=>[x-r*Math.cos(Math.PI*j/n),b+h-.35+.42*Math.sin(Math.PI*j/n)*(a/1.95),d]
        f.poly([x,b+h-.35,d],p(k+1),p(k),[x,b+h-.35,d],c)
      }
    }
    // Printed posters fill the glass. Their figures are only suggested.
    if(lod<2){f.panel(x-.2,y+.75,.5,1.2,.085,[0x7e5f8d,0x4f8c7c,0x9a7f9c][i]);f.panel(x+.3,y+1.75,.6,.3,.085,0xf3eee4)}
  }
  const door=.74*w
  f.panel(door,y+.1,1.5,2.65,.05,red);f.panel(door,y+.1,1.2,2.45,.07,0xe9e9e4);f.panel(door,y+1.1,.85,1.25,.085,0x59686e)
  banner(f,'',.19*w,y+3,2.7,.75,1.02,0xe6e5de,0x2b4a63,.36)
  banner(f,'ШОУ БАРМЕНОВ',.53*w,y+3.05,2.9,.7,1.02,0xe8e6dd,0x23262b,.36)
  // Pennant and the notice column by the corner.
  f.poly([.86*w-.45,y+2.75,.07],[.86*w+.45,y+2.75,.07],[.86*w,y+1.4,.07],[.86*w,y+1.4,.07],0x24407f)
  f.poly([.86*w-.3,y+2.6,.08],[.86*w+.3,y+2.6,.08],[.86*w,y+1.65,.08],[.86*w,y+1.65,.08],0xe3c335)
  for(let i=0;i<4;i++)f.panel(.945*w,y+.9+i*.55,.75,.5,.06,i%2?0xdfe6d2:0x3f8a4c)
}

// The corner grocery wrapped in blue juice advertising, then barred windows.
function corner(f:Face,y:number,rise:number,lod:number){
  const w=f.length
  storeys(f,[[.09,'loggia','loggia'],[.28,'window','window'],[.45,'window','window'],[.66,'window','balcony'],[.88,'window','window']],y,rise,53,lod)
  f.panel(.24*w,y-.1,.44*w,3.1,.05,0x1d3f8f)
  f.panel(.1*w,y+.1,.9,2.7,.07,0xd98a2b);f.panel(.37*w,y+.2,1.9,2.5,.07,0xe7b322)
  for(const [t,r,c] of [[.35,.62,0xf6d565],[.4,.38,0xef9d2a]]){
    const p=(k:number):[number,number,number]=>[t*w+r*Math.cos(k*Math.PI/4),y+1+r*Math.sin(k*Math.PI/4),.085]
    for(let k=0;k<8;k+=2)f.poly(p(0),p(k),p(k+1),p(k+2),c)
  }
  f.panel(.215*w,y,1.35,2.4,.08,0x191b20);f.panel(.265*w+.25,y+.4,.7,2,.085,0x274b9f)
  banner(f,'СОКИ ВОДИ',.22*w,y+2.55,2.7,.5,.14,0x2a56ad,0xf3d14b,.36)
  f.box(.215*w,y-.35,2.6,.4,1.2,1.2,red,true)
  for(const t of [.62,.83]){
    window(f,t*w,y+.95,1.35,1.75,70+t*9,lod)
    if(!lod)for(let u=-.6;u<=.6;u+=.17)f.panel(t*w+u,y+.95,.022,1.75,.09,iron)
  }
}

// The middle bay: four brick pillars over two storeys, a loggia and pediment.
function pediment(f:Face,y:number,rise:number,top:number,bottom:number,lod:number){
  const w=f.length,m=w/2,half=4.1,deep=1.35,low=y+rise*2-.25,peak=top+2.3
  for(const s of [-1,1])f.panel(m+s*(half+(m-half)/2),bottom,m-half,top-bottom,0,brick,f.batches.brick,2.6,.9)
  f.panel(m,top-.75,2*half,.75,0,brick,f.batches.brick,2.6,.9)
  // Recess behind the pillars, inside the mapped outline.
  f.panel(m,bottom,2*half,top-bottom,-deep,shade,f.batches.brick,2.6,.72)
  for(const s of [-1,1]){
    const x=m+s*half,a:[number,number,number][]=[[x,bottom,0],[x,bottom,-deep],[x,top,-deep],[x,top,0]]
    if(s<0)f.poly(a[0],a[1],a[2],a[3],shade,.75);else f.poly(a[1],a[0],a[3],a[2],shade,.75)
  }
  f.box(m,bottom,2*half,y+.05-bottom,0,deep,0x8d877b)
  f.box(m,low-.35,2*half,.4,.03,deep,shade)
  for(const t of [-1,-.36,.36,1]){
    f.box(m+t*(half-.33),y,.66,low-y-.35,.04,.66,brick,true)
    f.box(m+t*(half-.33),low-.6,.8,.25,.1,.78,stone,true)
  }
  if(lod<2){
    for(const t of [-.68,.68])balusters(f,m+t*(half-.33),y+.05,1.9,-.1,lod)
    f.panel(m,y+.05,1.3,2.35,.03-deep,0x4b5f6d)
    for(const t of [-.68,.68])f.pane(m+t*half,y+1,1.5,1.7,.04-deep,5,0xb8bdbc)
    for(const t of [-.68,0,.68])f.pane(m+t*half,y+rise+.75,1.4,1.7,.04-deep,8,0xb8bdbc)
  }
  banner(f,'ОКНА ДВЕРИ',m+.1,y+2.6,2.1,.8,-.05,0xb02f2a,0xf4efe2,.3)
  banner(f,'',m-2.7,y+2.65,1.7,.7,-.05,0xe6e6df,0x2a4f8a,.3)
  banner(f,'МЕДКОМИССИЯ',m+2.75,y+2.65,1.7,.7,-.05,0xdfe8df,0x2d7350,.24)
  banner(f,'АРЕНДА ПОМЕЩЕНИЙ',m-.4,low-.75,4.1,.85,.16,0xefeee8,0x1f2226,.36)
  // Loggia of the third floor with the music shop's long banner.
  f.box(m,low,2*half+1.1,1.05,.34,.2,shade,true)
  banner(f,'МУЗЫКАЛЬНЫЙ МАГАЗИН',m,low+.12,2*half+.7,.75,.4,0xcfccc3,0x34363a,.46)
  if(lod<2){
    for(const t of [-.7,0,.7])f.pane(m+t*half,low+.4,1.5,2.1,.04-deep,3,0xd8dad7)
    for(const t of [-.36,.36])f.box(m+t*half,low+1,.42,top-low-1.7,0,.4,0xe5e3da,true)
    banner(f,'',m+half+.35,low+1.2,1.5,1.7,.12,0xd9d4cc,0x333333)
    f.panel(m+half+.35,low+1.45,.8,1,.14,0xa53f45)
  }
  // Pediment with raking cornices and the painted guitar.
  f.poly([0,top-.05,.02],[w,top-.05,.02],[m,peak,.02],[m,peak,.02],0xb9ac96)
  for(const s of [-1,1]){
    const e=m+s*(m+.25),v=(x:number,h:number,d:number):[number,number,number]=>[x,h,d]
    const lo=top-.15,hi=peak+.1
    const quad=(a:[number,number,number],b:[number,number,number],c:[number,number,number],d:[number,number,number],t=1)=>s<0?f.poly(a,b,c,d,shade,t):f.poly(b,a,d,c,shade,t)
    quad(v(e,lo-.2,.4),v(m,hi-.2,.4),v(m,hi,.4),v(e,lo,.4))
    quad(v(e,lo,.4),v(m,hi,.4),v(m,hi,-4.5),v(e,lo,-4.5),1.05)
    quad(v(e,lo-.2,-.1),v(m,hi-.2,-.1),v(m,hi-.2,.4),v(e,lo-.2,.4),.5)
  }
  const g=top+.1
  f.panel(m,g+.55,.09,1.05,.07,0x4a2f20)
  for(const [r,h,c] of [[.36,.28,0xa8502b],[.27,.72,0xa8502b],[.12,.42,0x2a1b14]]){
    const p=(k:number):[number,number,number]=>[m+r*Math.cos(k*Math.PI/5),g+h+r*Math.sin(k*Math.PI/5),r<.2?.09:.08]
    for(let k=0;k<10;k+=2)f.poly(p(0),p(k),p(k+1),p(k+2),c)
  }
}

// Right of the pediment: signs of small offices, steps to the corner salon.
function offices(f:Face,y:number,rise:number,lod:number){
  const w=f.length
  storeys(f,[[.09,'window','window'],[.36,'balcony','balcony'],[.62,'window','window'],[.86,'loggia','loggia']],y,rise,91,lod)
  f.panel(.08*w,y+.5,1.1,2.1,.05,0x2e5fa6);f.panel(.08*w+.15,y+.7,.6,1.1,.06,0xe8edf0)
  f.panel(.24*w,y+.45,1.6,2.3,.06,0xb42d2a);f.panel(.24*w,y+.75,1,.75,.07,0xf1eee7)
  banner(f,'11',.24*w,y+1.6,1,.8,.075,0xb42d2a,0xf4efe6,.6)
  for(const t of [.42,.62])window(f,t*w,y+.95,1.1,1.65,130+t*20,lod)
  banner(f,'МИР КОНДИЦИОНЕРОВ',.13*w,y+2.95,2.9,.75,.12,0xdca21c,0x9d2a1e,.27)
  banner(f,'4 СЕЗОНА',.4*w,y+rise+.15,2.6,1,1.02,0xe8ecee,0x2c62a5,.4)
  banner(f,'ШКОЛА ИГРЫ НА ГИТАРЕ',.36*w,y+2*rise+.1,2.6,1.1,1.02,0x26356f,0xf0d046,.21)
  banner(f,'ЭВИТА',.72*w,y+2.85,2.2,.7,.14,0x2a7a52,0xeef3ea,.38)
  const x=.86*w
  f.box(x,y-.4,2.3,.65,1.25,1.25,0x9b958a,true)
  if(lod<2)for(let i=1;i<4;i++)f.box(x-1.15-i*.3,y-.4,.32,.65-i*.16,1.25,1.25,0xa8a297,true)
  f.panel(x,y+.25,1.7,2.4,.05,frame);f.panel(x+.35,y+.3,.75,2.2,.07,0x51646c);f.panel(x-.42,y+.3,.65,2.2,.07,0xb48a4a)
  if(lod<2){
    for(const u of [-1.1,1.1])f.box(x+u,y+.25,.05,.95,1.2,.05,iron,true)
    f.box(x,y+1.15,2.25,.05,1.2,.05,iron)
  }
}

function plain(f:Face,y:number,rise:number,seed:number,lod:number){
  const n=Math.max(1,Math.floor(f.length/3.3))
  for(let j=0;j<n;j++)for(let k=0;k<3;k++){
    const x=f.length*(j+.5)/n
    if(!k&&j===(n>>1)&&f.length>9){f.panel(x,y+.05,1.25,2.2,.04,0x5d4a3c);continue}
    window(f,x,y+rise*k+.85,1.35,1.65,seed+j*7+k,lod)
  }
}

function roof(b:Batches,ring:[number,number][],top:number,cap:(b:Batches,ring:[number,number][],y:number,tint:number)=>void){
  const eaves=insetRing(ring,-.34),ridge=insetRing(ring,5.4)
  if(!eaves||!ridge)return false
  const peak=top+2.55,mesh=b.plain
  for(const [i,[x,z]] of eaves.entries()){
    const j=(i+1)%ring.length,start=mesh.positions.length/3
    const [u,v]=eaves[j],[a,c]=ridge[j],[d,e]=ridge[i]
    mesh.vertex(x,top-.06,z,slate,0,0)
    mesh.vertex(u,top-.06,v,slate,0,0)
    mesh.vertex(a,peak,c,slate,0,0)
    mesh.vertex(d,peak,e,slate,0,0)
    mesh.indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  cap(b,ridge,peak,slate)
  return true
}

// The bent street frontage and short courtyard return share a continuous
// ridge. The acute eastern corner needs a shorter overhang than hipRoof.
export const place:Place={name:'hetmanska',buildings:[[164433950,{
  facade:({b,building,ring,top,y,bottom,lod,cap})=>{
    if(building.roof||ring.length!==10||!roof(b,ring,top,cap))return false
    const rise=(top-y)/3
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b)
      if(i===6)pediment(f,y,rise,top,bottom,lod)
      else shell(f,bottom,top)
      if(i!==6)cornice(f,top,lod)
      if(i>=4&&i<=7&&i!==6)f.box(f.length/2,bottom,f.length,y+.38-bottom,.09,.1,i===7?0x7d776c:red)
      if(i===4)peremohy(f,y,rise,lod)
      else if(i===5)corner(f,y,rise,lod)
      else if(i===7)offices(f,y,rise,lod)
      else if(i!==6)plain(f,y,rise,200+i*31,lod)
      // Brick chimneys along the street slopes.
      if(lod<2&&i>=4&&i!==6)for(const t of [.3,.75])f.box(t*f.length,top+.7,.75,1.35,-2.6,.6,0x978672,true)
    }
    return true
  },
}]]}
