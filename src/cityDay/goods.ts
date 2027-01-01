import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import model from '../../assets/fair-goods.glb'
import {device} from '../deviceProfile.ts'
import {random} from '../geography.ts'
import {loadModel} from '../models.ts'
import type {Stall} from './plan.ts'

// What lies on the counters. Single things are scans (assets/fair-CREDITS.txt)
// that share one material. Each kind of counter is put together once, so the
// whole fair draws every kind in one call near the player and one far away.
type Scan='hamper'|'vase'|'jug'|'apple'|'pear'|'pomegranate'|'lemon'|'onion'|'potato'|'croissant'|'bun'|'bowl'|'board'|'pot'|'bottle'|'cake'
export type Show=Stall['goods']|'table'|'hut'|'nest'|'harvest'|'grill'
type Library={material:T.MeshStandardMaterial;scan(name:Scan,far:boolean):T.BufferGeometry}

// Plain parts borrow an empty cell of the atlas, a mid grey, and a glossy
// white one for glass and glaze.
const plain=[7.5/8,4.5/5] as const,grey=.184
let library:Promise<Library>|undefined
const load=()=>library??=loadModel(model).then(({scene})=>{
  scene.updateMatrixWorld(true)
  const scans=new Map<string,T.BufferGeometry>()
  let material:T.MeshStandardMaterial|undefined
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    material=o.material as T.MeshStandardMaterial
    const g=new T.BufferGeometry(),from=o.geometry as T.BufferGeometry
    for(const [name,size] of [['position',3],['normal',3],['uv',2]] as const){
      const a=from.getAttribute(name),out=new Float32Array(a.count*size)
      for(let i=0;i<a.count;i++)for(let k=0;k<size;k++)out[i*size+k]=a.getComponent(i,k)
      g.setAttribute(name,new T.BufferAttribute(out,size))
    }
    g.setIndex(from.index)
    g.applyMatrix4(o.matrixWorld)
    scans.set(o.name,g)
  })
  if(!material)throw Error('fair goods have no material')
  material.name='Fair goods';material.vertexColors=true
  for(const map of [material.map,material.normalMap])if(map)map.anisotropy=Math.min(8,device.anisotropy)
  return {material,scan:(name:Scan,far:boolean)=>scans.get(far?name+'_far':name)!}
}).catch(error=>{library=undefined;throw error})

