import * as T from 'three'
import {cells,plumageFinish,type Cell} from './plumage.ts'

// A white stork in metres, x forward, y up, z to the right, feet at zero.
// Field-guide size: 1.1 m from bill to tail, two metres across the wings.
// Every flight feather has a bone of its own, so one skinned mesh spreads,
// beats, closes for a dive and folds along the flanks without a second model.
// Proportions and the order of the feather rows follow photographs of wild
// storks, listed in docs/stork.md.
export type StorkPose={open:number;beat:number;effort:number;tuck:number;gear:number;step:number;pace:number;clatter:number;turn:number;soar:number;seconds:number}
type P=T.Vector3
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const coat=Object.fromEntries(Object.entries({
  white:0xf1ede4,cream:0xe6dccb,shade:0xcfc6b8,black:0x17161a,soot:0x221f21,
  bill:0x8c2119,tip:0xb8492a,gape:0x35100f,leg:0xa23f2b,joint:0x7d2c20,claw:0x2a1c1a,skin:0x0f0d10,eye:0x130b09
}).map(([k,n])=>[k,new T.Color(n)])) as Record<'white'|'cream'|'shade'|'black'|'soot'|'bill'|'tip'|'gape'|'leg'|'joint'|'claw'|'skin'|'eye',T.Color>

const primaries=11,secondaries=13,coverts=9
const neckBones=7,neckStep=.052,neckLength=neckBones*neckStep
const arm={humerus:.2,forearm:.25,hand:.15}
const leg={tibia:.2,tarsus:.235}

// Sequential bone names keep the pose code readable.
const order=['body','tail','head','jaw',...Array.from({length:neckBones},(_,i)=>'neck'+i)]
for(const s of ['L','R']){
  order.push('humerus'+s,'forearm'+s,'hand'+s,'tibia'+s,'tarsus'+s,'foot'+s)
  for(let i=0;i<primaries;i++)order.push('primary'+s+i)
  for(let i=0;i<secondaries;i++)order.push('secondary'+s+i)
  for(let i=0;i<coverts;i++)order.push('covert'+s+i)
}
const slot=new Map(order.map((name,i)=>[name,i]))

// Roughness, relief, light let through, silver bloom above.
type Look=readonly [number,number,number,number]
const looks={
  down:[.92,.55,.5,0],feather:[.86,.6,.6,0],quill:[.58,.75,.08,1],vane:[.7,.7,.6,0],
  horn:[.34,.3,0,0],shin:[.6,.32,0,0],skin:[.6,.35,0,0],eye:[.04,0,0,0]
} as const satisfies Record<string,Look>
type Tone=T.Color|((t:number,u:number,out:T.Color)=>void)
type Bone=string|((t:number,at:P)=>void)

// Everything on the bird is a sheet: a small grid of points given by a
// function of t (root to tip) and u (-1 to 1 across).
type Sheet={at:(t:number,u:number,out:P)=>void;along:number;across:number;cell:Cell;tone:Tone;look:Look;bone:Bone
  // Bones of feathers stretch a unit blade. Normals are meant for this size.
  size?:readonly [number,number,number];from?:T.Matrix4;round?:boolean
  // The outer side faces the light and the shadow bias: turn the sheet over.
  turn?:boolean}
class Hide {
  position:number[]=[];normal:number[]=[];uv:number[]=[];color:number[]=[];plume:number[]=[];index:number[]=[];skin:number[]=[];weight:number[]=[]
  private at=v();private a=v();private b=v();private c=v();private n=v();private tone=new T.Color()
  add(s:Sheet){
    const start=this.position.length/3,{at,a,b,c,n,tone}=this,[sx,sy,sz]=s.size??[1,1,1],e=.004,[x0,y0,w,h]=s.cell,inset=.004
    const point=(t:number,u:number,out:P)=>{s.at(t,u,out);if(s.from)out.applyMatrix4(s.from)}
    for(let i=0;i<=s.along;i++)for(let k=0;k<=s.across;k++){
      const t=i/s.along,u=k/s.across*2-1
      point(t,u,at)
      const dt=t<1?e:-e,du=s.round||u<1?e:-e
      point(t+dt,u,a);point(t,u+du,b)
      a.sub(at);b.sub(at)
      if(dt*du<0)b.negate()
      a.multiply(c.set(sx,sy,sz));b.multiply(c)
      n.crossVectors(b,a)
      if(s.turn)n.negate()
      if(n.lengthSq()<1e-18)n.set(t<.5?-1:1,0,0)
      n.normalize().divide(c.set(sx,sy,sz)).normalize()
      this.position.push(at.x,at.y,at.z);this.normal.push(n.x,n.y,n.z)
      this.uv.push(x0+w*(inset+t*(1-2*inset)),y0+h*(inset*2+(u+1)/2*(1-4*inset)))
      if(typeof s.tone==='function')s.tone(t,u,tone);else tone.copy(s.tone)
      this.color.push(tone.r,tone.g,tone.b);this.plume.push(...s.look)
      if(typeof s.bone==='string'){this.skin.push(slot.get(s.bone)!,0,0,0);this.weight.push(1,0,0,0)}
      else{s.bone(t,at);this.skin.push(at.x,at.y,0,0);this.weight.push(1-at.z,at.z,0,0)}
    }
    const row=s.across+1
    for(let i=0;i<s.along;i++)for(let k=0;k<s.across;k++){
      const p=start+i*row+k,q=p+1,r=p+row
      if(s.turn)this.index.push(p,r,q,q,r,r+1);else this.index.push(p,q,r,q,r+1,r)
    }
  }
  build(){
    const g=new T.BufferGeometry(),f=(list:number[],n:number)=>new T.Float32BufferAttribute(list,n)
    g.setAttribute('position',f(this.position,3)).setAttribute('normal',f(this.normal,3)).setAttribute('uv',f(this.uv,2))
      .setAttribute('color',f(this.color,3)).setAttribute('plume',f(this.plume,4))
      .setAttribute('skinIndex',new T.Uint16BufferAttribute(this.skin,4)).setAttribute('skinWeight',f(this.weight,4)).setIndex(this.index)
    return g
  }
}
// A repeatable random number: the bird must look the same every time.
const chance=(i:number)=>{const s=Math.sin(i*91.7+3.1)*43758.5453;return s-Math.floor(s)}

