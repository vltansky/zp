import {Face,hash,type Vertex} from '../masonry.ts'
import {sittingCat} from './pravdy6/tabby.ts'
import {HOME} from '../profiles.ts'
import {roundSection} from '../roundSection.ts'
import type {Place} from './place.ts'

// Fine lengthwise checks and pale worn edges stay in the existing opaque batch.
function weatheredBoard(f:Face,x:number,y:number,w:number,h:number,d:number,seed:number){
  const b=f.batches.plain
  for(let i=0;i<48;i++){
    const key=seed+i*7
    const span=.035+.21*hash(key),center=x+(w-span)*(hash(key+1)-.5)
    const v=y+.004+(h-.008)*hash(key+2),r=.0006+.00195*hash(key+3)
    const color=i%3===0?0x643f2b:0x997153
    for(const [u,t] of [[-.5,0],[0,-1],[.5,0],[.1,1]]){
      f.vertex(b,[center+u*span,v+t*r+u*.003,d+.0009],color,0,0,.81+.47*hash(key+5))
    }
    b.quad()
  }
  f.panel(x,y+h-.004,w,.004,d+.001,0xac8a6b)
}

function windowBox(f:Face,x:number,sill:number,lod:number){
  const rim=sill-.019,base=rim-.244,front=.547,back=.17,iron=0x37332e
  f.box(x,base,1.42,.025,front,front-back,0x514234,true)
  for(const side of [-1,1]){
    f.box(x+side*.695,base+.02,.035,.205,front,front-back,0x735541,true)
    f.box(x+side*.71,rim-.027,.048,.054,front+.018,front-back+.04,0xa7987c,true)
    f.box(x+side*.64,base-.018,.04,.037,front+.025,front+.028,iron)
  }
  f.box(x,base+.025,1.43,.097,front,.026,0x6d4d39,true)
  f.box(x,base+.124,1.43,.096,front,.026,0x805b43,true)
  f.box(x,base+.025,1.35,.131,front-.035,front-back-.079,0x3d3229)
  f.box(x,base+.02,1.43,.205,back+.035,.033,0x67503c,true)
  f.box(x,rim-.026,1.47,.055,front+.019,.047,0x947052,true)
  f.box(x,rim-.026,1.47,.055,back+.051,.05,0x88755a,true)
  f.box(x,base+.043,1.51,.015,front+.044,.024,iron,true)
  f.box(x,rim-.066,1.56,.018,front+.047,.025,iron,true)
  for(const offset of [-.52,0,.52]){
    f.box(x+offset,base-.019,.019,.35,front+.053,.026,iron,true)
    f.box(x+offset,base-.019,.019,.023,front+.03,front+.024,iron)
    if(lod===0)for(const y of [base+.043,rim-.066]){
      f.box(x+offset,y+.002,.011,.011,front+.057,.005,0x69574a)
    }
  }
  if(lod===0){
    weatheredBoard(f,x,base+.025,1.43,.097,front,23)
    weatheredBoard(f,x,base+.124,1.43,.096,front,687)
    weatheredBoard(f,x,rim-.026,1.47,.055,front+.019,17)
  }
  if(lod<2){
    for(const side of [-1,1]){
      const curl=Array.from({length:16},(_,i):Vertex=>{
        const angle=-Math.PI*.5+Math.PI*1.75*i/15
        const r=.065-i*.0025
        return [x+side*(.769+r*Math.cos(angle)),rim+.011+r*Math.sin(angle),front+.031]
      })
      roundSection(f,curl,.009,iron,5,.006)
    }
  }
  sittingCat(f,x+.16,rim+.029,lod)
}

export const place:Place={name:'pravdy-6',buildings:[[HOME,{
  facade:({b,building,ring,y,top,lod})=>{
    const start=building.p[5],end=building.p[4]
    if(!start||!end||ring[(ring.indexOf(start)+1)%ring.length]!==end)return false
    const f=new Face(start,end,b)
    // School lane, upper window in the bay with the projecting white balcony.
    // The lane renderer spaces 13 bays symmetrically and sets this sill
    // 1.38 m above the third floor. The eaves sit 0.66 m above the slabs.
    const rise=(top-y-.66)/3
    windowBox(f,f.length/2,y+2*rise+1.38,lod)
    return false
  },
}]]}
