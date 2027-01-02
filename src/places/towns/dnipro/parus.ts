import {inward} from '../../../classicalParts.ts'
import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import type {Point} from '../../../types.ts'
import {bays,edges,level,loop,mass,type Span} from './parts/massing.ts'

// The unfinished Parus hotel with the state arms and flag painted on its balcony
// parapets, from photos of 2014-2024. The arms are on the face that looks up
// the river; which face carries the flag is not documented.
const concrete=0xb9b4a8,slab=0xa09b90,roof=0x77736b,recess=0x35342f,blue=0x0057b7,yellow=0xffd500
const storey=3.25,storeys=30,plinth=7.9

// One column is 2.4 m of parapet, one row a storey.
const arms=[
  '#.....#.....#',
  '##....#....##',
  '##....#....##',
  '#.#...#...#.#',
  '#.#...#...#.#',
  '#.#..###..#.#',
  '#.#..#.#..#.#',
  '#..#.#.#.#..#',
  '#..#.#.#.#..#',
  '#...##.##...#',
  '#..#.#.#.#..#',
  '#..#.#.#.#..#',
  '#############',
  '....#.#.#....',
  '.....###.....',
  '......#......']
const cell=2.4,first=10

/** The three-armed plan. Arm ends reach the mapped outline only at the ground. */
function plan(k:number,lod:number){
  const s=Math.min(9,k*.95),n=lod===2?2:6
  const north=(d:number):Point=>[46.3-s,d],arm=(x:number,d:number,side:number):Point=>[x+s*.92,d-side*s*.38]
  const bend=(a:Point,c:Point,b:Point)=>Array.from({length:n+1},(_,i):Point=>{
    const t=i/n,u=1-t
    return [u*u*a[0]+2*u*t*c[0]+t*t*b[0],u*u*a[1]+2*u*t*c[1]+t*t*b[1]]
  })
  return {
    river:[north(0),...bend([20,0],[-5,1],[-21,8.7]),arm(-32.2,13.3,1)],
    south:[arm(-32.2,13.3,1),arm(-37.5,.5,1)],
    notch:[arm(-37.5,.5,1),[-26.6,-4] as Point,[-27.9,-8.1] as Point,[-26.2,-12.1] as Point,arm(-37.5,-16.7,-1)],
    west:[arm(-37.5,-16.7,-1),arm(-32.3,-29.4,-1)],
    park:[arm(-32.3,-29.4,-1),...bend([-21,-24.8],[-5,-17.2],[20,-16.2]),north(-16.3)],
    north:[north(-16.3),north(0)]
  }
}
type Side=keyof ReturnType<typeof plan>

/** Paint of a parapet at s metres from the bend of a broad face. */
function paint(side:Side,k:number,s:number){
  if(side==='river'){
    const row=arms[first+arms.length-1-k],col=Math.floor(s/cell+arms[0].length/2)
    if(!row||Math.abs(s)>arms[0].length*cell/2+3)return slab
    return row[col]==='#'?yellow:blue
  }
  if(side==='park'&&k>=9&&k<26&&Math.abs(s)<27)return k>=17?blue:yellow
  return slab
}

