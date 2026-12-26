import {tavern} from './places/dumka.ts'
import {hall} from './places/entrances/dumka.ts'
import type {Face,Vertex} from './masonry.ts'
import type {Mouth} from './courtyardArch.ts'
import {condenser,strip} from './fittings.ts'
import {downspout} from './downspout.ts'
import type {Elevation} from './types.ts'
import {balcony,opening,ring,type Lod} from './poliakStone.ts'
import {dumkaBays,dumkaRailDepth,dumkaTerraces} from './dumkaTerraces.ts'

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

function chessSign(f:Face,x:number,y:number,lod:Lod){
  // The September 2015 close-up shows a queen over a tilted checkerboard.
  const d=1.005,step=.226
  // Horizontal boards, fastenings and twin chains behind the diamond.
  for(let i=0;i<4;i++)f.box(x,y-.37+i*.194,2.86,.189,d-.038,.132,i%2?0x765339:0x885f42,true)
  if(!lod)for(const side of [-1,1]){
    const u=x+side*1.014
    f.box(u,y+.304,.075,.088,d-.021,.025,iron)
    for(let i=0;i<11;i++){
      const a=i/11,b=(i+1)/11
      strip(f,u+side*.381*a,y+.341+.524*a,u+side*.381*b,y+.341+.524*b,d-.014,i%2?.014:.033,0x292421)
    }
    f.box(u+side*.381,y+.84,.065,.064,d-.02,.59,iron,true)
  }
  const tile=(u:number,v:number):Vertex=>[x+(u-v)*step,y+(u+v)*step,d]
  for(let row=-1.5;row<2;row++)for(let col=-1.5;col<2;col++){
    f.poly(tile(col-.5,row+.5),tile(col-.5,row-.5),tile(col+.5,row-.5),tile(col+.5,row+.5),
      (row+col)%2===0?0xdadeca:0x222926)
  }
  for(const side of [-1,1])for(const slope of [-1,1]){
    strip(f,x+side*step*4,y,x,y+slope*step*4,d+.018,.036,0xe4d9a7)
  }
  const profile=[[-1.03,.64],[-.82,.61],[-.69,.44],[-.46,.34],[.50,.30],[.66,.43],[1.03,.40]]
  for(let i=1;i<profile.length;i++){
    const [bottom,a]=profile[i-1],[top,b]=profile[i]
    f.poly([x-a*.64,y+bottom*.64,d+.035],[x+a*.64,y+bottom*.64,d+.035],[x+b*.64,y+top*.64,d+.035],[x-b*.64,y+top*.64,d+.035],0xe4d9a7)
    f.poly([x-a*.64+.034,y+bottom*.64+(i===1?.024:0),d+.04],[x+a*.64-.034,y+bottom*.64+(i===1?.024:0),d+.04],
      [x+b*.64-.034,y+top*.64-(i===profile.length-1?.024:0),d+.04],[x-b*.64+.034,y+top*.64-(i===profile.length-1?.024:0),d+.04],0x9daca5)
  }
  for(const [i,letter] of [...'ДУМКА'].entries())f.text(letter,x,y+.41-i*.244,.225,d+.049,0x59432f)
}

