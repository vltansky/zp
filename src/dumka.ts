import type {Face,Vertex} from './masonry.ts'
import type {Mouth} from './courtyardArch.ts'
import {condenser,strip} from './fittings.ts'
import {downspout} from './downspout.ts'
import type {Elevation} from './types.ts'
import {balcony,opening,ring,type Lod} from './poliakStone.ts'

const buff=0xe3b886,cream=0xf3cf94,edge=0xa17246,shade=0x855e39
const gold=0xd29c58,light=0xffdda9,iron=0x41322b,granite=0x645954

function band(f:Face,x:number,y:number,w:number,d:number,lod:Lod){
  f.box(x,y-.187,w,.231,d,d+.052,shade,true)
  f.box(x,y+.011,w+.17,.092,d+.114,d+.173,cream,true)
  if(lod===2)return
  f.box(x,y-.32,w-.083,.137,d-.079,d,edge)
  f.panel(x,y-.119,w,.031,d+.016,light)
}

// Ten rhythmically spaced fan arches crown the former cinema. The
// herringbone brickwork fills the reveals only on the nearest page.
function attic(f:Face,x:number,belt:number,top:number,w:number,lod:Lod){
  const unit=w/10,h=top-belt,spring=top-2.23
  f.box(x,belt,w,h,.161,2.831,buff,true)
  f.panel(x,belt,w,h,.172,cream,f.batches.brick,2.569,.824)
  for(let i=0;i<10;i++){
    const u=x+(i-4.5)*unit,closed=i===5||i===7||i===9,deck=i%2===0&&i<5||closed
    const y=belt+3.561
    opening(f,u,belt+.478,1.192,1.928,i+3,lod,false,.208)
    if(i!==6)opening(f,u,y+(deck?.063:.462),1.297,deck?2.236:1.811,i+11,lod,false,.208)
    else f.box(u,y+.321,1.339,1.95,.193,.052,0xe5bc82)
    if(deck)balcony(f,u,y+.013,1.796,closed?'brown':'open',lod)
    if(i===3)balcony(f,u,belt+.35,1.832,'green',lod)
    if(!lod&&(i===2||i===4||i===7))condenser(f,u-.706,belt+2.705)
    ring(f,u,spring,unit*.508,.463,.173,edge,Math.PI,14)
    ring(f,u,spring,unit*.429,.481,.189,light,Math.PI,14)
    ring(f,u,spring+.083,.334,.441,.176,gold)
    ring(f,u,spring+.083,.184,.451,.368,light)
    if(lod===2)continue
    ring(f,u,spring,unit*.558,.483,.047,cream,Math.PI,18)
    if(lod===0){
      for(const s of [-1,1]){
        const v=u+s*.85
        for(let j=0;j<17;j++){
          const t=belt+.307+j*.34
          strip(f,v-.145,t,v,t+.159,.192,.037,edge)
          strip(f,v,t+.159,v+.145,t,.192,.037,edge)
        }
      }
    }
  }
  for(let i=0;i<=10;i++){
    const u=x+(i-5)*unit
    f.box(u,belt+.062,.411,spring-belt-.183,.427,.382,gold)
    f.box(u,spring-.455,.716,.211,.516,.419,edge)
    f.box(u,spring-.24,.967,.132,.625,.513,cream)
    f.box(u,top-.936,.499,.701,.512,.529,edge)
    if(lod===2)continue
    f.box(u,spring-.585,.518,.116,.473,.447,cream)
    f.panel(u,belt+.256,.158,spring-belt-1.058,.446,light)
    f.box(u,top-.879,.612,.165,.566,.551,light)
    f.box(u,top-.662,.704,.144,.607,.588,gold)
  }
  band(f,x,top-.244,w+.42,.801,lod)
  if(lod===0)for(let i=0;i<84;i++)f.box(x+w*((i+.5)/84-.5),top-.791,.126,.213,.712,.634,cream)
}

function sign(f:Face,x:number,y:number,lod:Lod){
  const p=(a:number,b:number,d:number):Vertex=>[x+a,y+b,d]
  f.poly(p(0,-.747,.971),p(.771,0,.971),p(0,.747,.971),p(-.771,0,.971),0x231c18)
  for(const s of [-1,1]){
    strip(f,x+s*.771,y,x,y+.747,.992,.039,gold)
    strip(f,x+s*.771,y,x,y-.747,.992,.039,gold)
    ring(f,x+s*.43,y,.112,.991,.211,cream)
  }
  f.box(x,y-.563,.456,1.118,1.016,.207,0xd3ad71,true)
  if(lod===2){f.text('ДУМКА',x,y-.126,.231,1.035,iron);return}
  for(const [i,c] of [...'ДУМКА'].entries())f.text(c,x,y+.354-i*.222,.209,1.031,0x75432c)
}

