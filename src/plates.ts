import {arcadeId} from './arcadePlan.ts'
import {HOME} from './profiles.ts'
import type {Face} from './masonry.ts'
import type {Building,Elevation,Point} from './types.ts'
import {mount,plaqueWidth,type Obstacle} from './platePlan.ts'
import {styles} from './plateAtlas.ts'
import records from '../data/plates.json'

type RecordRow=[number,string,number,number,string]
const fronts=new Map((records as RecordRow[]).map(row=>[row[0],row]))

export function plateEdge(building:Building){
  const row=fronts.get(building.id)
  if(row&&building.number===row[1])return row
}

// Read only geometry emitted for this wall. This includes hand-built
// railings and pipes which aren't in the mapped window/door inventory.
function obstacles(f:Face,start:number[],base:number){
  const result:Obstacle[]=[]
  const b=f.batches
  for(const [index,batch] of [b.plain,b.glass,b.sign,b.steel].entries()){
    const a=batch.positions
    for(let k=start[index];k+11<a.length;k+=12){
      let l=Infinity,r=-Infinity,t=-Infinity,h=Infinity,far=-Infinity,near=Infinity
      for(let i=k;i<k+12;i+=3){
        const dx=a[i]-f.x,dz=a[i+2]-f.z,x=dx*f.u+dz*f.v,d=dz*f.u-dx*f.v
        l=Math.min(l,x);r=Math.max(r,x);t=Math.max(t,a[i+1]);h=Math.min(h,a[i+1])
        far=Math.max(far,d);near=Math.min(near,d)
      }
      if(t>base-.8&&h<base+1.9&&near<.8&&far>.012&&(l<7||r>f.length-7))result.push([l,r,h,t])
    }
  }
  return result
}

export function onFront(f:Face,record:RecordRow,a:Point,end:Point,b:Building,y:number,rise:number,
  elevation:Elevation,plates:object[],blocked?:(x:number,z:number,r:number)=>boolean){
  const [id,num,i,j,style]=record
  if(a!==b.p[i]||end!==b.p[j])return
  const {plain,glass,sign,steel}=f.batches
  const start=[plain,glass,sign,steel].map(buf=>buf.positions.length)
  const home=id===HOME
  const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
  return ()=>{
    const n=num.toUpperCase(),idx=styles.indexOf(style)
    const w=idx<0?plaqueWidth(n):.5,h=idx<0?.395:.76
    const base=id===arcadeId?grade(f.length-1.48)+2.11:y+(home?2.73:Math.min(2.46,rise-.83))
    // The facade midpoint can face the road even when a returning wing
    // covers its corner. Check the selected patch against the live wall index.
    const obscured=(x:number)=>!!blocked?.(f.x+x*f.u-.72*f.v,f.z+x*f.v+.72*f.u,.19)
    const spot=mount(f.length,w,base,h,grade,obstacles(f,start,base),
      home?'home':id===arcadeId?'post':undefined,obscured)
    if(!spot)return
    const {x,y:bottom}=spot
    const px=f.x+x*f.u,pz=f.z+x*f.v
    plates.push({id,n,style,x:px,z:pz,y:bottom+h/2,nx:-f.v,nz:f.u,w,h})
    // A folded metal return, contact strip and raised fasteners are visible
    // from the pavement. Printed faces stay in the non-emitting UV range.
    const rim=0xd5d3c5,dark=style.startsWith('kos-')
    f.panel(x+.009,bottom-.019,w+.028,h+.029,.029,0x524941)
    f.box(x,bottom,w,h,.055,.059,idx<0?rim:dark?0x222528:0xefefeb)
    if(idx<0){
      const span=Math.min(.193*n.length,w-.066)
      f.enamel(n,x,bottom+.0455,span,.304,0,w-.034,h-.034)
      for(const s of [-1,1])for(const t of [.027,h-.027]){
        f.box(x+s*(w/2-.028),bottom+t-.008,.014,.016,.069,.011,0x8e8879)
      }
    }else{
      f.imprint(x,bottom+h-.433,w,.433,.067,(idx%4)*192+2,Math.floor(idx/4)*224+2,188,194)
      const span=Math.min(.158*n.length,.417)
      f.enamel(n,x,bottom+.0385,span,.25,dark?2:1,w,.327)
    }
  }
}
