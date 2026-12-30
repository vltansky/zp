import {markDoor} from './doorways.ts'
import {blueNotice,ironThreshold} from './courtHardware.ts'
import {yardNotices} from './yardNotices.ts'
import {fixture} from './porchLights.ts'
import {entranceTwo} from './insideCorner.ts'
import type {Elevation} from './types.ts'
import {Face,hash,type Vertex} from './masonry.ts'
import {strip} from './fittings.ts'
import type {Staircase} from './entrances.ts'

// TV5, 00:41 and 03:37. The recessed lamp is a globe on a bent metal arm.
// The rear hemisphere is visible looking along the wall from the other door.
function globe(f:Face,x:number,y:number){
  f.box(x+.088,y-.295,.084,.174,.122,.055,0x3b2e29)
  f.box(x+.088,y-.202,.029,.171,.258,.18,0x28272a,true)
  f.box(x+.043,y-.176,.123,.025,.25,.056,0x352e2a,true)
  f.box(x,y-.165,.092,.058,.261,.078,0x615043,true)
  f.box(x,y-.127,.138,.018,.278,.112,0x3d322d,true)
  for(let j=0;j<10;j++){
    const p=(i:number,k:number):Vertex=>{
      const a=Math.PI*(k/10-.5),b=Math.PI*i/10
      return [x+.132*Math.cos(a)*Math.sin(b),y+.134*Math.sin(a),.222+.132*Math.cos(a)*Math.cos(b)]
    }
    for(let i=0;i<20;i++)f.poly(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),j>2?0xfaf4eb:0xc6b8aa,.83+.021*j)
  }
}

