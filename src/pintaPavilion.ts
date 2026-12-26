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
  // Only the cloth above the opening is visible in the 2015 close-up.
  const count=lod===0?20:10
  for(let i=0;i<count;i++){
    const edge=(t:number,h:number):Vertex=>[-avenueDoor.to+(i+t)*(avenueDoor.to-avenueDoor.from)/count,top-h,d+.016]
    const tint=i%2?0xc8b6a8:0xe5dfd4
    wall.poly(edge(0,.23),edge(1,.23),edge(1,0),edge(0,0),tint)
    if(!lod){
      wall.poly(edge(.25,.266),edge(.75,.266),edge(1,.23),edge(0,.23),tint)
      wall.poly(edge(.84,.23),edge(.94,.23),edge(.94,0),edge(.84,0),0x9e887d)
    }
  }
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
    if(a===avenueDoor.from)continue
    if(!lod){
      const x=-(a+b)/2
      wall.box(x,top-.68,.026,.52,2.74,.026,0x382c25,true)
      pendant(wall,x,top-.64,2.73)
    }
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
    if(!lod){
      wall.box(-stair.u,y+stair.rise/10-.028,stair.width+.042,.028,step+.024,.445,0xb6a591)
      for(const offset of [.026,.058])wall.box(-stair.u,y+stair.rise/10,stair.width-.1,.003,step-offset,.013,0x575248)
    }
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
  // Seat the mat on the local deck plane, including the uphill edge.
  // A shallow ribbed mat follows the grade of the deck.
  for(let j=0;j<18;j++){
    const d=.57+j*.038
    const row=(u:number,v:number):Vertex=>[-hallDoor.u-u,floor(hallDoor.u+u,-v)+.025,v]
    wall.poly(row(.86,d+.035),row(-.86,d+.035),row(-.86,d),row(.86,d),j%17?0x38342e:0x6d5641)
  }
  for(const [index,[u,v]] of pintaTables.entries()){
    const x=-u,y=floor(u,v),z=-v
    wall.box(x,y+.72,1.96,.055,z+.36,.72,timber,true)
    slats(wall,x,y+.8,z,1.96,.72,4)
    tableService(wall,x,y+.8,z,index)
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
  if(!lod)breweryTrim(f,x,y,r)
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
      for(let j=0;j<10;j++){
        const handle=(a:number)=>[x+side*(.13+.146*Math.sin(a)),y+.88+.16*Math.cos(a)]
        const [p,h]=handle(Math.PI*j/10),[q,k]=handle(Math.PI*(j+1)/10)
        brace(f,p,h,q,k,.539,.033,0x282320)
      }
      for(const h of [.72,1.04])f.box(x+side*.13,y+h,.05,.04,.54,.104,0x282320)
    }
    // Double doors and the single transom visible through the wooden arch.
    for(const side of [-1,1])f.box(x+side*.66,y,.076,2.15,.462,.09,wood)
    f.box(x,y+2.03,1.4,.097,.465,.1,wood)
    f.box(x,y+1.18,.078,.87,.465,.09,wood)
  }
  brewerySign(f,x,y,lod)
}