// A round body along x through [x, y, half height, half width] rings, smooth
// between them. `a` runs round it from the back (0) to the belly (pi).
type Ring=readonly [x:number,y:number,h:number,w:number]
type Skin=(x:number,a:number,lift:number,out:P)=>P
function hull(rings:readonly Ring[]):Skin{
  const read=(x:number,k:1|2|3)=>{
    let i=0
    while(i<rings.length-2&&x>rings[i+1][0])i++
    const [p,q,r,s]=[rings[Math.max(0,i-1)],rings[i],rings[i+1],rings[Math.min(rings.length-1,i+2)]]
    const span=r[0]-q[0],t=clamp((x-q[0])/span)
    const m0=(r[k]-p[k])/(r[0]-p[0])*span,m1=(s[k]-q[k])/(s[0]-q[0])*span
    return (2*t**3-3*t*t+1)*q[k]+(t**3-2*t*t+t)*m0+(3*t*t-2*t**3)*r[k]+(t**3-t*t)*m1
  }
  return (x,a,lift,out)=>out.set(x,read(x,1)+Math.cos(a)*(Math.max(.0004,read(x,2))+lift),Math.sin(a)*(Math.max(.0004,read(x,3))+lift))
}
const trunk=hull([[-.285,.036,.004,.006],[-.25,.03,.026,.036],[-.19,.014,.06,.066],[-.11,0,.09,.09],[-.02,-.012,.108,.105],[.07,-.014,.11,.108],[.145,-.004,.098,.096],[.205,.012,.077,.075],[.25,.022,.056,.055],[.29,.03,.02,.02]])
const throat=hull([[-.03,0,.056,.055],[.04,-.006,.054,.05],[.12,-.007,.042,.038],[.2,-.004,.034,.03],[.29,0,.031,.027],[neckLength+.02,0,.031,.027]])
const skull=hull([[-.046,-.004,.004,.004],[-.04,-.002,.02,.018],[-.02,.002,.033,.028],[.004,.004,.038,.0315],[.026,.0035,.036,.03],[.044,.0005,.029,.024],[.058,-.002,.0225,.0172],[.066,-.0025,.0175,.012],[.0705,-.0025,.004,.003]])
const thigh=hull([[-.04,0,.02,.02],[-.02,0,.038,.035],[.03,0,.042,.037],[.08,0,.027,.024],[.115,0,.0115,.011]])
// Its feathers point down the leg, away from the body.
const trousers:Skin=(x,a,lift,out)=>thigh(-x,a,lift,out)
// The bend is shared by two neighbouring bones.
const nape=(_t:number,at:P)=>{
  const s=at.x/neckStep-.5,a=Math.max(0,Math.min(neckBones-1,Math.floor(s))),b=Math.min(neckBones-1,a+1)
  at.set(slot.get('neck'+a)!,slot.get('neck'+b)!,clamp(s-a))
}
const paler=(base:T.Color,k:number)=>(t:number,_u:number,out:T.Color)=>out.copy(base).multiplyScalar(mix(k,1.02,smooth(0,.6,t)))

