import {ring} from './poliakStone.ts'
import type {Face,Vertex} from './masonry.ts'
import type {damYards232Rear} from './damYardsPlan.ts'

const pale=0xc4b9a6,stone=0xaaa396,shadow=0x6c655a

function oculus(f:Face,x:number,y:number,r:number,d:number,count:number){
  const c:Vertex=[x,y,d]
  const at=(i:number):Vertex=>{
    const a=i*Math.PI*2/count
    return [x+r*Math.cos(a),y+r*Math.sin(a),d]
  }
  for(let i=0;i<count;i++)f.poly(c,at(i),at(i+1),c,0x3b4143)
  ring(f,x,y,r+.049,d+.028,.105,shadow,Math.PI*2,count)
  ring(f,x,y,r+.109,d+.046,.093,pale,Math.PI*2,count)
}

type Section=[height:number,x:number,width:number,depth:number,thickness:number]

// The two figures are modeled in the same masonry batch as the pedestal.
// Closed side faces keep the silhouettes legible from the courtyard.
function stoneProfile(f:Face,center:number,base:number,body:Section[],near:boolean,tint:number){
  const n=near?8:6
  const vertex=([y,x,w,d,t]:Section,i:number):Vertex=>{
    const a=i*Math.PI*2/n
    return [center+x+w*Math.cos(a),base+y,d+t*Math.sin(a)]
  }
  for(let j=1;j<body.length;j++){
    const low=body[j-1],high=body[j]
    for(let i=0;i<n;i++){
      const shade=.89+.11*Math.sin((i+.5)*Math.PI*2/n)
      f.poly(vertex(low,i+1),vertex(low,i),vertex(high,i),vertex(high,i+1),tint,shade)
    }
  }
}

function figure(f:Face,x:number,y:number,woman:boolean,near:boolean){
  const height=woman?.13:0,finish=woman?0xbdb7aa:0xb2ad9f
  if(woman)stoneProfile(f,x,y,[
    [0,.03,.28,-.29,.207],[.23,.045,.39,-.30,.263],
    [.62,-.005,.39,-.325,.237],[.94,0,.32,-.31,.191],[1.30,-.016,.25,-.32,.18]
  ],near,finish)
  else for(const side of [-1,1])stoneProfile(f,x,y,[
    [0,.225*side,.139,-.25,.19],[.21,.225*side,.124,-.29,.121],
    [.64,.194*side,.128,-.314,.141],[1.25,.154*side,.157,-.31,.155]
  ],near,finish)
  stoneProfile(f,x,y,[
    [1.19,0,.245,-.31,.173],[1.38,0,.25,-.30,.17],
    [1.68,0,.32,-.30,.208],[1.88+height,0,.366,-.31,.198],
    [2.01+height,.015,.20,-.30,.15],[2.11+height,.04,.104,-.276,.103]
  ],near,finish)
  stoneProfile(f,x,y,[
    [2.06+height,.04,.075,-.28,.091],[2.16+height,.045,.142,-.275,.131],
    [2.34+height,.04,.164,-.30,.145],[2.48+height,.017,.117,-.32,.12],
    [2.50+height,.017,.029,-.32,.026]
  ],near,finish)
  const inner=woman?-1:1
  for(const side of [-1,1])stoneProfile(f,x,y,[
    [side===inner?1.48:.96,side*(side===inner?.64:.46),.075,-.17,.075],
    [1.55,side*.405,.094,-.27,.09],[1.73+height,side*.345,.109,-.30,.11],
    [1.92+height,side*.291,.099,-.31,.092]
  ],near,finish)
}

// One group, on the street-side roof pedestal. The date and the figures
// are visible in the 2014 front photo and from behind in the 2022 view.
export function damYards232Crown(f:Face,top:number,near:boolean){
  const c=f.length/2,n=near?18:10,plinth=top+1.77
  f.box(c,top-1.06,4.54,2.79,.39,1.47,stone,true)
  f.box(c,top-.84,4.87,.119,.48,.51,pale)
  f.box(c,top+1.55,4.85,.18,.58,1.78,pale,true)
  f.box(c,top+1.73,4.71,.098,.58,1.79,shadow,true)
  oculus(f,c,top+.54,.63,.418,n)
  if(near)for(const side of [-1,1]){
    f.box(c+side*1.44,top-.675,.076,2.02,.421,.055,pale)
    ring(f,c+side*2.48,top+.06,.26,.48,.09,stone,Math.PI,8)
  }
  const profile=[[.07,.98,.29],[.24,.86,.315],[.43,.81,.266],
    [1.12,.86,.266],[1.37,.94,.345],[1.48,.98,.30]]
  for(let i=1;i<profile.length;i++){
    const [a,w,d]=profile[i-1],[b,v,e]=profile[i]
    f.poly([c-w,plinth+a,d],[c+w,plinth+a,d],[c+v,plinth+b,e],[c-v,plinth+b,e],0xbcb6a6)
    f.poly([c+w,plinth+a,d],[c+w,plinth+a,-.55],[c+v,plinth+b,-.55],[c+v,plinth+b,e],0xaaa194)
    f.poly([c-w,plinth+a,-.55],[c-w,plinth+a,d],[c-v,plinth+b,e],[c-v,plinth+b,-.55],0xaaa194)
    f.poly([c+w,plinth+a,-.55],[c-w,plinth+a,-.55],[c-v,plinth+b,-.55],[c+v,plinth+b,-.55],0xaea598)
  }
  f.box(c,plinth+1.43,1.95,.12,.31,.89,stone,true)
  if(near)f.text('1949',c,plinth+.48,.59,.278,0x777267)
  figure(f,c-1.23,plinth,false,near)
  figure(f,c+1.23,plinth,true,near)
}

type Rear=NonNullable<ReturnType<typeof damYards232Rear>>
export function drawDamYards232Rear(f:Face,top:number,rise:number,plan:Rear,lod:number){
  const {center,pitch,oculi,windows}=plan
  const bottom=plan.base(top,rise),n=lod===0?16:10
  const upperBrick=0xac9987,wingBrick=0xaa9786
  f.panel(center,bottom-.024,pitch*5.35,top-bottom,.024,upperBrick,f.batches.brick,2.3,.89)
  f.box(center,bottom-.012,pitch*5.38,.095,.132,.145,0x9f8c77)
  // The paired piers sit in front of the general cornice. Their caps
  // and openings stay legible at distance over the same roof deck.
  for(const u of oculi){
    f.box(u,bottom,pitch*1.18,top+.70-bottom,.366,.86,wingBrick,true)
    f.panel(u,bottom+.004,pitch*1.18,top+.69-bottom,.371,wingBrick,f.batches.brick,2.3,.88)
    f.box(u,top+.70,pitch*1.24,.11,.43,1.00,0x6b6257,true)
    oculus(f,u,top-.73,.44,.391,n)
  }
  f.box(center,top-.202,pitch*2.64,.171,.179,.21,0x776858)
  for(const [i,u] of windows.entries()){
    const y=bottom+.39
    f.panel(u,y-.058,1.61,1.85,.058,0x66584d)
    f.roomWindow(u,y,1.49,1.71,.066,i?8:5,i?0xb8ae9f:0xd2d7d5)
    f.box(u,y-.092,1.76,.104,.142,.158,0x9d8a77)
  }
}
