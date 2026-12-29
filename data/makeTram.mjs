import fs from 'node:fs'
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
// Builds assets/tram.glb, a Tatra T3 drawn in code. What is published, read
// off photographs or estimated: docs/trams.md.
//   node data/makeTram.mjs
global.self=global
global.FileReader=class{
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
// Published figures: body 14.0 m, 2.5 m wide, 3.06 m to the roof, bogie
// pivots 6.4 m apart, axles 1.9 m, wheels 0.7 m.
const wide=1.25,long=7,roof=3.06,pivot=3.2,axle=.95,wheel=.35
// Tread centre: half of 1524 mm plus half of the 68 mm railhead (src/tramPlan.ts).
const tread=.796
const bend=5.85,eaves=2.5,skirt=.36,frame=.78,sill=1.52,lintel=2.4,drop=.56
const doors=[[4.6,5.8],[-.6,.6],[-5.8,-4.6]]
const colors={paint:0xb3271f,cream:0xded9ca,dark:0x2a2828,glass:0x1d2427,amber:0xc78a1c,lamp:0xf2efe4,metal:0x2c2c2e}

// Work with +X forward, +Z right, y up from the rail head.
const buckets=new Map()
function tri(node,key,points,normals){
  const id=node+'_'+key
  let b=buckets.get(id)
  if(!b)buckets.set(id,b={node,key,positions:[],normals:[]})
  points.forEach((p,i)=>{
    b.positions.push(p.z,p.y,-p.x)
    b.normals.push(normals[i].z,normals[i].y,-normals[i].x)
  })
}
function solid(node,key,g){
  const s=g.index?g.toNonIndexed():g,p=s.attributes.position,n=s.attributes.normal
  for(let i=0;i<p.count;i+=3){
    const k=[i,i+1,i+2]
    tri(node,key,k.map(j=>new T.Vector3().fromBufferAttribute(p,j)),k.map(j=>new T.Vector3().fromBufferAttribute(n,j)))
  }
}
const box=(node,key,x,y,z,l,h,d,tilt=0)=>solid(node,key,new T.BoxGeometry(l,h,d).rotateZ(tilt).translate(x,y,z))

// Half width and half length of the shell at a height. The windows lean in,
// the roof is a flattened arch, the ends round off into it.
const arch=y=>{const t=Math.min(1,Math.max(0,(y-eaves)/(roof-eaves)));return (1-t**2.3)**(1/2.3)}
const lean=y=>Math.max(0,Math.min(1,(y-1.45)/(eaves-1.45)))
const half=y=>(wide-.09*lean(y))*arch(y)
const reach=(y,end)=>long-(end>0?.3:.24)*lean(y)**1.15-.09*Math.max(0,(frame-y)/(frame-skirt))-.8*(1-arch(y))
// The outline at a height: u runs along a side in metres, or round an end in degrees.
function at(part,u,y){
  if(part.side)return new T.Vector3(u,y,part.side*half(y))
  const a=u*Math.PI/180,k=2/2.35,c=Math.cos(a),s=Math.sin(a)
  return new T.Vector3(part.end*(bend+(reach(y,part.end)-bend)*Math.abs(c)**k),y,half(y)*Math.sign(s)*Math.abs(s)**k)
}
function normal(part,u,y){
  // Sample inside the patch: the ends meet the sides at a vertical tangent.
  const e=part.side?.01:.4,v=part.side?u:Math.max(-89.4,Math.min(89.4,u)),h=Math.min(y,roof-.004)
  if(Math.abs(v)>89&&!part.side)return normal({side:Math.sign(v)},part.end*bend,y)
  const across=at(part,v+e,h).sub(at(part,v-e,h)),up=at(part,v,h+.003).sub(at(part,v,h-.003))
  const n=across.cross(up).normalize(),out=at(part,v,h);out.y=0
  if(part.side)out.x=0
  if(n.dot(out)<0)n.negate()
  return n
}
const put=(part,u,y,off)=>at(part,u,y).addScaledVector(normal(part,u,y),off)
function cell(key,part,u0,u1,y0,y1,off){
  const c=[[u0,y0,off[0]],[u1,y0,off[1]],[u1,y1,off[2]],[u0,y1,off[3]]]
  const p=c.map(q=>put(part,...q)),n=c.map(q=>normal(part,q[0],q[1]))
  for(const k of [[0,1,2],[0,2,3]]){
    const [a,b,d]=k.map(i=>p[i])
    if(b.clone().sub(a).cross(d.clone().sub(a)).length()<1e-7)continue
    const flip=b.clone().sub(a).cross(d.clone().sub(a)).dot(n[k[0]])<0
    const o=flip?[k[0],k[2],k[1]]:k
    tri('body',key,o.map(i=>p[i]),o.map(i=>n[i]))
  }
}
const split=(list,step)=>{
  const s=[...new Set(list.map(v=>+v.toFixed(4)))].sort((a,b)=>a-b),out=[]
  s.forEach((v,i)=>{
    if(!i)return out.push(v)
    const n=Math.max(1,Math.ceil((v-s[i-1])/step))
    for(let k=1;k<=n;k++)out.push(s[i-1]+(v-s[i-1])*k/n)
  })
  return out
}
// Panes are cut into the shell and sit 25 mm deep behind a rubber seal.
const seal=.035,deep=-.025
function shell(part,from,to,panes,step,colour,open){
  const curved=!part.side,sealU=curved?1.6:seal
  const us=[from,to],ys=[skirt,frame,sill,2.5]
  for(const p of panes){us.push(p.u0-sealU,p.u0,p.u1,p.u1+sealU);ys.push(p.y0-seal,p.y0,p.y1,p.y1+seal)}
  for(const o of open??[])us.push(...o)
  for(const t of [.12,.28,.45,.62,.77,.89,.965,1])ys.push(eaves+drop*Math.sin(t*Math.PI/2))
  const U=split(us.filter(u=>u>=from&&u<=to),step),Y=split(ys,.5),e=1e-4
  const pane=(u,y)=>panes.some(p=>u>p.u0-e&&u<p.u1+e&&y>p.y0-e&&y<p.y1+e)
  const rim=(u,y)=>panes.some(p=>u>p.u0-sealU&&u<p.u1+sealU&&y>p.y0-seal&&y<p.y1+seal)
  const off=(u,y)=>pane(u,y)?deep:0
  for(let i=0;i+1<U.length;i++)for(let j=0;j+1<Y.length;j++){
    const [a,b,c,d]=[U[i],U[i+1],Y[j],Y[j+1]],u=(a+b)/2,y=(c+d)/2
    if(y<frame&&open?.some(o=>u>o[0]&&u<o[1]))continue
    const key=pane(u,y)?'glass':rim(u,y)?'dark':colour(u,y)
    cell(key,part,a,b,c,d,[off(a,c),off(b,c),off(b,d),off(a,d)])
  }
}
// Red between the frame and the sills, white above and below, as on cars 369
// and 395 in photographs of 2014 and 2015.
const livery=(u,y)=>y>frame&&y<sill-.05?'paint':'cream'
const windows=(a,b,n)=>Array.from({length:n},(_,i)=>{
  const w=(b-a)/n
  return {u0:a+i*w+.075,u1:a+(i+1)*w-.075,y0:sill+.02,y1:lintel}
})
const bogies=[[-4.55,-1.85],[1.85,4.55]]
shell({side:-1},-bend,bend,windows(-bend,bend,8),2,livery,bogies)
// Four narrow leaves in each door, glazed almost to the step.
const leaves=doors.flatMap(([a,b])=>[0,1,2,3].map(i=>{
  const w=(b-a)/4
  return {u0:a+i*w+.05,u1:a+(i+1)*w-.05,y0:.98,y1:2.32}
}))
shell({side:1},-bend,bend,[...windows(-4.52,-.68,3),...windows(.68,4.52,3),...leaves],2,livery,bogies)
for(const [a,b] of doors)for(let i=0;i<=4;i++){
  const u=a+(b-a)*i/4
  for(const [y0,y1] of [[skirt+.03,1.45],[1.45,1.9],[1.9,2.42]])cell('dark',{side:1},u-.012,u+.012,y0,y1,[.005,.005,.005,.005])
}
// The windscreen wraps round the corners; the rear window is narrower.
shell({end:1},-90,90,[{u0:-61,u1:61,y0:1.5,y1:2.44},{u0:-86,u1:-68,y0:1.54,y1:2.4},{u0:68,u1:86,y0:1.54,y1:2.4}],7.5,livery)
shell({end:-1},-90,90,[{u0:-50,u1:50,y0:1.56,y1:2.4},{u0:-84,u1:-60,y0:1.56,y1:2.4},{u0:60,u1:84,y0:1.56,y1:2.4}],7.5,livery)
// Bumper lip round both ends, a drip rail over the windows, sill moulding.
function lip(part,from,to,step,y0,y1,out,key){
  const U=split([from,to],step)
  for(let i=0;i+1<U.length;i++){
    const [a,b]=[U[i],U[i+1]],m=(y0+y1)/2
    cell(key,part,a,b,y0,m,[0,0,out,out]);cell(key,part,a,b,m,y1,[out,out,0,0])
  }
}
for(const end of [1,-1]){
  lip({end},-84,84,7,.74,.86,.07,'paint')
  lip({end},-90,90,7.5,2.475,2.515,.022,'cream')
}
for(const side of [1,-1]){
  lip({side},-bend,bend,12,2.475,2.515,.022,'cream')
  lip({side},-bend,bend,12,.77,.795,.012,'cream')
}
// Route box in the front of the roof, glass over a dark board.
{
  const y=2.69,p=put({end:1},0,y,.012),n=normal({end:1},0,y)
  const turn=new T.Matrix4().makeBasis(new T.Vector3(0,0,-1),n.clone().cross(new T.Vector3(0,0,-1)),n).setPosition(p)
  solid('body','dark',new T.BoxGeometry(.62,.23,.03).applyMatrix4(turn))
}
// Head and tail lamps with their bezels, turn signals.
const round=(key,end,z,y,r,out,depth)=>{
  const u=Math.asin(Math.min(1,Math.abs(z)/half(y))**(2.35/2))*180/Math.PI*Math.sign(z),p=at({end},u,y)
  solid('body',key,new T.CylinderGeometry(r,r,depth,20).rotateZ(Math.PI/2).translate(p.x+end*(out-depth/2),y,z))
}
for(const side of [1,-1]){
  round('dark',1,side*.66,1.08,.118,.03,.12);round('lamp',1,side*.66,1.08,.092,.045,.05)
  round('dark',-1,side*.7,1.1,.09,.02,.12);round('lamp',-1,side*.7,1.1,.068,.03,.04)
  const s=side*(wide+.012)
  box('body','amber',5.72,1.3,s,.07,.13,.03)
}
// Ventilation grille on the left, wipers, mirrors, coupler.
for(let i=0;i<7;i++)for(const x of [-1.2,-.78])box('body','dark',x,.98+i*.052,-wide-.006,.36,.022,.016)
for(const z of [.12,-.62]){
  const p=put({end:1},0,1.52,.03)
  const g=new T.BoxGeometry(.014,.62,.02).translate(0,.31,0).rotateX(.55).rotateZ(.25).translate(p.x-.05*Math.abs(z),1.5,z)
  solid('body','dark',g)
}
for(const side of [1,-1]){
  box('body','dark',6.32,2.2,side*1.2,.03,.03,.22)
  box('body','dark',6.3,2.02,side*1.32,.05,.3,.15)
}
for(const end of [1,-1]){
  box('body','dark',end*6.95,.5,0,.62,.09,.12)
  box('body','dark',end*7.24,.5,0,.12,.17,.2)
}
// Floor, equipment between the bogies, inner walls behind the skirt.
box('body','dark',0,.86,0,12.4,.12,2.28)
box('body','dark',0,.6,0,3.1,.44,1.9)
for(const end of [1,-1])box('body','dark',end*5.5,.62,0,1.6,.36,1.9)
// Resistors on the roof behind the pantograph.
for(const x of [.2,-1.4]){
  box('body','dark',x,3.1,0,1.3,.13,1)
  for(const z of [-.3,0,.3])box('body','cream',x,3.175,z,1.32,.02,.2)
}

for(const node of ['bogieFront','bogieRear']){
  for(const x of [axle,-axle]){
    for(const z of [tread,-tread]){
      solid(node,'metal',new T.CylinderGeometry(wheel,wheel,.068,28).rotateX(Math.PI/2).translate(x,wheel,z))
      solid(node,'metal',new T.CylinderGeometry(.12,.12,.1,12).rotateX(Math.PI/2).translate(x,wheel,z+Math.sign(z)*.05))
    }
    solid(node,'metal',new T.CylinderGeometry(.08,.08,1.6,10).rotateX(Math.PI/2).translate(x,wheel,0))
    box(node,'metal',x*.6,.42,0,.6,.36,.62)
  }
  for(const z of [.98,-.98]){
    box(node,'metal',0,.45,z,2.3,.13,.1)
    box(node,'metal',0,.2,z*.82,.8,.08,.07)
    box(node,'metal',0,.55,z,.34,.24,.14)
  }
  box(node,'metal',0,.56,0,.4,.2,1.9)
}
// The folded frame marks the place; the game draws the raised one itself.
box('pantograph','metal',2.6,3.16,0,1.7,.1,1.3)
box('pantograph','metal',2.6,3.3,0,.4,.05,1.7)

const root=new T.Group(),nodes=new Map()
root.name='T3'
for(const [name,x] of [['body',0],['pantograph',0],['bogieFront',pivot],['bogieRear',-pivot]]){
  const group=new T.Group()
  group.name='T3_'+name
  group.position.z=-x
  root.add(group);nodes.set(name,group)
}
let triangles=0
for(const [id,b] of buckets){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3))
  const final=mergeVertices(g,1e-4)
  const mesh=new T.Mesh(final,new T.MeshStandardMaterial({name:b.key,color:colors[b.key],side:T.DoubleSide}))
  mesh.name='T3_'+id
  nodes.get(b.node).add(mesh)
  triangles+=final.index.count/3
}
const size=new T.Box3().setFromObject(root).getSize(new T.Vector3())
console.log('triangles',triangles,'size',size.toArray().map(v=>v.toFixed(3)).join(' × '))
const data=await new GLTFExporter().parseAsync(root,{binary:true})
fs.writeFileSync(process.argv[2]??'assets/tram.glb',Buffer.from(data))
