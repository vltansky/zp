import * as T from 'three'
import {catSpot,front,hall,type Room} from './plan.ts'
import {builder,picture,shapes} from './build.ts'
import {chance} from '../doorTalk.ts'

// The ground floor of an ordinary block: oil paint to shoulder height, tiles,
// mailboxes, the first flight. Typical of the city's stairs, not a survey of
// any one of them.
const paints=[0x5f8a78,0x6687a0,0x8a9268,0x7c8f96]
export function hallScene(room:Room,light:number,flat:number){
  const {left,right,back,roof,steps}=hall,{door}=room
  const paint=paints[Math.floor(chance(door,60)*paints.length)],lime=0xd9d6c8,rail=1.52,top=4.1
  const day=.25+.75*light
  const b=builder([
    {a:.1,y:roof-.16,e:2.1,power:1.05,tint:0xffe2ae},
    {a:.75,y:2.5,e:back-.25,power:.95*day,tint:0xdce9ff},
    {a:0,y:2.35,e:front+.1,power:.3*day,tint:0xdce9ff}
  ],.17)
  const tile=[0xb98f6c,0xcabfa5,0x8a5a48]
  b.sheet([left,0,front],[right-left,0,0],[0,0,back-front],[0,1,0],.29,(i,j)=>
    (i*7+j*13)%29===0?0x8f8a80:(i+j)%2?tile[1]:(i*j)%5===0?tile[2]:tile[0])
  const wall=(at:readonly [number,number,number],u:readonly [number,number,number],n:readonly [number,number,number],h:number)=>{
    b.sheet(at,u,[0,rail,0],n,.4,paint)
    b.sheet([at[0],rail,at[2]],u,[0,h-rail,0],n,.4,lime)
  }
  wall([left,0,front],[0,0,back-front],[1,0,0],top)
  wall([right,0,front],[0,0,back-front],[-1,0,0],top)
  wall([left,0,front],[right-left,0,0],[0,0,1],roof)
  wall([left,0,back],[right-left,0,0],[0,0,-1],top)
  // A darker hand-painted line closes the oil paint.
  for(const a of [left+.004,right-.004])b.box(a-.003,a+.003,rail-.02,rail+.02,front,back,0x3d5348)
  b.sheet([left,roof,front],[right-left,0,0],[0,0,steps+.35-front],[0,-1,0],.4,lime)
  b.box(left,right,roof,top,steps+.27,steps+.35,lime)
  b.sheet([left,top,steps+.35],[right-left,0,0],[0,0,back-steps],[0,-1,0],.5,lime)
  // Two flights around a half landing. The lower one is climbed by eye only.
  const treads=8,rise=.165,run=.275,landing=steps+treads*run
  for(let i=0;i<treads;i++){
    b.box(.12,right,0,(i+1)*rise,steps+i*run,landing,0x9a968c)
    b.box(.12,right,(i+1)*rise-.02,(i+1)*rise+.004,steps+i*run-.02,steps+i*run+.03,0x6f6a62)
  }
  const level=(treads+1)*rise
  b.box(left,right,level-.14,level,landing,back,0x9a968c)
  for(let i=0;i<treads;i++)b.box(left,-.06,level+i*rise,level+(i+1)*rise,landing-(i+1)*run,landing-i*run,0x8b877e)
  const banister=(from:number,to:number,y0:number,y1:number)=>{
    for(let i=0;i<=8;i++){
      const t=i/8,e=from+(to-from)*t,y=y0+(y1-y0)*t
      b.box(.05,.068,y,y+.86,e-.009,e+.009,0x4a5a52)
      if(i<8)for(let j=0;j<6;j++){
        const s=(i+j/6)/8,k=y0+(y1-y0)*s+.86,z=from+(to-from)*s
        b.box(.03,.09,k,k+.045,Math.min(z,z+(to-from)/48),Math.max(z,z+(to-from)/48)+.01,0x7a3f2a)
      }
    }
  }
  banister(steps,landing,rise,level)
  banister(landing,steps+.1,level,level+treads*rise)
  // The window over the landing.
  b.box(.2,1.24,1.95,3.05,back-.05,back-.01,0xe9e6dc)
  for(const [l,r] of [[.28,.69],[.75,1.16]])b.box(l,r,2.03,2.97,back-.06,back-.05,new T.Color(0x9db4c9).multiplyScalar(.15+.85*light).getHex(),true)
  // The cellar under the upper flight.
  b.box(left,.02,0,1.95,4.95,5.02,lime)
  b.box(-1.2,-.4,0,1.8,4.91,4.95,0x5b5f60)
  b.box(-.56,-.48,.86,.96,4.87,4.91,0xb7a35c)
  // Two flats of the ground floor: padded vinyl, then plain wood.
  const leaf=(a:number,side:number,e:number,color:number,padded:boolean)=>{
    const slab=(d:number,l:number,r:number,y0:number,y1:number,tint:number)=>
      b.box(Math.min(a,a+side*d),Math.max(a,a+side*d),y0,y1,e+l,e+r,tint)
    slab(.05,-.5,.5,0,2.1,0x6a5140);slab(.075,-.43,.43,.02,2.03,color)
    if(padded)for(let i=0;i<3;i++)for(let j=0;j<6;j++)b.solid(shapes.ball,[a+side*.082,.28+j*.31,e-.27+i*.27],[.02,.022,.022],0xc9a659)
    slab(.12,.3,.36,.98,1.04,0xc7b26a);slab(.078,-.06,.06,1.72,1.84,0xe6e2d2)
    b.box(Math.min(a,a+side*.7),Math.max(a,a+side*.7),0,.025,e-.36,e+.36,0x5a4a3c)
  }
  leaf(left,1,4.15,0x5c2e26,true)
  leaf(right,-1,2.75,0x8b6238,false)
  // Mailboxes, two rows of the flats of this stair.
  const first=flat-(flat-1)%20
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    const e=1.68+i*.31,y=1.02+j*.27,open=(i*3+j*5+first)%11===0
    b.box(left,left+.17,y,y+.255,e,e+.295,0x3f6485)
    b.box(left+.17,left+.176,y+.012,y+.243,e+.01,e+.285,open?0x1d2a35:0x4f7ba3)
    if(open)b.box(left+.17,left+.34,y+.012,y+.243,e+.282,e+.288,0x4f7ba3)
    else{
      b.box(left+.176,left+.178,y+.19,y+.205,e+.05,e+.245,0x1d2a35)
      if((i+j*2+first)%4===0)b.box(left+.16,left+.2,y+.16,y+.24,e+.07,e+.2,0xefeade)
    }
  }
  // A bare bulb and its cable, the meter box, a pram and a bucket of sand.
  b.box(.092,.108,roof-.14,roof,2.092,2.108,0x33322f)
  b.solid(shapes.ball,[.1,roof-.18,2.1],[.085,.11,.085],0xfff2cf,0,true)
  b.box(right-.12,right,1.5,2.2,3.35,3.62,0x8e938f)
  const pram=0x35506e
  for(const e of [1.26,1.74])for(const a of [.86,1.3])b.solid(shapes.can,[a,.1,e],[.2,.03,.2],0x22242a,0,false,Math.PI/2)
  b.box(.88,1.28,.22,.25,1.2,1.8,0xa9adb0)
  b.box(.84,1.32,.42,.7,1.14,1.72,pram)
  b.solid(shapes.ball,[1.08,.72,1.58],[.48,.5,.42],pram)
  b.box(.9,1.26,.92,.95,.98,1.01,0x22242a)
  for(const a of [.9,1.24])b.box(a,a+.02,.5,.95,1,1.16,0xa9adb0)
  // The street door from inside: steel leaf, spring, magnet and its button.
  b.box(-.56,.56,0,2.14,front,front+.05,0x4c4f4e)
  b.box(-.49,.49,.02,2.07,front+.05,front+.075,0x6b4a35)
  b.box(.36,.4,.85,1.25,front+.075,front+.13,0xb9bcb9)
  b.box(-.2,.46,2.0,2.07,front+.075,front+.12,0xb9bcb9)
  b.box(.68,.78,1.25,1.4,front,front+.03,0xd9dad6);b.box(.71,.75,1.3,1.35,front+.03,front+.045,0xc43c30)
  const group=new T.Group()
  group.add(b.mesh())
  const board=picture(512,384,.8,g=>{
    g.fillStyle='#8a6a45';g.fillRect(0,0,512,384)
    const paper=(x:number,y:number,w:number,h:number,c:string,lines:string[],size:number)=>{
      g.fillStyle=c;g.fillRect(x,y,w,h);g.fillStyle='#23252b';g.textAlign='center'
      lines.forEach((s,i)=>{g.font=(i?'':'bold ')+size+'px sans-serif';g.fillText(s,x+w/2,y+size*1.5+i*size*1.4,w-10)})
    }
    paper(16,16,262,190,'#f3f0e6',['ШАНОВНІ МЕШКАНЦІ!','Зачиняйте двері,','тепло спільне.','','Старша по під’їзду,','кв. '+(first+3)],19)
    paper(296,24,196,130,'#f6e48b',['ЗАГУБИЛАСЯ','РУКАВИЧКА','ліва, синя','кв. '+(first+11)],20)
    paper(30,226,210,140,'#dfeaf2',['Суботник','у суботу о 10:00','Граблі свої,','чай наш'],20)
    paper(262,174,232,190,'#fbfaf5',['Віддам кошенят','у добрі руки','','Їдять усе,','крім каші','кв. '+(first+16)],21)
  })
  board.position.set(right-.012,1.72,-1.35);board.rotation.y=-Math.PI/2;board.scale.set(1.06,.8,1)
  group.add(board)
  const pet=cat(chance(door,61))
  pet.group.position.set(catSpot.a,0,-catSpot.e);pet.group.rotation.y=2.5
  group.add(pet.group)
  return {group,frame:pet.frame,pet:pet.stroke}
}

