import {fixture} from './porchLights.ts'
import {entranceTwo} from './insideCorner.ts'
import type {Elevation} from './types.ts'
import {Face,hash,type Vertex} from './masonry.ts'
import {strip} from './fittings.ts'
import type {Staircase} from './entrances.ts'

// TV5, 00:41 and 03:37. The recessed lamp is a globe on a bent metal arm.
// Its rear hemisphere is hidden by the backing and doesn't need triangles.
function globe(f:Face,x:number,y:number){
  f.box(x+.088,y-.295,.084,.174,.122,.055,0x3b2e29)
  f.box(x+.088,y-.202,.029,.171,.258,.18,0x28272a,true)
  f.box(x,y-.059,.207,.032,.258,.049,0x352e2a,true)
  for(let j=0;j<10;j++){
    const p=(i:number,k:number):Vertex=>{
      const a=Math.PI*(k/10-.5),b=Math.PI*(i/14-.5)
      return [x+.132*Math.cos(a)*Math.sin(b),y+.134*Math.sin(a),.222+.132*Math.cos(a)*Math.cos(b)]
    }
    for(let i=0;i<14;i++)f.poly(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),j>2?0xfaf4eb:0xc6b8aa,.83+.021*j)
  }
}

function leaflets(f:Face,x:number,y:number,key:number){
  const b=f.batches
  // A torn poster, layers of old glue and newsprint. No legible personal data.
  for(let i=0;i<184;i++){
    const u=x+(hash(i+key)-.5)*.72,v=y+(hash(i*3+924)-.5)*1.04
    if((u-x)**2*3+(v-y)**2>.28)continue
    const h=hash(778+i)**3*.065+.004
    f.panel(u,v,h*(.35+hash(2521+i)),h*.68,.189+i*.000016,i%3?0xdac7b2:0xf2e8d6,b.basement,.39)
  }
  f.box(x,y-.207,.541,.419,.194,.027,0x6f6259)
  f.panel(x,y-.195,.521,.393,.198,0xf2f3ee,b.steel,.65)
  for(let k=0;k<6;k++){
    const u=x+((k%3)-1)*.161,v=y+(k<3?-.17:.008)
    f.panel(u,v,.155,.171,.201,k===5?0x82d2ea:0xeae7e5)
    f.panel(u,v+.126,.152,.036,.202,[0x8d7f61,0x476d87,0x952f2b,0x252634][k%4])
    if(k===5||k===1)f.panel(u-.033,v+.024,.065,.093,.203,0x947854,b.steel,.11)
    for(let j=0;j<6;j++)f.panel(u+.012,v+.012+j*.017,.06+hash(j+k*113)*.059,.007,.204,0x63636a)
  }
  for(let j=0;j<33;j++){
    const u=x+hash(j+771)*.46-.23,v=y-.183+hash(j+288)**3*.361
    f.panel(u,v,hash(j*7)*.052+.006,.011+hash(j)*.043,.205+j*.0001,j%2?0xf3eddd:0xc3ab96)
  }
}

export function porch(f:Face,x:number,s:Staircase,height:Elevation,seed:number){
  const y=height(f.x+f.u*x,f.z+f.v*x)+s.rise
  const wine=s.edge===0&&s.center>.4,paint=wine?0x995d63:s.edge===1?0x5b545a:0x785059
  const b=f.batches
  // Door and plinth meet the pavement. Chunky alternating rustication is
  // continued above the lintel around the recessed panel, not a projecting roof.
  f.box(x,y-.058,1.463,2.279,.086,.112,0x271f21)
  f.panel(x,y,1.33,2.127,.093,paint,b.steel,1.615,.91)
  if(!wine&&s.edge===0){
    // The reporter obscures the second door. Use the oxidized paint family
    // from the neighbouring visible door and keep the inferred hardware.
    f.patina(x,y+.04,1.295,.68,.096,1)
  }
  for(const sign of [-1,1]){
    f.box(x+.702*sign,y-.031,.067,2.243,.147,.092,paint)
    f.panel(x+.702*sign,y-.023,.061,2.223,.151,paint,b.steel,1.92,.77)
    for(let i=0;i<7;i++){
      const u=i%2?.914:.738,h=i===0?.92:.467
      const start=i===0?-.46:.46+(i-1)*.478
      const dx=x+sign*(.734+u*.5)
      const col=i===0?0xa79c90:i===1?0xc89980:i%2?0xd89179:0xe49c82
      f.box(dx,y+start,u,h,.169,.182,i===0?0x85786f:0x9b6e5d)
      f.panel(dx,y+start+.007,u-.003,h-.009,.174,col,b.paint,1.96,.83)
      f.patina(dx,y+start,u,i===0?.57:Math.min(.28,h),.179,i%2)
    }
    for(const v of [.16,1.78])f.box(x+.653*sign,y+v,.037,.144,.122,.046,0x332728)
  }
  f.box(x,y+2.125,1.467,.091,.129,.082,paint)
  f.panel(x,y+2.22,1.46,.697,.06,0xb37863,b.paint,2.1,.72)
  for(const v of [2.22,2.914])f.box(x,y+v,1.48,.052,.18,.187,0xac715b)
  f.box(x,y+2.967,1.477,.347,.166,.171,0xbc806c)
  f.panel(x,y+2.966,1.47,.344,.172,0xe19b81,b.paint,1.73,.87)
  f.patina(x,y+2.23,1.468,.62,.098,0)
  globe(f,x,y+2.742)
  f.batches.plain.porches.push(fixture(f,x,y+2.742,.222,'globe'))
  f.panel(x-.108,y+2.329,.233,.18,.103,0xdad5c1,b.steel,.22)
  f.panel(x-.108,y+2.413,.157,.048,.105,0x915854)
  f.panel(x-.438,y+1.645,.205,.023,.104,0x352426)
  const grip=x-(wine?.067:.377)
  f.box(grip,y+.76,.071,.143,.133,.039,0x312828)
  for(const v of [.81,1.172])f.box(grip,y+v,.026,.039,.218,.133,0x43322b,true)
  f.box(grip,y+.797,.034,.41,.221,.035,0x503932,true)
  f.panel(grip,y+.875,.015,.246,.223,0x866f60,b.steel,.48)
  for(let i=0;i<126;i++){
    const u=x+(hash(i+seed)-.5)*1.297,h=hash(i*51+52)**5*.33
    f.panel(u,y+h,.003+.021*hash(i*9),.003+.007*hash(i*71),.104,i%4?0x745352:0xa6927e)
  }
  if(!wine&&s.edge===0)entranceTwo(f,x,y)
  leaflets(f,x-1.108,y+1.814,seed)
  strip(f,x-.778,y+2.306,x-.778,y+3.401,.184,.018,0x52382c)
  strip(f,x-.778,y+3.401,x-.64,y+3.524,.184,.018,0x52382c)
  f.box(x-.778,y+2.293,.068,.038,.197,.067,0x5e392e)
}
