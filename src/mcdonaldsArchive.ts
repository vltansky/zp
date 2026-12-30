import {post} from './restaurantCourt.ts'
import {Face,type Batches} from './masonry.ts'
import {displayGlass,type ShopBand} from './shopGlass.ts'
import {kinds} from './retail.ts'
import type {Point} from './types.ts'

const sand=0xe4cb74,white=0xe1e3dd,bronze=0x584837,forest=0x21523e
const restaurant=kinds.indexOf('cafe')

// In the 2015 view the second storey bows toward Sobornyi. Build its
// glazing as individual chords so the reflections follow the white frames.
function windowBand(f:Face,y:number,lod:number,upper:boolean,band?:ShopBand){
  const w=f.length,x=w/2
  displayGlass(f,x,y,w,2.84,restaurant,band)
  f.box(x,y-.061,w,.102,.338,.26,white)
  f.box(x,y+2.78,w,.088,.338,.26,white)
  for(const h of upper?[.98,2.22]:[2.23])f.box(x,y+h,w,.067,.335,.18,white)
  f.box(.01,y,.096,2.82,.347,.27,white)
  if(lod<2){
    f.box(x,y+2.64,w,.13,.39,.32,0xadb5b1,true)
    f.box(x,y-.12,w,.08,.43,.38,bronze,true)
    f.box(.01,y,.05,2.8,.38,.06,white)
  }
  if(lod===0)f.panel(.038,y+.05,.013,2.69,.352,0x989a96)
}

function bay(f:Face,y:number,lod:number,arches:Logo){
  const w=f.length,c=w/2
  const chord=(x:number):Point=>{
    const d=.39+.67*Math.max(0,1-((x-c)/3.86)**2)
    return [f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u]
  }
  f.box(c,y+3.19,w,.87,.59,.65,sand)
  for(let i=0;i<10;i++){
    const x=w*i/10,next=w*(i+1)/10
    const glass=new Face(chord(x),chord(next),f.batches)
    const wide=glass.length
    glass.box(wide/2,y+3.25,wide+.016,.94,.265,1.37,sand)
    glass.box(wide/2,y+4.17,wide,.96,.265,.38,0xdcc477)
    glass.box(.012,y+4.17,.087,.96,.34,.28,white)
    windowBand(glass,y+5.14,lod,true,[i%5,5,w/2])
    glass.box(wide/2,y+7.96,wide+.022,2.13,.36,1.45,sand)
    glass.box(wide/2,y+10.075,wide+.02,.073,.38,1.5,bronze)
    windowBand(new Face([f.x+x*f.u,f.z+x*f.v],[f.x+next*f.u,f.z+next*f.v],f.batches),y+.33,lod,false,[i%5,5,w/2])
  }
  arches(f,c,y+7.99,1.77,1.456,lod,sand)
  for(const side of [-1,1]){
    const x=c+side*3.54
    // The front awnings slope down over the entrance. Close the end cheeks
    // so they stay solid in the oblique view from the drive.
    const l=x-2.53,r=x+2.53
    f.poly([l,y+3.06,2.2],[r,y+3.06,2.2],[r,y+3.74,.32],[l,y+3.74,.32],forest)
    f.poly([l,y+3.06,.32],[r,y+3.06,.32],[r,y+3.06,2.2],[l,y+3.06,2.2],0x173a2a)
    f.poly([l,y+3.06,.32],[l,y+3.06,2.2],[l,y+3.74,.32],[l,y+3.74,.32],forest)
    f.poly([r,y+3.06,2.2],[r,y+3.06,.32],[r,y+3.74,.32],[r,y+3.74,.32],forest)
    f.box(x,y+2.88,5.06,.18,2.2,.09,forest)
    if(lod<2)for(let i=-3;i<=3;i++){
      const u=x+i*.7
      f.poly([u,y+3.069,2.2],[u+.031,y+3.069,2.2],[u+.031,y+3.749,.32],[u,y+3.749,.32],0x547153)
    }
    if(!lod)f.text("McDonald's",x,y+2.875,.17,2.21,0xe1d3a6)
    f.box(c+side*1.33,y+.22,.095,2.77,.42,.23,white)
    f.box(c+side*.13,y+.99,.042,.64,.43,.19,white)
  }
  f.box(c,y+2.56,2.68,.07,.45,.23,white)
}

type Logo=(f:Face,x:number,y:number,size:number,d:number,lod:number,backing:number)=>void

