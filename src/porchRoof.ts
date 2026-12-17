import {pipeRoute} from './entryYards.ts'
import type {Face} from './masonry.ts'
import {hash} from './masonry.ts'
import {postInset,postDepth,railDepth,type PorchForm} from './porchPlan.ts'

// Brace and curved front rib live in the depth/height plane. Give the
// hollow section a top and both cheeks so it survives a grazing view.
function brace(f:Face,x:number,y:number,z:number,top:number,rear:number,c:number){
  const w=.022
  for(const s of [-1,1]){
    const u=x+s*w
    const a:[number,number,number]=[u,y,z],b:[number,number,number]=[u,top,rear]
    const d:[number,number,number]=[u,y+.046,z],e:[number,number,number]=[u,top+.046,rear]
    if(s===1)f.poly(a,b,e,d,c,.68)
    else f.poly(d,e,b,a,c,.68)
  }
  f.poly([x-w,y,z],[x+w,y,z],[x+w,top,rear],[x-w,top,rear],c,.59)
  f.poly([x-w,top+.046,rear],[x+w,top+.046,rear],[x+w,y+.046,z],[x-w,y+.046,z],c)
}

function rolledSheet(f:Face,x:number,y:number,arch:boolean,near:boolean){
  const strip=arch?0x39352e:0x59544b,w=arch?1.14:1.08
  const count=arch?8:1
  const at=(i:number)=>y+2.49+(arch?.164*Math.sin(i*Math.PI/count):0)
  for(let i=0;i<count;i++){
    const a=x-w+2*w*i/count,b=x-w+2*w*(i+1)/count
    const low=at(i),high=at(i+1)
    const lip=arch?1.18:1.04,dy=arch?.06:.125
    f.poly([a,low,lip],[b,high,lip],[b,high+dy,0],[a,low+dy,0],arch?0x81796d:0x727c76)
    f.poly([a,low+dy,0],[b,high+dy,0],[b,high,lip],[a,low,lip],arch?0x6f726e:0x605b55,.75)
    f.poly([a,low-.056,lip],[b,high-.056,lip],[b,high+.018,lip],[a,low+.018,lip],strip)
  }
  if(arch)for(const sign of [-1,1]){
    const u=x+sign*postInset
    for(const d of [railDepth,postDepth])f.box(u,y-.025,.043,1.003,d+.021,.042,strip,true)
    for(const h of [.49,.96])f.box(u,y+h,.052,.043,postDepth+.022,postDepth-railDepth+.044,strip,true)
  }
  if(!near)return
  // Seams follow the curved profile, clear of the handrail and supports.
  for(let j=1;j<8;j++){
    const u=x-w+j*w/4,top=at(j*count/8)
    brace(f,u,top-.022,arch?1.18:1.04,top+(arch?.038:.103),0,0x494e49)
  }
  if(arch)brace(f,x,y+2.604,1.18,y+2.664,.01,strip)
  for(const s of [-1,1]){
    const u=x+s*(w-.075)
    f.box(u,y+1.79,.057,.74,.089,.088,strip)
    brace(f,u,y+1.926,.078,y+2.44,.94,strip)
    brace(f,u,y+2.433,1.034,y+2.524,.054,strip)
  }
}

export function porchRoof(f:Face,x:number,y:number,form:PorchForm,seed:number,near:boolean){
  if(form==='vault'||form==='folded'){
    rolledSheet(f,x,y,form==='vault',near)
    return
  }
  const posts=form==='posts'||form==='panel',panel=form==='panel'||form==='recess'
  const span=panel?2.59:posts?2.47:2.16
  const front=panel?1.44:posts?1.39:.92
  const h=panel?.21:posts?.145:.153
  const base=y+2.43
  const trim=panel?0x8b9796:0x8b8374
  f.box(x,base,span,h,front,front+.024,trim)
  if(near){
    f.panel(x,base,span,h,front+.003,0xaaa399,f.batches.stucco,1.18,.67)
    f.patina(x,base,span,h,front+.009,seed%3)
    f.box(x,base+h,span+.056,.038,front+.033,front+.051,0x54504a)
    for(const sign of [-1,1]){
      f.box(x+sign*(span/2-.038),base+h-.025,.065,.095,front+.05,front+.054,0x676861,true)
      f.box(x+sign*(span/2-.09),base+.02,.112,.048,front+.026,.026,0x625a4e)
    }
    f.box(x,base-.029,span-.09,.046,front-.024,.037,0x514a41)
  }
  if(posts){
    const enamel=panel?0x467071:hash(seed+21)<.5?0x685142:0x78635a
    for(const sign of [-1,1]){
      const u=x+sign*postInset
      f.box(u,y-.16,.088,2.6,postDepth+.044,.088,enamel,true)
      if(!near)continue
      f.panel(u,y+.14,.088,2.21,postDepth+.045,enamel,f.batches.steel,.81,.54)
      f.box(u,y-.08,.143,.246,postDepth+.073,.143,0x59524a,true)
      f.box(u,base-.086,.155,.099,postDepth+.08,.161,0x493d33,true)
      f.panel(u-.022,y+.16,.012,2.14,postDepth+.046,0x96877a,f.batches.steel,.87)
    }
  }else if(near){
    for(const s of [-1,1])f.box(x+s*.814,base-.124,.158,.143,.61,.55,0x6c665d)
  }
}

export function servicePipe(f:Face,w:number,y:number,entries:number[],seed:number,survey:boolean,near:boolean){
  const paint=survey?0x66402d:seed%3?0xb99848:0x806549
  const joint=0x5e5140
  const h=y+2.74
  f.box(w/2,h,w-.24,.061,.207,.061,paint,true)
  if(near)for(let x=1;x<w-.2;x+=3.8){
    f.box(x,h-.027,.062,.114,.217,.222,joint,true)
    f.box(x,h+.012,.067,.039,.224,.02,paint)
  }
  for(const x of pipeRoute(w,entries,seed)){
    f.box(x,y+1.54,.053,1.235,.204,.053,paint,true)
    f.box(x,y+1.54,.055,.058,.202,.211,paint,true)
    if(!near)continue
    for(const level of [1.57,1.92,2.13,2.712])f.box(x,y+level,.081,.062,.216,.084,joint,true)
    f.box(x,y+1.975,.083,.101,.221,.091,0x947643,true)
    f.box(x,y+2.01,.035,.036,.265,.062,joint,true)
    f.box(x+.042,y+2.017,.139,.028,.279,.029,0x913e2a,true)
    f.box(x,y+1.65,.068,.08,.212,.219,joint,true)
  }
}

export function windowBars(f:Face,x:number,y:number,w:number,h:number,tint:number){
  const n=Math.max(5,Math.ceil(w/.154))
  for(let i=0;i<=n;i++)f.box(x+w*(i/n-.5),y,.018,h,.161,.018,tint)
  for(const v of [.035,.56,h-.056])f.box(x,y+v,w+.046,.029,.182,.036,tint)
}
