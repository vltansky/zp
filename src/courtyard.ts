import {serviceOrigin,serviceWidth,serviceDepth,gateSide,binCenters,kiosk} from './blockLayout.ts'
import {Group} from 'three'
import {batches,Face,hash,type Vertex} from './masonry.ts'
import {cars,type Parked} from './vehicle.ts'
import {isReleased} from './looseCars.ts'
import {size,type Cell,type World} from './geography.ts'
import type {Point} from './types.ts'
import {Batch,type Blocker} from './street.ts'

// TV5 04:00 shows broken repair skins and pale debris in the narrow path.
// These are shallow surface meshes. The existing pavement owns its elevation.
function pathWear(f:Face,w:World){
  const point=(u:number,d:number,lift:number):Vertex=>{
    const x=f.x+f.u*u-f.v*d,z=f.z+f.v*u+f.u*d
    return [u,w.height(x,z)+lift,d]
  }
  const rings=12
  for(let i=0;i<57;i++){
    const u=-13.67+hash(i*17+823)*22.01
    const d=.19+hash(i*9+512)**1.6*2.43
    const span=.028+hash(i+633)**2.7*.31
    const depth=span*(.24+.61*hash(i+900))
    const height=.007+span*.012
    const tone=[0x80756a,0x999187,0x90887f,0xa69b8f][i%4]
    const perimeter=(j:number,lift:number,scale:number)=>{
      const a=-j*Math.PI*2/rings,r=.77+hash(i*24+j%rings+261)*.36
      return point(u+Math.cos(a)*r*span*scale,d+Math.sin(a)*r*depth*scale,lift)
    }
    const center=point(u,d,height)
    for(let j=0;j<rings;j++){
      const from=perimeter(j,height,.86),to=perimeter(j+1,height,.86)
      for(const [k,v] of [center,from,to,center].entries()){
        f.vertex(f.batches.paint,v,tone,v[0]*1.9,v[2]*1.9,k===0?.96:.8+hash(i+j*812)*.26)
      }
      f.batches.paint.quad()
      f.poly(perimeter(j,.003,1),perimeter(j+1,.003,1),to,from,0x574f46,.79+hash(i+j)*.18)
    }
  }
}