const tint=new T.Color(),turn=new T.Euler(),spin=new T.Quaternion()
type Shape=(far:boolean)=>T.BufferGeometry
const ball:Shape=far=>new T.SphereGeometry(.5,far?6:16,far?4:10)
const tin:Shape=far=>new T.CylinderGeometry(.5,.5,1,far?6:16)
const box:Shape=()=>new T.BoxGeometry()
const hoop:Shape=far=>new T.TorusGeometry(.5,.16,far?4:9,far?8:24)
/** A wreath of leaves round a willow ring, facing z. */
const wreath:Shape=far=>{
  if(far)return new T.TorusGeometry(.43,.1,4,10)
  const r=random(77),at:number[]=[],shade:number[]=[],m=new T.Matrix4()
  for(let i=0;i<170;i++){
    const a=i*2.39996,round=r()*6.28,out=.43+.085*Math.cos(round),k=.45+.75*r(),l=.085+.05*r()
    // Leaves follow the ring one way, as they are tied in.
    m.compose(new T.Vector3(Math.cos(a)*out,Math.sin(a)*out,.085*Math.sin(round)),spin.setFromEuler(turn.set((r()-.5)*1.5,(r()-.5)*1.7,a+Math.PI/2+(r()-.5)*1.3,'ZYX')),new T.Vector3(l,l*.42,l))
    const [stem,low,tip,high]=[[-1,0,0],[0,-.5,.12],[1,0,-.15],[0,.5,.12]].map(([x,y,z])=>new T.Vector3(x,y,z).applyMatrix4(m))
    for(const [p,q,light] of [[low,tip,1.1],[tip,high,.9]] as const){
      // Each half is seen from the front, whichever way the leaf lies.
      const ahead=(p.x-stem.x)*(q.y-stem.y)-(p.y-stem.y)*(q.x-stem.x)>0
      for(const [c,dark] of ahead?[[stem,.6],[p,1],[q,1]] as const:[[stem,.6],[q,1],[p,1]] as const){at.push(c.x,c.y,c.z);shade.push(k*light*dark)}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(at,3))
  g.computeVertexNormals()
  g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
  return g
}
/** The curved neck of a stork, from the breast to the head, along x and y. */
const neck:Shape=far=>new T.TubeGeometry(new T.CatmullRomCurve3([[-.04,-.02],[.06,.1],[.05,.22],[.045,.32],[.1,.4]].map(([x,y])=>new T.Vector3(x,y,0))),far?4:14,.043,far?4:9)
/** A long loaf: blunt ends, slashed crust, paler where it burst open. */
const baguette:Shape=far=>{
  const g=new T.CapsuleGeometry(.5,1,far?2:5,far?6:16,far?1:30).scale(1,.5,1),p=g.getAttribute('position'),shade=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),turn=Math.atan2(z,x),front=Math.max(0,Math.cos(turn)),cut=Math.sin(y*34+turn*1.3)
    const swell=1+.09*front*cut+.03*Math.sin(y*11)
    p.setXYZ(i,x*swell,y,z*swell)
    shade[i]=.72+.1*Math.sin(y*23+turn*3)+front*(cut>.35?.42:-.06)
  }
  g.computeVertexNormals()
  g.setAttribute('shade',new T.BufferAttribute(shade,1))
  return g
}
/** An open basket one unit wide and high: rods in and out round the stakes. */
const wicker:Shape=far=>{
  const wall=(n:number,inner:boolean)=>Array.from({length:n+1},(_,i)=>{const t=inner?1-i/n*.9:i/n;return new T.Vector2((.37+.13*Math.sqrt(t))*(inner?.93:1),t)})
  const rows=far?2:9,g=new T.LatheGeometry([new T.Vector2(0,0),...wall(rows,false),...wall(far?1:4,true),new T.Vector2(0,.1)],far?10:44),p=g.getAttribute('position'),shade=new Float32Array(p.count),line=rows+(far?1:4)+4
  for(let i=0;i<p.count;i++){
    const row=i%line,turn=Math.floor(i/line),out=row>0&&row<=rows+1
    // Every other rod passes in front of the stake.
    const over=(row+turn)%2?1:0,k=!far&&out&&row<rows+1?1+.035*(over-.5):1
    p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)
    shade[i]=far?.8:row===rows+1?1.15:out?.55+.5*over:.5+.25*over
  }
  g.computeVertexNormals()
  g.setAttribute('shade',new T.BufferAttribute(shade,1))
  return g
}
const handle:Shape=far=>new T.TorusGeometry(.48,.03,far?3:6,far?6:18,Math.PI)
/** A chrysanthemum one unit wide that looks up: three rows of petals. */
const bloom:Shape=far=>{
  const at:number[]=[],shade:number[]=[]
  for(const [row,n,long,up,lift] of far?[[0,6,.5,.3,0]]:[[0,13,.5,.1,0],[1,10,.38,.5,.05],[2,7,.22,1,.1]])for(let i=0;i<n;i++){
    const a=(i+row*.5)/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a),w=far?.22:.095,mid=long*.66,h=lift+mid*up*.8,tip=lift+long*up
    const q=[[0,lift-.02,0],[c*mid+s*w,h,s*mid-c*w],[c*long,tip,s*long],[c*mid-s*w,h,s*mid+c*w]]
    for(const k of [0,2,1,0,3,2]){at.push(...q[k]);shade.push(k===0?.45:k===2?1.1:.9)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(at,3))
  g.computeVertexNormals()
  g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
  return g
}
/** A cushion of leaves one unit wide, as on a pot of chrysanthemums. */
const bush:Shape=far=>{
  if(far)return new T.SphereGeometry(.42,7,4)
  const r=random(91),at:number[]=[],shade:number[]=[]
  for(let i=0;i<110;i++){
    const a=i*2.39996,h=-.25+1.2*r(),flat=Math.sqrt(Math.max(.04,1-Math.min(1,h*h))),n=new T.Vector3(Math.cos(a)*flat,h,Math.sin(a)*flat).normalize()
    const o=n.clone().multiplyScalar(.33+.06*r()),side=new T.Vector3(-n.z,.3*(r()-.5),n.x).normalize(),up=new T.Vector3().crossVectors(side,n),l=.09+.05*r(),w=l*.55,k=.5+.7*r()
    const q=[o.clone().addScaledVector(up,-l),o.clone().addScaledVector(side,w),o.clone().addScaledVector(up,l).addScaledVector(n,.07),o.clone().addScaledVector(side,-w)]
    for(const j of [0,2,1,0,3,2]){at.push(q[j].x,q[j].y,q[j].z);shade.push(k*(j===0?.6:j===2?1.2:1))}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(at,3))
  g.computeVertexNormals()
  g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
  return g
}
/** The gathered skirt of a cloth doll, its folds darker. */
const skirt:Shape=far=>{
  const g=new T.LatheGeometry([[.5,0],[.5,.06],[.44,.35],[.3,.72],[.17,1],[0,1]].map(([x,y])=>new T.Vector2(x,y)),far?7:36),p=g.getAttribute('position'),shade=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i),fold=Math.cos(Math.atan2(z,x)*9),k=1+.07*fold*(1-y)
    p.setXYZ(i,x*k,y,z*k);shade[i]=.8+.2*fold
  }
  g.computeVertexNormals()
  g.setAttribute('shade',new T.BufferAttribute(shade,1))
  return g
}
/** A ribbed pumpkin, darker in its grooves. */
const pumpkin:Shape=far=>{
  const g=new T.SphereGeometry(.5,far?12:40,far?5:14),p=g.getAttribute('position'),shade=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),rib=Math.abs(Math.cos(a*5)),r=Math.hypot(x,z)*2
    const k=.86+.14*rib**.6,dip=.11*Math.max(0,1-r*1.7)
    p.setXYZ(i,x*k,y*.94-Math.sign(y)*dip,z*k)
    shade.fill(.55+.45*rib**.5,i*3,i*3+3)
  }
  g.computeVertexNormals()
  g.setAttribute('shade',new T.BufferAttribute(shade,3))
  return g
}
/** Jar with a shoulder, its honey seen through the wall. */
const jar:Shape=far=>new T.LatheGeometry([[0,0],[.46,0],[.5,.06],[.5,.72],[.4,.86],[.4,.9],[0,.9]].map(([x,y])=>new T.Vector2(x,y)),far?7:18)

