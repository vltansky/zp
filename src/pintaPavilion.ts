import type {Face,Vertex} from './masonry.ts'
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
    wall.poly([-a,floor(a,-depth),depth],[-b,floor(b,-depth),depth],[-b,floor(b,0),0],[-a,floor(a,0),0],lod?0x705341:0x38281e)
    wall.poly([-a,floor(a,-depth)-.2,depth],[-b,floor(b,-depth)-.2,depth],[-b,floor(b,-depth),depth],[-a,floor(a,-depth),depth],0x4c3529)
  }
  if(!lod){
    // Short runs follow the grade. The backing shows in the joints.
    for(let i=0;i<strips;i++)for(let j=0;j<32;j++){
      const a=to-span*i/strips-.003,b=to-span*(i+1)/strips+.003
      const z=depth*(1-j/32),back=z-depth/32+.006
      const point=(u:number,v:number):Vertex=>[-u,floor(u,-v)+.012,v]
      const shade=(.88+.1*Math.sin(j*17+i*45))*(j>28?.68:1)
      plank(wall,point(a,z),point(b,z),point(b,back),point(a,back),0x916343,shade)
    }
    for(let j=0;j<23;j++){
      const z=d*j/23,end=z+d/23-.005
      plank(wall,[left,top-.148,z],[right,top-.148,z],[right,top-.148,end],[left,top-.148,end],0x785336)
    }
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
      pendant(wall,x,top-.64,2.73)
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
    wall.box(x,y+.72,1.96,.055,z+.36,.72,timber,true)
    slats(wall,x,y+.8,z,1.96,.72,4)
    for(const k of [-.69,.69]){
      wall.box(x+k,y,.09,.72,z+.27,.54,timber,true)
      wall.box(x+k,y-.026,.13,.095,z+.3,.6,0x483324,true)
      for(const side of [-1,1])brace(wall,x+k,y+.37,x+k+side*.29,y+.723,z+.06,.059,timber)
    }
    for(const side of [-1,1])wall.box(x,y+.64,1.77,.09,z+.28*side,.058,0x72472e,true)
    for(const k of [-.65,.65]){
      wall.box(x,y+.43,1.9,.055,z+k+.15,.3,timber,true)
      slats(wall,x,y+.51,z+k,1.9,.3,2)
      for(const dx of [-.69,.69])wall.box(x+dx,y-.07,.1,.5,z+k+.1,.2,timber,true)
    }
    wall.box(x,y+.28,1.45,.092,z+.049,.098,0x543929,true)
  }
}

function rail(f:Face,a:number,b:number,ay:number,by:number,d:number,lod:Lod){
  const x=(a+b)/2,y=(ay+by)/2
  for(const h of [.13,.92])f.box(x,y+h,b-a,.08,d+.027,.1,timber,true)
  if(lod===0){
    brace(f,a,ay+.19,b,by+.92,d,.085,timber)
    brace(f,a,ay+.92,b,by+.19,d-.038,.085,timber)
    plank(f,[a,y+1,d+.04],[b,y+1,d+.04],[b,y+1,d-.087],[a,y+1,d-.087],0x996944)
  }
}

// Long grain follows the board, including the inclined railing members.
function plank(f:Face,a:Vertex,b:Vertex,c:Vertex,d:Vertex,tint:number,shade=1){
  const batch=f.batches.timber
  const start=a[0]*.37+a[2]*.31,base=a[1]*.43
  const width=Math.hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2])*.65
  const length=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*.55
  f.vertex(batch,a,tint,start,base,shade)
  f.vertex(batch,b,tint,start,base+length,shade)
  f.vertex(batch,c,tint,start+width,base+length,shade)
  f.vertex(batch,d,tint,start+width,base,shade)
  batch.quad()
}

function slats(f:Face,x:number,y:number,z:number,w:number,depth:number,n:number){
  for(let j=0;j<n;j++){
    const front=z+depth*(.5-j/n),back=front-depth/n+.006
    const a=x-w/2,b=x+w/2
    plank(f,[a,y,front],[b,y,front],[b,y,back],[a,y,back],j%2?0xa4774c:0x95673f)
    plank(f,[a,y-.027,front],[b,y-.027,front],[b,y,front],[a,y,front],timber)
    for(const u of [a+.14,b-.14])f.box(u,y+.001,.013,.003,(front+back)/2,.013,0x514235)
  }
}

function pendant(f:Face,x:number,y:number,d:number){
  const ring=(i:number,h:number,r:number):Vertex=>
    [x+r*Math.sin(i*Math.PI/6),y+h,d+r*Math.cos(i*Math.PI/6)]
  const profile=[[.025,.045],[.053,0],[.18,-.089],[.18,-.108],[.093,-.108],[.085,-.2],[.053,-.24],[0,-.25]]
  for(let i=0;i<12;i++)for(let j=1;j<profile.length;j++){
    const [r,h]=profile[j],[a,b]=profile[j-1]
    const p=ring(i,h,r),q=ring(i+1,h,r),s=ring(i+1,b,a),t=ring(i,b,a)
    if(j>=5)f.glow(p,q,s,t,0xffe6b5)
    else f.poly(p,q,s,t,j===3?0xb28247:0x48372c)
  }
}

