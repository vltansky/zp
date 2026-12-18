import type {Elevation} from './types.ts'
import {strip} from './fittings.ts'
import {downspout} from './downspout.ts'
import {lyceumSteps,lyceumSides,lyceumLastTread,riser,tread,type Staircase} from './entrances.ts'
import {hash,type Face,type Vertex} from './masonry.ts'
import {roundSection} from './roundSection.ts'
import {lyceumRelief,wallLamp} from './lyceumRelief.ts'

type Level=0|1|2
const stone=0xc1ab8d

// Paved landing and steps share their dimensions with the walkable approach.
// The exposed side wall on the downhill porch hides the ends of the treads.
function landing(f:Face,c:number,b:number,s:Staircase,near:boolean){
  const west=s.center<.5
  const {offset,width,depth}=lyceumSides(s)
  const last=lyceumLastTread(s),frontEdge=s.landing+tread*last
  for(let j=0;j<=last;j++){
    const front=s.landing+tread*j,h=b-riser*j,w=west?s.width+j*.14:s.width+.042
    const tile=west?0xb78471:0x836654
    f.box(c,h-.159,w,.16,front,front+.08,tile)
    if(!near)continue
    const n=Math.round(w/(west?.308:.442)),step=w/n
    for(let i=0;i<n;i++){
      const x=c-w/2+step*(i+.5),seed=i*13+j
      const color=west?(i+j)%2?0xf3d3ac:0xc77c5d:hash(seed)>.41?0x78604d:0x856a5a
      f.panel(x,h-.146,step-.007,.118,front+.005,color,west?f.batches.stucco:f.batches.basement,1.074)
      f.box(x,h-.028,step-.004,.03,front+.019,.059,west?0xc59c80:0xa48975)
    }
  }
  f.box(c,b-last*riser-1.4,west?s.width+.14*last:s.width,1.4,frontEdge-.006,frontEdge+.04,0x775e56)
  for(const side of [-1,1]){
    const x=c+side*offset
    if(west){
      f.box(x,b-.48,width,.511,depth,depth+.06,0x9a7157)
      for(let k=0;k<4;k++)f.box(x,b-.299,width+.017,.328,depth-k*.591,.582,0xb79171)
    }else{
      f.box(x,b-1.92,width,1.963,depth,depth+.063,0x866963)
      f.box(x,b+.033,width+.028,.053,depth+.017,depth+.045,0xa78876)
      if(near){
        f.panel(x,b-1.91,width,1.946,depth+.004,0x966e64,f.batches.stucco,2.52,.61)
        f.patina(x,b-1.43,width,1.43,depth+.009,1)
      }
    }
  }
}

function canopy(f:Face,c:number,b:number,s:Staircase,near:boolean){
  const {offset,depth}=lyceumSides(s)
  const profile=(u:number)=>b+2.763+.919*Math.cos(Math.PI*u/4.476)
  const edge=depth+.438,paint=0xd0cec5
  for(let i=0;i<18;i++){
    const p=(k:number,d:number,h=0):Vertex=>{
      const u=(k-9)*4.476/18
      return [c+u,profile(u)+h,d]
    }
    f.poly(p(i,edge),p(i+1,edge),p(i+1,.09),p(i,.09),i%3?0x964233:0x913d2d)
    f.poly(p(i,.09,-.06),p(i+1,.09,-.06),p(i+1,edge,-.06),p(i,edge,-.06),0x56423d)
    f.poly(p(i,edge,-.076),p(i+1,edge,-.076),p(i+1,edge),p(i,edge),0x6b5c51)
    if(near){
      for(let j=1;j<8;j++){
        const d=.092+j*.335
        f.poly(p(i,d+.04,.008),p(i+1,d+.04,.008),p(i+1,d,.008),p(i,d,.008),0x743126)
      }
      roundSection(f,[p(i,edge,.004),p(i,.121,.004)],.021,0xaa4933,5)
    }
  }
  f.box(c,b+2.698,4.47,.055,edge-.016,.05,0x8f8b7e,true)
  for(const side of [-1,1]){
    const x=c+side*offset,y=profile(side*offset)
    f.box(x,b,.082,y-b-.041,depth+.014,.088,paint,true)
    f.box(x,y-.114,.093,.068,edge-.018,edge-.154,0xa8a6a1,true)
    f.box(x,b+.91,.059,.061,depth-.024,depth-.269,paint,true)
    if(!near)continue
    for(const h of [.072,.897])f.box(x,b+h,.046,.031,depth-.024,depth-.239,paint,true)
    for(let j=0;j<4;j++)for(const k of [0,1]){
      const node=(i:number,n:number):Vertex=>[x+(k-.5)*.014,b+.091+n*.815,.251+i*(depth-.297)/4]
      roundSection(f,[node(j,k),node(j+1,1-k)],.016,paint,5)
    }
    roundSection(f,[[c,b+2.73,edge-.037],[c+side*1.175,profile(1.175)-.071,edge-.037]],.017,0xbbb8ab)
    f.box(x,b+.894,.09,.092,depth+.024,.123,0x96978d,true)
  }
  if(near){
    // A small two-colour pennant hangs off the truss on the council photograph.
    roundSection(f,[[c,b+2.725,edge-.034],[c+.163,b+3.547,edge+.086]],.014,0x6b5437,5)
    for(let j=0;j<2;j++){
      const p=(t:number,k:number):Vertex=>[c+.163-t*.176-k*.183,b+3.538-t*.441-k*.173,edge+.097+t*.076-k*.025]
      const a=p(0,j),d=p(1,j),e=p(1,j+1),g=p(0,j+1),color=j?0xe1bd48:0x284b7a
      f.poly(a,d,e,g,color)
      f.poly(g,e,d,a,color)
    }
  }
}

