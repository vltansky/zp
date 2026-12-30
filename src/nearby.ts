import {markDoor} from './doorways.ts'
import {fixture} from './porchLights.ts'
import {distance,nearest,random,type World} from './geography.ts'
import type {Face,Vertex} from './masonry.ts'
import type {Elevation,Point} from './types.ts'

type Detail=0|1|2
type Wall={id:number;edge:number;bays:number;stairs:number[]}
const five=138150858,four=164372326
const weatherSample=(seed:number)=>random(Math.imul(seed,0x9e3779b1))()
// Keep the mirrored L's stair rhythm separate from the addresses. The survey
// shows continuous hardstanding, not individual thresholds or door numbers.
const north:Wall={id:five,edge:2,bays:10,stairs:[1,6]}
const west:Wall={id:five,edge:1,bays:7,stairs:[2]}
const yellow:Wall={id:four,edge:3,bays:10,stairs:[2,7]}
type Paving={p:Point[];width:number}
const surfaces=new WeakMap<World,Paving[]>()

// The camera can stream a façade before or after its ground tile. Derive
// painted approaches from the same bay centres regardless of loading order.
export function neighbourWalks(world:World){
  const cached=surfaces.get(world)
  if(cached)return cached
  const paving:Paving[]=[]
  const loop=world.city.roads.find(r=>r.id===528866314)
  if(!loop)return paving
  for(const face of [north,west,yellow]){
    const ring=world.city.buildings.find(b=>b.id===face.id)?.p
    if(!ring)continue
    const a=ring[(face.edge+1)%ring.length],b=ring[face.edge],length=distance(a,b)
    const u=(b[0]-a[0])/length,v=(b[1]-a[1])/length
    const at=(s:number,d:number):Point=>[a[0]+s*u-v*d,a[1]+s*v+u*d]
    const depth=face===yellow?1.83:2.31
    paving.push({p:[at(face===west?depth:0,depth),at(length-(face===north?depth:0),depth)],width:depth*2+.15})
    for(const i of face.stairs){
      const s=length*(i+.5)/face.bays
      const apron=at(s,depth)
      const [touch]=loop.p.slice(1).map((q,j)=>nearest(...apron,q,loop.p[j]))
        .sort((p,q)=>distance(p,apron)-distance(q,apron))
      paving.push({p:[at(s,0),apron,touch],width:face===yellow?2.4:2.02})
    }
  }
  surfaces.set(world,paving)
  return paving
}

function iron(f:Face,x:number,y:number,w:number,h:number,pale=false){
  const color=pale?0xbcb3a4:0x45372f
  const n=Math.ceil(w/.186)
  for(let j=0;j<=n;j++)f.panel(x+w*(j/n-.5),y,.022,h,.154,color)
  for(const k of [0,.143,h-.38,h-.044])f.box(x,y+k,w+.04,.028,.169,.035,color)
}

function sash(f:Face,x:number,y:number,w:number,h:number,seed:number,lod:Detail,barred=false){
  f.panel(x,y-.042,w+.141,h+.131,.047,0x4b3d33)
  f.roomWindow(x,y,w,h,.054,[4,1,10,0,8,3,6,2][seed%8],seed%5===3?0xbfa490:0xf6f3e8)
  if(lod!==0)return
  for(const s of [-1,1])f.box(x+s*(w/2+.026),y,.049,h+.034,.113,.092,seed%6===1?0x846c5b:0xb6a89a)
  f.box(x,y-.084,w+.185,.073,.189,.19,seed%3===2?0xc5baae:0x79685e)
  f.patina(x,y-.584,w+.19,.491,.037,seed%3)
  if(barred)iron(f,x,y,w,h,seed%4===2)
}

function skin(f:Face,y:number,top:number,tint:number,skirt:number,lod:Detail,drains:true|'left'|'right'=true){
  const w=f.length
  f.panel(w/2,y-1.2,w,1.81,.017,skirt,f.batches.basement,3.05,.57)
  f.panel(w/2,y+.61,w,top-y-.83,.012,tint,f.batches.paint,6.36,.79)
  if(lod!==0)return
  for(let j=0;j<w/3;j++){
    const x=1.1+j*2.72
    f.patina(x,y+.47,1.44,.77+Math.sin(j*2.16)*.36,.021,(j+1)%3)
    f.patina(x,top-1.92,1.89,1.62,.022,j%3)
  }
  for(const x of [.29,w-.29]){
    if(drains==='left'&&x>.3||drains==='right'&&x<.3)continue
    f.box(x,y-.26,.104,top-y-.08,.175,.113,0x96867b,true)
    for(let j=0;j<5;j++)f.box(x,y+.7+j*(top-y-1.46)/4,.143,.054,.192,.16,0x726059)
  }
}