export function storkGeometry(fine:boolean){
  const hide=new Hide(),p=v()
  const round=(skin:Skin,from:number,to:number,along:number,across:number,cell:Cell,tone:Tone,look:Look,bone:Bone)=>
    hide.add({at:(t,u,out)=>skin(mix(from,to,t),(u+1)*Math.PI,0,out),along,across,cell,tone,look,bone,round:true})
  // Rows of small feathers lie on the skin like tiles, each row over the one
  // behind it. The rim lifts a little and catches the light.
  const clothe=(skin:Skin,bone:Bone,from:number,to:number,rows:number,round:(x:number)=>number,length:(x:number,a:number)=>number,wide:number,lift:number,tone:(x:number,a:number)=>T.Color,cell:Cell=cells.contour)=>{
    if(!fine)return
    for(let r=0;r<rows;r++){
      const x=mix(from,to,r/(rows-1)),n=Math.round(round(x))
      for(let i=0;i<n;i++){
        const seed=r*97+i*13+Math.round(from*900),a=(i+(r%2)/2+(chance(seed)-.5)*.35)/n*2*Math.PI,root=x+(chance(seed+1)-.5)*(from-to)/rows*.7
        const long=length(x,a)*(.88+.24*chance(seed+2)),half=wide*Math.PI/n,skew=(chance(seed+3)-.5)*.25,up=lift*(.7+.6*chance(seed+4))
        const color=tone(x,a).clone().multiplyScalar(.96+.07*chance(seed+5))
        hide.add({at:(t,u,out)=>skin(root-long*t,a+u*half+skew*t*half*2,.0008+up*t*t-.0025*u*u*t,out),along:3,across:2,cell,tone:paler(color,cell===cells.plume?.9:.84),look:looks.feather,bone,turn:skin!==trousers})
      }
    }
  }
  const under=(a:number)=>smooth(.1,-.9,Math.cos(a))
  const dress=(_x:number,a:number)=>new T.Color().copy(coat.white).lerp(coat.cream,under(a)*.7)

  round(trunk,-.285,.29,fine?16:9,fine?20:10,cells.down,(t,u,out)=>out.copy(coat.white).lerp(coat.shade,.5*under((u+1)*Math.PI)),looks.down,'body')
  clothe(trunk,'body',.255,-.215,15,x=>mix(20,13,smooth(.05,-.22,x))-(x>.2?5:0),(x,a)=>mix(.07,.1,smooth(.1,-.2,x))+.02*under(a),1.7,.007,dress)
  round(throat,-.03,neckLength+.02,fine?22:8,fine?16:8,cells.down,coat.white,looks.down,nape)
  clothe(throat,nape,neckLength-.002,.03,19,x=>mix(17,13,x/neckLength),x=>mix(.09,.05,x/neckLength),2.5,.0028,dress,cells.plume)
  // Long pointed plumes hang from the lower throat over the breast.
  if(fine)for(let i=0;i<54;i++){
    const row=Math.floor(i/9),a=Math.PI+((i%9)-4+(row%2)/2+(chance(i)-.5)*.5)*.21,x=.045+row*.021+chance(i+60)*.012,long=.105+.05*chance(i+90)-row*.007
    hide.add({at:(t,u,out)=>{const s=x-long*t;throat(Math.max(-.03,s),a+u*(.14+.03*t)*(1+row*.09),.002+(.015*Math.sin(t*2.4)+row*.0006)*(1-(((i%9)-4)/5)**2),out);out.x=s},
      along:4,across:2,cell:cells.plume,tone:paler(row%2?coat.white:coat.cream,.74),look:looks.feather,bone:nape,turn:true})
  }

  // Head: a round skull, a steep forehead, bare black skin from the eye to
  // the bill, the feathers ending in a point at the gape.
  round(skull,-.046,.0705,fine?24:7,fine?28:10,cells.down,(t,u,out)=>out.copy(coat.white).lerp(coat.shade,.35*under((u+1)*Math.PI)*(1-t)),looks.down,'head')
  clothe(skull,'head',.05,-.03,8,x=>mix(11,14,smooth(.05,0,x)),x=>mix(.02,.036,smooth(.05,-.03,x)),1.9,.0022,()=>coat.white,cells.plume)
  for(const s of [-1,1]){
    // The bare patch: an almond that slants down towards the bill.
    hide.add({at:(t,u,out)=>{
      const x=mix(.017,.063,t),mid=mix(1.2,1.62,smooth(.1,1,t)),half=.21*Math.sin(Math.PI*t**.62)**.9+.02
      skull(x,s*(mid+u*half),.0028+.0012*(1-u*u),out)
    },along:fine?12:5,across:4,cell:cells.down,tone:coat.skin,look:looks.skin,bone:'head',turn:s<0})
    const eye=skull(.034,s*1.33,.0012,v())
    hide.add({at:(t,u,out)=>{const b=t*Math.PI/2,a=u*Math.PI;out.set(Math.cos(a)*Math.sin(b)*.0066,Math.sin(a)*Math.sin(b)*.0061,s*Math.cos(b)*.0048).add(eye)},
      along:fine?5:2,across:fine?14:6,cell:cells.horn,tone:(t,_u,out)=>out.copy(coat.eye).multiplyScalar(t<.55?.4:t<.9?2.6:.6),look:looks.eye,bone:'head',round:true,turn:s>0})
  }
  // The bill: two halves that meet flat, a ridge on top, crimson at the root
  // and orange towards the tip.
  const bill=(t:number,u:number,out:T.Color)=>{
    out.copy(coat.bill).lerp(coat.tip,smooth(.25,1,t)).multiplyScalar(mix(.82,1.06,smooth(0,.3,t)))
    out.lerp(coat.gape,.75*smooth(.8,1,Math.abs(u)))
  }
  const half=(root:number,length:number,deep:number,wide:number,s:number,bone:string,y:number)=>hide.add({at:(t,u,out)=>{
    // u goes from one edge of the bill over the ridge to the other.
    const a=u*Math.PI/2,taper=(1-t)**.92*.965+.035-(t>.96?(t-.96)*.6:0),c=Math.cos(a)
    out.set(root+length*t,y+s*deep*taper*(.72*c+.28*c**4)-.0055*t*t,Math.sin(a)*wide*taper)
  },along:fine?18:7,across:fine?14:6,cell:cells.horn,tone:bill,look:looks.horn,bone,turn:s<0})
  half(.05,.187,.0205,.0135,1,'head',.0005);half(-.02,.186,.0165,.0125,-1,'jaw',.0094)
  if(fine)for(const s of [-1,1])hide.add({at:(t,u,out)=>out.set(.079+.021*t,.0098-.0035*t+u*.0011*Math.sin(Math.PI*t),s*(.0109-.0021*t)),along:4,across:2,cell:cells.horn,tone:coat.gape,look:looks.skin,bone:'head'})

  // Tail: twelve broad white feathers in one fan, covered above and below.
  const matrix=(origin:P,along:P,up:P)=>{const x=along.clone().normalize(),z=x.clone().cross(up).normalize();return new T.Matrix4().makeBasis(x,z.clone().cross(x),z).setPosition(origin)}
  const blade=(o:{from:T.Matrix4;length:number;width:number;bone:string;tone:Tone;look?:Look;cell?:Cell;bend?:number;along?:number;blunt?:number})=>hide.add({at:(t,u,out)=>{
    const end=Math.sqrt(1-(Math.max(0,t-(o.blunt??.7))/(1.02-(o.blunt??.7)))**2)
    out.set(o.length*t,.05*o.width*(1-u*u)-(o.bend??.02)*t*t,u*o.width/2*mix(.6,1,Math.min(1,t*4))*(o.cell===cells.contour?1:Math.max(.12,end)))
  },along:o.along??(fine?4:2),across:2,cell:o.cell??cells.contour,tone:o.tone,look:o.look??looks.feather,bone:o.bone,from:o.from})
  for(let i=0;i<12;i++){
    const k=i-5.5
    blade({from:matrix(v(0,.007-.0011*Math.abs(k),k*.0045),v(-1,0,k*.082),v(0,1,k*.02)),length:.215-.0022*k*k*.6,width:.05,bone:'tail',tone:paler(coat.white,.82),look:looks.vane,cell:cells.flight,along:fine?7:3,blunt:.84})
  }
  if(fine)for(let i=0;i<14;i++){
    const k=i%7-3,top=i<7
    blade({from:matrix(v(.03,top?.013:-.009,k*.009),v(-1,top?-.04:.03,k*.1),v(0,top?1:-1,0)),length:top?.125:.15,width:.05,bone:'tail',tone:paler(coat.white,.85)})
  }

  for(const side of ['L','R']){
    const s=side==='L'?-1:1
    round(hull([[-.05,0,.02,.03],[-.02,0,.036,.044],[.05,0,.037,.052],[.13,0,.028,.044],[arm.humerus+.015,0,.021,.032]]),-.05,arm.humerus+.015,fine?7:4,10,cells.down,coat.white,looks.down,'humerus'+side)
    round(hull([[-.015,0,.02,.03],[.08,0,.021,.034],[.18,0,.016,.027],[arm.forearm+.01,0,.013,.021]]),-.015,arm.forearm+.01,fine?7:4,10,cells.down,coat.white,looks.down,'forearm'+side)
    round(hull([[-.012,0,.012,.02],[.05,0,.0115,.021],[.11,0,.008,.015],[arm.hand+.03,0,.002,.004]]),-.012,arm.hand+.03,fine?6:3,8,cells.down,(t,_u,out)=>out.copy(coat.white).lerp(coat.black,smooth(.45,.6,t)),looks.down,'hand'+side)
    // One flight feather, a unit long and a unit wide. The shaft lies nearer
    // to the leading edge, the outer feathers narrow to a finger and curve.
    const quill=(bone:string,finger:number,off:number,size:readonly [number,number,number])=>{
      const lead=mix(.42,.3,off)
      hide.add({at:(t,u,out)=>{
        const notch=1-finger*.56*smooth(.36,.6,t),tip=Math.sqrt(1-(Math.max(0,t-.86)/.143)**2)
        const wide=mix(.5,1,Math.min(1,t*5))*notch*Math.max(.06,tip)
        const across=u<0?u*lead:u*(1-lead)
        // Each feather slips under the next one towards the body.
        out.set(t,finger*.075*t**2.2-.012*(1-finger)*t*t+.006*(1-u*u)*wide-.004*u*wide,s*(across*wide+finger*.34*t**2.4))
      },along:fine?12:5,across:fine?4:2,cell:cells.flight,size,bone,turn:s<0,
      tone:(t,u,out)=>out.copy(coat.black).lerp(coat.soot,.5+.5*Math.sign(-u)).multiplyScalar(1-.25*smooth(.55,1,t)),
      look:[looks.quill[0],looks.quill[1],looks.quill[2],mix(1,.2,finger)]})
    }
    // Shorter feathers over and under each quill.
    const cover=(bone:string,size:readonly [number,number,number],length:number,y:number,color:T.Color,width=1.25,x=0,z=0)=>{
      const dark=color===coat.black
      hide.add({at:(t,u,out)=>out.set(x+length*t,y+Math.sign(y)*(.0035*(1-u*u)-.004*t*t),s*z+u*width/2),along:fine?3:2,across:2,cell:cells.contour,size,bone,turn:y<0,
        tone:dark?paler(coat.black,.7):paler(color,.8),look:dark?[.55,.6,.08,.15]:looks.feather})
    }
    for(let i=0;i<primaries;i++){
      const finger=smooth(3.2,6.5,i),size=[.38,1,.07] as const,bone='primary'+side+i
      quill(bone,finger,.4+.6*finger,size)
      cover(bone,size,.4-.012*i,.0065,coat.black,1.2);cover(bone,size,.32-.01*i,-.0065,i<6?coat.white:coat.black,1.3)
    }
    for(let i=0;i<secondaries;i++){
      const size=[.3,1,.09] as const,bone='secondary'+side+i
      quill(bone,0,0,size)
      cover(bone,size,.56,.008,coat.black,.85,0,-.24);if(fine)cover(bone,size,.6,.0085,coat.black,.8,0,.24)
      cover(bone,size,.5,-.008,coat.white,.85,0,-.24);if(fine)cover(bone,size,.53,-.0085,coat.white,.8,0,.24)
    }
    // White rows close the wing over the arm, above and below.
    for(let i=0;i<coverts;i++){
      const size=[.205,1,.1] as const,bone='covert'+side+i,rows=fine?[[.02,.62,.0135],[-.06,.5,.0175],[-.14,.42,.0205]]:[[0,.62,.015]]
      for(const [r,[x,length,y]] of rows.entries())for(let k=0;k<(fine?3:1);k++){
        const z=fine?(k-1+(r%2)*.5)*.34:0,w=fine?.78:1.3,j=(chance(i*31+r*7+k)-.4)*.16,outer=r?1:mix(.62,1,smooth(-.5,2.2,i+(k-1)/3))
        cover(bone,size,(length+j)*outer,y+k*.0004,coat.white,w,x,z);cover(bone,size,(length*.95+j)*outer,-y-k*.0004,r?coat.white:coat.cream,w,x,z)
      }
    }
    if(fine){
      // The wrist: small coverts and the three black feathers of the thumb.
      for(let i=0;i<14;i++){
        const x=.004+i*.0105
        for(const up of [1,-1])blade({from:matrix(v(x,up*.0125,-s*.013),v(.45+.03*i,-up*.05,s),v(0,up,0)),length:.062-.0012*i,width:.036,bone:'hand'+side,tone:paler(i<(up>0?6:9)?coat.white:coat.black,.82),look:i<(up>0?6:9)?looks.feather:[.55,.6,.08,.5],bend:.005,along:3})
      }
      for(let i=0;i<3;i++)blade({from:matrix(v(.0+.008*i,.013-.002*i,-s*(.013+.003*i)),v(1,.02,s*(.34-.12*i)),v(0,1,0)),length:.12-.018*i,width:.026,bone:'hand'+side,tone:coat.black,look:[.5,.7,.05,.6],cell:cells.flight,bend:-.004})
      // Shoulder feathers lie back over the root of the wing.
      for(let i=0;i<24;i++){
        const row=Math.floor(i/6),k=i%6,x=.13-row*.055-k*.006,a=s*(.22+k*.135),root=trunk(x,a,.016+.003*row,v()),out=trunk(x,a,1,p).clone().sub(trunk(x,a,0,v())).normalize()
        blade({from:matrix(root,v(-1,-.0-.012*k,s*(.02+.035*k)),out),length:.12+.018*row,width:.058,bone:'body',tone:paler(coat.white,.84),bend:.012})
      }
    }
    // Feathered thigh, then bare red shins, joints and toes.
    round(thigh,-.04,.115,fine?8:4,fine?12:7,cells.down,coat.white,looks.down,'tibia'+side)
    clothe(trousers,'tibia'+side,.02,-.085,6,()=>10,()=>.052,1.9,.006,dress,cells.plume)
    const shin=(from:number,to:number,rings:readonly Ring[],bone:string,joint:(x:number)=>number)=>round(hull(rings),from,to,fine?14:5,fine?12:6,cells.scales,(t,_u,out)=>out.copy(coat.leg).lerp(coat.joint,joint(mix(from,to,t))),looks.shin,bone)
    shin(.085,leg.tibia+.004,[[.08,0,.0078,.007],[.13,0,.0066,.006],[.17,0,.0072,.0066],[.19,0,.0098,.0088],[leg.tibia+.004,0,.0105,.0092]],'tibia'+side,x=>smooth(.16,.19,x))
    shin(-.013,leg.tarsus+.004,[[-.0135,0,.002,.002],[-.009,.0008,.0088,.0078],[.002,.001,.0118,.0098],[.02,.0005,.0086,.0072],[.05,0,.0062,.0052],[.12,0,.0056,.0047],[.2,0,.006,.0052],[.226,0,.0084,.0082],[leg.tarsus+.004,0,.0076,.0086]],'tarsus'+side,x=>1-smooth(.01,.04,x)+smooth(.2,.23,x)*.6)
    for(const [turn,length] of [[-.44,.07],[.02,.082],[.44,.068],[Math.PI,.026]]){
      // Pads swell between the joints, a blunt claw ends the toe.
      const from=new T.Matrix4().makeRotationY(turn),joints=length>.05?3:1
      hide.add({at:(t,u,out)=>{
        const a=(u+1)*Math.PI,claw=smooth(.86,.9,t),pad=1+.16*Math.cos(t*joints*2*Math.PI)
        const r=mix(.0062,.0039,t)*pad*mix(1,.62*(1-t)/.12,claw)+.0003
        out.set(length*1.08*t,.0052-.0012*t+.004*Math.sin(Math.PI*t)-claw*(t-.88)*.02+Math.cos(a)*r*.9,Math.sin(a)*r)
      },along:fine?14:4,across:fine?8:5,cell:cells.scales,tone:(t,_u,out)=>out.copy(coat.leg).lerp(coat.joint,.5*(.5+.5*Math.cos(t*joints*2*Math.PI))).lerp(coat.claw,smooth(.87,.91,t)),look:looks.shin,bone:'foot'+side,from,round:true})
    }
    // Short webs join the front toes at the root.
    if(fine)for(const z of [-1,1])hide.add({at:(t,u,out)=>out.set(.004+.03*t*(1-.25*(1-Math.abs(u))),.0045,z*mix(.001,.0135,(u+1)/2)*t),along:3,across:3,cell:cells.scales,tone:coat.joint,look:looks.shin,bone:'foot'+side})
  }
  return hide.build()
}