// The 2015 view from across the drive shows a recessed gallery behind
// the parapet. Its bay spacing is estimated from the adjacent curved facade.
function driveTerrace(f:Face,y:number,lod:number,arches:Logo){
  const w=f.length,start=w-6.18,edge=start+1.13
  const at=(u:number):Point=>[f.x+u*f.u,f.z+u*f.v]
  for(let i=0;i<6;i++){
    const a=start+i*1.03
    windowBand(new Face(at(a),at(a+1.03),f.batches),y+5.14,lod,true,[i,6,w-start])
    f.box(a+.515,y+4.16,1.03,.91,.265,.32,sand)
    f.box(a,y+4.16,.065,.91,.34,.17,white)
  }
  f.box(w+.13,y+.34,.36,7.64,.35,.69,white,true)
  f.box(w-3,y+8.34,5.88,1.12,.45,.48,bronze)
  f.text("McDonald's",w-2.66,y+8.47,.82,.48,white,true)
  arches(f,w-5.4,y+8.54,.55,.5,lod,bronze)
  arches(f,start-1.67,y+6.26,1.29,.19,lod,sand)
  const recess=start-3.18
  f.panel(recess/2,y+4.14,recess,3.84,.44,0x24261d)
  for(let i=0;i<4;i++){
    const x=.18+i*(recess-.36)/3
    if(i<3){
      const span=(recess-.36)/3,m=x+span/2
      f.pane(m,y+5.02,span-.34,2.84,.465,5+i,0x7c8985)
      f.box(m,y+5.02,.072,2.84,.51,.075,bronze)
      f.box(m,y+7.11,span-.34,.076,.51,.075,bronze)
    }
    f.box(x,y+4.14,.36,3.85,.89,.94,0x6b5a37)
    f.panel(x,y+4.14,.36,3.85,.9,sand)
  }
  f.box(recess/2,y+7.96,recess,1.26,.89,.94,sand)
  f.box(edge/2,y+3.82,edge,1.04,1.92,1.99,sand,true)
  f.box(edge/2,y+3.79,edge,.057,1.94,2.01,white,true)
  if(lod<2){
    for(const h of [4.97,5.18,5.31]){
      f.box(edge/2,y+h,edge,.045,1.85,.046,bronze,true)
      f.box(edge-.05,y+h,.045,.045,1.85,1.59,bronze,true)
    }
    for(let i=0;i<=10;i++)f.box(.06+(edge-.11)*i/10,y+4.86,.049,.45,1.85,.049,bronze,true)
  }
  // The overhang shades the service lane, including when dynamic shadows are off.
  f.panel(edge/2,y+.32,edge,3.46,.057,0xb8a36c,f.batches.steel,3.7,1.27)
  const x=edge-.46
  f.box(x,y+.86,3.54,2.65,.29,.32,white)
  for(const side of [-1,1])f.pane(x+.86*side,y+.99,1.6,2.39,.31,4)
  f.box(x,y+2.86,3.52,.09,.35,.09,white)
  f.panel(x+.86,y+1.02,1.58,1.8,.32,forest)
  f.box(x-.81,y+1,.06,1.89,.37,.13,white)
  f.box(x-1.22,y+1.07,.79,1.29,.58,.25,white,true)
  f.pane(x-1.22,y+1.15,.62,1.13,.592,4)
  f.box(x-1.22,y+2.36,.92,.064,.72,.46,bronze,true)
  f.box(x,y+.85,3.67,.11,.63,.68,white,true)
  f.box(x,y+3.49,3.79,.29,.39,.43,sand)
  windowBand(new Face(at(w-2.08),at(w-1.04),f.batches),y+.39,lod,false,[0,2,2.08])
  windowBand(new Face(at(w-1.04),at(w),f.batches),y+.39,lod,false,[1,2,2.08])
}