function cafeSign(f:Face,x:number,y:number,lod:Lod){
  const d=1.011
  const arch=(r:number,u:number)=>r*Math.sqrt(Math.max(0,1-u*u))
  // The right door carries the café's illustrated cream sign in the 2012
  // wide shot. The dark and red artwork is drawn from the visible shapes.
  for(let i=0;i<12;i++){
    const a=i/6-1,b=(i+1)/6-1
    f.poly([x+.91*a,y-.38,d],[x+.91*b,y-.38,d],[x+.91*b,y+arch(.82,b),d],[x+.91*a,y+arch(.82,a),d],0xdad0b7)
  }
  f.box(x,y-.43,2.04,.36,d+.017,.1,0xc1b197)
  f.box(x,y-.49,1.62,.065,d+.034,.084,0x5e4732)
  f.poly([x-.65,y-.13,d+.019],[x+.69,y-.13,d+.019],[x+.49,y+.06,d+.019],[x-.5,y+.06,d+.019],0x99805c)
  f.poly([x-.63,y+.02,d+.02],[x-.21,y-.015,d+.02],[x-.15,y+.36,d+.02],[x-.43,y+.44,d+.02],0x795e42)
  f.poly([x+.17,y-.055,d+.02],[x+.68,y-.016,d+.02],[x+.50,y+.38,d+.02],[x+.29,y+.51,d+.02],0x84372a)
  if(lod<2){
    f.box(x-.29,y+.33,.13,.19,d+.027,.033,0xe6ca97)
    f.box(x-.29,y+.466,.17,.047,d+.031,.037,0x635540)
    f.poly([x-.59,y+.02,d+.031],[x-.36,y+.018,d+.031],[x-.38,y+.16,d+.031],[x-.53,y+.20,d+.031],0x4e4639)
    f.poly([x+.16,y-.01,d+.031],[x+.57,y+.042,d+.031],[x+.48,y+.24,d+.031],[x+.23,y+.31,d+.031],0x6b2922)
    strip(f,x+.42,y+.27,x+.19,y+.075,d+.037,.074,0xada07f)
    f.box(x+.32,y+.46,.12,.13,d+.027,.033,0xe5c0a0)
    strip(f,x-.45,y+.12,x-.12,y+.3,d+.03,.048,0x544338)
  }
  for(const [i,letter] of [...'ДУМКА'].entries()){
    f.text(letter,x+(i-2)*.32,y-.36+Math.abs(i-2)*.041,.37,d+.039,0x63412d,true)
  }
}

function threshold(f:Face,x:number,y:number,lod:Lod){
  f.box(x,y,1.74,2.73,.46,.57,0x39322b,true)
  f.box(x,y+.105,1.45,2.46,.51,.07,0x65503b)
  for(const side of [-1,1]){
    const u=x+side*.356
    f.pane(u,y+.83,.61,1.48,.535,12,0x8c8176)
    f.box(u,y+.12,.62,.63,.55,.05,0x6b533c)
    f.panel(u,y+2.21,.62,.10,.55,0x847057)
    if(lod<2)f.box(x+side*.095,y+.884,.035,.185,.587,.039,0x9d8a68)
  }
  f.box(x,y-.13,1.84,.13,.84,.41,0x736960,true)
  f.box(x,y-.26,2.03,.13,1.11,.63,granite,true)
  if(lod===0)f.panel(x+.39,y+1.475,.18,.27,.55,0xc6bda6)
}

function canopy(f:Face,x:number,y:number,w:number,ground:(x:number,d:number)=>number){
  const a=x-w/2,b=x+w/2,d=dumkaRailDepth+.18,outer=y-.42
  const cloth=0xafa18b
  f.poly([a,outer,d],[b,outer,d],[b,y,.42],[a,y,.42],cloth)
  f.poly([b,outer-.018,d],[a,outer-.018,d],[a,y-.018,.42],[b,y-.018,.42],0x716253)
  f.box(x,outer-.156,w,.156,d+.012,.062,0xe6dcc8,true)
  const rail=dumkaRailDepth
  const foot=(u:number)=>ground(u,rail)
  const left=foot(a),right=foot(b)
  f.poly([a,left-.04,rail],[b,right-.04,rail],[b,right+.36,rail],[a,left+.36,rail],granite)
  f.poly([b,right-.04,rail-.22],[a,left-.04,rail-.22],[a,left+.36,rail-.22],[b,right+.36,rail-.22],granite)
  f.poly([a,left+.36,rail],[b,right+.36,rail],[b,right+.36,rail-.22],[a,left+.36,rail-.22],0x847569)
  for(let i=0;i<=dumkaBays;i++){
    const u=a+w*i/dumkaBays,base=foot(u)
    f.box(u,base+.36,.064,outer-base-.37,rail-.04,.064,0xe6dcc8)
  }
}

// Cut the same clear span through stone, plaster and the structural skin.
function split(x:number,w:number,door:number,draw:(u:number,width:number)=>void){
  const l=x-w/2,r=x+w/2
  for(const [a,b] of [[l,Math.min(r,door-hall.door)],[Math.max(l,door+hall.door),r]]){
    if(b>a)draw((a+b)/2,b-a)
  }
}

