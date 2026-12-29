import type {Frontage} from './storefronts.ts'
import {shopMark} from './chains.ts'
import {cafeFor} from './cafes.ts'
import type {Face,Vertex} from './masonry.ts'
import type {Elevation} from './types.ts'
import {roundPane} from './fanlight.ts'
import {strip,condenser} from './fittings.ts'
import {downspout} from './downspout.ts'
import {balcony,opening,order,ring,railing,type Lod} from './poliakStone.ts'
import {kintoWall} from './metalYardPassportPlan.ts'
import {wingRoof} from './sobornyiRoof.ts'

const rust=0xa55b43,tan=0xc09878,light=0xf2d7b8,iron=0x473737

function cornice(f:Face,y:number,lod:Lod){
  const m=f.length/2
  f.box(m,y-.242,f.length+.164,.245,.247,.326,0x8a6d55)
  f.box(m,y-.056,f.length+.533,.174,.382,.459,light,true)
  f.box(m,y+.095,f.length+.71,.083,.471,.517,0x886550,true)
  if(lod<2)f.box(m,y-.333,f.length+.138,.113,.173,.183,tan)
}

function stoneBase(f:Face,x:number,w:number,top:number,ground:number,color:number,lod:Lod){
  f.panel(x,ground-.93,w,top-ground+.93,.047,color,f.batches.stucco,1.86,.856)
  f.box(x,top-.043,w,.118,.149,.183,color)
  if(lod)return
  for(let i=0;i<10;i++){
    const y=top-.596*(i+1)
    if(y<ground-.37)break
    f.panel(x,y,w,.028,.058,0x764738)
    for(const k of [-1,0,1])f.panel(x+(k*.393+(i%2)*.183-.092)*w,y,.028,.592,.058,0x80533c)
  }
  f.patina(x,ground-.15,w,.711,.06,2)
}

function shopArch(f:Face,x:number,grade:number,top:number,i:number,door:boolean,lod:Lod){
  const sill=grade+(door?.142:.748),r=1.001
  const h=top-sill-r-.495
  roundPane(f,x,sill,r,h,.126,door?12:7+i%4,lod===2?6:14,0x82928b)
  ring(f,x,sill+h,1.069,.177,.137,iron,Math.PI)
  for(const s of [-1,1])f.box(x+s*1.041,sill,.095,h,.183,.143,iron)
  f.box(x,sill-.074,2.249,.072,.218,.247,iron)
  if(door){
    f.pane(x,sill,1.712,h-.064,.155,12)
    f.box(x,grade-.197,2.382,.346,.561,.614,tan)
    f.box(x,sill+h-.08,2.122,.171,.294,.329,iron)
    if(!lod)f.box(x+.118,sill+.774,.038,.468,.237,.15,light)
  }else{
    f.panel(x,sill+h-.033,1.977,.067,.162,iron)
    if(i>=10&&lod<2){
      f.panel(x,sill+.084,1.969,.853,.164,0xb0b3aa)
      for(let j=0;j<3;j++)f.panel(x,sill+.969+.113*j,1.931,.051,.169,0xc1cbc4)
    }
  }
}

// From the foot of the stairs the 2025 view shows a projecting bay on
// each side of the gap. Its angled panes sit above the rusticated plinth.
function bayWindow(f:Face,m:number,y:number,lod:Lod){
  const stone=0xe0c5a4
  f.box(m,y-.244,3.547,.398,.91,1.024,stone,true)
  f.box(m,y+.094,3.822,.108,1.026,1.084,light,true)
  f.box(m,y+.176,1.874,2.886,.798,.846,stone,true)
  opening(f,m,y+.562,1.631,2.013,7,lod,false,.847)
  for(const sign of [-1,1]){
    const a=m+sign*.927,b=m+sign*1.9
    const point=(x:number,d:number,v:number):Vertex=>[x,y+v,d]
    const l=point(a,.872,.473),r=point(b,.02,.473),s=point(b,.02,2.61),t=point(a,.872,2.61)
    if(sign>0)f.poly(l,r,s,t,0x7c7771)
    else f.poly(r,l,t,s,0x7c7771)
    f.box(a,y+.343,.118,2.674,.91,.19,light)
    if(lod<2)for(const h of [.361,2.543])f.box(a,y+h,.231,.143,.987,.314,stone)
  }
}