class Counter{
  readonly parts:T.BufferGeometry[]=[]
  readonly r=random(501)
  readonly library:Library
  readonly far:boolean
  constructor(library:Library,far:boolean){this.library=library;this.far=far}
  private add(g:T.BufferGeometry,m:T.Matrix4,colour:number,level:number,uv?:readonly [number,number]){
    const n=g.getAttribute('position').count,rgb=new Float32Array(n*3),shade=g.getAttribute('shade')
    tint.set(colour).multiplyScalar(level)
    for(let i=0;i<n;i++){const k=shade?shade.getX(i):1;rgb.set([tint.r*k,tint.g*k,tint.b*k],i*3)}
    if(shade)g.deleteAttribute('shade')
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    if(uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2).map((_,i)=>uv[i%2]),2))
    this.parts.push(g.applyMatrix4(m))
  }
  private matrix(x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw:number,pitch:number,roll:number){
    return new T.Matrix4().compose(new T.Vector3(x,y,z),spin.setFromEuler(turn.set(pitch,yaw,roll,'YXZ')),new T.Vector3(sx,sy,sz))
  }
  /** A scan standing at x, y, z, `size` times its real size. */
  put(name:Scan,x:number,y:number,z:number,size=1,yaw=this.r()*6.28,colour=0xffffff,pitch=0,roll=0,tall=1,level=1,plainer=this.far){
    this.add(this.library.scan(name,plainer).clone(),this.matrix(x,y,z,size,size*tall,size,yaw,pitch,roll),colour,level)
  }
  /** A plain painted part, `level` above one glows. */
  plain(shape:Shape,x:number,y:number,z:number,sx:number,sy:number,sz:number,colour:number,yaw=0,pitch=0,roll=0,level=1){
    this.add(shape(this.far),this.matrix(x,y,z,sx,sy,sz,yaw,pitch,roll),colour,level/grey,plain)
  }
  /** An oval bread basket, .38 m long at size one. */
  basket(x:number,y:number,z:number,size:number,yaw=0,colour=0xc0925c,carry=false){
    this.plain(wicker,x,y,z,.38*size,.117*size,.29*size,colour,yaw)
    if(carry)this.plain(handle,x,y+.1*size,z,.37*size,.34*size,.37*size,colour,yaw)
  }
  /** A flower that looks along pitch and roll. */
  flower(x:number,y:number,z:number,size:number,colour:number,yaw=0,pitch=0,roll=0){
    this.plain(bloom,x,y,z,size,size,size,colour,yaw,pitch,roll)
    if(!this.far)this.plain(()=>new T.SphereGeometry(.5,7,5),x+.1*size*Math.sin(pitch)*Math.sin(yaw),y+.1*size*Math.cos(pitch),z+.1*size*Math.sin(pitch)*Math.cos(yaw),size*.2,size*.2,size*.2,0xd8a02a)
  }
  /** A heap of round things, layer on layer. */
  heap(name:Scan,x:number,y:number,z:number,wide:number,deep:number,size:number,step:number,layers=2,colours=[0xffffff]){
    // Fewer and larger from afar, as many as the eye can tell apart there.
    if(this.far){size*=1.3;step*=1.35}
    for(let k=0;k<layers;k++){
      const w=wide-k*step*1.1,d=deep-k*step*1.1,a=Math.max(1,Math.round(w/step)),b=Math.max(1,Math.round(d/step))
      // The far copy shows only the top of the heap, the near one saves on
      // what lies under it.
      if(this.far&&k<layers-1&&k)continue
      for(let i=0;i<a;i++)for(let j=0;j<b;j++)this.put(name,x+(a>1?(i/(a-1)-.5)*(w-step):0)+(this.r()-.5)*step*.2,y+k*step*.72,z+(b>1?(j/(b-1)-.5)*(d-step):0)+(this.r()-.5)*step*.2,
        size*(.9+this.r()*.2),undefined,colours[Math.floor(this.r()*colours.length)],(this.r()-.5)*1.4,(this.r()-.5)*1.4,1,1,this.far||k<layers-1)
    }
  }
  /** Slatted box of raw boards. */
  crate(x:number,y:number,z:number,w:number,h:number,d:number){
    for(const v of [-1,1])for(const k of [0,1])this.plain(box,x,y+h*(.27+k*.46),z+v*d/2,w,h*.38,.012,k?0xc9a673:0xb99463)
    for(const u of [-1,1])for(const k of [0,1])this.plain(box,x+u*w/2,y+h*(.27+k*.46),z,.012,h*.38,d,k?0xbd9866:0xc9a673)
    this.plain(box,x,y+.01,z,w,.015,d,0xa9855a)
  }
}