function cafe(f:Face,x:number,y:number,w:number,lod:Lod,height:Elevation){
  const centre=f.length/2,unit=w/10,ground=(u:number,d:number)=>height(f.x+f.u*u-f.v*d,f.z+f.v*u+f.u*d)
  const door=x+unit/2
  split(x,w,door,(u,width)=>f.box(u,y-1.132,width,4.391,.275,.345,granite))
  f.box(door,y+2.72,hall.door*2,.539,.275,.345,granite,true)
  for(const side of [-1,1]){
    const u=x+side*unit*.5,landing=ground(u,.96)+.227
    if(side<0){
      threshold(f,u,landing,lod)
      chessSign(f,u,landing+3.03,lod)
    }else{
      tavern(f,u,landing,lod,unit,y+4.846-landing)
      cafeSign(f,u,landing+3.08,lod)
    }
  }
  for(const {offset,width} of dumkaTerraces){
    const m=centre+offset,wallY=y+.04
    f.box(m,wallY-.32,width,2.96,.35,.16,0x3a3027,true)
    for(let i=0;i<4;i++){
      const u=m+width*((i+.5)/4-.5)
      f.pane(u,wallY+.52,width/4-.28,1.82,.424,7+i,0xb3a28d)
      f.box(u,wallY+.43,width/4-.2,.082,.48,.2,0x71604d)
      if(lod<2)f.panel(u,wallY+.52,.048,1.81,.435,0x76634f)
    }
    canopy(f,m,wallY+3.05,width,ground)
  }
}

function archLabel(f:Face,x:number,y:number,label:string){
  for(let i=0;i<12;i++){
    const a=i/6-1,b=(i+1)/6-1
    const top=(u:number)=>y+.3*(1-u*u)
    f.poly([x+a*.94,top(a)-.27,.45],[x+b*.94,top(b)-.27,.45],[x+b*.94,top(b),.45],[x+a*.94,top(a),.45],0xdad2bd)
  }
  for(const [i,letter] of [...label].entries()){
    const u=(i-(label.length-1)/2)*.2
    f.text(letter,x+u,y+.059-.29*u*u,.208,.462,0x42362d)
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
    if(i<0||lod===2){
      f.pane(m,y+3.295,1.491,1.644,.106,i+6)
      ring(f,m,spring,.406,.118,.807,0x5d5248,Math.PI,16)
    }
    ring(f,m,spring,.838,.253,.136,cream,Math.PI,16)
    if(i>=0)archLabel(f,m,spring+.77,i===0?'ШИНОК':'КАФЕ')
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
export function cinemaFront(f:Face,cuts:Mouth[],top:number,lod:Lod,height:Elevation,bottom:number){
  const [left,right]=cuts,x=(left.x+right.x)/2,y=(left.ceiling+right.ceiling)/2-5.08
  const span=right.x-left.x-5.81,unit=span/10,belt=y+12.86
  const crest=Math.max(top+2.187,belt+8.083)
  const grade=(u:number)=>height(f.x+f.u*u,f.z+f.v*u)
  const door=x+unit/2
  // Keep the two upper apertures continuous through both façade skins.
  // The room owns the curved reveals. Far pages retain inexpensive glazing.
  function skin(mid:number,width:number,low:number,high:number,d:number,tint:number){
    const draw=(u:number,w:number,a:number,b:number)=>f.panel(u,a,w,b-a,d,tint,f.batches.stucco,3.54,.87)
    split(mid,width,door,(u,w)=>{
      if(lod===2||Math.abs(u-door-unit)>w/2+hall.door){
        draw(u,w,low,high)
        return
      }
      draw(u,w,low,y+3.3)
      draw(u,w,y+5.65,high)
      split(u,w,door+unit,(v,l)=>draw(v,l,y+3.3,y+5.65))
    })
  }
  for(const [mid,width] of left.spans)skin(mid,width,bottom,top,0,buff)
  for(const m of cuts)f.panel(m.x,m.ceiling,m.half*2,top-m.ceiling,0,buff,f.batches.stucco)
  skin(x,span,y-1,belt,.027,0xeece9f)
  f.panel(door,y+2.72,hall.door*2,lod===2?belt-y-2.72:.58,.027,0xeece9f,f.batches.stucco)
  if(lod!==2)f.panel(door,y+5.65,hall.door*2,belt-y-5.65,.027,0xeece9f,f.batches.stucco)
  attic(f,x,belt,crest,span,lod)
  band(f,x,belt,span+.427,.537,lod)
  portico(f,x,y,belt,unit,lod)
  cafe(f,x,y,span,lod,height)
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