function cafe(f:Face,x:number,y:number,w:number,lod:Lod){
  const unit=w/10
  f.box(x,y-1.132,w,4.391,.357,.427,granite)
  for(const s of [-1,1]){
    const door=x+s*unit*.5
    f.box(door,y+.091,1.736,2.887,.493,.716,iron,true)
    f.pane(door,y+.176,1.421,2.466,.526,13)
    f.box(door,y-.16,2.231,.341,.843,.861,0x605649,true)
    f.box(door,y-.186,2.419,.275,1.087,1.158,granite,true)
    if(s<0)sign(f,door,y+3.222,lod)
    else{
      f.box(door,y+2.973,1.931,.625,.761,.581,0x522f25)
      f.text('ДУМКА',door,y+3.042,.432,.831,0xf8bc61,true)
    }
    const m=x+s*unit*3.019,span=unit*3.84
    f.box(m,y-.511,span,3.256,.68,.737,iron,true)
    for(let i=-3;i<=3;i++){
      const u=m+i*span/7
      f.pane(u,y+.618,span/7-.104,1.889,.731,7+i)
      f.box(u-span/14,y+.253,.096,2.448,.814,.193,0x695445)
    }
    // Canvas awnings in the 2012 view slope down away from the shop.
    const a=m-span*.5-.125,b=m+span*.5+.125
    const left:Vertex=[a,y+2.681,1.345],right:Vertex=[b,y+2.681,1.345]
    f.poly(left,right,[b,y+3.338,.267],[a,y+3.338,.267],0xb29a79)
    f.poly(right,left,[a,y+3.338,.267],[b,y+3.338,.267],0x69564a)
    f.box(m,y+2.59,b-a,.125,1.369,.118,0xe7d8b8,true)
    if(lod===2)continue
    f.box(m,y+.439,span,.117,.877,.34,0xbfa786)
    for(let j=0;j<9;j++){
      const u=m+span*((j+.5)/9-.5)
      for(const k of [-1,1])strip(f,u-span/18,y+.312+k*.271,u+span/18,y+.312-k*.271,.88,.04,cream)
    }
    if(!lod)for(let i=0;i<14;i++){
      const u=a+(b-a)*(i+.5)/14
      f.poly([u,y+2.692,1.348],[u+.036,y+2.692,1.348],[u+.036,y+3.349,.269],[u,y+3.349,.269],0x92775c)
    }
  }
}

function portico(f:Face,x:number,y:number,belt:number,unit:number,lod:Lod){
  for(let i=-2;i<=2;i++){
    const u=x+i*unit
    f.box(u,y+3.06,.523,belt-y-3.018,.454,.503,gold,true)
    for(const v of [belt-3.474,belt-.416]){
      f.box(u,v-.282,.776,.253,.563,.609,edge)
      f.box(u,v-.036,1.032,.131,.713,.809,cream)
    }
    if(lod<2)f.panel(u,y+3.414,.133,belt-y-4.49,.463,light)
    if(i===2)break
    const m=u+unit/2
    const spring=y+4.846
    f.pane(m,y+3.295,1.491,1.644,.106,i+6)
    ring(f,m,spring,.406,.118,.807,0x5d5248,Math.PI,16)
    ring(f,m,spring,.838,.253,.136,cream,Math.PI,16)
    f.box(m,spring-.081,1.714,.12,.33,.31,iron)
    opening(f,m,belt-6.371,1.372,1.92,i+2,lod)
    opening(f,m,belt-3.127,1.582,2.147,i+7,lod)
    f.box(m,belt-3.379,1.553,.146,.955,1.027,edge,true)
    f.box(m,belt-3.241,1.357,.964,.873,.331,buff,true)
    if(lod<2)for(const s of [-1,1]){
      f.panel(m+s*.296,belt-3.188,.535,.791,.881,edge)
      ring(f,m+s*.296,belt-2.793,.172,.897,.117,light)
    }
    if(!lod&&i!==0)condenser(f,m+.212,belt-7.052)
  }
}

function returns(f:Face,bay:Mouth,span:number,top:number,lod:Lod){
  const x=bay.x,start=bay.ceiling+.36,h=(top-start)/4
  for(let i=0;i<4;i++){
    const y=start+h*i
    for(const side of [-1,1]){
      const u=x+side*span*.25
      f.box(u,y,span*.5,h-.144,.144,.191,0xc39565)
      f.pane(u,y+.39,span*.422,h-.971,.189,(i+3)%12)
      if(lod<2)for(const j of [-1,0,1])f.panel(u+j*span*.12,y+.39,.067,h-.962,.218,light)
    }
    band(f,x,y-.142,span,.274,lod)
    if(lod!==2)ring(f,x,y+h*.492,.214,.316,.144,cream)
  }
}

// The façade has six levels between the two physical passage mouths.
// All projections above either mouth start at its own measured ceiling.
export function cinemaFront(f:Face,cuts:Mouth[],top:number,lod:Lod,height:Elevation){
  const [left,right]=cuts,x=(left.x+right.x)/2,y=(left.ceiling+right.ceiling)/2-5.08
  const span=right.x-left.x-5.81,unit=span/10,belt=y+12.86
  const crest=Math.max(top+2.187,belt+8.083)
  const grade=(u:number)=>height(f.x+f.u*u,f.z+f.v*u)
  f.panel(x,y-1,span,belt-y+1,.027,0xeece9f,f.batches.stucco,3.54,.87)
  attic(f,x,belt,crest,span,lod)
  band(f,x,belt,span+.427,.537,lod)
  portico(f,x,y,belt,unit,lod)
  cafe(f,x,y,span,lod)
  for(const bay of [left,right])returns(f,bay,5.723,top-.261,lod)
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const u=x+s*unit*(2.5+i)
      for(let j=0;j<3;j++){
        const floor=belt-9.152+j*3.275
        opening(f,u,floor,1.297,1.854,6+i+j,lod,j===0)
        if(!j&&lod===0)for(const v of [-.444,0,.444])f.panel(u+v,floor,.035,1.859,.164,iron)
      }
      if(lod===0&&i===2)condenser(f,u-.973,belt-7.07,true)
    }
    const m=s<0?3.04:f.length-3.04
    band(f,m,top-.187,6.16,.419,lod)
    for(let i=0;i<2;i++){
      const u=m+1.47*(2*i-1),ground=grade(u)
      for(let j=0;j<4;j++)opening(f,u,top-14.54+3.52*j,1.433,1.931,i+j*2,lod)
      opening(f,u,ground+.796,1.572,1.902,i+6,lod)
    }
    if(!lod)downspout(f,m+s*2.341,top+.105,height,'grey',true,belt)
  }
}