// September 2015 close-up and the wider view published in December 2016.
// Width and rise follow the existing opening, not a surveyed measurement.
function brewerySign(f:Face,x:number,y:number,lod:Lod){
  const arc=(u:number)=>2.46-.41*Math.min(1.18,u*u)
  const n=lod===0?36:12
  for(let i=0;i<n;i++){
    const a=3.6*(i/n-.5),b=3.6*((i+1)/n-.5)
    const board=(u:number,top:boolean,d:number):Vertex=>{
      const inset=.238-Math.sqrt(Math.max(0,.238**2-Math.max(0,Math.abs(u)-1.562)**2))
      return [x+u,y+arc(u)+(top ? .49-inset : inset),d]
    }
    const l=board(a,false,.52),r=board(b,false,.52)
    f.poly(l,r,board(b,true,.52),board(a,true,.52),i%2?0x864928:0x8e502f)
    f.poly(board(a,false,.38),board(b,false,.38),r,l,0x452719)
    if(lod<2)brace(f,l[0],l[1],r[0],r[1],.53,.038,0x422819)
  }
  for(const [i,c] of [...'ПИНТА'].entries()){
    const u=(i-2)*.284
    f.text(c,x+u,y+arc(u)-.051,.462,.57,0xffcf38,true)
  }
  if(lod===2)return
  for(const [i,c] of [...'ПИВОВАРНЯ'].entries()){
    const u=(i-4)*.135
    f.text(c,x+u,y+arc(u)+.317,.156,.56,0xfff6de,true)
  }
  if(lod)return
  for(const side of [-1,1]){
    // Paired interlaced curls on the two cheeks of the sign.
    for(let j=0;j<2;j++){
      const point=(t:number)=>[x+side*(1.16+.36*Math.sin(t)),y+2.33-.21*Math.sin(t)+.106*Math.sin(2*t)+j*.093]
      for(let i=0;i<32;i++){
        const [a,h]=point(i*Math.PI/16),[b,k]=point((i+1)*Math.PI/16)
        brace(f,a,h,b,k,.536,.026,0x302a23)
      }
    }
  }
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

// Small turned shapes share the existing opaque facade batch. Dimensions
// are in metres, with the origin on the table rather than the sloping deck.
function turned(f:Face,x:number,y:number,z:number,profile:number[][]){
  const ring=(i:number,r:number,h:number):Vertex=>[x+r*Math.sin(i*Math.PI/6),y+h,z+r*Math.cos(i*Math.PI/6)]
  for(let j=1;j<profile.length;j++){
    const [a,b]=profile[j-1],[r,h,tint]=profile[j]
    for(let i=0;i<12;i++){
      f.poly(ring(i,a,b),ring(i+1,a,b),ring(i+1,r,h),ring(i,r,h),tint)
    }
  }
}

function tableService(f:Face,x:number,y:number,z:number,index:number){
  const oak=0x553526,edge=0x91633e,brass=0xb3945c
  // A little slatted condiment carrier, folded paper and two glass shakers.
  const u=x+[.62,-.27,-.57][index%3],v=z+(index%2?.06:-.04)
  f.box(u,y,.29,.018,v+.084,.168,oak,true)
  for(const s of [-1,1]){
    f.box(u,y+.022,.284,.027,v+s*.077+.006,.012,edge,true)
    f.box(u+s*.137,y+.016,.014,.067,v+.078,.156,oak,true)
    const p=u+.063+s*.031
    turned(f,p,y+.018,v,[[.027,0],[.027,.012,0x939b8d],[.025,.068,s<0?0xe6dac3:0x453628],
      [.018,.081,0xbfc6b6],[.021,.082,brass],[.021,.096,0xb5ab91],[0,.098,0xd0c8ad]])
  }
  for(let j=0;j<5;j++){
    const dx=u-.067+j*.004,d=v-.012+j*.007
    const a:Vertex=[dx-.059,y+.022,d],b:Vertex=[dx+.059,y+.022,d],c:Vertex=[dx-.018+j*.008,y+.159-j*.005,d]
    f.poly(a,b,c,c,0xf0e5cf)
    f.poly(b,a,c,c,0xddd0b8)
  }
  // Only one table is in use. The others have empty cork coasters.
  for(const s of [-1,1]){
    const p=x+s*(.38+.04*index),d=z+s*.18
    turned(f,p,y,d,[[.061,0],[.061,.006,oak],[.052,.007,0xd0b77d],[0,.007,0x784734]])
    if(index!==1)continue
    const amber=s>0?0xb66513:0x6d3417
    turned(f,p,y+.007,d,[[.048,0],[.048,.013,0xc8c8ab],[.041,.021,0x978264],
      [.044,.116,amber],[.046,.141,0xe7d5a7],[.047,.149,0xdadfd0],[.041,.15,0xffefce],[0,.146,0xe9d4a4]])
    for(const h of [.034,.121])f.box(p+.059,y+h,.041,.012,d+.008,.016,0xb4b6a0,true)
    f.box(p+.076,y+.04,.012,.085,d+.008,.016,0xd8d9be,true)
    for(const k of [-1,1])f.box(p-.012,y+.032,.004,.098,d+k*.042+.002,.004,0xe1bb75,true)
  }
}

function breweryTrim(f:Face,x:number,y:number,r:number){
  const brass=0xc09a56,iron=0x302c29
  for(const side of [-1,1]){
    const u=x+side*(r-.047)
    // Hinge straps, pivot pins, lock plates and the scuffed kick panels.
    for(const h of [.29,.99]){
      f.box(u,y+h,.11,.055,.488,.036,iron)
      f.box(u,y+h-.023,.023,.104,.508,.026,brass)
      for(const k of [-1,1])f.box(u+.037*k,y+h+.019,.009,.009,.493,.006,brass)
    }
    f.box(x+side*.13,y+.69,.069,.411,.477,.033,0x544133)
    f.box(x+side*.13,y+.826,.014,.026,.484,.01,0x201c19)
    f.box(x+side*r/2,y+.065,r-.14,.087,.481,.016,0x92774e)
    // A bronze lantern with a flared cap and four narrow panes.
    const a=x+side*1.46
    f.box(a,y+1.47,.096,.32,.448,.06,iron)
    f.box(a,y+1.6,.036,.046,.61,.18,iron,true)
    f.box(a,y+1.48,.192,.043,.716,.192,iron,true)
    for(const k of [-1,1]){
      f.box(a+k*.077,y+1.52,.014,.234,.711,.174,iron,true)
      f.box(a,y+1.52,.15,.23,.626+k*.077,.009,0xe9c989,true)
    }
    f.lightStrip(a,y+1.53,.121,.206,.709,0xffe3a7)
    f.box(a,y+1.753,.216,.038,.73,.216,iron,true)
    turned(f,a,y+1.791,.622,[[.114,0],[.033,.069,0x65543d],[.024,.095,brass],[0,.108,iron]])
  }
}