export function archiveRestaurant(b:Batches,ring:Point[],y:number,bottom:number,lod:number,
  cap:(b:Batches,ring:Point[],top:number,tint:number)=>void,arches:Logo){
  const base=y-.33
  // The freestanding sign appears in the view past the minibuses.
  for(const dir of [-1,1]){
    const [x,z]=post
    const pylon=new Face([x-.65*dir,z+.76*dir],[x+.65*dir,z-.76*dir],b)
    if(dir===1)pylon.box(1,base-.66,.29,9.78,.145,.29,bronze,true)
    pylon.box(1,base+8.5,2.74,.84,.19,.2,0x902723)
    pylon.text("McDonald's",1,base+8.65,.43,.206,white)
    arches(pylon,1,base+9.31,1.53,.21,lod,bronze)
  }
  cap(b,ring,base+10.1,0x786945)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,c=w/2
    f.panel(c,bottom,w,base+10.1-bottom,0,0xffe88b,b.steel,3.7,1.08)
    if(lod<2){
      const panels=Math.ceil(w/2.22)
      for(let j=1;j<panels;j++)f.panel(j*w/panels,base+.3,.018,9.73,.009,0xc1a451)
      for(const h of [3.82,5.12,7.97])f.panel(c,base+h,w,.021,.011,0xbfa455)
    }
    f.box(c,bottom,w,base+.3-bottom,.135,.18,0x6b6054)
    if(i===7){bay(f,base,lod,arches);continue}
    f.box(c,base+10.046,w,.095,.15,.26,bronze)
    if(i===4||i===6){
      const x=i===4?c:4.2
      f.box(x,base+.84,3.22,2.37,.16,.22,bronze)
      for(const side of [-1,1])displayGlass(f,x+side*.73,base+1.04,1.36,1.97,restaurant,[side<0?0:1,2,2.92],false,.18)
      f.box(x,base+.91,3.45,.14,.58,.65,white,true)
      f.box(x,base+3.16,4.19,.66,1.39,1.44,0x164431,true)
      f.text(i===4?'1  КАСА':'2  ВИДАЧА',x,base+3.28,.42,1.41,white)
      // Continue the existing numbered canopy across its end; its broad
      // face is almost edge-on on the approach to each service window.
      const u=x-2.095,v=x+2.095
      const outer=(t:number):Point=>[f.x+f.u*t-f.v*1.39,f.z+f.v*t+f.u*1.39]
      const inner=(t:number):Point=>[f.x+f.u*t,f.z+f.v*t]
      const flank=i===4?new Face(outer(v),inner(v),b):new Face(inner(u),outer(u),b)
      flank.text(i===4?'1':'2',.69,base+3.24,.5,.015,0xffc523,true)
      f.box(x,base+3.73,4.24,.07,1.42,1.46,0x36654e,true)
      if(lod<2){
        f.panel(x,base+3.17,4.18,.55,1.398,0x23573f,b.steel,1.8)
        f.panel(x,base+.32,3.22,.52,.171,0x6c6054,b.basement,2)
        f.panel(x,base+.92,3.45,.119,.584,0xd3d4c8,b.steel,1.55)
        f.box(x,base+1.056,3.49,.026,.61,.67,0xe6e2d4,true)
        // Sliding pass-through, with the inner sash behind the counter lip.
        const hatch=x-.73
        for(const offset of [-.65,.65])f.box(hatch+offset,base+1.07,.054,1.51,.255,.08,0xadafa6)
        f.box(hatch,base+2.52,1.35,.065,.26,.092,0xd2d1c8)
        f.box(hatch+.49,base+1.42,.04,.32,.326,.093,bronze,true)
        f.box(x+.83,base+1.07,.82,.39,.295,.19,0x252b28,true)
        f.panel(x+.83,base+1.12,.72,.28,.302,0x0e1916)
        f.text(i===4?'КАСА':'ВИДАЧА',x+.83,base+1.17,.17,.31,0xffcb39,true)
        f.lightStrip(x,base+3.12,1.75,.038,.882,0xffecc4)
        f.box(x,base+.85,3.48,.064,.6,.65,bronze,true)
        for(const offset of [-1.48,0,1.48])f.box(x+offset,base+1.04,.068,1.97,.225,.092,white)
        f.box(x,base+2.59,3.03,.08,.23,.11,white)
        f.box(x,base+3.11,1.83,.051,.87,.28,0xf3ead1,true)
      }
      if(i===6)driveTerrace(f,base,lod,arches)
      continue
    }
    if(i!==0&&i!==1)continue
    const bays=i===0?12:Math.floor(w/1.65)
    const start=0
    for(let j=0;j<bays;j++){
      const u=start+j*1.58
      if(u+1.58>w)break
      const g=new Face([a[0]+f.u*u,a[1]+f.v*u],[a[0]+f.u*(u+1.58),a[1]+f.v*(u+1.58)],b)
      const count=Math.min(4,bays-j+j%4)
      windowBand(g,base+5.14,lod,true,[j%4,count,count*1.58])
      if(j<5||j>8){
        const first=j<5?0:9,last=j<5?Math.min(5,bays):bays
        windowBand(g,base+.39,lod,false,[j-first,last-first,1.58*(last-first)])
      }
      if(j<4)g.box(.79,base+3.19,1.58,1.95,.264,.32,sand)
      if((j+1)%4===0)g.box(1.47,base+3.52,.28,4.63,.37,.41,sand)
    }
    f.box(c,base+3.49,w,.91,.5,.53,sand)
    if(w>10){
      f.box(c,base+8.34,6.64,1.12,.26,.28,bronze)
      f.text("McDonald's",c+.31,base+8.434,.91,.32,white,true)
      arches(f,c-2.72,base+8.54,.58,.35,lod,bronze)
    }
  }
}