export function courtyard(w:World,c:Cell,lod:number,blocks:Blocker[]){
  const out=new Group()
  if(c.i< -1||c.i>0||c.j< -2||c.j> -1||lod>1)return out
  const b=batches()
  // Small contact shadows share the ground elevation under each wheel or
  // step. A single horizontal quad would hover on the sloping courtyard.
  const shade=new Batch(w.height)
  const owns=(x:number,z:number)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  // A blocker is queried from the player's tile, which may differ from the
  // tile drawing a gate or parked car. Publish it on both sides of a seam.
  const block=(x:number,z:number,r:number,car?:Parked)=>{
    const d=r+1.01
    if(x+d>c.i*size&&x-d<(c.i+1)*size&&z+d>c.j*size&&z-d<(c.j+1)*size)blocks.push(car?[x,z,r,1,car]:[x,z,r])
  }
  const contact=(x:number,z:number,wid:number,d:number,a:number)=>{
    if(owns(x,z))shade.shadow(x,w.height(x,z)-.013,z,wid,d,a)
  }
  for(const p of w.approaches){
    if(p.buildingId!==138150860)continue
    if(p.steps?.edge===0&&p.steps.center>.4&&owns(p.x,p.z)){
      pathWear(new Face([p.x,p.z],[p.x+p.u,p.z+p.v],b),w)
    }
    for(const k of [-.9,0,.9]){
      contact(p.x-p.v*1.48+k*p.u,p.z+p.u*1.48+k*p.v,2.15,1.27,Math.atan2(-p.v,p.u))
    }
  }
  const gate=(u:number,d=0):Point=>[-5.5+.624*u+.781*d,-109-.781*u+.624*d]
  const f=new Face(gate(0),gate(1),b)
  const y=w.height(...gate(0))
  for(const side of [-1,1]){
    const end=side===1?6.12:14.82
    for(const off of [1.99,2.82,3.69])contact(...gate(off*side),2.16,1.35,.897)
    for(let a=1.97;a<end;a+=.23)block(...gate(a*side),.207)
    for(let d=.25;d<1.32;d+=.23)block(...gate(2.08*side,-d),.205)
    if(!owns(...gate(0)))continue
    // Broken stepped shoulders and exposed pale brick courses at the opening.
    const width=2.02,mid=side*(1.84+width/2),base=w.height(...gate(mid))
    f.box(mid,base-.47,width,1.97,.15,.38,0xa9a294,true)
    f.box(side*2.084,base-.31,.43,1.88,-.184,1.18,0xaea99c,true)
    // Turn the stretcher bond along the reveal, alternating half bricks at the return.
    const edge=gate(1.837*side,.17)
    const cheek=new Face(edge,gate(1.837*side,.17-side),b)
    for(let row=0;row<17;row++){
      const ymax=1.52+hash(90*side+row)*.12
      const length=row<15?1.55:ymax-(row-14)*.345
      for(let u=0;u<length;){
        const w=Math.min(length-u,!u&&row%2?.137:.284)
        const tint=hash(904*side+row*56+Math.floor(u*100))
        cheek.box(side*(u+w*.5),base-.082+row*.102,w-.008,.091,.005+tint*.018,.134,
          [0x998f79,0xb2ac9c,0xa29a86,0xc3bfad][Math.floor(tint*4)],true)
        u+=w
      }
    }
    for(let j=0;j<18;j++){
      const count=j<15?7:6-(j-15)*(side===1?2:1)
      for(let k=0;k<count;k++){
        const rand=hash((side+3)*316+j*13+k),bw=(j%2===1&&k===0)?.144:.282
        const u=1.84+k*.287+bw/2-(k&&j%2?.143:0)
        f.box(u*side,base-.09+.102*j,bw,.092,.169+rand*.022,.427,
          [0xa39a83,0xbab4a1,0xa29e8c,0x756e5c,0xc8b99a][Math.floor(rand*5)],true)
      }
    }
    f.panel(mid,base-.11,width,1.55,.164,0xe4e0d5,b.basement,2.1,.4)
    f.patina(mid,base-.08,width,1.32,.194,1)
    if(side===1)f.tag(mid,base+.34,width*.83,.89,.201,1)
    else f.tag(mid-.19,base+.26,width*.65,.73,.201,2)
    for(let j=0;j<35;j++){
      const u=mid+hash(j*11+side)*width-width/2
      const ht=.063+.3*hash(j+890)
      f.patina(u,base+1.43-ht,.128,ht,.196+j*.00005,0)
    }
    for(let a=3.86;a<end;a+=1.03){
      const x=(a+.52)*side,h=w.height(...gate(x))
      f.box(x,h-.24,1.036,.71,.094,.235,0x9f9b8a,true)
      f.panel(x,h-.17,1.036,.65,.098,0xdedfd6,b.basement,1.77)
      f.box(x,h+.46,1.02,.093,.121,.29,0xb6ad9d,true)
      if(hash(Math.floor(a)+9)>.67)f.box(x,h+.56,.31,.113,.099,.22,0xaba093,true)
    }
  }
  if(owns(...gate(0)))f.box(2.19,y+1.687,.55,.04,.191,.45,0x95836d,true)

  // Both the dark roof in spring imagery and the plan place this building
  // beyond the drive. Collision samples cross the -128 m streaming seam.
  const half=serviceWidth/2
  for(let i=0;i<=12;i++)for(let j=0;j<=11;j++){
    block(...gateSide((half-.31)*(i/6-1),-.27-(serviceDepth-.59)*j/11),.36)
  }
  for(const point of binCenters)block(...gateSide(...point),.697)
  for(const side of [-1,1])for(const u of [-2.3,0,2.3]){
    contact(...gateSide(u,side===1?0:-serviceDepth),3.06,2.13,.897)
    contact(...gateSide(side*half,u-serviceDepth/2),2.26,3.25,.897)
  }
  if(owns(...serviceOrigin)){
    const shed=new Face(serviceOrigin,gateSide(1,0),b)
    const h=w.height(...serviceOrigin),width=serviceWidth,depth=serviceDepth
    shed.box(0,h-.56,width,3.71,0,depth,0x90887b,true)
    const planes=[shed,new Face(gateSide(half,-depth),gateSide(half,0),b),
      new Face(gateSide(-half,0),gateSide(-half,-depth),b),
      new Face(gateSide(half,-depth),gateSide(-half,-depth),b)]
    for(const wall of planes){
      const mid=wall===shed?0:wall.length/2,span=wall===shed?width:wall.length
      wall.panel(mid,h-.48,span,3.62,.018,0xcfc9b6,b.paint,3.4,.58)
      wall.panel(mid,h-.48,span,.904,.038,0x928b7e,b.basement,1.87,.6)
      wall.patina(mid,h+1.98,span,1.17,.042,0)
      wall.patina(mid,h-.17,span,.956,.048,1)
      for(const side of [-1,1]){
        const u=mid+side*(span/2-.906)
        wall.box(u,h+2.17,.853,.485,.066,.06,0x393531)
        for(let j=0;j<8;j++)wall.box(u,h+2.18+j*.059,.803,.032,.126,.067,0x766e64)
      }
    }
    shed.box(0,h+3.077,width+.31,.159,.166,depth+.32,0x635e55,true)
    shed.box(0,h+3.225,width+.44,.09,.23,depth+.46,0x44443f,true)
    for(const side of [-1,1]){
      const x=1.22*side
      shed.box(x,h-.06,1.596,2.348,.096,.11,0x312d28)
      shed.panel(x,h-.024,1.476,2.25,.107,side===1?0x686d69:0x666555,b.steel,2.13,.41)
      for(const v of [.12,1.98])shed.box(x,h+v,1.47,.056,.15,.044,0x413f39)
      for(const u of [-.693,0,.693])shed.box(x+u,h+.025,.039,2.172,.151,.048,0x4a4946)
      shed.box(x-.145,h+.86,.06,.172,.219,.103,0x2e2b29,true)
      shed.patina(x,h+.01,1.47,1.28,.129,1)
    }
    shed.tag(-2.54,h+.51,.85,.65,.063,1)
    for(const [i,[u,d]] of binCenters.entries()){
      const h=w.height(...gateSide(u,d))
      contact(...gateSide(u,d),2.41,2.02,.897)
      shed.box(u,h+.17,1.26,1,d+.49,1.04,i?0x2d3936:0x3f4340,true)
      shed.box(u,h+1.15,1.34,.078,d+.515,1.08,i?0x605d4a:0x262723,true)
      shed.box(u,h+1.21,1.27,.046,d+.471,.989,0x3b4237,true)
      for(const a of [-.51,.51]){
        shed.box(u+a,h+.19,.054,.96,d+.515,.05,0x272d2a,true)
        for(const b of [-.34,.34])shed.box(u+a,h,.1,.21,d+b,.19,0x202221,true)
      }
      shed.box(u,h+.96,.62,.046,d+.56,.1,0x77705c,true)
      shed.panel(u-.13,h+.626,.388,.226,d+.502,0xd4cbb0,b.steel,.52)
      for(let j=0;j<3;j++)shed.panel(u-.153,h+.667+j*.047,.266,.019,d+.503,0x414543)
      for(let j=-2;j<=2;j++)shed.box(u+.172*j,h+.216,.035,.334,d+.511,.025,0x232d2a)
    }

  }
  // A short precast railing on the ochre side of the dirt path. Its
  // length is estimated from the gap, so keep the worn cut-through free.
  const end:Point=[-9.69,-181.71]
  const rail=new Face(end,[end[0]-.7825,end[1]-.6226],b)
  const fence=(u:number):Point=>[rail.x+u*rail.u,rail.z+u*rail.v]
  for(let k=0;k<=14;k++)block(...fence(.29*k),.137)
  if(owns(...end)){
    for(let j=0;j<3;j++){
      const u=j*2.03,h=w.height(...fence(u))
      rail.box(u,h-.16,.296,1.131,.152,.304,0xb09e87,true)
      rail.box(u,h+.954,.368,.081,.186,.372,0xc5b69d,true)
      rail.panel(u,h-.023,.295,.963,.155,0xf5d69e,b.paint,1.04,.59)
      if(j===2)break
      for(const top of [.06,.805]){
        rail.box(u+1.015,h+top,1.962,.106,.111,.206,0xb6aa97,true)
        rail.panel(u+1.015,h+top,1.76,.102,.118,0xe6ce9f,b.stucco,1.06,.47)
      }
      for(let i=0;i<7;i++){
        const x=u+.26+i*.251
        for(const [lift,width,ht] of [[.164,.171,.081],[.244,.117,.134],[.377,.074,.244],[.62,.124,.107],[.723,.163,.085]]){
          rail.box(x,h+lift,width,ht,.074,width*.935,i%3?0xc8b89c:0xab9f86,true)
        }
      }
    }
  }
  contact(...kiosk,4.52,3.52,2.469)
  if(owns(...kiosk)){
    // Graffiti and stains are drawn with the local material atlas. They
    // remain on the shutter and side panels as the kiosk is repositioned.
    const [x,z]=kiosk,ground=w.height(x,z)
    const booth=new Face(kiosk,[x-.7825,z-.6226],b)
    booth.tag(.68,ground+.83,1.09,.63,1.043,1)
    booth.patina(0,ground+.187,2.91,.51,1.06,1)
    const side=new Face([x-.7825*1.5+.6226,z-.6226*1.5-.7825],[x-.7825*1.5-.6226,z-.6226*1.5+.7825],b)
    side.tag(1,ground+.52,1.56,.78,.051,2)
    side.patina(1,ground+1.32,1.96,1.11,.049,0)
    side.patina(1,ground+.04,1.96,.79,.049,1)
  }
  const parked:Parked[]=[]
  // The last sedan uses the earth bay visible at No. 5, DIM.RIA frame 331031909.
  for(const [x,z,a,n] of [[-20.83,-135.6,.92,.14],[-24.63,-132.35,.22,.76],[-45.605,-57.455,.879,.27]]){
    const dx=Math.cos(a),dz=-Math.sin(a)
    const grade=(w.height(x+dx,z+dz)-w.height(x-dx,z-dz))*.5
    const car:Parked=[x,w.height(x,z)+.017,z,a,grade,n]
    // Once pushed loose the sedan is a free body. Its bay keeps the shadow.
    const loose=isReleased(x,z)
    if(!loose)for(const g of [-1.41,0,1.41])block(x+dx*g,z+dz*g,.92,car)
    for(const off of [-1.4,0,1.34]){
      contact(x+dx*off,z+dz*off,3.1,3.5,a)
      if(off!==0)for(const sign of [-1,1])contact(x+dx*off-dz*sign*.85,z+dz*off+dx*sign*.85,1.28,.83,a)
    }
    if(!owns(x,z)||loose)continue
    parked.push(car)
  }
  if(parked.length)out.add(cars(parked))
  out.add(shade.finish(false))
  for(const layer of Object.values(b))layer.add(out,layer!==b.tags)
  return out
}