export const place:Place={name:'dnipro-parus',buildings:[[2828442,{replace({b,building:{p},elevation,lod,cap}){
  const f=new Face(p[3],p[2],b),grades=p.map(q=>elevation(...q))
  const y=Math.max(...grades),low=Math.min(...grades)-1,each=lod===2?2:1
  const wallOf=(a:Point,c:Point)=>new Face(inward(f,...a),inward(f,...c),b)
  // The set-back inner wall: one dark skin behind every parapet.
  const core=plan(9,lod)
  const skin=Object.values(core).flatMap(q=>q.slice(0,-1))
  const bottom=y+plinth,top=bottom+storeys*storey
  const shrink=(q:Point):Point=>[-4+(q[0]+4)*.955,-6+(q[1]+6)*.86]
  const inner=skin.map(shrink)
  for(const g of loop(f,inner))g.panel(g.length/2,low,g.length,top-low,0,recess)
  for(let k=0;k<=storeys;k+=each){
    const v=bottom+k*storey,sides=plan(Math.min(k,storeys-1),lod),blank=k>=storeys-1
    const h=lod===2?(blank?3.3:each*storey*.5):blank?storey-.1:1.35
    for(const [name,line] of Object.entries(sides) as [Side,Point[]][]){
      const lengths=line.slice(1).map((q,i)=>Math.hypot(q[0]-line[i][0],q[1]-line[i][1]))
      const total=lengths.reduce((a,c)=>a+c,0)
      // Distance along a broad face counts from the bend, rightwards for a viewer.
      const middle=name==='river'?lengths[0]+lengths.slice(1,-1).reduce((a,c)=>a+c,0)/2:total/2
      let run=0
      for(let i=1;i<line.length;i++){
        const len=lengths[i-1],cells=name==='river'||name==='park'?Math.max(1,Math.round(len/(lod===2?cell*1.5:cell/2))):1
        // Walk the outline so that each wall faces out: the plan runs anticlockwise.
        const g=wallOf(line[i],line[i-1])
        let start=0,colour=-1
        const flush=(end:number)=>{
          if(end<=start)return
          const x=(start+end)/2,w=end-start,c=blank?concrete:colour
          g.panel(x,v,w,h,0,c)
          if(lod===2)return
          g.poly([start,v,-1.9],[end,v,-1.9],[end,v,0],[start,v,0],0x6d6960)
          g.poly([start,v+h,0],[end,v+h,0],[end,v+h,-.3],[start,v+h,-.3],slab)
        }
        for(let j=0;j<cells;j++){
          const x=(j+.5)*len/cells,s=middle-(run+len-x),next=paint(name,k,s)
          if(next!==colour){flush(j*len/cells);start=j*len/cells;colour=next}
        }
        flush(len)
        if(blank&&k===storeys&&lod<2)for(const x of bays(0,len,Math.max(1,Math.round(len/5)))){
          const r=.55,around=Array.from({length:8},(_,a):[number,number,number]=>[x+r*Math.cos(a*Math.PI/4),v+1.8+r*Math.sin(a*Math.PI/4),.03])
          for(let a=0;a<8;a++)g.poly([x,v+1.8,.03],around[a],around[(a+1)%8],[x,v+1.8,.03],recess)
        }
        run+=len
      }
    }
    // Each wider lower storey needs its own floor, seen from the roof of the next.
    if(k<10||k===storeys)cap(b,level(f,Object.values(sides).flatMap(q=>q.slice(0,-1))),k===storeys?v+h:v+.05,k===storeys?roof:slab)
  }
  if(lod<2)for(const [name,n] of [['river',13],['park',13]] as const){
    // Cross walls between the rooms, just behind the parapets.
    const line=core[name]
    for(let i=1;i<line.length;i++){
      const g=wallOf(line[i],line[i-1]),count=Math.max(1,Math.round(g.length/80*n*1.4))
      for(const x of bays(0,g.length,count))g.box(x,low,.3,top-low,-.3,2.2,concrete)
    }
  }
  // Two bare frame storeys over the centre and north arm, a blind block on the south arm.
  const deck=top+storey-.1,frame:Span=[-8,33]
  for(const level of [0,1]){
    const v=deck+level*3.1,far:Span=[frame[0],frame[1]-level*9]
    f.box((far[0]+far[1])/2,v+2.7,far[1]-far[0],.45,-2,12,concrete,true)
    f.box((far[0]+far[1])/2,v,far[1]-far[0]-6,2.7,-6,4.5,recess,true)
    for(const x of bays(far[0],far[1],lod===2?4:9))for(const d of [-2.2,-13.4])f.box(x,v,.5,2.7,d,.5,concrete,true)
  }
  const head=new Face(inward(f,-25,10),inward(f,-4,1.5),b)
  mass(head,[0,21],-1.5,-13,deck,deck+10.5,concrete,roof)
  mass(head,[17,30],-4,-12,deck,deck+8,0x8d6f5e,roof)
  return true
}}],[2828437,{replace({b,building:{p},elevation,lod,cap}){
  // The low hall round the tower foot: bare frame, openings never glazed.
  const grades=p.map(q=>elevation(...q)),low=Math.min(...grades)-1,top=Math.max(...grades)+7.8
  for(const g of edges(b,p)){
    g.panel(g.length/2,low,g.length,top-low,0,concrete)
    if(g.length<5)continue
    for(const x of bays(.6,g.length-.6,Math.round(g.length/(lod===2?12:6))))for(const v of [top-7.2,top-3.5]){
      g.panel(x,v,lod===2?10:4.9,2.5,.04,recess)
    }
    if(lod<2)g.box(g.length/2,top-4.3,g.length+.3,.5,.2,.3,slab)
  }
  cap(b,p,top,roof)
  return true
}}]]}