function portalDoor(f:Face,c:number,b:number,west:boolean,near:boolean){
  f.box(c,b,2.259,2.743,.216,.26,0x75665a)
  f.panel(c,b,2.12,2.67,.231,0xecebe0)
  for(const side of [-1,1]){
    const x=c+.491*side
    if(west)f.pane(x,b+.882,.882,1.549,.251,9,0xa49c91)
    else f.panel(x,b+.927,.928,1.61,.251,0xd5d4c9)
    if(!near)continue
    f.box(x,b+.112,.884,.348,.256,.042,0xe7e3d8)
    if(west)f.box(c+side*.105,b+.848,.042,.314,.31,.067,0x665953)
    else for(let k=0;k<5;k++)f.box(x,b+.501+k*.081,.91,.046,.297-k%2*.006,.074,0xb4afa0)
    for(const h of [.06,.873,west?2.432:2.031])f.box(x,b+h,.953,.052,.29,.061,0xe2ded2)
    f.box(c+side*1.019,b,.059,2.644,.302,.088,0xdfd8c8)
  }
  f.box(c,b,.067,2.583,.292,.092,0xf6f3e9)
  f.box(c,b+2.585,2.181,.063,.277,.082,0xe0dace)
  if(!west)return
  const x=c-2.78
  for(const [h,w,ht] of [[1.52,.773,.813],[2.42,.683,.199]]){
    f.box(x,b+h,w,ht,.117,.134,0x193158)
    if(near){
      f.panel(x,b+h+.026,w-.056,ht-.052,.122,0xd4c095)
      f.panel(x,b+h+.034,w-.07,ht-.068,.128,0x213d63)
    }
  }
  if(near){
    f.panel(x,b+2.063,.498,.024,.132,0xecdaac)
    for(let j=0;j<5;j++)f.panel(x,b+1.665+.061*j,.556-.026*j,.014,.132,0xe8d6a8)
    f.text('7',x,b+2.449,.146,.138)
  }
}