function stairDoor(f:Face,x:number,y:number,lod:Detail,two:boolean,index:number){
  markDoor(f,'stair',x,y)
  const steel=two?0x6c5947:index===6?0x5c3834:0x464546
  f.box(x,y-.043,1.62,2.31,.079,.086,0x342925)
  f.panel(x,y,1.46,2.163,.089,steel,f.batches.steel,1.67,.9)
  f.box(x,y+2.22,2.15,.093,.259,.273,0x584439)
  if(lod!==0)return
  const stone=two?0xe1bf92:0xbc9076
  for(const side of [-1,1]){
    for(let j=0;j<6;j++){
      const w=two?.29:j%2?.52:.37
      f.box(x+side*(.771+w*.5),y-.11+j*.47,w,.461,.168,.157,stone)
    }
    f.panel(x+side*.68,y+.092,.042,1.978,.137,steel)
  }
  f.box(x,y+2.675,2.43,.089,.211,.223,stone)
  f.panel(x,y+2.321,1.57,.327,.09,0x725e4a)
  for(const k of [-1,0,1])f.panel(x+k*.491,y+2.348,.441,.259,.111,0x475359)
  f.box(x-.51,y+.804,.046,.373,.189,.073,0x967b5b)
  f.panel(x-.38,y+1.386,.261,.025,.136,0x302421)
  f.box(x+.87,y+1.23,.126,.216,.201,.056,0x463235)
  f.box(x,y-.108,1.78,.144,.234,.257,0x766c60)
  f.box(x-1.35,y+1.4,.41,.33,.182,.04,0x775c43)
  for(const j of [-1,0,1]){
    const u=x-1.35+j*.121
    f.panel(u,y+1.449,.106,.186+j*.054,.189,j===0?0xcebea8:0xf0e6ca)
    for(let k=0;k<4;k++)f.panel(u,y+1.486+k*.019,.079,.006,.192,0x807468)
  }
  f.box(x,y+2.944,.189,.157,.202,.178,0xefe5cc)
  f.batches.plain.porches.push(fixture(f,x,y+3.022,.13,'box'))
}

function bayWindow(f:Face,x:number,y:number,w:number,tone:number,seed:number,lod:Detail){
  const frame=seed%2?0x766256:0xe0ded3
  const depth=.996
  if(lod===2){f.pane(x,y+.94,w-.1,1.77,.14,seed%12);return}
  f.box(x,y-.112,w+.106,.149,depth+.075,depth+.106,0x645349,true)
  f.box(x,y,w,1,depth,depth+.012,tone,true)
  f.box(x,y+1,w,1.77,depth-.023,depth,frame,true)
  f.box(x,y+2.77,w+.137,.089,depth+.162,depth+.182,0x59524b,true)
  for(const s of [-1,1])f.pane(x+s*(w-.12)/4,y+1.023,(w-.14)/2,1.685,depth+.003,(seed+2*s+12)%12)
  if(lod===0){
    for(let i=-1;i<=1;i++)f.box(x+i*(w-.085)/2,y+.983,.061,1.78,depth+.053,.069,frame,true)
    for(let i=0;i<7;i++)f.panel(x,y+.103+.126*i,w-.043,.013,depth+.013,0x8b8175)
    f.patina(x,y+.044,w-.028,.91,depth+.022,seed%3)
  }
}