const ribbons=[0xf2c81e,0x2b66c8,0xc8342c,0xe58ab0,0x3f9a55,0xf4f1e8]
/** Half the counter is 1.3 m wide; its top is y=0 and its middle z=0. */
const counters:Record<Show,(c:Counter)=>void>={
  bread(c){
    for(let i=0;i<5;i++)c.put('bun',-1.08+i*.33,0,-.16+.03*(i%2),2.5,undefined,[0xdcc09a,0xc4a27c,0xecd2ac][i%3],0,0,.86)
    for(let i=0;i<4;i++)c.put('bun',-.95+i*.34,.11,-.19,2.1,undefined,[0xc4a27c,0xe2c6a0][i%2],0,0,.86)
    c.basket(-.72,0,.17,1.15);c.heap('bun',-.72,.05,.17,.36,.28,1,.1,2,[0xffe2b8,0xf2c88e])
    c.basket(-.12,0,.17,1.15);c.heap('croissant',-.12,.06,.17,.36,.3,.95,.13,2)
    c.put('board',.55,0,.15,1.2,.1);c.put('bun',.5,.045,.15,2.3,1,0xc78d50,0,0,.9)
    c.put('hamper',1.05,0,.05,1.4);for(let i=0;i<7;i++)c.plain(baguette,1.05+Math.cos(i*2.4)*.07,.36,.05+Math.sin(i*2.4)*.07,.072,.6,.066,[0xd9a468,0xcf9555,0xe2b47c][i%3],i*1.3,Math.sin(i)*.22,Math.cos(i)*.22)
  },
  honey(c){
    const honeys=[0xd98a17,0xa8540d,0xe8b02e,0x7a3410,0xf0cf86]
    for(let i=0;i<13;i++)for(let j=0;j<3;j++){
      const x=-1.15+i*.14,z=-.22+j*.13,y=j?0:.1,tall=.13+.03*(i%3===0?1:0)
      c.plain(jar,x,y,z,.105,tall,.105,honeys[(i*3+j)%5],0,0,0,1.25);c.plain(tin,x,y+tall*.93,z,.094,.02,.094,(i+j)%2?0xe9dfc0:0xc79a3a)
    }
    c.plain(box,-.31,.05,-.22,1.84,.1,.13,0x8b5e35)
    for(const x of [.85,1.1]){c.plain(jar,x,0,-.1,.21,.3,.21,0xc9780f,0,0,0,1.25);c.plain(tin,x,.28,-.1,.185,.03,.185,0xe9dfc0)}
    c.put('board',.95,0,.17,1);for(let i=0;i<3;i++)c.plain(box,.85+i*.1,.06,.17,.085,.04,.15,0xd79a2b)
    c.put('bowl',-.35,0,.24,1.1)
  },
  crafts(c){
    for(let i=0;i<7;i++){
      const x=-1.08+i*.36
      // Wreaths with ribbons on a rail.
      c.plain(wreath,x,.8,-.22,.29,.29,.29,[0x58803f,0x6f9148][i%2])
      for(let k=0;k<(c.far?4:9);k++){const a=k*(c.far?1.57:.698)+.3;c.flower(x+Math.cos(a)*.123,.8+Math.sin(a)*.123,-.19,.062+.014*((k*3+i)%3),[0xf7f3ea,0xd8463a,0xf2c83a,0xe58ab0][(i+k)%4],0,Math.PI/2)}
      for(let k=-2;k<3;k++)c.plain(box,x+k*.035,.43-.02*Math.abs(k),-.235,.028,.62,.004,ribbons[(i+k+6)%6],0,0,k*.03)
    }
    for(const u of [-1,1])c.plain(tin,u*1.25,.45,-.24,.03,.95,.03,0x8a6a48)
    c.plain(tin,0,.93,-.24,.025,2.5,.025,0x8a6a48,0,0,Math.PI/2)
    for(let i=0;i<9;i++){
      // Cloth dolls without faces, as motanky are.
      motanka(c,-1.05+i*.26,0,.1+.07*(i%2),ribbons[i%6],ribbons[(i+2)%6],(i%3-1)*.2)
    }
    c.put('bowl',1.12,0,.16,1.3);for(let i=0;i<6;i++)c.plain(ball,1.12+Math.cos(i)*.05,.085+.012*(i%2),.16+Math.sin(i)*.05,.045,.06,.045,ribbons[i])
  },
  baskets(c){
    for(let i=0;i<4;i++)c.put('hamper',-1.02+i*.44,0,-.14,1.55,i,[0xffffff,0xe8cfa4,0xd9b27c][i%3])
    for(let i=0;i<3;i++)c.basket(-.85+i*.62,0,.2,1.2,i*.3,[0xc0925c,0xa87844,0xd2aa72][i],true)
    c.basket(.95,0,-.05,1.6,.2,0xb5854f);c.basket(.95,.13,-.05,1.3,.5,0xd2aa72)
  },
  pottery(c){
    const clay=[0xc27a4e,0xe0b78c,0x9a5838,0xd6c3a2]
    for(let i=0;i<6;i++)c.put(i%2?'pot':'bottle',-1.06+i*.42,0,-.18,.85+.2*(i%3)/2,i,clay[i%4])
    for(let i=0;i<3;i++)c.put('jug',-.9+i*.55,0,.16,.9,.6+i*.3)
    c.put('vase',.75,0,.12,.62);c.put('vase',1.08,0,.02,.8)
    for(let i=0;i<4;i++)c.put('bowl',-.62+i*.5,0,.24,.9+.3*(i%2),i,clay[(i+1)%4])
  },
  flowers(c){
    const hue=[0xf7f3ea,0xd8463a,0xf2c83a,0xe58ab0,0xe88a2c,0xa564b8]
    for(let i=0;i<7;i++){
      const x=-1.08+i*.36,z=i%2?.1:-.12
      c.plain(far=>new T.CylinderGeometry(.5,.36,1,far?7:18,1,true),x,.1,z,.22,.2,.22,[0x8f4a2e,0xa9a79f,0x3b5f44][i%3])
      c.plain(bush,x,.27,z,.42,.34,.42,0x4f7a3a,i)
      // Blooms cover the cushion, each looking away from its middle.
      const n=c.far?6:17
      for(let k=0;k<n;k++){
        const a=k*2.39996,lean=Math.sqrt((k+.3)/n)*1.25,out=Math.sin(lean)*.175
        c.flower(x+Math.sin(a)*out,.27+Math.cos(lean)*.15,z+Math.cos(a)*out,.085+.02*c.r(),hue[i%6],a,lean)
      }
    }
  },
  fruit(c){
    for(let i=0;i<5;i++){
      const x=-1.06+i*.53
      c.crate(x,0,0,.48,.14,.58)
      if(i===0||i===3)c.heap('apple',x,.05,0,.45,.55,.85,.09,2,i?[0xfff0b0,0xe8ef9a]:[0xffffff,0xffd8c8])
      if(i===1)c.heap('pear',x,.05,0,.45,.55,1.45,.095,2)
      if(i===2)c.heap('pomegranate',x,.05,0,.45,.55,.8,.1,2)
      if(i===4){c.heap('lemon',x,.05,.14,.45,.28,.85,.085,2);c.heap('onion',x,.05,-.14,.45,.28,.95,.085,2)}
    }
  },
  meat(c){
    for(let i=0;i<5;i++)c.put('board',-1.02+i*.51,0,.02,1.05,Math.PI/2)
    for(const x of [-1.02,0,1.02])for(let k=0;k<3;k++)c.plain(hoop,x,.06+k*.045,.02+(k-1)*.05,.3-k*.03,.3-k*.03,.24,[0x6e2f1a,0x8a4024,0x5b2514][k],0,Math.PI/2)
    for(const x of [-.51,.51])for(let k=0;k<5;k++)c.put('potato',x,.1,-.14+k*.08,1.25,0,[0x8a4a34,0xa35a40,0x733826][k%3],0,Math.PI/2,2)
    for(let k=0;k<6;k++)c.plain(ball,-1.1+k*.44,.62,-.24,.055,.34,.055,k%2?0x7a3520:0x9a4a2c)
    c.plain(tin,0,.8,-.24,.02,2.5,.02,0xa9adb0,0,0,Math.PI/2)
    for(const u of [-1,1])c.plain(tin,u*1.25,.4,-.24,.025,.82,.025,0xa9adb0)
  },
  sweets(c){
    for(let i=0;i<3;i++){c.put('board',-1+i*.42,0,-.12,.8,.1);c.put('cake',-1+i*.42,.03,-.12,1.25,i,[0xffffff,0xd8a878,0xffe0e6][i])}
    c.basket(-.85,0,.2,1);c.heap('croissant',-.85,.05,.2,.32,.24,.8,.11,2)
    for(let i=0;i<14;i++)c.plain(tin,-.45+(i%7)*.13,.018,.12+Math.floor(i/7)*.14,.11,.03,.11,[0x8a5128,0xc93d4a,0xf0e6d6][i%3])
    // Straws of puffed corn in a bucket.
    c.plain(far=>new T.CylinderGeometry(.5,.4,1,far?7:18,1,true),.85,.15,0,.34,.3,.34,0xe8e4d8)
    for(let k=0;k<18;k++){const a=k*2.4,d=.02+.006*k;c.plain(tin,.85+Math.cos(a)*d*1.9,.45,Math.sin(a)*d*1.9,.045,.72,.045,[0xe9c27a,0xdca658,0xf3dba6][k%3],0,Math.sin(a)*d*1.6,-Math.cos(a)*d*1.6)}
  },
  table(c){
    for(const [i,x] of [-.72,-.18,.34,.78].entries()){
      const z=i%2?.13:-.13
      c.plain(tin,x,.008,z,.22,.012,.22,0xf2f0ea)
      if(i%2)for(let k=0;k<4;k++)c.put('potato',x+Math.cos(k*1.7)*.045,.035,z+Math.sin(k*1.7)*.045,.6,k,[0x8a4a34,0x9c5a3c][k%2],0,Math.PI/2)
      else c.put('bun',x,.014,z,.95)
      // Half a litre of beer: the glass is the colour of what is in it.
      const u=x+.17,v=-z*.6
      c.plain(tin,u,.065,v,.078,.13,.078,0xd78f1d,0,0,0,1.3);c.plain(tin,u,.14,v,.08,.025,.08,0xfaf5e8,0,0,0,1.1);c.plain(hoop,u+.05,.07,v,.07,.09,.07,0xdfc9a0)
    }
  },
  hut(c){
    for(let i=0;i<4;i++)c.put('bun',-.75+i*.5,0,-.02,2.3,undefined,[0xc78d50,0xd7a468][i%2],0,0,.88)
    for(let i=0;i<3;i++)c.put('bun',-.5+i*.5,.11,-.05,1.9,undefined,0xb9793f,0,0,.88)
    c.basket(.05,0,.06,.9,.3);c.heap('apple',.05,.05,.06,.26,.2,.8,.085,2)
    for(const u of [-1,1]){c.plain(jar,u*.93,0,.05,.09,.13,.09,0xd98a17,0,0,0,1.2);c.plain(tin,u*.93,.125,.05,.082,.02,.082,0xf0ead8);c.plain(jar,u*.82,0,-.06,.09,.13,.09,0xa8540d)}
  },
  nest(c){
    // A wicker nest with two white storks, as on the roof in the photographs.
    c.put('hamper',0,0,0,3.5,.4,0xd8bc98,0,0,.5)
    for(let k=0;k<26;k++){const a=k*.24;c.plain(tin,Math.cos(a)*.37,.34+.02*Math.sin(k*5),Math.sin(a)*.34,.014,.3,.014,[0x6b5238,0x8a6d4b][k%2],-a,1.42+.14*Math.sin(k*3),.3)}
    for(const [x,z,yaw,size,high] of [[-.12,-.02,2.9,.82,.15],[.16,.03,3.5,1,.22]]){
      const sn=Math.sin(yaw),cs=Math.cos(yaw),at=(u:number)=>[x+cs*u*size,z-sn*u*size] as const
      const part=(shape:Shape,u:number,h:number,a:number,b:number,d:number,colour:number,roll=0)=>{const [px,pz]=at(u);c.plain(shape,px,high+h*size,pz,a*size,b*size,d*size,colour,yaw,0,roll)}
      part(ball,0,.34,.52,.27,.25,0xf3f0e8,.25);part(ball,-.2,.27,.34,.13,.19,0x1d1c1f,.3)
      part(neck,.2,.4,1,1,1,0xf3f0e8);part(ball,.3,.79,.13,.095,.09,0xf6f4ee,-.15)
      part(far=>new T.ConeGeometry(.5,1,far?4:8),.45,.765,.036,.26,.032,0xc9402a,-Math.PI/2-.12)
      part(ball,.325,.805,.018,.02,.096,0x161514)
    }
  },
  harvest(c){
    for(let k=0;k<4;k++){
      const y=.35+k*.38,z=.9-k*.5
      for(let i=0;i<11;i++){
        const x=-2.45+i*.49+(c.r()-.5)*.08,kind=Math.floor(c.r()*5),s=.24+.14*c.r()
        if(kind===0)c.heap('apple',x,y,z,.4,.34,.95,.1,2)
        else if(kind===1)c.heap('onion',x,y,z,.36,.3,1.05,.09,2)
        else if(kind===2)c.heap('potato',x,y+.03,z,.36,.3,1.3,.1,1,[0xffe8c8,0xffffff])
        else c.plain(pumpkin,x,y+s*.42,z,s*1.2,s*.95,s*1.2,[0xd8741f,0xb4b894,0x3c5f33,0xe09a35][Math.floor(c.r()*4)],c.r()*6)
      }
    }
    for(let i=0;i<13;i++){const s=.38+.24*c.r(),x=-2.8+i*.46;c.plain(pumpkin,x,s*.42,1.65+.3*(c.r()-.5),s*1.1,s*.9,s*1.1,[0xc2c6ab,0xd8741f,0xcdb584,0x8c9c86,0xdd8b2e][i%5],c.r()*6);c.plain(tin,x,s*.84,1.65,.035,.09,.035,0x6d6a3c,0,.3)}
  },
  grill(c){
    const steel=0x2e2b29
    for(const v of [-1,1])c.plain(box,0,.77,v*.2,1.5,.2,.012,steel)
    for(const u of [-1,1]){c.plain(box,u*.75,.77,0,.012,.2,.4,steel);for(const v of [-1,1])c.plain(box,u*.68,.35,v*.17,.035,.7,.035,0x26241f)}
    c.plain(box,0,.69,0,1.48,.012,.39,steel)
    // Coals: grey ash outside, glowing in the gaps.
    for(let i=0;i<(c.far?26:150);i++){
      const hot=c.r(),s=.03+.035*c.r()
      // Most lumps wear a coat of ash, a few glow through it.
      c.plain(()=>new T.DodecahedronGeometry(.5,0),-.7+1.4*c.r(),.715+.025*c.r(),-.17+.34*c.r(),s*1.2,s*.8,s,hot>.72?0xff4a10:hot>.5?0x8a2c12:hot>.25?0x77716a:0x35312e,c.r()*6,c.r()*6,0,hot>.72?.8+1.1*c.r():.8)
    }
    for(let k=0;k<9;k++)skewer(c,-.62+k*.155,.89,0,k)
  }
}
/** Cloth doll: a gathered skirt, an apron with a stitched hem, arms of rolled
 * linen and a crossed thread where the face would be. */