export function porch(f:Face,x:number,s:Staircase,height:Elevation,seed:number){
  const y=height(f.x+f.u*x,f.z+f.v*x)+s.rise
  markDoor(f,'stair',x,y)
  const short=s.edge===1,wine=!short&&s.center>.4,second=!short&&!wine
  const paint=wine?0x995d63:short?0x485157:0x8a5050
  const b=f.batches
  // Door and plinth meet the pavement. Chunky alternating rustication is
  // continued above the lintel around the recessed panel, not a projecting roof.
  f.box(x,y-.058,1.463,2.279,.086,.112,0x271f21)
  f.panel(x,y,1.33,2.127,.093,paint,b.steel,1.615,.91)
  if(second){
    // The reporter obscures the second door. Use the oxidized paint family
    // from the neighbouring visible door and keep the inferred hardware.
    f.patina(x,y+.04,1.295,.46,.096,1)
  }
  if(!second)ironThreshold(f,x,y)
  for(const sign of [-1,1]){
    f.box(x+.702*sign,y-.031,.067,2.243,.147,.092,paint)
    f.panel(x+.702*sign,y-.023,.061,2.223,.151,paint,b.steel,1.92,.77)
    for(let i=0;i<7;i++){
      const u=i%2?.914:.738,h=i===0?.92:.467
      const start=i===0?-.46:.46+(i-1)*.478
      const dx=x+sign*(.734+u*.5)
      const col=i===0?0xa79c90:i===1?0xc89980:i%2?0xd89179:0xe49c82
      const z=.173+hash(seed+i+19*sign)*.005
      const low=y+start,high=low+h
      f.box(dx,low,u,h,z-.019,z,i===0?0x827466:0x9c705e)
      f.panel(dx,low+.017,u-.031,h-.034,z,col,b.paint,1.96,.87)
      // Sloping arrises leave a V joint. A square stack reads as flat stripes
      // in shade and covers the joint when seen obliquely.
      const corners=(r:number,d:number):Vertex[]=>[
        [dx-u/2+r,low+r,d],[dx+u/2-r,low+r,d],
        [dx+u/2-r,high-r,d],[dx-u/2+r,high-r,d]]
      const inner=corners(.017,z+.001),outer=corners(0,z-.019)
      for(let j=0;j<4;j++){
        const k=(j+1)%4
        f.poly(outer[j],outer[k],inner[k],inner[j],col,[.46,.68,.91,.71][j])
      }
      if(i===0)f.patina(dx,low+.38,u-.044,.48,.181,1)
      if(i===1||i===5&&sign===1)f.patina(dx+sign*.16,low+.025,.47,.22,.181,1)
      for(let j=0;j<11;j++){
        const k=seed+sign*250+i*31+j,u0=dx+u*(hash(k)-.5)*.91
        const v=low+.015+hash(k+81)*.036,l=.004+hash(k+52)**2*.036
        f.poly([u0,v,.18],[u0+l*.7,v-.006,.18],[u0+l,v+l*.19,.18],
          [u0-l*.26,v+l*.41,.18],j%3?0xae816c:0xe5be9d)
      }
    }
    if(!second&&sign>0)for(const v of [.16,1.78])f.box(x+.653*sign,y+v,.037,.144,.122,.046,0x332728)
  }
  f.box(x,y+2.125,1.467,.091,.129,.082,paint)
  f.panel(x,y+2.22,1.46,.697,.06,short?0xe8a48c:0xc6856e,b.paint,2.1,.83)
  for(const v of [2.22,2.914])f.box(x,y+v,1.48,.052,.18,.187,0xac715b)
  f.box(x,y+2.967,1.477,.347,.166,.171,0xbc806c)
  f.panel(x,y+2.975,1.47,.331,.172,0xe19b81,b.paint,1.73,.87)
  f.box(x,y+3.313,2.99,.045,.181,.183,0x966953)
  f.panel(x,y+3.323,2.966,.027,.183,0xe6ab90,b.paint)
  f.box(x,y+2.916,1.529,.032,.214,.111,0xd18c70)
  f.box(x,y+2.209,1.482,.032,.211,.123,0xd49279)
  f.panel(x,y+2.12,1.333,.013,.146,0x392724)
  f.patina(x,y+2.23,1.468,.62,.098,0)
  const bulb=x-(short?.167:0),h=y+(short?2.653:2.742)
  globe(f,bulb,h)
  f.batches.plain.porches.push(fixture(f,bulb,h,.222,'globe'))
  if(short){
    f.box(x+.121,y+2.299,.228,.251,.096,.048,0x8b6d59)
    f.panel(x+.121,y+2.309,.205,.227,.101,0xefe6d2)
    for(let j=0;j<6;j++)f.panel(x+.124,y+2.348+j*.026,.14,.006,.104,0x849797)
  }else if(wine){
    f.panel(x-.108,y+2.329,.233,.18,.103,0xdad5c1,b.steel,.22)
    f.panel(x-.108,y+2.413,.157,.048,.105,0x915854)
  }
  if(!short){
    f.box(x-.438,y+1.625,.235,.068,.112,.022,0x442829)
    f.panel(x-.438,y+1.635,.202,.032,.114,0x221c1c)
    f.box(x-.438,y+1.665,.227,.021,.133,.025,0x815245)
    f.panel(x-.438,y+1.682,.223,.005,.135,0xba916e)
  }
  const grip=x-(wine?.067:.377)
  f.box(grip,y+.76,.071,.143,.133,.039,0x312828)
  for(const v of [.81,1.172])f.box(grip,y+v,.026,.039,.218,.133,0x43322b,true)
  f.box(grip,y+.797,.034,.41,.221,.035,0x503932,true)
  f.panel(grip,y+.875,.015,.246,.223,0x866f60,b.steel,.48)
  for(let i=0;i<126;i++){
    const u=x+(hash(i+seed)-.5)*1.297,h=hash(i*51+52)**5*.33
    f.panel(u,y+h,.003+.021*hash(i*9),.003+.007*hash(i*71),.104,i%4?0x745352:0xa6927e)
  }
  if(second){
    entranceTwo(f,x,y)
    f.box(x-.778,y+1.479,.014,.817,.19,.023,0x583d2f)
    for(const v of [1.58,2.089])f.box(x-.778,y+v,.039,.014,.194,.032,0x9e8066)
  }
  if(short)blueNotice(f,x-1.108,y+1.814,seed)
  else yardNotices(f,x-1.108,y+1.814,seed)
  // A narrow run continues down past the short-wing sheet in the cover.
  // Stop at a return into the plinth, not a loose end in front of the wall.
  if(short){
    f.box(x-.778,y+.331,.021,1.98,.194,.023,0x564436,true)
    for(const h of [.337,1.183,2.12])f.box(x-.778,y+h,.061,.026,.204,.066,0x8d725b)
    f.box(x-.778,y+.313,.037,.026,.195,.201,0x554034)
  }
  strip(f,x-.778,y+2.306,x-.778,y+3.401,.184,.018,0x52382c)
  strip(f,x-.778,y+3.401,x-.64,y+3.524,.184,.018,0x52382c)
  f.box(x-.778,y+2.293,.068,.038,.197,.067,0x5e392e)
}