function residential(f:Face,x:number,i:number,n:number,top:number,lod:Lod,stair:boolean,back:boolean){
  const centre=stair&&i===1,style=i%3===2?'brown':i%2?'open':'white'
  for(let j=0;j<4;j++){
    const floor=back?top-12.34+2.946*j:top-14.217+3.358*j
    if(centre&&j>1){
      bayWindow(f,x,floor,lod)
      continue
    }
    const deck=!stair&&i!==0&&i!==n-1&&
      (back?i%4===1&&j!==0:(i%5===1&&j!==0||i%5===3&&i>3&&i<12&&j!==2))
    const h=deck?2.339:1.86
    const sill=floor+(deck?.059:.609)
    opening(f,x,sill,deck?1.678:1.445,h,7*i+3*j,lod,stair&&j===3)
    if(deck)balcony(f,x,floor+.069,2.194,back?'open':style,lod)
    if(!lod&&!deck&&i%6===0&&j===2)condenser(f,x+1.142,sill+.159)
  }
}

function fresh(f:Face,x:number,y:number,w:number,lod:Lod){
  f.box(x,y,w,.92,.5,.14,0xd9bd12)
  f.panel(x,y+.045,w-.12,.83,.511,0xf4dc1e)
  f.text('Брусничка',x,y+.13,.5,.525,0xe8872a,true)
  if(lod)return
  f.text('ФРЕШМАРКЕТ',x+w*.1,y+.69,.13,.525,0x4c9a3b)
  f.poly([x+w*.41,y+.5,.53],[x+w*.46,y+.58,.53],[x+w*.475,y+.84,.53],[x+w*.415,y+.72,.53],0x4c9a3b)
}

// Heights are measured against the green fascia, 5.1 units above the pavement
// in the panorama, and stretched to the ground storey of the model.
function kinto(f:Face,ground:number,top:number,lod:Lod){
  const [left,right]=kintoWall.porch,x=(left+right)/2,w=right-left,out=kintoWall.reach
  const wood=0x593625,stone=0x84786a,k=(top-ground)/5.1,at=(h:number)=>ground+h*k
  fresh(f,10.5,at(4.68),6.1,lod)
  shopMark(f,'kinto',11.2,at(3.56),4.4,1.02*k,.33)
  // The printed picture leans on the porch roof.
  f.box(11,at(2.42),6.4,1.12*k,.3,.1,wood)
  f.panel(11,at(2.49),6.26,.98*k,.311,0xc99a72)
  if(!lod){
    f.panel(11,at(2.49),6.26,.3,.316,0x9a7a4c)
    for(const [u,c] of [[-2.4,0x8e5a4a],[-1.75,0x6d7a4a],[1.8,0xa8674e],[2.5,0x6d7a4a]] as const)f.panel(11+u,at(2.7),.5,.62*k,.317,c)
    for(const [i,c] of [0x3f4a5c,0x7a3b34,0x46543f].entries()){
      f.panel(10.4+i*.6,at(2.58),.42,.45*k,.32,c)
      f.panel(10.4+i*.6,at(3.03),.19,.2,.32,0xe0b592)
    }
  }
  const base=at(1.78)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/12,b=a+Math.PI/12
    const y=base+.85*k*Math.cos(a),z=.12+out*Math.sin(a)
    const v=base+.85*k*Math.cos(b),d=.12+out*Math.sin(b)
    if(!lod)for(let j=0;j<=4;j++){
      const e=left+.02+j*(w-.04)/4
      f.poly([e-.02,v+.006,d+.01],[e+.02,v+.006,d+.01],[e+.02,y+.006,z+.01],[e-.02,y+.006,z+.01],0x3c2a22)
    }
    f.poly([left,v,d],[right,v,d],[right,y,z],[left,y,z],i%2?0x5b3f33:0x66473a)
  }
  f.box(x,base-.05,w,.06,out+.13,.08,wood)
  const post=[left+.1,left+3.05,left+6,right-.1]
  // The pavement falls towards the corner, so the masonry starts below it.
  for(const e of post)f.box(e,at(-.3),.46,2*k,out+.1,.42,stone,true)
  f.box(x,at(-.3),w,.62*k,out+.02,.24,stone,true)
  if(lod===2)return
  f.panel(x,at(.3),w,1.42*k,.06,0x2b2522)
  for(const [i,label] of ['ХИНКАЛЬНАЯ','ГРУЗИНСКАЯ КУХНЯ','ХАЧАПУРНАЯ'].entries()){
    const m=(post[i]+post[i+1])/2,h=at(.5)
    f.box(m,h,2.42,.82*k,out+.08,.09,wood)
    if(!lod)for(let j=0;j<3;j++)f.panel(m,h+(.05+j*.24)*k,2.34,.235*k,out+.086,j===1?0xdfab65:0xce914f)
    else f.panel(m,h+.05*k,2.34,.72*k,out+.086,0xd49c58)
    f.text(label,m,h+.29*k,.3,out+.096,0x482719)
  }
  f.box(2.45,at(2.02),4,.7*k,.17,.09,0x6b4a2f)
  f.text('КАФЕ КИНТО',2.45,at(2.38),.22,.18,0xc9a06a)
  f.text('ХИНКАЛЬНАЯ ХАЧАПУРНАЯ',2.45,at(2.1),.2,.18,0xc9a06a)
}