function motanka(c:Counter,x:number,y:number,z:number,dress:number,scarf:number,yaw=0){
  const s=Math.sin(yaw),k=Math.cos(yaw),linen=0xf0e6d2,at=(u:number,v:number)=>[x+k*u+s*v,z-s*u+k*v] as const
  const part=(shape:Shape,u:number,h:number,v:number,a:number,b:number,d:number,colour:number,pitch=0,roll=0)=>{const [px,pz]=at(u,v);c.plain(shape,px,y+h,pz,a,b,d,colour,yaw,pitch,roll)}
  part(skirt,0,0,0,.14,.115,.12,dress)
  part(box,0,.052,.05,.05,.085,.004,linen,-.3)
  part(ball,0,.125,0,.06,.06,.048,linen)
  if(!c.far){
    part(box,0,.022,.0605,.05,.012,.004,0xb8322c,-.3)
    part(tin,0,.104,0,.05,.012,.044,0xb8322c)
    for(const u of [-1,1]){part(tin,u*.036,.125,.006,.02,.06,.02,linen,0,u*.75);part(tin,u*.055,.104,.006,.022,.008,.022,0xb8322c,0,u*.75)}
  }
  part(ball,0,.172,.004,.052,.058,.05,0xe8d3b0)
  if(!c.far){part(box,0,.172,.0295,.003,.05,.002,0xb8322c);part(box,0,.174,.0295,.042,.003,.002,0xb8322c)}
  part(ball,0,.179,-.007,.064,.066,.058,scarf)
  part(box,0,.14,.022,.03,.02,.01,scarf,.2)
}
/** Shashlik on a flat skewer that lies along z. */
function skewer(c:Counter,x:number,y:number,z:number,seed=0){
  c.plain(box,x,y,z+.03,.008,.0025,.56,0x85888a)
  for(let q=0;q<6;q++){
    const meat=q!==2&&q!==4,at=z-.19+q*.062,size=.98+.1*((q*2+seed)%3)
    // The scans stand on their lowest point: laid along the skewer, which
    // goes through the middle of each.
    if(meat)c.put('potato',x,y,at-.05*.64*size,size,seed+q*2.1,0xfff2bb,Math.PI/2,0,.64,[1.9,1.45,1.05][(q+seed)%3])
    else c.put('onion',x,y,at-.042*.3,.7,q,0xfff0dc,Math.PI/2,0,.3)
  }
}

