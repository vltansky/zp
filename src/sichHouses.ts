import {Face,hash,type Batches,type Vertex} from './masonry.ts'
import type {Point} from './types.ts'

type Finish='lime'|'log'|'shed'|'cellar'
type House={finish:Finish; ridge:number; eave:number; entry:Point}
// Surveyed OSM footprints own collision. Facing points select the side
// toward the square or lane; doors and roof proportions are photo estimates.
const houses=new Map<number,House>([
  [426020119,{finish:'lime',ridge:.51,eave:2.43,entry:[-2689,-880]}],
  [426020120,{finish:'lime',ridge:.49,eave:2.52,entry:[-2638,-798]}],
  [426020121,{finish:'lime',ridge:.49,eave:2.46,entry:[-2624,-829]}],
  [426020122,{finish:'log',ridge:.54,eave:2.52,entry:[-2636,-811]}],
  [426020123,{finish:'shed',ridge:.52,eave:2.29,entry:[-2700,-874]}],
  [426020124,{finish:'lime',ridge:.47,eave:2.55,entry:[-2605,-805]}],
  [426020125,{finish:'log',ridge:.53,eave:2.32,entry:[-2645,-834]}],
  [426020126,{finish:'log',ridge:.44,eave:2.26,entry:[-2614,-816]}],
  [426020127,{finish:'shed',ridge:.45,eave:2.2,entry:[-2677,-874]}],
  [426020128,{finish:'lime',ridge:.43,eave:2.65,entry:[-2628,-788]}],
  [426020129,{finish:'log',ridge:.48,eave:2.33,entry:[-2642,-808]}],
  [426020131,{finish:'lime',ridge:.46,eave:2.48,entry:[-2619,-831]}],
  [426020132,{finish:'log',ridge:.49,eave:2.63,entry:[-2646,-832]}],
  [426020133,{finish:'log',ridge:.53,eave:2.34,entry:[-2608,-794]}],
  [426020135,{finish:'lime',ridge:.50,eave:2.39,entry:[-2618,-799]}],
  [426020137,{finish:'lime',ridge:.55,eave:2.6,entry:[-2692,-881]}],
  [426020139,{finish:'shed',ridge:.51,eave:2.27,entry:[-2689,-880]}],
  [1087072857,{finish:'cellar',ridge:.34,eave:1.86,entry:[-2587,-779]}],
])