// Only the frontage and a short return of No. 210 are visible behind
// the stair. Its rear walls keep the ordinary apartment generator.
export function easternBlock(f:Face,id:number,edge:number,top:number,height:Elevation,lod:Lod,shops?:Frontage[]){
  const back=id===87150243
  if(!back&&id!==49046997)return false
  if(edge!==0&&edge!==1&&(back||edge!==7))return false
  const w=f.length,m=w*.5,short=edge===1
  const n=short?(back?5:3):Math.round(w/(back?3.819:3.741)),unit=w/n
  const grade=(x:number)=>height(f.x+x*f.u,f.z+x*f.v)
  const low=Math.min(grade(0),grade(w))-1.258
  const belt=top-7.54
  const bottom=top-14.391
  f.panel(m,low,w,top-low,.028,back?0xe8d7ba:0xf0e3cd,f.batches.brick,2.57,.901)
  cornice(f,top-.097,lod)
  if(!back&&edge===0)wingRoof(f,top,lod,'low')
  if(short){
    cornice(f,belt,lod)
    for(const sign of [-1,1])order(f,m+sign*(m-.537),bottom,6.482,.749,lod,false,.116)
  }
  for(let i=0;i<n;i++){
    const x=(i+.5)*unit,g=grade(x)
    const plinth=back?g+1.282:Math.max(g+3.536,bottom)
    const corner=!back&&edge===7&&x<kintoWall.brown
    // Both street walls are the same brown stone in the panoramas of 2016.
    const clay=corner||!back&&edge===0?0x665149:short?tan:i<5?0x9c7566:rust
    stoneBase(f,x,unit,plinth,g,back?0xab8c77:clay,lod)
    if(!back){
      if(!edge||edge===7&&i>n-4)shopArch(f,x,g,plinth,i,!edge&&(i===3||i===9||i===11),lod)
      else if(!short&&!corner)opening(f,x,g+1.44,1.423,1.744,i,lod)
    }else opening(f,x,g+1.009,1.506,1.933,i,lod)
    residential(f,x,i,n,top,lod,short&&!back,back)
  }
  if(!back&&edge===0){
    // «Брусничка» hangs over the fifth bay from the corner in the same panorama.
    const x=w-unit*4.5
    fresh(f,x,Math.max(grade(x)+3.536,bottom)-.4,5.4,lod)
    if(lod<2){
      for(let i=12;i<n;i++)f.box((i+.5)*unit,grade((i+.5)*unit)+.224,unit,.097,.154,.169,0x7d5a4b)
      const u=unit*3.491
      f.box(u,grade(u)+2.742,2.563,.147,.475,.517,iron,true)
      for(const sign of [-1,1])strip(f,u+sign*.845,grade(u)+2.795,u+sign*1.197,grade(u)+3.06,.253,.044,iron)
    }
  }
  if(!back&&edge===7){
    for(const [i,x] of kintoWall.arches.entries())shopArch(f,x,grade(x)+2.4,Math.max(grade(x)+3.536,bottom),i,false,lod)
    // The restaurant record decides whether the frontage is on the map at all.
    if(shops?.some(s=>cafeFor(s.source)?.id==='kinto'))kinto(f,grade(10),Math.max(grade(10)+3.536,bottom),lod)
  }
  if(!back&&short){
    railing(f,m,top-14.33,w-.714,.457,.762,lod)
    f.box(m,top-14.556,w,.211,.53,.593,tan,true)
    f.box(m,top-13.642,w,.084,.533,.577,light,true)
  }
  if(!lod)for(const u of [w*.026,w*.968])downspout(f,u,top+.109,height,'grey',true,belt)
  return true
}
