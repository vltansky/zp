import type {Face} from './masonry.ts'
import {at,pavilion,avenueDoor,hallDoor,stair,pintaBuilding,pintaTables} from './pintaPlan.ts'
import type {Elevation,Point} from './types.ts'

type Lod=0|1|2
const timber=0x68452d,cloth=0xede8df,roof=0x483926

export function pintaPavilion(id:number,face:(a:Point,end:Point)=>Face,elevation:Elevation,lod:Lod){
  if(id!==pintaBuilding)return
  const {from,to,depth,eave,ridge,deck}=pavilion
  const wall=face(at(0,0),at(-1,0))
  const ground=(u:number,v:number)=>elevation(...at(u,v))
  const floor=(u:number,v:number)=>ground(u,v)+deck
  const high=Math.max(...[from,to].flatMap(u=>[0,-depth].map(v=>floor(u,v))))
  const top=high+eave,crest=high+ridge,mid=-(from+to)/2,span=to-from
  const left=-to-.2,right=-from+.2,d=depth+.22
  // The grade rises along the avenue. Small deck strips keep the visible
  // floor close to the terrain the player actually walks on.
  const strips=lod===2?3:9
  for(let i=0;i<strips;i++){
    const a=to-span*i/strips,b=to-span*(i+1)/strips
    wall.poly([-a,floor(a,-depth),depth],[-b,floor(b,-depth),depth],[-b,floor(b,0),0],[-a,floor(a,0),0],0x705341)
    wall.poly([-a,floor(a,-depth)-.2,depth],[-b,floor(b,-depth)-.2,depth],[-b,floor(b,-depth),depth],[-a,floor(a,-depth),depth],0x4c3529)
  }
  wall.box(mid,top-.14,right-left,.14,d,d,0x584434)
  wall.poly([left,top,d],[right,top,d],[right-1.4,crest,0],[left+1.4,crest,0],roof)
  wall.poly([left,top,0],[left,top,d],[left+1.4,crest,0],[left,top,0],roof)
  wall.poly([right,top,d],[right,top,0],[right-1.4,crest,0],[right,top,d],roof)
  entrance(wall,floor(hallDoor.u,0),lod)
  if(lod===2)return

  const ends=[from,-26.05,-23.07,-20.08,avenueDoor.from,avenueDoor.to,-11.05,to]
  for(const u of ends){
    const y=floor(u,-depth)
    wall.box(-u,y,.16,top-y,depth,.17,timber)
    wall.box(-u,top-.26,.14,.14,d,d,timber,true)
    if(!lod){
      drape(wall,-u,y,top,depth+.075)
      for(const k of [-1,1]){
        if(k===1&&u===from||k===-1&&u===to)continue
        brace(wall,-u,top-.8,-u+k*.65,top-.18,depth-.1,.095,timber)
      }
    }else wall.box(-u,y+.1,.36,top-y-.28,depth+.05,.045,cloth,true)
  }
  for(let i=1;i<ends.length;i++){
    const a=ends[i-1],b=ends[i]
    if(!lod){
      const x=-(a+b)/2
      wall.box(x,top-.68,.026,.52,2.74,.026,0x382c25,true)
      wall.box(x,top-.74,.35,.09,2.9,.35,0x4e382a,true)
      wall.box(x,top-.88,.2,.14,2.82,.2,0xffe2ad,true)
    }
    if(a===avenueDoor.from)continue
    rail(wall,-b+.08,-a-.08,floor(b,-depth),floor(a,-depth),depth,lod)
  }
  for(const [u,start,end] of [[to,0,-depth],[from,-depth,0]]){
    const side=face(at(u,start),at(u,end))
    side.box(depth/2,floor(u,-depth/2),.15,top-floor(u,-depth/2),.08,.16,timber,true)
    if(!lod)drape(side,depth/2,floor(u,-depth/2),top,.09)
    for(let i=0;i<2;i++){
      const fa=i/2,fb=(i+1)/2
      rail(side,depth*fa,depth*fb,floor(u,start+(end-start)*fa),floor(u,start+(end-start)*fb),.025,lod)
    }
  }

  // The separate exterior flight shown beside the terrace ends at the wall.
  // Its base is solid scenery, so it cannot be walked through from the plaza.
  const bottom=ground(stair.u,-stair.depth)
  for(let i=0;i<10;i++){
    const step=stair.depth*(1-i/10),y=bottom+stair.rise*i/10
    wall.box(-stair.u,y,stair.width,stair.rise/10,step,step,0x8f8275)
  }
  const landing=bottom+stair.rise
  wall.box(-stair.u,landing-.04,1.86,2.22,.44,.22,0x674f43)
  wall.box(-stair.u,landing+.11,1.58,1.92,.455,.04,0x3b4849)
  wall.box(-stair.u,landing+.11,.08,1.92,.48,.03,timber)
  for(const u of [stair.u-stair.width/2,stair.u+stair.width/2]){
    const side=face(at(u,-stair.depth),at(u,0))
    brace(side,.14,bottom+.91,stair.depth-.14,landing+.91,.04,.061,timber)
    for(const k of [.08,.48,.9]){
      side.box(stair.depth*k,bottom+stair.rise*k,.065,.94,.075,.075,timber)
    }
  }
  if(lod===1)return
  for(const [u,v] of pintaTables){
    const x=-u,y=floor(u,v),z=-v
    wall.box(x,y+.72,1.96,.08,z+.36,.72,0x8b6a48)
    for(const k of [-.69,.69])wall.box(x+k,y,.09,.72,z+.27,.54,timber)
    for(const k of [-.65,.65]){
      wall.box(x,y+.43,1.9,.08,z+k+.15,.3,timber,true)
      for(const dx of [-.69,.69])wall.box(x+dx,y-.07,.1,.5,z+k+.1,.2,timber,true)
    }
    for(const k of [-.18,0,.18])wall.box(x,y+.8,1.96,.009,z+k,.013,0x50392a)
  }
}

