import {post} from './restaurantCourt.ts'
import {Face,type Batches} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import {kinds} from './retail.ts'
import type {Point} from './types.ts'

const sand=0xe4cb74,white=0xe1e3dd,bronze=0x584837,forest=0x21523e
const restaurant=kinds.indexOf('cafe')

// In the 2015 view the second storey bows toward Sobornyi. Build its
// glazing as individual chords so the reflections follow the white frames.
function windowBand(f:Face,y:number,lod:number,upper:boolean){
  const w=f.length,x=w/2
  displayGlass(f,x,y,w,2.84,restaurant)
  f.box(x,y-.061,w,.102,.338,.26,white)
  f.box(x,y+2.78,w,.088,.338,.26,white)
  for(const h of upper?[.98,2.22]:[2.23])f.box(x,y+h,w,.067,.335,.18,white)
  f.box(.01,y,.096,2.82,.347,.27,white)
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
    windowBand(glass,y+5.14,lod,true)
    glass.box(wide/2,y+7.96,wide+.022,2.13,.36,1.45,sand)
    glass.box(wide/2,y+10.075,wide+.02,.073,.38,1.5,bronze)
    windowBand(new Face([f.x+x*f.u,f.z+x*f.v],[f.x+next*f.u,f.z+next*f.v],f.batches),y+.33,lod,false)
  }
  arches(f,c,y+7.99,1.77,1.456,lod,sand)
  for(const side of [-1,1]){
    const x=c+side*3.54
    f.box(x,y+3.04,5.06,.15,2.19,2.23,forest,true)
    f.box(x,y+2.88,5.06,.18,2.2,.09,forest)
    if(!lod)f.text("McDonald's",x,y+2.875,.17,2.21,0xe1d3a6)
    f.box(c+side*1.33,y+.22,.095,2.77,.42,.23,white)
    f.box(c+side*.13,y+.99,.042,.64,.43,.19,white)
  }
  f.box(c,y+2.56,2.68,.07,.45,.23,white)
}

type Logo=(f:Face,x:number,y:number,size:number,d:number,lod:number,backing:number)=>void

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
    f.panel(c,bottom,w,base+10.1-bottom,0,sand)
    f.box(c,bottom,w,base+.3-bottom,.135,.18,0x6b6054)
    if(i===7){bay(f,base,lod,arches);continue}
    f.box(c,base+10.046,w,.095,.15,.26,bronze)
    if(i!==0&&i!==6&&i!==1)continue
    const bays=i===0?12:Math.floor(w/1.65)
    const start=i===6?.72:0
    for(let j=0;j<bays;j++){
      const u=start+j*1.58
      if(u+1.58>w)break
      const g=new Face([a[0]+f.u*u,a[1]+f.v*u],[a[0]+f.u*(u+1.58),a[1]+f.v*(u+1.58)],b)
      windowBand(g,base+5.14,lod,true)
      if(j<5||j>8)windowBand(g,base+.39,lod,false)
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
