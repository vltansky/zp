import * as T from 'three'
import {counterAt,front,island,shelved,type Room} from './plan.ts'
import {builder,picture,shapes,type Builder} from './build.ts'
import {winter} from '../season.ts'

// Four trades on one plan. Shelves, goods and prices are invented; only the
// name over the door is from 2016.
const looks={
  books:{wall:0xe2dac4,wood:0x8a6240,floor:[0xb08a62,0xa57f58],sign:'КНИГИ'},
  bake:{wall:0xf0dcb8,wood:0xb98a54,floor:[0xd6cdbd,0xc6b9a4],sign:'ВИПІЧКА'},
  pharmacy:{wall:0xe6efe9,wood:0xdfe5e2,floor:[0xdadfdd,0xcdd5d2],sign:'ЛІКИ'},
  market:{wall:0xe7e3d4,wood:0xb9bdbb,floor:[0xcfcabe,0xbfb9ab],sign:'ПРОДУКТИ'}
} as const
type Trade=keyof typeof looks
const colors:Readonly<Record<Trade,readonly number[]>>={
  books:[0x7c2f2b,0x274a6b,0x2f5d49,0xc9a24a,0xd8cdb4,0x4d3a63,0x9a5a2c,0x1f2c3a,0x86a0a8],
  bake:[0xb8762f,0xc98d45,0xa7622a,0xd8a560],
  pharmacy:[0xf4f6f5,0xbfe0d2,0x9fc4e4,0xf2d58e,0xeeb3a6,0xffffff],
  market:[0xc23b2c,0xe0b03a,0x3b7a4b,0x2f5e94,0xe9e4d4,0xd9772c,0x7b3b2a]
}
const papers:Readonly<Record<Trade,readonly (readonly [tint:string,head:string,line:string])[]>>={
  books:[['#5b3a26','ЧИТАЙ','українською'],['#2f5d49','КАЗКИ','для малих і великих']],
  bake:[['#a5532a','СВІЖЕ','щоранку о восьмій'],['#8a6a2c','ТОРТИ','на замовлення']],
  pharmacy:[['#2f8a57','ВІТАМІНИ','бо зима довга'],['#2f6f94','МИЙТЕ РУКИ','і фрукти']],
  market:[['#2f5e94','КАВУНИ','у серпні'],['#a5532a','ХЛІБ','о 8:00 та 16:00']]
}
// One shelf of goods along a line. `u` is the direction, `face` the depth.
function goods(b:Builder,kind:Trade,from:readonly [number,number,number],along:'a'|'e',length:number,depth:number,room:number,seed:number){
  let t=.04,k=seed
  const roll=()=>{k=(k*9301+49297)%233280;return k/233280}
  const put=(w:number,h:number,d:number,color:number,shape?:T.BufferGeometry)=>{
    const c=t+w/2,at=along==='a'?[from[0]+c,from[1]+h/2,from[2]] as const:[from[0],from[1]+h/2,from[2]+c] as const
    const size=along==='a'?[w,h,d] as const:[d,h,w] as const
    if(shape)b.solid(shape,at,size,color)
    else b.box(at[0]-size[0]/2,at[0]+size[0]/2,from[1],from[1]+h,at[2]-size[2]/2,at[2]+size[2]/2,color)
  }
  const list=colors[kind]
  while(t<length-.12){
    const color=list[Math.floor(roll()*list.length)]
    if(kind==='books'){
      const n=3+Math.floor(roll()*9),h=Math.min(room,.19+.07*roll())
      for(let i=0;i<n&&t<length-.06;i++){
        const w=.022+.026*roll()
        put(w-.002,h-.018*roll(),depth*.72,roll()<.45?color:list[Math.floor(roll()*list.length)]);t+=w
      }
      t+=roll()<.25?.09:.004
    }else if(kind==='bake'){
      const w=.15+.13*roll()
      put(w,.09+.04*roll(),depth*.8,color,shapes.ball);t+=w+.025
    }else if(kind==='pharmacy'){
      const w=.06+.07*roll(),n=1+Math.floor(roll()*3),h=Math.min(room,.07+.1*roll())
      for(let i=0;i<n&&t<length-.1;i++){put(w-.006,h,depth*.5,color);t+=w}
      t+=.02
    }else{
      const n=2+Math.floor(roll()*4),tall=roll()<.35,w=tall?.08:.09+.05*roll(),h=Math.min(room,tall?.27:.1+.1*roll()),round=roll()<.6
      for(let i=0;i<n&&t<length-.12;i++){put(w-.008,h,w,color,round?shapes.can:undefined);t+=w}
      t+=.03
    }
  }
}
export function shopScene(room:Room,light:number){
  const kind=room.kind as Trade,{left,right,back,roof}=room.size,look=looks[kind],near=counterAt(room.size)
  const day=.15+.85*light,lamps=[],span=right-left,rows=Math.max(1,Math.round(span/2.6))
  for(let i=0;i<rows;i++)for(const e of [2,4.6])lamps.push({a:left+(i+.5)*span/rows,y:roof-.1,e,power:.82/Math.sqrt(rows),tint:kind==='pharmacy'?0xf2f8ff:0xfff0d4})
  lamps.push({a:(left+right)/2,y:1.7,e:front+.2,power:.75*day,tint:0xdfeaff})
  const b=builder(lamps,.26)
  b.sheet([left,0,front],[span,0,0],[0,0,back-front],[0,1,0],.4,(i,j)=>look.floor[(i+j)%2])
  b.sheet([left,roof,front],[span,0,0],[0,0,back-front],[0,-1,0],.5,0xe9e7e0)
  for(const [a,n] of [[left,1],[right,-1]] as const)b.sheet([a,0,front],[0,0,back-front],[0,roof,0],[n,0,0],.45,look.wall)
  b.sheet([left,0,back],[span,0,0],[0,roof,0],[0,0,-1],.45,look.wall)
  for(let i=0;i<rows;i++)for(const e of [2,4.6]){
    const a=left+(i+.5)*span/rows
    b.box(a-.62,a+.62,roof-.07,roof,e-.09,e+.09,0xe8e8e4);b.box(a-.58,a+.58,roof-.085,roof-.07,e-.06,e+.06,0xfffdf0,true)
  }
  // The street front: panes from knee height, the door in the middle of the
  // frame. The real street is behind them, so nothing is painted there.
  const frame=0xd4d3cd,sill=.5,lintel=2.42,f1=front+.09
  b.box(left,right,lintel,roof,front,f1,look.wall)
  const pane=(l:number,r:number)=>{
    if(r-l<.12){b.box(l,r,0,lintel,front,f1,look.wall);return}
    b.box(l,r,0,sill,front,f1,look.wall);b.box(l,r,sill,sill+.045,front,f1+.16,frame)
    const n=Math.max(1,Math.round((r-l)/1.5))
    for(let i=0;i<=n;i++){const a=l+(r-l)*i/n;b.box(Math.max(l,a-.03),Math.min(r,a+.03),sill,lintel,front,f1,frame)}
  }
  pane(left,-.56);pane(.56,right)
  for(const [l,r,y0,y1] of [[-.56,-.46,0,lintel],[.46,.56,0,lintel],[-.46,.46,0,.24],[-.46,.46,2.08,2.18],[-.46,.46,1,1.05]] as const)b.box(l,r,y0,y1,front,f1,frame)
  b.box(.34,.38,.95,1.35,f1,f1+.05,0x8d8f8e)
  b.box(-.6,.6,0,.02,front+.15,1.15,0x3c3f42)
  // The counter with a glass front, the till and the way to the back room.
  const l=left+.95
  b.box(l,right,0,.86,near+.05,near+.52,look.wood);b.box(l-.02,right,.86,.91,near,near+.55,0xded9cc)
  if(kind==='bake'||kind==='market'){
    b.box(l+.02,right,.36,.4,near-.004,near+.05,0xe8e4d8);b.box(l+.05,right-.05,.42,.8,near+.03,near+.05,0x4e4a45)
    goods(b,kind,[l+.05,.42,near+.02],'a',right-l-.1,.1,.3,41)
  }
  const till=right-.75
  b.box(till-.2,till+.2,.91,1.02,near+.12,near+.46,0x3c4147);b.box(till-.14,till+.14,1.02,1.22,near+.34,near+.4,0x3c4147)
  b.box(till-.11,till+.11,1.05,1.19,near+.336,near+.34,0x7fb6c9,true)
  b.box(till-.62,till-.36,.91,.925,near+.14,near+.34,0xb5b8ba)
  b.solid(shapes.can,[till-.8,.95,near+.2],[.075,.05,.075],0xc9a64a);b.solid(shapes.ball,[till-.8,.985,near+.2],[.06,.045,.06],0xd9ba63)
  // Shelves behind the counter and along both sides.
  const levels=[.32,.68,1.04,1.4,1.76]
  const from=left+1.05
  b.box(from,right,0,2.16,back-.03,back,look.wood)
  for(const [i,y] of levels.entries()){
    b.box(from,right,y-.025,y,back-.34,back,look.wood)
    goods(b,kind,[from,y,back-.18],'a',right-from,.26,.31,7+i*131)
  }
  for(const [i,a,n] of [[0,left,1],[1,right,-1]] as const){
    if(!shelved(a))continue
    const from=1.5,length=near-.5-from,x0=Math.min(a,a+n*.36),x1=Math.max(a,a+n*.36)
    b.box(Math.min(a,a+n*.03),Math.max(a,a+n*.03),0,2.02,from,from+length,look.wood)
    for(const e of [from,from+length-.03])b.box(x0,x1,0,2.02,e,e+.03,look.wood)
    for(const [j,y] of levels.slice(0,5).entries()){
      b.box(x0,x1,y-.025,y,from,from+length,look.wood)
      goods(b,kind,[a+n*.18,y,from],'e',length,.26,.3,901+i*311+j*57)
    }
  }
  const m=island(room.size)
  if(m!==undefined){
    const e0=2.2,length=near-1.1-e0
    b.box(m-.02,m+.02,0,1.4,e0,e0+length,look.wood)
    for(const [j,y] of [.2,.6,1].entries()){
      b.box(m-.3,m+.3,y-.025,y,e0,e0+length,look.wood)
      for(const s of [-1,1])goods(b,kind,[m+s*.16,y,e0],'e',length,.22,.3,401+j*77+s*9)
    }
  }
  // The open door of the back room, where the voice comes from.
  b.box(left+.1,left+.86,0,2.02,back-.02,back-.01,0x2e2b28)
  b.box(left+.14,left+.82,0,1.98,back-.012,back-.008,0x6d5a40,true)
  for(const a of [left+.06,left+.84])b.box(a,a+.06,0,2.06,back-.05,back,frame)
  b.box(left+.06,left+.9,2.02,2.08,back-.05,back,frame)
  for(let i=0;i<11;i++)b.box(left+.15+i*.062,left+.19+i*.062,.5+.03*(i%3),1.98,back-.04,back-.034,[0xb04a3a,0xd9b65c,0x4f7f6a][i%3])
  if(winter)for(let i=0;i<Math.floor((right-l)/.13);i++){
    const a=l+.07+i*.13,y=.82-.05*Math.abs(Math.sin(i*.7))
    b.solid(shapes.ball,[a,y,near-.02],[.045,.045,.045],[0xd23b30,0xe8b53a,0x3f8f5a,0x3f6fc0][i%4],0,i%2===0)
  }
  const group=new T.Group()
  group.add(b.mesh())
  const sign=picture(512,128,.95,g=>{
    g.fillStyle=kind==='pharmacy'?'#2f8a57':kind==='books'?'#5b3a26':kind==='bake'?'#a5532a':'#2f5e94'
    g.fillRect(0,0,512,128);g.fillStyle='#fff8e6';g.textAlign='center';g.font='bold 78px sans-serif';g.fillText(look.sign,256,92,470)
  })
  sign.position.set((from+right)/2,2.45,-(back-.06));sign.scale.set(1.9,.42,1)
  const notice=picture(256,192,.92,g=>{
    g.fillStyle='#fdf9ea';g.fillRect(0,0,256,192);g.fillStyle='#2a2c33';g.textAlign='center'
    const lines={books:['Букіністика','приймаємо','у четвер'],bake:['Хліб учорашній','−30 %',''],pharmacy:['Окуляри','для читання','є в наявності'],market:['В борг','не даємо','навіть своїм']}[kind]
    lines.forEach((s,i)=>{g.font='bold 32px sans-serif';g.fillText(s,128,60+i*44,240)})
  })
  notice.position.set(till-1.35,1.06,-(near+.12));notice.rotation.x=-.25;notice.scale.set(.32,.24,1)
  group.add(sign,notice)
  // Papers take the wall where a shelf would block the door.
  for(const [a,n] of [[left,1],[right,-1]] as const)if(!shelved(a))for(const [i,[tint,head,line]] of papers[kind].entries()){
    const paper=picture(256,360,.9,g=>{
      g.fillStyle=tint;g.fillRect(0,0,256,360);g.fillStyle='#fff8e6';g.textAlign='center'
      g.font='bold 44px sans-serif';g.fillText(head,128,150,232);g.font='26px sans-serif';g.fillText(line,128,214,232)
      g.strokeStyle='#fff8e6';g.lineWidth=4;g.strokeRect(14,14,228,332)
    })
    paper.position.set(a+n*.012,1.62,-(2+i*1.15));paper.rotation.y=n*Math.PI/2;paper.scale.set(.62,.87,1)
    group.add(paper)
  }
  return {group,frame(_dt:number){},pet:undefined}
}