export function backCourt(id:number,f:Face,y:number,rise:number,lod:Detail,height:Elevation){
  if(id===five&&f.length<14){
    skin(f,y,y+3*rise+.66,0xc7a986,0xcdc9c0,lod)
    return true
  }
  const wall=id===four&&f.length>30&&f.u>.7?yellow:
    id===five&&f.u<0&&f.length>20?(f.length>30?north:west):undefined
  if(!wall)return false
  const two=wall===yellow,levels=two?2:3,w=f.length,top=y+rise*levels+.66
  skin(f,y,top,two?0xf0cd95:0xd3ad90,two?0xb7b196:0xcdc7be,lod)
  if(two){
    f.box(w*.5,y+3.77,w+.093,.1,.183,.213,0xbda782)
    f.box(w*.5,y+3.894,w+.093,.055,.155,.197,0xd1b789)
    if(lod===0){
      // Carry the repaired ochre wall and rain staining under the stringcourse.
      // The rear entrance colors and exact repairs remain a reconstruction.
      for(let i=0;i<10;i++){
        const x=(i+.48)*w/10
        f.patina(x,y+2.93,1.22+weatherSample(i+483)*1.05,.821,.029,i%3)
        for(let j=0;j<8;j++){
          const u=x+(weatherSample(i*8+j+53)-.5)*1.68,h=.033+weatherSample(j*(i+1)+339)**2*.218
          const v=y+.565+weatherSample(i*11+j+987)*.294,wear=f.batches.paint
          const edge=(k:number):Vertex=>{
            const a=k*Math.PI/4,r=.31+.32*weatherSample(i*40+j*637+k%8)
            return [u+Math.cos(a)*h*r,v+Math.sin(a)*h*r,.037]
          }
          for(let k=0;k<8;k++){
            for(const p of [[u,v,.039] as Vertex,edge(k),edge(k+1),[u,v,.039] as Vertex]){
              f.vertex(wear,p,0xc4b397,p[0]*2,p[1]*2,.79+weatherSample(i+k+j*17)*.27)
            }
            wear.quad()
          }
        }
      }
    }
  }else f.box(w/2,y+3.412,w,.063,.149,.119,0x80614d)
  for(let j=0;j<wall.bays;j++){
    const x=w*(j+.5)/wall.bays
    const stair=wall.stairs.includes(j)
    if(stair)stairDoor(f,x,height(f.x+x*f.u,f.z+x*f.v),lod,two,j)
    for(let k=0;k<levels;k++){
      const bottom=y+k*rise,seed=j*71+k*31+wall.bays
      if(stair){
        if(k)sash(f,x,bottom+(two?.66:.18),1.46,1.94,2,lod)
      }else if(!two&&k>0&&((wall===north&&j===8)||(wall===west&&j===4))){
        bayWindow(f,x,bottom+.427,2.47,k===1?0x957056:0xbcad95,seed,lod)
      }else{
        sash(f,x,bottom+1.173,j%3?1.525:1.768,1.773,seed,lod,k===0&&j%4!==3)
        if(k===0&&lod===0&&j%3===0){
          f.panel(x,y+.137,.748,.249,.051,0x484039)
          f.box(x,y+.396,.876,.053,.175,.186,0x8a7d70)
          for(let n=-2;n<=2;n++)f.panel(x+n*.128,y+.137,.022,.252,.107,0x7b6f61)
        }
      }
    }
  }
  return true
}

// DIM.RIA 331031909, the school lane side. Columns are placed at the observed
// corner, the ironwork and the first open balcony. The farther repeats use
// the district's standard loggia, outside the photograph's useful crop.
function chain(f:Face,x:number,y:number,w:number,h:number){
  const q=12,r=6
  for(let i=0;i<q;i++)for(let j=0;j<r;j++){
    for(const k of [-1,1]){
      const x0=x+w*(i/q-.5),y0=y+h*j/r
      const a=x0+(k<0?0:w/q),b=x0+(k<0?w/q:0)
      const centre=x0+.5*w/q
      f.poly([a,y0,.176],[a+.018,y0,.176],[centre+.018,y0+h/(2*r),.176],[centre,y0+h/(2*r),.176],0x2c2925)
      f.poly([centre,y0+h/(2*r),.176],[centre+.018,y0+h/(2*r),.176],[b+.018,y0+h/r,.176],[b,y0+h/r,.176],0x2c2925)
    }
  }
}