// Folded, the feathers lie on the flank like a shell: coverts over the
// shoulder, then the black feathers down to the tail. Right side, body space.
type Rest={at:P;along:P;up:P}
const rested=(x:number,a:number,lift:number,to:P):Rest=>{
  const at=trunk(x,a,lift,v()),up=trunk(x,a,1,v()).sub(trunk(x,a,0,v()))
  return {at,along:to.sub(at).normalize(),up:up.normalize()}
}
const atRest={
  covert:Array.from({length:coverts},(_,i)=>{const t=i/(coverts-1),a=mix(2.15,.42,t);return rested(mix(.165,.18,t),a,-.014,trunk(.03,a,.013,v()))}),
  secondary:Array.from({length:secondaries},(_,i)=>{const t=i/(secondaries-1),a=mix(1.95,.4,t);return rested(mix(.06,.01,t),a,mix(.013,-.003,t),v(-.3,.022+Math.cos(a)*mix(.075,.05,t),.012+Math.sin(a)*mix(.07,.05,t)))}),
  primary:Array.from({length:primaries},(_,i)=>{const t=i/(primaries-1),a=mix(1.5,1.75,t);return rested(mix(-.01,.03,t),a,-.002,v(-.3,.018-.01*t,.05-.012*t))})
}
// The skeleton is a list of matrices written by hand each frame. Bones carry
// their place in the model directly, which skips three's scene graph.
export function storkRig(){
  const bones=order.map(()=>{const b=new T.Bone();b.matrixAutoUpdate=b.matrixWorldAutoUpdate=false;return b})
  const inverses=order.map(name=>name.startsWith('neck')?new T.Matrix4().makeTranslation(-Number(name.slice(4))*neckStep,0,0):new T.Matrix4())
  const at=(name:string)=>bones[slot.get(name)!].matrixWorld
  const X=v(),Y=v(),Z=v(),frame=new T.Matrix4(),scale=v()
  // Place a bone: x runs along `along`, y as close to `up` as it goes.
  const lay=(name:string,from:P,along:P,up:P,length=1,width=1,thick=1)=>{
    X.copy(along).normalize();Z.crossVectors(X,up).normalize();Y.crossVectors(Z,X)
    at(name).makeBasis(X,Y,Z).setPosition(from).scale(scale.set(length,thick,width))
  }
  const body=new T.Matrix4(),turn=new T.Euler(0,0,0,'YZX')
  const local=(x:number,y:number,z:number)=>v(x,y,z).applyMatrix4(body)
  const dir=(x:number,y:number,z:number)=>v(x,y,z).transformDirection(body)
  function pose(p:StorkPose){
    const shut=1-p.open,flight=p.open,stand=p.gear*shut
    const stride=Math.min(1,Math.abs(p.pace)/.6)*shut
    // Body: level in the air, nose up over the legs on the ground.
    const throb=Math.sin(p.beat),power=p.effort*flight
    turn.set(0,0,mix(.03,.5,shut))
    body.makeRotationFromEuler(turn).setPosition(0,mix(.5,.497-.02*stride,shut)-.035*throb*power+.008*Math.abs(Math.sin(p.step))*stride,0)
    at('body').copy(body)
    const fan=Math.max(p.gear*flight,Math.abs(p.turn)*.4,p.soar*.75)
    lay('tail',local(-.21,.025,0),dir(1,-.05-.35*p.gear*flight+.1*shut,p.turn*.12*flight),dir(0,1,0),1,.5+.7*fan*flight+.12*flight)

    // Neck: stretched out in the air, an S on the ground, thrown back over
    // the shoulders for the bill clatter.
    const call=p.clatter>0?Math.min(1,p.clatter*4,(1.9-p.clatter)*3.2)*shut:0
    const nod=Math.sin(p.step*2)*.1*stride,look=Math.sin(p.seconds*.7)*.12*shut
    let joint=local(.215,.02,0)
    const s=[.55,1.25,1.85,2.05,1.75,1.25,.75],back=[.9,1.6,2.1,2.35,2.55,2.75,2.95]
    for(let i=0;i<neckBones;i++){
      // The head stays level while the body heaves under the wing beat.
      const straight=-.1+.03*i+.095*throb*power,a=mix(mix(straight,s[i]+(i>3?-nod:nod),shut),back[i],call),side=look*i/neckBones
      const along=v(Math.cos(a)*Math.cos(side),Math.sin(a),Math.sin(side)*Math.cos(a))
      lay('neck'+i,joint,along,v(-Math.sin(a),Math.cos(a),0))
      joint=joint.clone().addScaledVector(along,neckStep)
    }
    const tip=mix(mix(-.02,-.16,shut),2.75,call),face=look*1.6
    const ahead=v(Math.cos(tip)*Math.cos(face),Math.sin(tip),Math.sin(face)*Math.cos(tip)),crown=v(-Math.sin(tip),Math.cos(tip),0)
    lay('head',joint.clone().addScaledVector(ahead,.012),ahead,crown)
    const gape=call*(.09+.09*Math.sin(p.seconds*62)),drop=joint.clone().addScaledVector(ahead,.072).addScaledVector(crown,-.009)
    lay('jaw',drop,ahead.clone().addScaledVector(crown,-gape),crown)

    for(const side of ['L','R'])wing(p,side,side==='L'?-1:1,power)
    for(const side of ['L','R'])limb(p,side,side==='L'?-1:1,stand,stride)
  }
  function wing(p:StorkPose,side:string,s:number,power:number){
    // `fold` closes the joints: fully on the ground, partly in a dive and a
    // little on every upstroke.
    const up=Math.max(0,Math.cos(p.beat))*power
    const fold=Math.max(1-p.open,p.tuck*.62*p.open,up*.24),flat=1-fold
    const beat=(lag:number)=>Math.sin(p.beat-lag)*power
    const rest=(.1+.05*p.soar)*p.open,brake=p.gear*p.open
    const rise=[rest+.52*beat(0)+.16*brake,rest*.45+.62*beat(.45)+.1*brake,rest*.9+.78*beat(.95)+.05*brake].map(a=>a*Math.min(1,flat*1.6)*p.open)
    const run=(sweep:number,lift:number)=>dir(Math.sin(sweep)*Math.cos(lift),Math.sin(lift),s*Math.cos(sweep)*Math.cos(lift))
    const twist=.16*brake+.1*Math.max(0,-Math.cos(p.beat))*power
    // Upper side of the wing: up when open, outwards when folded.
    const closed=1-p.open,lid=dir(0,mix(.3,1,p.open),s*closed).addScaledVector(dir(1,0,0),twist*p.open).normalize()
    const shell=smooth(0,1,closed)
    const settle=(kind:keyof typeof atRest,i:number,root:P,along:P,up:P,length:number,width:number)=>{
      if(shell>0){
        const r=atRest[kind][i]
        root.lerp(local(r.at.x,r.at.y,r.at.z*s),shell);along.lerp(dir(r.along.x,r.along.y,r.along.z*s),shell);up.lerp(dir(r.up.x,r.up.y,r.up.z*s),shell)
      }
      lay(kind+side+i,root,along,up,length,width,mix(1,.4,shell))
    }
    const h=run(mix(-.12,-1.42,fold),rise[0]-.12*(1-p.open)),f=run(mix(.17,1.66,fold),rise[1]-.1*(1-p.open)),k=run(mix(-.14,-1.56,fold),rise[2]-.12*(1-p.open))
    const shoulder=local(.12,.052-.02*closed,s*(.07-.045*closed)),elbow=shoulder.clone().addScaledVector(h,arm.humerus),wrist=elbow.clone().addScaledVector(f,arm.forearm)
    lay('humerus'+side,shoulder,h,lid);lay('forearm'+side,elbow,f,lid);lay('hand'+side,wrist,k,lid)
    // A feather lies in the plane of the arm it grows from, or the raised wing
    // would open like a blind.
    const level=(top:P,bone:P)=>top.addScaledVector(bone,-top.dot(bone)*p.open).normalize()
    // Secondaries hang from the forearm, the inner ones from the upper arm.
    const aft=(sweep:number,lift:number)=>run(mix(sweep,-1.53,Math.min(1,fold*1.15)),lift)
    const trail=-.05*p.open-.18*brake-.13*(1-p.open)
    for(let i=0;i<secondaries;i++){
      const t=i/(secondaries-1),inner=i>8,share=inner?(i-8)/5:(i+.3)/8.6
      const root=inner?elbow.clone().addScaledVector(h,-arm.humerus*share*.92):wrist.clone().addScaledVector(f,-arm.forearm*share)
      const top=level(lid.clone(),f.clone().lerp(h,smooth(.45,.85,t)).normalize())
      root.addScaledVector(lid,-.009).addScaledVector(dir(-1,0,0),.03*p.open)
      settle('secondary',i,root,aft(-1.4-.12*t,trail),top,mix(inner?.29:.32,.31,closed),mix(inner?.12:.08,.045,shell))
    }
    for(let i=0;i<coverts;i++){
      const t=i/(coverts-1),outer=t<.5,share=outer?t*2:(t-.5)*2
      const root=outer?wrist.clone().addScaledVector(f,-arm.forearm*share):elbow.clone().addScaledVector(h,-arm.humerus*share)
      const top=level(lid.clone(),f.clone().lerp(h,smooth(.3,.7,t)).normalize())
      root.addScaledVector(top,.004).addScaledVector(dir(1,0,0),-.012)
      settle('covert',i,root,aft(-1.42-.1*t,trail*.7),top,mix(.205,.24,closed),mix(.115,.062,shell))
    }
    // Primaries fan out from the hand; the outer ones part like fingers and
    // bend up under the load.
    const load=(.2*p.soar+.12*(1-power)+.3*Math.max(0,-Math.cos(p.beat))*power+.12*brake)*p.open*(1-p.tuck*.7)
    const palm=level(lid.clone(),k)
    for(let i=0;i<primaries;i++){
      const t=i/(primaries-1),root=wrist.clone().addScaledVector(k,arm.hand*(.06+.94*t))
      const sweep=mix(-1.36,-.02,t**.92),finger=Math.max(0,t-.45)/.55
      const long=mix(.3,.45,Math.sin(Math.min(1,t*1.25)*Math.PI/2))*(1-.13*Math.max(0,t-.8)/.2)
      settle('primary',i,root,aft(sweep,rise[2]*Math.cos(sweep)+trail*(1-t)+load*finger**1.2*(1+.2*(i%2))-.1*(1-p.open)),palm.clone(),long*mix(1,.88,1-p.open),mix(.074,.05,finger))
    }
  }
  function limb(p:StorkPose,side:string,s:number,stand:number,stride:number){
    const hip=local(-.045,-.055,s*.05),phase=p.step+(s>0?Math.PI:0)
    const reach=leg.tibia+leg.tarsus
    // Foot: under the body and stepping, let down before a landing, or
    // trailing behind the tail.
    const down=p.open<.5?1:p.gear,swing=Math.cos(phase)*.13*stride,raise=Math.max(0,Math.sin(phase))*.12*stride*Math.sign(p.pace||1)
    const ground=v(.0+swing,.012+Math.abs(raise),s*.045),hang=v(hip.x+.05,hip.y-reach*.96,s*.055),behind=v(hip.x-reach*.99,hip.y+.02,s*.03)
    const foot=behind.lerp(hang.lerp(ground,Math.max(stand,1-p.open)),down*down*(3-2*down))
    const d=foot.clone().sub(hip),length=Math.min(reach*.998,d.length()),along=d.normalize()
    // The joint seen on a bird's leg is its ankle, so it bends backwards.
    const bend=v(-1,-.2,0).addScaledVector(along,-v(-1,-.2,0).dot(along))
    if(bend.lengthSq()<.02)bend.set(0,-1,0).addScaledVector(along,along.y)
    bend.normalize()
    const a=(leg.tibia**2-leg.tarsus**2+length**2)/(2*length),h=Math.sqrt(Math.max(0,leg.tibia**2-a*a))
    const ankle=hip.clone().addScaledVector(along,a).addScaledVector(bend,h),end=hip.clone().addScaledVector(along,length)
    const shin=ankle.clone().sub(hip),cannon=end.clone().sub(ankle),plane=v(0,0,1)
    lay('tibia'+side,hip,shin,plane.clone().cross(shin));lay('tarsus'+side,ankle,cannon,plane.clone().cross(cannon))
    const toe=v(1,0,0).lerp(cannon.clone().normalize(),1-down).add(v(.0,-.5*raise*4,0))
    lay('foot'+side,end.addScaledVector(v(0,1,0),-.012*down),toe,v(-toe.y,Math.max(.05,toe.x),0),1,mix(.4,1,down))
  }
  return {bones,inverses,feathers:bones.filter((_,i)=>order[i].startsWith('primary')),pose}
}