function drape(f:Face,x:number,y:number,top:number,d:number){
  const tie=y+1.25+.044*Math.sin(x*9)
  // Each fold curves away from the tie. Turn the fabric back at the
  // bottom and render both faces so the terrace has an inside lining.
  const fold=(i:number,t:number):Vertex=>{
    const s=i/16,r=Math.abs(t),phase=s*Math.PI*8+.3*Math.sin(x+t*2)
    const spread=.21+(t>0?.58:.32)*Math.pow(r,.77)
    const u=x+.032+(s-.5)*spread+.044*Math.sin(t*3+x)*r
    const h=tie+t*(t>0?top-.12-tie:tie-y-.055)
    const hem=t<0?r**6*(.021*Math.sin(phase)+.018*Math.cos(x+s*7)):0
    return [u,h+hem,d+.04+(.024+.032*r)*Math.cos(phase)+.052*Math.sin(r*Math.PI)]
  }
  const rows=[-1,-.965,-.53,-.14,0,.12,.48,.86,1]
  for(let k=1;k<rows.length;k++)for(let i=0;i<16;i++){
    const a=fold(i,rows[k-1]),b=fold(i+1,rows[k-1]),c=fold(i+1,rows[k]),e=fold(i,rows[k])
    const light=(i%4===1||i%4===2 ? .77 : 1)*(k===1||k===8 ? .82 : 1)
    const linen=f.batches.linen
    for(const [p,u] of [[a,i],[b,i+1],[c,i+1],[e,i]] as const)
      f.vertex(linen,p,cloth,u*.48,(p[1]-y)*11,light)
    linen.quad()
  }
  f.box(x+.032,tie-.035,.25,.075,d+.098,.115,0x9b774d,true)
  f.box(x+.13,tie-.16,.042,.19,d+.11,.04,0xbd945e,true)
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
    if(lod===2)f.poly([p,spring,.43],[q,spring,.43],[q,qy,.43],[p,py,.43],glass)
    else {
      // Clip one window-atlas pane to the arch, keeping its reflection
      // continuous through the fanlight divisions.
      const buf=f.batches.glass
      for(const [u,h] of [[p,spring],[q,spring],[q,qy],[p,py]])
        f.vertex(buf,[u,h,.434],0x778386,.753+.244*(u-x+r)/(2*r),.753+.244*(h-spring)/r)
      buf.quad()
    }
    brace(f,p,py,q,qy,.456,.15,wood)
  }
  for(const k of [-1,0,1])f.box(x+r*k,y,.09,1.19,.46,.09,wood)
  for(const h of [.05,.57,1.18])f.box(x,y+h,2*r,.13,.472,.085,wood)
  if(lod<2){
    for(const side of [-1,1]){
      const u=x+side*r/2
      f.box(x+side*1.68,y-.1,.16,3.08,.437,.08,0x35464a)
      for(const h of [.35,2.8])f.box(x+side*1.68,y+h,.22,.067,.47,.094,0xa58b60)
      for(let i=0;i<4;i++)f.box(x+side*1.46,y+.43+i*.43,.23,.416,.395,.03,0x5c696b)
      f.pane(u,y+.69,r-.12,.47,.442,3,0x817e6e)
      f.pane(u,y+.18,r-.12,.37,.442,3,0x585e5c)
      f.box(x+side*.13,y+.72,.034,.36,.539,.065,0xb99355,true)
      for(const h of [.72,1.04])f.box(x+side*.13,y+h,.05,.04,.536,.104,0x735630)
    }
    for(let i=1;i<6;i++){
      const a=Math.PI*i/6
      brace(f,x,spring,x+r*Math.cos(a),spring+r*Math.sin(a),.448,.036,wood)
    }
    f.box(x,y+2.38,2.3,.64,.478,.06,0x2e3939)
    for(const side of [-1,1])f.box(x+side*1.14,y+2.38,.02,.61,.487,.025,0xae8b4c)
    for(const h of [2.38,2.97])f.box(x,y+h,2.32,.023,.487,.025,0xae8b4c)
  }
  f.text('ПИВОВАРНЯ',x,y+2.81,.20,.49,0xf2e9d7,true)
  f.text('Пинта',x,y+2.42,.35,.49,0xffd247,true)
}

function brace(f:Face,a:number,y:number,b:number,z:number,d:number,width:number,tint:number){
  const scale=width*.5/Math.hypot(b-a,z-y),dx=(z-y)*scale,dy=(a-b)*scale
  const p:Vertex=[a+dx,y+dy,d],q:Vertex=[b+dx,z+dy,d],r:Vertex=[b-dx,z-dy,d],s:Vertex=[a-dx,y-dy,d]
  if(tint!==timber){f.poly(p,q,r,s,tint);return}
  const back=([u,h,v]:Vertex):Vertex=>[u,h,v-.036]
  plank(f,p,q,r,s,tint)
  plank(f,back(q),back(p),back(s),back(r),tint)
  plank(f,q,p,back(p),back(q),tint,.86)
  plank(f,s,r,back(r),back(s),tint,.75)
}