const near=24,gone=120
/** Kinds whose own shadow is seen: the rest stand in the shade of a tent. */
const shading=new Set<Show>(['table','grill','pottery','flowers','hut','nest','harvest'])
type Spot={show:Show;matrix:T.Matrix4}
/** Every counter of one kind in two meshes: whole near the player, plain far
 * away. An LOD because the renderer asks it for a view before every frame. */
export class Displays extends T.LOD{
  private readonly spots:Spot[]=[]
  private pools?:{spots:Spot[];near:T.InstancedMesh;far:T.InstancedMesh}[]
  private seen=new T.Vector3(Infinity)
  private readonly at=new T.Vector3()
  constructor(){super();this.name='Fair goods'}
  place(show:Show,matrix:T.Matrix4){this.spots.push({show,matrix})}
  async open(){
    const library=await load()
    this.pools=[...new Set(this.spots.map(s=>s.show))].map(show=>{
      const spots=this.spots.filter(s=>s.show===show)
      const [near,far]=[false,true].map(far=>{
        const mesh=new T.InstancedMesh(arrange(library,show,far),library.material,spots.length)
        spots.forEach((s,i)=>mesh.setMatrixAt(i,s.matrix))
        // The sphere covers every place, so it stays right when the set changes.
        mesh.computeBoundingSphere()
        mesh.name='Fair '+show+(far?', far':'')
        mesh.castShadow=!far&&!device.mobile&&shading.has(show);mesh.receiveShadow=true;mesh.count=0;mesh.visible=false
        this.add(mesh)
        return mesh
      })
      return {spots,near,far}
    })
    this.seen.set(Infinity,0,0)
  }
  override update(camera:T.Camera){
    if(!this.pools)return
    const eye=this.at.setFromMatrixPosition(camera.matrixWorld)
    if(eye.distanceToSquared(this.seen)<2)return
    this.seen.copy(eye)
    const close=device.mobile?near*.55:near
    for(const {spots,near:whole,far} of this.pools){
      let a=0,b=0
      for(const {matrix} of spots){
        const e=matrix.elements,d=Math.hypot(e[12]-eye.x,e[13]-eye.y,e[14]-eye.z)
        if(d<close)whole.setMatrixAt(a++,matrix)
        else if(d<gone)far.setMatrixAt(b++,matrix)
      }
      for(const [mesh,n] of [[whole,a],[far,b]] as const){mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=true}
    }
  }
}
const made=new Map<string,T.BufferGeometry>()
function arrange(library:Library,show:Show,far:boolean){
  const key=show+far,known=made.get(key)
  if(known)return known
  const c=new Counter(library,far)
  counters[show](c)
  const g=mergeGeometries(c.parts.map(p=>p.index?p:p.setIndex([...Array(p.getAttribute('position').count).keys()])))
  for(const p of c.parts)p.dispose()
  made.set(key,g)
  return g
}