function rail(f:Face,a:number,b:number,ay:number,by:number,d:number,lod:Lod){
  const x=(a+b)/2,y=(ay+by)/2
  for(const h of [.13,.92])f.box(x,y+h,b-a,.08,d+.027,.1,timber)
  if(lod===0){
    brace(f,a,ay+.19,b,by+.92,d,.085,timber)
    brace(f,a,ay+.92,b,by+.19,d,.085,timber)
  }
}

function drape(f:Face,x:number,y:number,top:number,d:number){
  const tie=y+1.25
  // Narrow folds converge at the tie and spread again at the hem.
  for(let i=0;i<8;i++){
    const fold=(j:number,h:number,w:number):[number,number,number]=>
      [x+.04+(j/8-.5)*w,h,d+(j%2)*.064]
    const a=fold(i,tie,.21),b=fold(i+1,tie,.21)
    const shade=i%2?.83:1
    f.poly(fold(i,y+.04,.5),fold(i+1,y+.04,.5),b,a,cloth,shade)
    f.poly(a,b,fold(i+1,top-.12,.74),fold(i,top-.12,.74),cloth,shade)
  }
  f.box(x+.04,tie,.24,.064,d+.08,.1,0xab987f,true)
}

function entrance(f:Face,y:number,lod:Lod){
  const x=-hallDoor.u,r=hallDoor.width/2,spring=y+1.18
  const wood=0x89512f,glass=0x384447
  // Arched timber entrance from the 2016 listing photo. Place it behind
  // the terrace opening so both the approach and the sign read as one doorway.
  f.box(x,y-.3,3.62,3.28,.38,.39,0x526168)
  f.box(x,y-.15,3.66,.52,.41,.06,0x674b43)
  f.box(x,y,2*r,1.18,.43,.07,glass)
  const steps=lod===0?16:8
  for(let i=0;i<steps;i++){
    const a=Math.PI*i/steps,b=Math.PI*(i+1)/steps
    const p=x-r*Math.cos(a),q=x-r*Math.cos(b)
    const py=spring+r*Math.sin(a),qy=spring+r*Math.sin(b)
    f.poly([p,spring,.43],[q,spring,.43],[q,qy,.43],[p,py,.43],glass)
    brace(f,p,py,q,qy,.456,.15,wood)
  }
  for(const k of [-1,0,1])f.box(x+r*k,y,.09,1.19,.46,.09,wood)
  for(const h of [.05,.57,1.18])f.box(x,y+h,2*r,.13,.472,.085,wood)
  if(lod===0)for(const k of [-.21,.21])f.box(x+k,y+.69,.065,.24,.49,.07,0x302721)
  f.text('ПИВОВАРНЯ',x,y+2.81,.20,.49,0xf2e9d7,true)
  f.text('Пинта',x,y+2.42,.35,.49,0xffd247,true)
}

function brace(f:Face,a:number,y:number,b:number,z:number,d:number,width:number,tint:number){
  const scale=width*.5/Math.hypot(b-a,z-y),dx=(z-y)*scale,dy=(a-b)*scale
  f.poly([a+dx,y+dy,d],[b+dx,z+dy,d],[b-dx,z-dy,d],[a-dx,y-dy,d],tint)
}