// The portal heads align on one datum despite the difference in thresholds.
function schoolPortal(f:Face,y:number,s:Staircase,lod:Level){
  const c=s.center*f.length,west=s.center<.5,b=y+s.rise,near=lod===0,arch=y+4.73
  landing(f,c,b,s,near)
  f.box(c,b,3.76,arch-b,.17,.19,stone)
  portalDoor(f,c,b,west,near)
  for(const side of [-1,1]){
    f.box(c+side*1.473,b,.669,arch-b,.264,.285,stone)
    f.box(c+side*1.969,b,.406,arch-b,.243,.28,stone)
    f.box(c+side*1.98,arch-.148,.94,.18,.373,.41,0xad987d)
    f.box(c+side*1.98,arch-.079,1.01,.081,.411,.425,0xceb699)
    if(lod===2)continue
    const n=west?4:6
    for(let i=0;i<n;i++)f.box(c+side*2.09,b+i*(arch-b)/n,.497,.335,.277,.296,stone)
    f.box(c+side*1.106,b,.089,2.839,.313,.291,0xc6b191)
  }
  f.box(c,b+2.719,2.34,.113,.317,.335,0xaa9378)
  f.box(c,b+2.832,2.36,.054,.352,.367,0xd0b794)
  lyceumRelief(f,c,b,arch,near)
  if(lod<2)wallLamp(f,c,arch-.311,west?-1:1)
  if(west)canopy(f,c,b,s,near)
}

function schoolCornice(f:Face,y:number,front:boolean,near:boolean){
  const w=f.length
  const section=(a:number,b:number,rise=0)=>{
    const x=(a+b)/2,h=y+rise
    f.box(x,h-.172,b-a,.19,.124,.154,0xb5a690)
    f.box(x,h,b-a,.095,.183,.226,0x988a78)
    f.box(x,h+.091,b-a,.056,.198,.213,0xc6bb9e)
    f.box(x,h+.147,b-a,.069,.221,.254,0x9f937e)
    if(near){
      const n=Math.round((b-a)/.238)
      for(let i=0;i<n;i++)f.panel(a+(b-a)*(i+.5)/n,h-.081,.133,.085,.135,0xa69a82)
    }
  }
  if(!front){section(-.109,w+.109);return}
  let a=-.108
  for(const c of [4.3,w-4.3]){
    section(a,c-.851)
    section(c-.851,c+.851,.421)
    for(const s of [-1,1])f.box(c+s*.838,y+.098,.113,.363,.193,.211,0xc2b594)
    a=c+.851
  }
  section(a,w+.108)
}

function lowWing(f:Face,y:number,t:number,lod:Level){
  const w=f.length,h=y+4.18
  f.box(w/2,h,w+.51,.209,.53,.6,0x755545)
  f.poly([-.25,h+.205,.535],[w+.25,h+.205,.535],[w+.25,h+.832,0],[-.25,h+.832,0],0x904939)
  f.panel(w/2,t-2.42,1.26,1.12,.049,0xab9c8b)
  f.panel(w/2,t-2.31,1.061,.892,.066,0xe4d9c5)
  if(lod===2)return
  f.box(w/2,h-.104,w+.29,.122,.187,.225,0xd3c7a9)
  for(let i=0;i<3;i++){
    const d=.102+i*.171,base=h+.832-.627*d/.535
    f.box(w/2,base,w+.464,.038,d+.02,.036,0x814039)
  }
  if(lod===0)for(let u=.114;u<w;u+=.284){
    f.box(u,h-.195,.138,.097,.142,.163,0xc5b491)
    roundSection(f,[[u,h+.217,.535],[u,h+.843,0]],.014,0xab5744,4)
  }
  for(const side of [-1,1]){
    f.box(w/2+side*.595,t-2.42,.112,1.15,.114,.147,0xd6c9a8)
    f.box(w/2,t-1.911+side*.529,1.27,.106,.131,.155,0xd6c9a8)
  }
}

function schoolWindow(f:Face,x:number,base:number,h:number,chevrons:boolean,grille:boolean){
  f.box(x,base-.06,1.86,.087,.186,.202,0xdedbd1)
  f.box(x,base+h-.023,1.728,.037,.104,.113,0x978f81)
  for(const side of [-1,1])f.box(x+side*.822,base,.04,h,.115,.082,0xebe6d8)
  if(!grille)return
  for(let i=0;i<=8;i++)f.panel(x+(i-4)*.206,base,.017,h,.164,0xc0c1bf)
  if(chevrons){
    f.box(x,base+h+.162,2.37,.086,.145,.171,0xc6b794)
    for(let j=-4;j<=4;j++)f.box(x+j*.236,base+h+.081,.117,.084,.128,.155,0xe1d2b5)
    for(const side of [-1,1])for(const k of [0,1]){
      for(let i=0;i<8;i++){
        const y=base+.062+(h-.346)*i/7
        strip(f,x+side*k*.411,y,x+side*(k+1)*.411,y+.204,.168,.017,0xb7baba)
      }
    }
  }else for(let i=0;i<8;i++)f.panel(x,base+.088+(h-.179)*i/7,1.655,.016,.169,0xbbc1bc)
}