function glazedArch(f:Face,x:number,y:number,lod:Detail,slatted:boolean){
  const r=1.517,top=y+4.78
  const curve=(i:number,s:number,d:number):Vertex=>{
    const angle=Math.PI*i/24
    return [x+s*Math.cos(angle),top+s*Math.sin(angle),d]
  }
  f.panel(x,y+.91,2*r,3.88,.054,0x43352d)
  f.pane(x,y+1.01,2*r-.12,2.21,.074,4,0xd3d0b8)
  f.box(x,y+2.765,2*r-.046,.055,.109,.065,0x4d4536)
  f.box(x,y+.888,2*r+.16,.149,.23,.235,0x753d33)
  f.panel(x,y+3.226,2*r,1.381,.143,slatted?0xba9a8e:0x7b3024,f.batches.steel,2.79,.72)
  for(const u of [y+3.214,y+4.575])f.box(x,u,2*r+.04,.051,.191,.193,0x593529)
  const glass=f.batches.glass
  // Sample a continuous curve from the same window texture. The clipped
  // section and angled mullions stay inside the arch even at grazing angles.
  for(let i=0;i<24;i++){
    const a=curve(i,r,.096),b=curve(i+1,r,.096)
    const pane:Vertex[]=[[b[0],top-.185,.096],[a[0],top-.185,.096],a,b]
    for(const [u,v,d] of pane)f.vertex(glass,[u,v,d],0xe5edeb,.011+.233*(u-x+r)/(2*r),.51+.232*(v-top+.185)/(r+.185),1.31)
    glass.quad()
    f.poly(a,curve(i,r,.196),curve(i+1,r,.196),b,0x726058)
    f.poly(curve(i,r,.196),curve(i,r+.063,.196),curve(i+1,r+.063,.196),curve(i+1,r,.196),0x8e7059)
  }
  f.panel(x,y+7.32,3.13,3.26,.043,0x54493e)
  for(const k of [-1,1]){
    f.pane(x+k*.738,y+7.455,1.45,2.445,.061,8,0xede2d7)
    f.pane(x+k*.738,y+9.933,1.447,.464,.074,6,0x8b9ca1)
    f.box(x+k*.748,y+8.716,1.5,.048,.105,.069,0x5d5149)
    for(const j of [0,1,2])f.box(x+k*1.772,top-.119+j*.136,.484,.097,.194+.03*j,.266,0xae9582)
  }
  if(lod!==0)return
  if(!slatted){
    // The corroded sheet and blue-gray lime repair are independent layers in
    // the listing. Keep the repair edges irregular beneath the arched grille.
    const paint=f.batches.paint
    const edge=(i:number):Vertex=>[x-1.671+i*.119,y+.377+.16*weatherSample(i+183)+.033*Math.sin(i*.57),.038]
    for(let i=0;i<28;i++){
      const a=edge(i),b=edge(i+1)
      for(const v of [a,b,[b[0],y+.892,.038],[a[0],y+.892,.038]] as Vertex[]){
        f.vertex(paint,v,0x8ba8ac,v[0]*.8,v[1]*.8,.74+weatherSample(i*29)*.24)
      }
      paint.quad()
    }
    for(let i=0;i<107;i++){
      const u=x-1.676+weatherSample(i*31+14)*3.352,v=y+.92+weatherSample(i*13+266)**.9*3.57
      if(Math.abs(x-u)<1.327&&v>y+1.011)continue
      const size=.019+weatherSample(i+291)**3*.14
      f.panel(u,v,size,size*(.27+weatherSample(i+201)*.81),.02,0xd0bdae,paint,.49)
    }
    f.box(x,y+3.113,2*r+.032,.064,.174,.14,0x614334)
  }
  chain(f,x,y+1.02,2*r-.08,2.18)
  for(let j=-3;j<=3;j++){
    const dx=j*.393
    f.box(x+dx,top-.166,.032,.159+Math.sqrt(r*r-dx*dx),.131,.045,0x56473f)
  }
  for(const j of [-1,1])f.box(x+j*.49,y+1,.066,2.24,.188,.083,0x412d28)
  f.box(x,y+2.845,2*r,.064,.187,.087,0x473833)
  if(slatted){
    for(let j=0;j<8;j++)f.box(x,y+3.23+j*.162,3.042,.025,.189,.066,0x7c6355)
  }else for(let j=0;j<102;j++){
    const p=Math.sin(j*17.647+2.07)
    const h=.034+.879*Math.cos(j*3.67+1.78)**6+.265*Math.sin(j*8.811)**6
    f.panel(x+1.469*p,y+(j%3===0?4.58-h:3.23),.009+.060*(j%4)/3,h,.149+j*.000043,
      Math.abs(p)<.67||j%4===0?0x703729:j%3?0x6c9986:0x8ba69b,f.batches.steel,1.09)
  }
  f.patina(x,y+3.24,r*2,1.344,.156,1)
}

function openBalcony(f:Face,x:number,y:number,lod:Detail){
  const iron=0x533d30
  sash(f,x,y+.07,1.747,2.553,10,lod)
  f.box(x,y-.132,2.613,.143,1.09,1.11,0x6e5c51,true)
  f.box(x,y+2.787,2.85,.064,1.296,1.304,0x633935,true)
  f.box(x,y+1.04,2.58,.048,1.073,.074,iron,true)
  if(lod!==0)return
  for(const side of [-1,1]){
    const u=x+side*1.239
    f.box(u,y,.05,2.8,1.017,.055,iron,true)
    f.box(u,y+1.018,.048,.05,1.048,1.02,iron,true)
    for(let j=0;j<6;j++)f.box(u,y,.022,1.018,.13+j*.151,.024,iron,true)
  }
  for(let k=-8;k<=8;k++){
    const s=x+k*.146
    for(let i=0;i<5;i++){
      const point=(j:number,dx:number):Vertex=>[s+dx,y+j*.209,1.02+.111*Math.sin(j*.629)]
      f.poly(point(i,-.014),point(i,.014),point(i+1,.014),point(i+1,-.014),iron)
    }
  }
}