export function sichHouse(id:number,b:Batches,ring:Point[],y:number,bottom:number,lod:number){
  const h=houses.get(id)
  if(!h)return false
  const sides=ring.map((a,i)=>new Face(a,ring[(i+1)%ring.length],b))
  const axis=sides.reduce((a,s)=>a.length>s.length?a:s)
  const distance=(f:Face)=>(h.entry[0]-f.x)*-f.v+(h.entry[1]-f.z)*f.u
  const front=sides.reduce((a,s)=>distance(a)>distance(s)?a:s)
  const lime=h.finish==='lime',cellar=h.finish==='cellar',thatch=lime
  const eave=y+h.eave
  const wall=lime?0xd5c8ad:cellar?0x7f807a:0x6f665a
  const trim=lime?0x5e4b39:0x514032
  const depth=Math.max(...ring.map(([x,z])=>(x-axis.x)*axis.v-(z-axis.z)*axis.u))
  const top=eave+depth*h.ridge
  const lip=cellar||h.finish==='shed'?.23:.46
  const hip=h.finish==='lime'||h.finish==='log'?Math.min(axis.length*.29,depth*.47):.11
  // Roof profile stays the same across streaming levels. Only the
  // weathered bundles and exposed ends disappear at long range.
  const a:Vertex=[-lip,eave,lip],b0:Vertex=[axis.length+lip,eave,lip]
  const c:Vertex=[axis.length+lip,eave,-depth-lip],d:Vertex=[-lip,eave,-depth-lip]
  const left:Vertex=[hip,top,-depth*.5],right:Vertex=[axis.length-hip,top,-depth*.5]
  const tones=thatch?[0x5b584f,0x64625a,0x6b6860,0x716e65,0x615e56,0x77746a]:[0x5d5e5a,0x6b6c67,0x727470,0x64655f,0x797a75,0x605f59]
  const mix=(a:Vertex,b:Vertex,t:number):Vertex=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
  const roofFaces:[Vertex,Vertex,Vertex,Vertex][]=[[a,b0,right,left],[c,d,left,right],[d,a,left,left],[b0,c,right,right]]
  roofFaces.forEach(([a,b,c,d],side)=>{
    axis.poly(a,b,c,d,tones[1])
    const down:Vertex=[a[0],a[1]-(thatch?.28:.14),a[2]]
    axis.poly(down,[b[0],down[1],b[2]],b,a,tones[0])
    if(lod===2)return
    if(!thatch){
      // Courses of split shingles overlap downhill. Each row lifts at its
      // lower edge, so the roof steps instead of running in strips.
      const slope=Math.hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2]),rows=Math.max(4,Math.round(slope/(lod===0?.34:.9)))
      const wide=Math.hypot(b[0]-a[0],b[2]-a[2]),pieces=lod===0?Math.max(2,Math.round(wide/2.3)):1
      const raise=(p:Vertex,by:number):Vertex=>[p[0],p[1]+by,p[2]]
      for(let row=0;row<rows;row++){
        const lo=row/rows,hi=(row+1)/rows
        const from=mix(a,d,lo),to=mix(b,c,lo),over=mix(a,d,hi),end=mix(b,c,hi)
        for(let i=0;i<pieces;i++){
          const u=i/pieces,v=(i+1)/pieces,tone=tones[Math.floor(hash(id+side*131+row*17+i*7)*tones.length)]
          const l=mix(from,to,u),r=mix(from,to,v)
          axis.poly(raise(l,.09),raise(r,.09),raise(mix(over,end,v),.04),raise(mix(over,end,u),.04),tone)
          if(lod===0)axis.poly(raise(l,.02),raise(r,.02),raise(r,.09),raise(l,.09),0x45433f)
        }
      }
      return
    }
    const count=Math.max(3,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/(lod===0?.18:.6)))
    for(let i=0;i<count;i++){
      const u=i/count,v=(i+1)/count,inset=.038+hash(id+side*913+i)*.049
      const rise=(p:Vertex):Vertex=>[p[0],p[1]+inset,p[2]]
      axis.poly(rise(mix(a,b,u)),rise(mix(a,b,v)),rise(mix(d,c,v)),rise(mix(d,c,u)),tones[(i+Math.floor(hash(id+i*41)*17))%tones.length])
    }
  })
  axis.box(axis.length*.5,top-.115,axis.length-hip*2+.26,.23,-depth*.5+.18,.36,tones[0],true)
  if(!cellar&&h.finish!=='shed'){
    const x=axis.length*.36,d=-depth*.40,height=depth*.13+.68
    axis.box(x,top-height+.62,.52,height,d,.55,lime?0xada08d:0x7e6d5a,true)
    axis.box(x,top+.62,.67,.13,d+.08,.72,trim,true)
  }
  for(const face of sides){
    const w=face.length,door=face===front
    face.panel(w/2,bottom,w,eave-bottom,0,wall,lime?b.stucco:b.plain,2.1)
    face.box(w/2,bottom,w+.06,Math.max(.22,y+.16-bottom),.046,.14,0x79705c)
    if(lod===2)continue
    if(!lime&&!cellar)for(let row=0;row<Math.floor(h.eave/.215);row++){
      const tone=[wall,0x7a7062,0x665d51,0x726859][Math.floor(hash(id+row*91)*4)]
      face.box(w/2,y+.19+row*.215,w+.24,.193,.071,.12,tone)
    }
    face.box(w/2,eave-.16,w+.19,.17,.15,.23,trim)
    if(door){
      const width=cellar?1.48:1.02
      face.box(w/2,y+.02,width+.23,1.91,.13,.16,trim)
      for(let i=0;i<7;i++)face.panel(w/2-width/2+width*(i+.5)/7,y+.08,width/7-.008,1.73,.145,i%3===0?0x77604b:0x65503d)
      face.box(w/2+width*.30,y+.92,.14,.055,.18,.07,0x3c3934)
      face.box(w/2,y-.13,width+.42,.18,.27,.31,0x91826e)
    }
    if(cellar||w<3.5)continue
    const windows=door?[.21,.79]:w>7?[.27,.72]:[.5]
    for(const u of windows){
      const x=w*u,ww=lime?.65:.56,z=lime?.098:.12
      face.box(x,y+.83,ww+.16,.81,z,.13,trim)
      face.panel(x,y+.90,ww,.66,z+.012,0x36362d)
      face.box(x,y+.91,.038,.65,z+.042,.042,0xb3a58a)
      face.box(x,y+1.22,ww,.037,z+.04,.04,0xa6997e)
      face.box(x,y+.80,ww+.26,.09,z+.087,.16,0xa79980)
      if(lime)for(const side of [-1,1])face.box(x+side*(ww*.74),y+.86,.24,.75,z,.075,0x746047)
    }
  }
  return true
}
