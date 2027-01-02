import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {displayGlass} from '../shopGlass.ts'
import {at,board,clearance,depth,kontynent,width} from './scenery/kontynent.ts'
import {okkoId,okkoAt,okkoWidth,okkoDepth,okkoClearance} from './scenery/okkoKhortytske.ts'
import type {Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'

const peremohy=354789950,green=0x16803f
const silver=0xb1b6b8,frame=0x3f5254,yellow=0xf3bf29

// Glass faces the islands at both stations. The ends facing the streets
// differ: yellow on Yuvileinyi and green with a glazed corner on Peremohy.
const cashier:BuildingHooks={facade({building,b,ring,bottom,top,lod,elevation}){
  if(ring.length!==4||building.levels!==1)return false
  const avenue=building.id===peremohy,front=building.p[avenue?0:2]
  for(const [i,p] of ring.entries()){
    const f=new Face(p,ring[(i+1)%ring.length],b),w=f.length,x=w/2
    const h=elevation(f.x+f.u*x,f.z+f.v*x)
    f.panel(x,bottom,w,top-bottom,0,silver)
    f.panel(x,bottom,w,h+.25-bottom,.016,frame)
    if(!lod)for(let j=1.2;j<w;j+=1.2)f.panel(j,bottom,.032,top-bottom,.022,0x707777)
    f.box(x,top-1.26,w+.16,1.26,.14,.17,avenue?green:yellow,true)
    if(avenue&&p===front)f.panel(w*.14,top-1.26,w*.28,1.26,.16,yellow)
    f.panel(x,top-1.39,w,.13,.056,frame)
    if(avenue&&p===building.p[1])for(let j=0;j<3;j++)f.pane(w-2.2-j*1.4,h+.62,1.33,1.88,.06,2,0x8aa7a8)
    if(p!==front)continue
    f.panel(x,h-.3,w-.64,top-h-1.09,.07,frame)
    if(avenue)displayGlass(f,x,h+.08,w-.78,top-h-1.56,0,undefined,true,.09)
    for(let j=0;j<10;j++){
      const step=(w-.7)/10,t=x+(j-4.5)*step
      if(avenue)f.box(t+step/2,h,.074,top-h-1.4,.145,.09,frame)
      else f.pane(t,h+.08,step-.07,top-h-1.56,.09,4+j%3,0x8aa7a8)
      if(!lod&&Math.abs(j-4.5)<1)f.box(x+Math.sign(j-4.5)*.14,h+.84,.04,.59,.2,.11,silver)
    }
    f.panel(x,h+2.23,w-.7,.086,avenue?.16:.14,frame)
    if(!lod)markDoor(f,'shop',x,h,{name:building.name,span:[-x+.35,x-.35]})
  }
  return true
}}

// The July 2015 imagery shows the glazed shop and green bands; the
// precise sign graphics and later Tobi branding are not established.
const okko:BuildingHooks={roofTint:0xc2c5bd,facade({building,b,ring,bottom,top,elevation,lod}){
  if(building.levels!==1||ring.length!==4)return false
  const white=0xe5e6e1,leaf=0x75a735,steel=0x474e4e
  for(const [i,p] of ring.entries()){
    const q=ring[(i+1)%ring.length],f=new Face(p,q,b),w=f.length,x=w/2
    const y=elevation(f.x+f.u*x,f.z+f.v*x)
    f.panel(x,bottom,w,top-bottom,0,white)
    const a=building.p.indexOf(p),j=building.p.indexOf(q)
    const glazed=(a===0&&j===1)||(a===1&&j===0)||(a===1&&j===2)||(a===2&&j===1)
    if(glazed){
      const h=top-y-1.09
      f.panel(x,y+.12,w-.65,h,.025,frame)
      const count=Math.max(2,Math.round((w-.65)/1.6)),step=(w-.65)/count
      if(lod<2)for(let k=0;k<count;k++)f.pane(.325+(k+.5)*step,y+.19,step-.07,h-.14,.052,5,0x82999a)
      f.panel(x,y+.15,w-.65,.55,.073,leaf)
      f.panel(x,top-.99,w-.65,.72,.07,leaf)
      if(!lod)markDoor(f,'shop',x,y,{name:building.name,span:[-x+.4,x-.4]})
    }
    if(!lod&&!glazed)for(let k=1.2;k<w;k+=1.2)f.panel(k,y,.025,top-y,.019,0xb5b9b4)
    f.box(x,top-.22,w+.06,.22,.07,.12,white,true)
  }
  // Open steel ribs, not a solid roof or wall. Their bases follow the two
  // roof heights; the rise and spacing are approximated from the photos.
  const start=okkoDepth,end=22.93,length=end-start
  const head=Math.max(...[okkoAt(0,0),okkoAt(okkoWidth,0),okkoAt(0,okkoDepth),okkoAt(okkoWidth,okkoDepth)].map(p=>elevation(...p)))+okkoClearance+.43
  const arch=(t:number)=>head*(1-t)+top*t+3.45*4*t*(1-t)
  const ribs=lod===2?4:9,segments=lod===2?6:14,thick=.11
  for(let k=0;k<ribs;k++){
    const u=11.6+7.8*k/(ribs-1),f=new Face(okkoAt(u,start),okkoAt(u,end),b)
    for(let i=0;i<segments;i++){
      const a=i/segments,c=(i+1)/segments,x=a*length,z=c*length,y=arch(a),h=arch(c),d=thick/2
      f.poly([x,y,d],[z,h,d],[z,h+thick,d],[x,y+thick,d],steel)
      f.poly([z,h,-d],[x,y,-d],[x,y+thick,-d],[z,h+thick,-d],steel)
      f.poly([x,y+thick,d],[z,h+thick,d],[z,h+thick,-d],[x,y+thick,-d],steel)
      f.poly([x,y,-d],[z,h,-d],[z,h,d],[x,y,d],steel)
    }
  }
  for(const t of [.18,.38,.62,.82]){
    const v=start+t*length,f=new Face(okkoAt(11.6,v),okkoAt(19.4,v),b)
    f.box(f.length/2,arch(t),f.length,.085,.045,.09,steel,true)
  }
  return true
}}

// Light corrugated canopy, green lettering, round side window and low office.
// The two July 2015 directions show the broad shallow arch. Its dimensions
// and small façade details are estimates within the existing game outline.
const kontynentOffice:BuildingHooks={facade({building,b,ring,bottom,top,elevation,lod}){
  if(building.levels!==1||ring.length!==4||building.name!=='Континент')return false
  const white=0xe0e2dd,gray=0xa8ada9,green=0x367b61,dark=0x374b48
  const close=(a:Point,p:Point)=>Math.hypot(a[0]-p[0],a[1]-p[1])<.1
  for(const [i,a] of ring.entries()){
    const next=ring[(i+1)%ring.length],f=new Face(a,next,b),w=f.length,x=w/2
    const y=elevation(f.x+x*f.u,f.z+x*f.v)
    f.panel(x,bottom,w,top-bottom,0,white)
    f.panel(x,bottom,w,y-bottom+.26,.02,gray)
    const isFront=[a,next].every(q=>building.p.slice(0,2).some(p=>close(p,q)))
    if(isFront){
      f.panel(x,y+.9,w*.77,1.43,.017,gray)
      for(let j=0;j<4;j++)f.pane(x+(j-1.5)*w*.19,y+.99,w*.17,1.23,.035,5,0x829694)
      f.panel(x+w*.34,y+.35,w*.12,.48,.022,green)
    }else if(w<9){
      const n=lod===2?10:20,cy=y+2.03
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n,c=(j+1)*2*Math.PI/n
        const point=(t:number,r:number):[number,number,number]=>[x+Math.cos(t)*r,cy+Math.sin(t)*r,.025]
        f.poly([x,cy,.025],point(a,1.03),point(c,1.03),[x,cy,.025],gray)
        f.poly([x,cy,.036],[x+Math.cos(a)*.89,cy+Math.sin(a)*.89,.036],
          [x+Math.cos(c)*.89,cy+Math.sin(c)*.89,.036],[x,cy,.036],dark)
      }
    }
  }
  const h=elevation(...at(0,0))+clearance
  const roof=new Face(at(0,0),at(width,0),b)
  const front=new Face(at(width,0),at(0,0),b),rear=new Face(at(0,depth),at(width,depth),b)
  const arch=(u:number)=>h+.20+.68*Math.sin(Math.PI*u/width)
  const n=lod===2?4:12
  roof.poly([0,h,0],[width,h,0],[width,h,depth],[0,h,depth],0xc6c9c4)
  for(let i=0;i<n;i++){
    const a=width*i/n,c=width*(i+1)/n,ha=arch(a),hc=arch(c)
    roof.poly([a,ha,0],[a,ha,depth],[c,hc,depth],[c,hc,0],gray)
    for(const f of [front,rear])f.poly([a,h,0],[c,h,0],[c,hc,0],[a,ha,0],white)
  }
  for(const side of [new Face(at(0,0),at(0,depth),b),new Face(at(width,depth),at(width,0),b)])
    side.panel(depth/2,h,depth,.2,0,white)
  if(lod<2){
    front.text('КОНТИНЕНТ',width/2,h+.21,.52,.025,green)
    // One long side carries the red historic АЗС letters.
    const side=new Face(at(0,0),at(0,depth),b)
    side.text('АЗС',depth*.55,h+.24,.76,.045,0xa92e30)
    for(let d=1.2;d<depth;d+=2.8)roof.box(width/2,h-.055,width,.055,d+.065,.13,gray,true)
  }
  // Price board silhouette: the dated photos confirm coloured rows, but
  // not every price is readable, so no figures are invented.
  const [x,z]=board,g=elevation(x,z)
  const a=at(width*.5-.71,-25),c=at(width*.5+.71,-25)
  for(const [i,f] of [new Face(a,c,b),new Face(c,a,b)].entries()){
    if(i===0){
      f.box(.1,g,.19,4.9,.13,.26,gray,true)
      f.box(f.length-.1,g,.19,4.9,.13,.26,gray,true)
      f.box(f.length/2,g+.65,f.length-.2,4.23,.12,.24,white,true)
    }
    f.text('КОНТИНЕНТ',f.length/2,g+4.18,.18,.145,green)
    for(let j=0;j<4;j++)f.panel(f.length/2,g+1.79+j*.48,f.length-.44,.34,.145,j===0?0x395b83:0xa54341)
  }
  return true
}}

export const place:Place={name:'fuel-stations',buildings:[[379714256,cashier],[peremohy,cashier],[okkoId,okko],[kontynent,kontynentOffice]]}