function gable(f:Face,x:number,y:number){
  const eave=.54,run=4.516
  const apex:Vertex=[x,y+2.393,eave]
  f.poly([x-run,y-.336,eave],[x+run,y-.336,eave],apex,apex,0xc8ad8e)
  for(const k of [-1,1]){
    const p=(step:number,d:number,up:number):Vertex=>[x+k*step*run,y+2.393-2.729*step+up,d]
    f.poly(p(0,.81,0),p(1,.81,0),p(1,.81,.123),p(0,.81,.123),0x59473c)
    f.poly(p(0,.81,.123),p(1,.81,.123),p(1,-6.23,.123),p(0,-6.23,.123),0x685850)
    f.poly(p(0,.81,0),p(1,.81,0),p(1,-.02,0),p(0,-.02,0),0x645249,.72)
  }
  for(let i=0;i<28;i++){
    const rim=(j:number,r:number,d:number):Vertex=>[x+r*Math.cos(Math.PI*j/14),y+.775+r*Math.sin(Math.PI*j/14),d]
    f.poly([x,y+.775,.562],rim(i,.48,.562),rim(i+1,.48,.562),[x,y+.775,.562],0x423830)
    f.poly(rim(i,.461,.562),rim(i,.46,.672),rim(i+1,.46,.672),rim(i+1,.461,.562),0x755e4c)
    f.poly(rim(i,.46,.672),rim(i,.584,.672),rim(i+1,.584,.672),rim(i+1,.46,.672),0xd8c5b1)
  }
}

function cables(f:Face,y:number){
  const dish=(t:number):Vertex=>[.958+.263*Math.cos(t),y+8.08+.408*Math.sin(t),.61+.353*Math.cos(t)]
  f.box(.576,y+7.715,.056,.349,.41,.42,0x514239)
  for(let i=0;i<20;i++){
    const a=dish(Math.PI*i/10),b=dish(Math.PI*(i+1)/10),pivot:Vertex=[.857,y+8.088,.719]
    f.poly(a,b,pivot,pivot,0xe8e1d0,.69+.2*Math.sin(Math.PI*i/10))
    f.poly(b,a,pivot,pivot,0x948f84)
    const cable=(j:number,v:number):Vertex=>[.673+.251*j,y+7.753-.51*Math.sin(Math.PI*j/20)+v,.21]
    f.poly(cable(i,0),cable(i+1,0),cable(i+1,.024),cable(i,.024),0x4d332d)
  }
}

export function schoolCorner(f:Face,y:number,rise:number,long:boolean,lod:Detail){
  const w=f.length,top=y+rise*3+.66
  skin(f,y,top,long?0xb8a893:0xa69380,0xbcbab2,lod,long?true:'left')
  f.box(w/2,top-.237,w+.19,.147,.573,.602,0x675954)
  if(long){
    glazedArch(f,2.46,y,lod,false)
    glazedArch(f,2.29+(w-4.58)/3,y,lod,true)
    if(lod===0)cables(f,y)
    for(const [j,x] of [6.01,9.55,13.24].entries()){
      for(let k=0;k<3;k++){
        if(j===1&&k===1)openBalcony(f,x,y+rise+.442,lod)
        else sash(f,x,y+k*rise+1.098,1.525,1.81,j*3+k+4,lod,!k)
      }
    }
    return
  }
  const axis=w-8.92
  f.panel(w-9.305,y+.486,9.532,3.357,.027,0xb9a363,f.batches.paint,3.89,.76)
  f.box(w-9.3,y+3.788,9.54,.067,.132,.129,0xbb9f69)
  for(const [j,dx] of [2.14,5.56,8.92,12.41].entries()){
    const x=w-dx
    for(let k=0;k<3;k++){
      if(k>0&&j===2)bayWindow(f,x,y+rise*k+.386,2.69,k===1?0xd1d5c9:0x6d443c,k===1?4:7,lod)
      else sash(f,x,y+k*rise+1.125,1.568,1.786,5*j+k+1,lod,k===0)
    }
    if(lod===0&&(j===0||j===2)){
      f.panel(x,y-.238,2.22,.598,.069,0x38332f)
      f.box(x,y-.297,2.22,.483,.237,.232,0x393430)
      f.poly([x-1.169,y+.196,.31],[x+1.169,y+.196,.31],[x+1.169,y+.426,.045],[x-1.169,y+.426,.045],0x5b4940)
    }
  }
  gable(f,axis,top)
}