const glide:StorkPose={open:1,beat:0,effort:0,tuck:0,gear:0,step:0,pace:0,clatter:0,turn:.5,soar:1,seconds:0}

// The golden bird of VIP players. Only the white feathers change: the same
// shape, material and draw, with two attributes of its own.
const gold=new T.Color(0xefaa26),golden=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
function gilded(plain:T.BufferGeometry){
  let g=golden.get(plain)
  if(g)return g
  g=new T.BufferGeometry().setIndex(plain.index)
  for(const [name,a] of Object.entries(plain.attributes))g.setAttribute(name,a)
  const color=plain.attributes.color.clone(),plume=plain.attributes.plume.clone()
  for(let i=0;i<color.count;i++){
    const r=color.getX(i),green=color.getY(i)
    if(r<.12||green<r*.6)continue
    color.setXYZ(i,r*gold.r,green*gold.g,color.getZ(i)*gold.b)
    // Smoother than down, so that the sun runs along the back and the wings.
    plume.setX(i,.42)
  }
  g.setAttribute('color',color).setAttribute('plume',plume)
  golden.set(plain,g)
  return g
}

// The player's bird: one mesh, one draw. Birds of other players take the shape
// and the plumage of `twin` and only have bones of their own.
export type Plumage={geometry:T.BufferGeometry;material:ReturnType<typeof plumageFinish>}
export function storkModel(twin?:Plumage){
  const {geometry,material}=twin??{geometry:storkGeometry(true),material:plumageFinish()},rig=storkRig()
  const mesh=new T.SkinnedMesh(geometry,material),skeleton=new T.Skeleton(rig.bones,rig.inverses)
  mesh.name='stork'
  // The bones already stand in model space: nothing to undo.
  mesh.bindMode=T.DetachedBindMode
  mesh.bind(skeleton,new T.Matrix4())
  // Three would measure the bones. Every posture fits this ball.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.5,0),1.4)
  mesh.castShadow=mesh.receiveShadow=true
  const group=new T.Group()
  group.name='player-stork'
  group.rotation.order='YZX'
  group.add(mesh)
  rig.pose(glide)
  // The same bird frozen on open wings, for the ones circling far away.
  function soaring(count:number){
    rig.pose(glide)
    const g=storkGeometry(false),at=g.attributes.position,normal=g.attributes.normal,skin=g.attributes.skinIndex,weight=g.attributes.skinWeight
    const m=rig.bones.map((b,i)=>new T.Matrix4().multiplyMatrices(b.matrixWorld,rig.inverses[i])),p=v(),q=v(),sum=v()
    for(let i=0;i<at.count;i++){
      p.fromBufferAttribute(at,i);sum.set(0,0,0)
      for(let k=0;k<2;k++)if(weight.getComponent(i,k))sum.addScaledVector(q.copy(p).applyMatrix4(m[skin.getComponent(i,k)]),weight.getComponent(i,k))
      at.setXYZ(i,sum.x,sum.y-.5,sum.z)
      q.fromBufferAttribute(normal,i).transformDirection(m[skin.getX(i)])
      normal.setXYZ(i,q.x,q.y,q.z)
    }
    g.deleteAttribute('skinIndex').deleteAttribute('skinWeight')
    const flock=new T.InstancedMesh(g,material,count)
    flock.name='soaring-storks';flock.count=0
    flock.boundingSphere=new T.Sphere()
    return flock
  }
  return {group,mesh,plain:{geometry,material} as Plumage,pose:rig.pose,soaring,
    gild(on:boolean){mesh.geometry=on?gilded(geometry):geometry},
    dispose(){geometry.dispose();golden.get(geometry)?.dispose();material.dispose();skeleton.dispose();group.removeFromParent()}}
}