/** Things a visitor can carry. The origin lies in the fist. */
export type Carried='bun'|'honey'|'cake'|'apple'|'sausage'|'jug'|'flowers'|'skewer'|'doll'
export async function carried(what:Carried){
  const library=await load(),c=new Counter(library,false)
  if(what==='bun')c.put('bun',0,-.01,0,1,0,0xf2c88e)
  if(what==='cake')c.put('cake',0,0,0,.42,0)
  if(what==='apple')c.put('apple',0,0,0,.85,0)
  if(what==='sausage')c.put('potato',0,0,0,.9,0,0x8a4a34,0,0,1.9)
  if(what==='jug')c.put('jug',-.08,-.1,0,.75,0)
  if(what==='honey'){c.plain(jar,0,-.05,0,.08,.11,.08,0xd98a17,0,0,0,1.25);c.plain(hoop,0,.048,0,.066,.066,.05,0xf0c060,0,Math.PI/2);c.plain(tin,.012,.085,0,.007,.12,.007,0xc79a62,0,0,-.28)}
  if(what==='flowers'){
    c.plain(()=>new T.ConeGeometry(.5,1,18,1,true),0,0,0,.13,.2,.13,0xe9dfc8,0,Math.PI)
    c.plain(bush,0,.12,0,.2,.13,.2,0x4f7a3a)
    for(let k=0;k<11;k++){const a=k*2.39996,lean=Math.sqrt(k/11)*1.05;c.flower(Math.sin(a)*Math.sin(lean)*.085,.13+Math.cos(lean)*.055,Math.cos(a)*Math.sin(lean)*.085,.066,[0xf7f3ea,0xd8463a,0xf2c83a,0xe58ab0][k%4],a,lean)}
  }
  if(what==='doll')motanka(c,0,-.075,0,0xc8342c,0xf2c81e)
  if(what==='skewer')skewer(c,0,0,0)
  const mesh=new T.Mesh(mergeGeometries(c.parts.map(p=>p.index?p:p.setIndex([...Array(p.getAttribute('position').count).keys()]))),library.material)
  // The handle of the skewer is at +z; hold it upright by that end.
  if(what==='skewer')mesh.geometry.translate(0,0,-.25).rotateX(Math.PI/2)
  mesh.name='Fair '+what
  return mesh
}