// Rear additions have no separate surveyed outlines. Keep the main footprint
// and its collision, modelling only the visible grille and shallow red eave.
export function sportsSchool(f:Face,y:number,rise:number,lod:Level,height:Elevation){
  const w=f.length,front=w>50,t=y+rise*4+.66,mid=y+rise*2+.38
  const flank=w>23&&!front,wing=w>14.35&&w<21.67
  const grade=(x:number)=>height(f.x+f.u*x,f.z+f.v*x)
  const plinth=(x:number)=>Math.min(y+1.516,Math.max(y+.459,grade(x)+.375))
  const nBase=Math.ceil(w/7)
  for(let i=0;i<nBase;i++){
    const a=w*i/nBase,b=w*(i+1)/nBase,l=plinth(a),r=plinth(b)
    f.poly([a,y-2.2,.028],[b,y-2.2,.028],[b,r,.028],[a,l,.028],0x73574d)
    f.poly([a,l-.034,.037],[b,r-.034,.037],[b,r+.046,.037],[a,l+.046,.037],0x927565)
    if(lod===0)f.patina((a+b)/2,Math.min(l,r)-1.42,b-a,1.531,.045,i%3)
  }
  f.box(w/2,t-.079,w+1.14,.118,.728,.83,0x67443a)
  if(lod!==2){
    schoolCornice(f,mid,front,lod===0)
    if(lod===0){
      for(let u=.248;u<w;u+=.613)f.box(u,t-.166,.085,.116,.668,.671,0x5f5146)
      const drops=front?[.246,6.651,w-6.651,w-.246]:flank?[]:[.27]
      for(const x of drops){
        if(wing){
          downspout(f,x,y+4.445,height,'ivory',true)
          roundSection(f,[[x,t-.063,.626],[x,t-.246,.151],[x,y+4.72,.151]],.064,0xddd6c5,8)
        }else downspout(f,x,t,height,'ivory',true,mid)
      }
    }
  }
  if(front){
    const c:Vertex=[7.55,t+1.84,-7.55],e:Vertex=[w-7.55,t+1.84,-7.55]
    f.poly([-.69,t,.69],[w+.69,t,.69],e,c,0x954e44)
    f.poly([w+.69,t,-15.79],[-.69,t,-15.79],c,e,0x854535)
    f.poly([-.69,t,-15.79],[-.69,t,.69],c,c,0x714238)
    f.poly([w+.69,t,.69],[w+.69,t,-15.79],e,e,0x714238)
    for(const door of lyceumSteps(w))schoolPortal(f,y,door,lod)
  }
  if(wing)lowWing(f,y,t,lod)
  const n=front?17:flank?7:wing?3:Math.max(2,Math.floor(w/2.89))
  const inset=front?7.905:1.82
  for(let i=0;i<n;i++){
    const x=wing?(w>17?w-5.81:5.81)+(i-1)*2.82:inset+(w-2*inset)*i/(n-1)
    for(let j=0;j<(wing?1:4);j++){
      const shift=j?0:Math.min(.373,Math.max(0,grade(x)+.835-y-1.57))
      const base=y+1.57+rise*j+shift,h=2.181-shift
      if(j>1&&front&&lod!==2){
        f.panel(x,base-.16,2.03,2.45,.059,0xaf9f8b)
        f.panel(x,base-.062,1.92,2.31,.061,0xeae1cd)
        if(lod===0){
          for(const side of [-1,1])f.box(x+side*.972,base-.156,.084,2.49,.147,.174,0xd6c9ac)
          f.box(x,base+2.268,2.08,.108,.174,.207,0xc6b89f)
        }
      }
      const pane=[0,6,3,0,9,6][(i+j*3)%6]
      f.roomWindow(x,base,1.689,h,.091,pane,hash(771*i+52*j)>.79?0xe3e1db:0xfffefa)
      if(lod===0)schoolWindow(f,x,base,h,wing,!j&&(front||wing))
    }
  }
}