// Sits with its tail around the paws, breathes, looks about. Stroked, it
// closes its eyes and leans its head.
const coats=[[0xb9682c,0xe9c8a0],[0x34343a,0xd8d6d0],[0x77736c,0xc9c5bb]]
function cat(roll:number){
  const [coat,chest]=coats[roll<.6?0:roll<.8?1:2]
  const lamps=[{a:.8,y:2.4,e:.6,power:1.5,tint:0xffe2ae}],group=new T.Group()
  const part=(draw:(b:ReturnType<typeof builder>)=>void)=>{
    const b=builder(lamps,.3)
    draw(b)
    const mesh=b.mesh();group.add(mesh)
    return mesh
  }
  const dark=new T.Color(coat).multiplyScalar(.62).getHex()
  const body=part(b=>{
    b.solid(shapes.ball,[0,.13,-.05],[.21,.24,.27],coat)
    b.solid(shapes.ball,[0,.21,.03],[.155,.27,.17],coat)
    b.solid(shapes.ball,[0,.2,.075],[.1,.2,.1],chest)
    for(const s of [-1,1]){
      b.solid(shapes.can,[s*.038,.08,.1],[.042,.16,.042],coat)
      b.solid(shapes.ball,[s*.038,.018,.118],[.05,.036,.07],chest)
      b.solid(shapes.ball,[s*.085,.06,0],[.09,.12,.17],coat)
    }
    for(let i=0;i<4;i++)b.solid(shapes.ball,[0,.29-i*.045,-.055-i*.033],[.13+i*.02,.022,.09],dark)
  })
  const head=part(b=>{
    b.solid(shapes.ball,[0,0,0],[.15,.128,.135],coat)
    b.solid(shapes.ball,[0,-.024,.055],[.075,.05,.05],chest)
    b.solid(shapes.ball,[0,-.01,.08],[.016,.012,.012],0xc27a72)
    for(const s of [-1,1]){
      b.solid(shapes.cone,[s*.046,.072,-.01],[.05,.066,.028],coat,0,false,-s*.2)
      b.solid(shapes.cone,[s*.046,.066,.002],[.028,.044,.012],0xd9a08e,0,false,-s*.2)
    }
  })
  const eyes=part(b=>{
    for(const s of [-1,1]){
      b.solid(shapes.ball,[s*.034,.012,.057],[.027,.027,.012],0xb8c24a,0,true)
      b.solid(shapes.ball,[s*.034,.012,.063],[.008,.023,.006],0x101010)
    }
  })
  const tail=part(b=>{
    for(let i=0;i<14;i++){
      const t=i/13*2.5
      b.solid(shapes.ball,[.16*Math.sin(t+.25),.03+.004*i,-.16*Math.cos(t+.25)],[.05,.05,.05],i>11?chest:i%3?coat:dark)
    }
  })
  head.position.set(0,.385,-.055)
  let time=roll*9,happy=0
  return {
    group,
    stroke(){happy=4.5},
    frame(dt:number){
      time+=dt;happy=Math.max(0,happy-dt)
      const h=Math.min(1,happy)
      body.scale.set(1,1+.012*Math.sin(time*(h?5:2.2)),1)
      tail.rotation.y=.12*Math.sin(time*1.1)+.03*Math.sin(time*4.3)
      head.rotation.set(-.12*h,(1-h)*(.55*Math.sin(time*.37)+.18*Math.sin(time*.9)),.3*h*Math.sin(time*1.6))
      eyes.position.copy(head.position);eyes.rotation.copy(head.rotation)
      const blink=h>.4||time%4.3<.13
      eyes.scale.y=blink?.12:1
    }
  }
}
