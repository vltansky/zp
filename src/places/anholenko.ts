import {hash,Face,type Batches,type Vertex} from '../masonry.ts'
import {glassSheet} from '../glassSheet.ts'
import type {Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'
import {favoritId,pavilionIds,shoeShopId,towerIds} from './scenery/anholenkoPlan.ts'

type Shell=Parameters<NonNullable<BuildingHooks['shell']>>[0]

// The three «Chinese» towers at Соборний, 22–26 with the glazed shops between
// them, and the pair of glass shops over the Bazarna underpass. Read from the
// August 2016 panoramas, see docs/places/anholenko.md.
const brick=0xcdbf9f,concrete=0xa7a294,slab=0xbdb8aa,wood=0x6b5c4d,under=0x443b34,dark=0x2d3438,white=0xe9e8e2

function faces(b:Batches,ring:Point[]){
  return ring.map((a,i)=>new Face(a,ring[(i+1)%ring.length],b))
}
/** Compass of the outward normal: which way the wall looks. */
const looks=(f:Face,x:number,z:number)=>-f.v*x+f.u*z>.7

function window(f:Face,x:number,y:number,w:number,h:number,seed:number,lod:number){
  f.roomWindow(x,y,w,h,.035,Math.floor(hash(seed)*11.9),hash(seed+3)>.4?0xf2f0ea:0xb9a894)
  if(!lod)f.box(x,y-.09,w+.16,.07,.09,.1,slab)
}
function balcony(f:Face,x:number,y:number,w:number,rise:number,seed:number,lod:number){
  const d=1.15,glazed=hash(seed)>.42,tone=[0xb4ad9c,0x9f9a8c,0xc3beb0,0x7f8c93][Math.floor(hash(seed+1)*4)]
  if(lod===2){f.box(x,y-.14,w,1.14,d,d,tone);if(glazed)glassSheet(f,x,y+1,w,rise-1.3,d-.03,0x6d8189);return}
  f.panel(x,y+.1,w-.2,rise-.35,.02,0x5d574d)
  f.box(x,y-.14,w,.16,d,d,slab,true)
  f.box(x,y+.02,w,.98,d,.08,tone,true)
  for(const s of [-1,1])f.box(x+s*(w/2-.04),y+.02,.08,.98,d-.08,d-.08,tone,true)
  // The cast parapets carry a pattern of upright slots.
  if(!lod)for(let u=-w/2+.2;u<w/2-.1;u+=.28)f.panel(x+u,y+.2,.09,.62,d+.012,0x77725f)
  if(!glazed)return
  const h=rise-1.3,frame=hash(seed+2)>.5?white:0x8a7a66
  for(let i=0;i<4;i++)glassSheet(f,x-w/2+w*(i+.5)/4,y+1,w/4,h,d-.03,0x6d8189)
  if(lod)return
  for(let i=0;i<=4;i++)f.box(x-w/2+.04+(w-.08)*i/4,y+1,.07,h,d,.06,frame,true)
  for(const v of [1,1+h-.07])f.box(x,y+v,w,.07,d,.06,frame,true)
  for(const s of [-1,1])f.box(x+s*(w/2-.03),y+1,.05,h,d-.06,d-.06,0x74868d,true)
}

// A dark pan with the four corners turned up sits on the roof. Its height and
// setback are estimated from bearings in two panoramas.
function pagoda(f:Face,top:number){
  const w=f.length,m=w/2,foot=3.4,lip=1.1,low=top+.75,mid=top+2.35,tip=top+3.4
  f.panel(m,top,w-2*foot,.8,-foot,under)
  for(const s of [-1,1]){
    const base:Vertex=[m+s*(m-foot),low,-foot],centre:Vertex=[m,low,-foot]
    const corner:Vertex=[m+s*(m-lip),tip,-lip],edge:Vertex=[m,mid,-lip-.5]
    const near:Vertex=[corner[0],tip+.22,-lip],rim:Vertex=[m,mid+.22,-lip-.5]
    const hub:Vertex=[m,low+.5,-foot-1],side:Vertex=[m+s*(m-foot-1),low+.5,-foot-1]
    const quad=(a:Vertex,b:Vertex,c:Vertex,d:Vertex,color:number,shade=1)=>
      s>0?f.poly(a,b,c,d,color,shade):f.poly(b,a,d,c,color,shade)
    quad(centre,base,corner,edge,wood,.82)
    quad(edge,corner,near,rim,0x625648)
    quad(rim,near,side,hub,0x57504a)
  }
}

function tower({b,building:{id},ring,top,y,bottom,lod,cap}:Shell){
  const rise=(top-y-.6)/9
  cap(b,ring,top,0x77736b)
  for(const [i,f] of faces(b,ring).entries()){
    const w=f.length,m=w/2,seed=Math.abs(id)%9973+i*400
    f.panel(m,bottom,w,top-bottom,0,brick,b.brick,2.6,.95)
    f.box(m,bottom,w,y+.35-bottom,.08,.1,0x8c867a)
    f.box(m,top-.22,w+.7,.24,.35,.5,slab,true)
    const front=w<17
    // Narrow walls: windows either side of the dark strip that lights the stairs.
    if(front){
      if(lod<2)for(let k=0;k<9;k++)glassSheet(f,m,y+rise*k+.55,1.1,rise-.75,.03,0x3f5058)
      else f.panel(m,y+.5,1.1,top-y-1.2,.03,dark)
      if(lod<2)f.box(m,y+.4,1.3,.1,.08,.1,concrete)
    }
    const places=front?[.26,.74]:[.3,.43,.57,.7]
    for(let k=0;k<9;k++){
      const base=y+rise*k
      for(const [j,t] of places.entries())window(f,t*w,base+.85,1.45,1.45,seed+k*13+j,lod)
      if(!front&&k)for(const s of [-1,1])balcony(f,m+s*(m-1.75),base+.1,3.3,rise,seed+k*31+s,lod)
      if(!lod&&!front&&hash(seed+k*7)>.62)f.box(w*.365,base+1,.7,.5,.34,.32,0xd8d7cf,true)
    }
    pagoda(f,top)
    if(lod)continue
    // Railing round the flat strip of the roof.
    f.box(m,top+.8,w-.5,.04,-.2,.04,0x55534d,true)
    for(let x=.4;x<w;x+=1.9)f.box(x,top,.04,.8,-.2,.04,0x55534d,true)
    if(front&&i<2){f.box(m,top+2.8,.05,3.6,-w*.4,.05,0x5b5b58,true);f.box(m,top+5.6,1.3,.04,-w*.4,.04,0x5b5b58,true)}
  }
}

/** One-storey shop hall: glass from the plinth up under a wide flat slab. */
function pavilion({b,building:{id},ring,top,y,bottom,lod,cap}:Shell){
  const furniture=id===pavilionIds[0],frame=furniture?0xf0efea:0x4b5053
  cap(b,ring,top,0x8b8881)
  let signs=furniture?1:0
  for(const f of faces(b,ring)){
    const w=f.length,m=w/2,h=top-y-1.15
    f.panel(m,bottom,w,top-bottom,0,furniture?0xc9c5ba:0x6d6a63)
    // The end walls stand against the towers.
    if(looks(f,.15,1)||looks(f,-.15,-1))continue
    f.box(m,top-.5,w+.2,.42,1.25,1.4,slab,true)
    f.box(m,bottom,w,y+.4-bottom,.12,.14,0x8f8a80)
    const n=Math.max(2,Math.round(w/1.75)),step=w/n
    if(lod===2)glassSheet(f,m,y+.45,w-.2,h,.04,0x8ba4ae)
    else for(let i=0;i<n;i++){
      glassSheet(f,step*(i+.5),y+.45,step-.1,h-.75,.04,hash(id+i)>.5?0x7f98a3:0x95aeb8)
      glassSheet(f,step*(i+.5),y+h-.22,step-.1,.62,.04,0xa3bcc6)
    }
    if(lod<2)for(let i=0;i<=n;i++)f.box(Math.min(w-.05,Math.max(.05,step*i)),y+.4,.1,h+.1,.09,.08,frame)
    if(lod<2)for(const v of [.4,h-.32,h+.42])f.box(m,y+v,w,.08,.09,.08,frame)
    if(!looks(f,-1,0)&&!looks(f,-1,-.3)||!w)continue
    const x=w*.55
    f.panel(x,y+.1,2,2.55,.11,frame);for(const s of [-.47,.47])glassSheet(f,x+s,y+.2,.84,2.3,.13,0x7d979f)
    f.box(x,bottom,3,y+.1-bottom,1.3,1.3,0x9b968b,true)
    if(signs-->0){f.box(x,top-1.15,5,.62,.3,.2,0xf3f2ee,true);f.text('МЕБЛІЙОН',x,top-1.04,.42,.32,0xb03a2e,true)}
  }
}

type Poster=[x:number,y:number,w:number,h:number,back:number]
// Printed sheets on the glass. The figures on them are only suggested.
function poster(f:Face,[x,y,w,h,back]:Poster,d:number,seed:number,lod:number){
  f.panel(x,y,w,h,d,back)
  if(lod>1)return
  const n=Math.max(1,Math.round(w/1.1))
  for(let i=0;i<n;i++){
    const u=x-w/2+w*(i+.5)/n,s=Math.min(h*.8,3.6),tone=[0x2f3a55,0x7c3f4a,0x3d5c4c,0x9b8f86,0x49434f][Math.floor(hash(seed+i)*5)]
    f.panel(u,y+h*.06,s*.17,s*.46,d+.01,hash(seed+i+9)>.5?0x33363d:0x596a86)
    f.panel(u,y+h*.06+s*.45,s*.24,s*.36,d+.012,tone)
    f.panel(u,y+h*.06+s*.82,s*.1,s*.13,d+.012,0xc99c7e)
  }
}
function curtain(f:Face,y:number,h:number,rows:number,bay:number,tints:number[],frame:number,seed:number,lod:number){
  const w=f.length,n=Math.max(2,Math.round(w/bay)),step=w/n,row=h/rows
  if(lod===2){glassSheet(f,w/2,y,w-.1,h,.04,tints[1]);return}
  for(let i=0;i<n;i++)for(let k=0;k<rows;k++)
    glassSheet(f,step*(i+.5),y+row*k+.03,step-.07,row-.06,.04+.01*hash(seed+i*7+k),tints[Math.floor(hash(seed+i*13+k*5)*tints.length)])
  for(let i=0;i<=n;i++)f.box(Math.min(w-.04,Math.max(.04,step*i)),y,.08,h,.07,.06,frame)
  for(let k=0;k<=rows;k++)f.box(w/2,y+row*k-.035,w,.07,.07,.06,frame)
}

function favorit({b,ring,top,y,bottom,lod,cap}:Shell){
  cap(b,ring,top,0x8a8c8d)
  const foot=y+.95,h=top-foot,yellow=0xe9cf2e,row=h/6
  for(const [i,f] of faces(b,ring).entries()){
    const w=f.length,m=w/2,avenue=looks(f,-.8,.62),lane=looks(f,-.62,-.79)
    f.panel(m,bottom,w,top-bottom,0,0x59656b)
    f.box(m,bottom,w,foot-bottom,.1,.12,0x8d8f8e)
    curtain(f,foot,h,6,1.5,[0xa3bfcd,0xb6cdd8,0xc8dbe3,0x94b1c0],0xc4cacb,i*97,lod)
    if(!avenue&&!lane)continue
    if(lane){
      for(let k=0;k<5;k++)poster(f,[w*(.2+.18*k),foot+row*3.1,1.3,row*1.9,yellow],.09,k*5,lod)
      f.box(w*.72,foot+.02,2,2.6,.12,.1,0x43484b);for(const s of [-.48,.48])glassSheet(f,w*.72+s,foot+.08,.88,2.4,.14,0x7f9aa5)
      f.box(w*.72,bottom,3,foot-bottom,1.4,1.4,0x9b968b,true)
      if(lod<2)for(let s=1;s<4;s++)f.box(w*.72,bottom,3,(foot-bottom)*(1-s*.25),1.4+s*.32,.33,0xa7a297,true)
      f.text('ОДЯГ',w*.72,foot+row*2.2,.62,.1,0xe9cf2e,true)
      continue
    }
    for(const [k,t] of [.08,.36,.63,.88].entries()){
      poster(f,[w*t,foot+row*3.6,1.35,row*1.75,yellow],.09,40+k*3,lod)
      if(k!==1&&k!==2)poster(f,[w*t,foot+row*.7,1.3,row*1.4,yellow],.09,60+k*3,lod)
    }
    f.panel(w*.58,foot+row*2.05,w*.52,row*1.12,.095,yellow)
    f.text('ЄВРОСТИЛЬ',w*.49,foot+row*2.32,.62,.11,0x2a3d7c);f.text('SHOPPING',w*.755,foot+row*2.36,.44,.11,0x2a3d7c)
    // Letters on a rail over the roof edge.
    f.box(w*.64,top-.28,5.2,.08,.3,.06,0x8b8f90,true)
    for(let s=-2;s<3;s++)f.box(w*.64+s*1.1,top-.34,.05,.9,.2,.05,0x8b8f90,true)
    f.text('ФАВОРИТ',w*.64,top-.2,1.05,.33,0xb0302c,true)
  }
}

// The twin across the avenue. In 2016 a Russian chain traded here, so the
// fascia says only what was sold (docs/no-russian-content.md).
function shoes({b,ring,top,y,bottom,lod,cap}:Shell){
  cap(b,ring,top,0x8a8c8d)
  const foot=y+.8,red=0xb4262c,h=top-1.1-foot
  for(const [i,f] of faces(b,ring).entries()){
    const w=f.length,m=w/2,avenue=looks(f,.76,-.65),lane=looks(f,-.65,-.76)
    f.panel(m,bottom,w,top-bottom,0,0x60656a)
    f.box(m,bottom,w,foot-bottom,.1,.12,0x55585b)
    f.box(m,top-1.1,w+.3,1,.22,.3,red,true)
    f.box(m,top-.12,w+.34,.14,.24,.32,0xd9dadb,true)
    if(!avenue&&!lane){f.panel(m,foot,w,h,.02,0x8f959a);continue}
    curtain(f,foot,h,4,1.55,[0xc2ccd3,0xd2dade,0xb2bfc7,0xe0e5e7],0xb8bdc0,300+i*31,lod)
    f.text('ВЗУТТЯ',m,top-.9,.66,.24,0xf6efe9,true)
    // The door is cut into the corner the two street fronts share.
    const end=avenue?w-1.75:1.75,sheet=avenue?w*.4:w*.6,wide=avenue?6.6:7.6
    const low=lod===2?0:.25
    f.panel(sheet,foot+low,wide+.3,h*.86,.09,0xd98aa6);f.panel(sheet,foot+low+.14,wide,h*.86-.28,.1,0xb9cfdd)
    f.panel(sheet,foot+low+.14,wide,h*.2,.102,0xe4eaee)
    if(lod<2)for(let k=0;k<5;k++)poster(f,[sheet+(k-2)*1.05,foot+.5,1,h*(.62+.1*hash(k+i)),0xb9cfdd],.104,500+k*7+i,lod)
    f.panel(end,foot,2.9,h*.56,.095,0x3a3d40)
    f.panel(end,foot+.02,1.9,2.6,.11,0x55595c);for(const s of [-.45,.45])glassSheet(f,end+s,foot+.1,.82,2.4,.13,0x8ba0a8)
    f.box(end,bottom,2.9,foot-bottom,1.5,1.5,0x77777a,true)
    if(lod<2)for(let s=1;s<4;s++)f.box(end,bottom,2.9,(foot-bottom)*(1-s*.25),1.5+s*.32,.33,0x85868a,true)
    if(!lod)for(const s of [-1.4,1.4]){f.box(end+s,foot,.05,1,1.45,.05,0xc6c9ca,true);f.box(end+s,foot+.95,.05,.05,1.45,1.35,0xc6c9ca,true)}
  }
}

const own=(draw:(c:Shell)=>void):BuildingHooks=>({shell:c=>{draw(c);return true}})
export const place:Place={name:'anholenko',buildings:[
  ...towerIds.map(id=>[id,own(tower)] as const),
  ...pavilionIds.map(id=>[id,own(pavilion)] as const),
  [favoritId,own(favorit)],
  [shoeShopId,own(shoes)]
]}
