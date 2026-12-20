import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
// Run from the game root with the folder holding scene.gltf and scene.bin of
// "USSR Tram 71-605 (hollow)". Sources and licence: assets/tram-CREDITS.txt.
//   node data/prepareTram.mjs <folder>
global.self=global
await MeshoptSimplifier.ready
global.FileReader=class{
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
const dir=process.argv[2]
if(!dir)throw new Error('usage: node data/prepareTram.mjs <folder with scene.gltf and scene.bin>')
const json=JSON.parse(fs.readFileSync(dir+'/scene.gltf','utf8'))
// The donor has no textures. Drop its material values; the game sets paint.
json.materials=json.materials.map(({name})=>({name}))
// Pack the pair as one GLB in memory: a separate .bin needs a browser fetch.
delete json.buffers[0].uri
const pad=(b,fill)=>Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,fill)])
const head=pad(Buffer.from(JSON.stringify(json)),32),bin=pad(fs.readFileSync(dir+'/scene.bin'),0)
const chunk=(b,type)=>{const h=Buffer.alloc(8);h.writeUInt32LE(b.length,0);h.writeUInt32LE(type,4);return Buffer.concat([h,b])}
const glb=Buffer.concat([Buffer.alloc(12),chunk(head,0x4e4f534a),chunk(bin,0x004e4942)])
glb.writeUInt32LE(0x46546c67,0);glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length,8)
const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'')
scene.updateMatrixWorld(true)

// Donor units, measured on the mesh. Bogie centres stand 12.5 units apart and
// the wheel treads 2.665 units apart. One scale of 0.6 gives the 7.5 m bogie
// base of the 71-605 and 1.60 m between tread centres, the 1524 mm gauge plus
// the 68 mm railhead of src/tramPlan.ts. The donor body is 3.41 units wide,
// 2.05 m at that scale against 2.6 m for the real car, so only the body is
// widened. Lengths and heights keep the common scale.
const unit=.6
const bogieX=[6.35,18.85],middle=(bogieX[0]+bogieX[1])/2
const bodyAxis=-1.705,wheelAxis=-1.7375,bodyAcross=2.6/3.41
const bogieBase=(bogieX[1]-bogieX[0])*unit

// Donor material → game part and base colour. The livery stays close to the
// donor's red and white; the Zaporizhzhia livery of a given year is unconfirmed.
const parts={
  Color_A05:['paint',0x9b1d1a],auto_4:['cream',0xe4dfd0],Color_M08:['dark',0x2a2828],
  FrontColor:['lamp',0xf2efe4],Translucent_Glass_Blue:['glass',0x1d2427],Translucent_Glass_Gold:['amber',0xc78a1c],
  auto_34:['dark',0x2a2828],auto_36:['dark',0x2a2828]
}
const colors={bogie:0x2c2c2e,pantograph:0x2f2f31}
const buckets=new Map()
function push(node,key,hex,tri){
  const id=node+'_'+key
  let b=buckets.get(id)
  if(!b)buckets.set(id,b={node,key,hex,positions:[],normals:[]})
  for(const [p,n] of tri){b.positions.push(...p);b.normals.push(...n)}
}
// Game frame: forward along -Z, right along +X, rail top at y=0, origin halfway
// between the bogie centres. The cab is at the donor's +X end and the doors on
// its +Z side, the right-hand side in the direction of travel.
function place([x,y,z],across,axis){
  return [(z-axis)*across,y*unit,-(x-middle)*unit]
}
scene.traverse(o=>{
  if(!o.isMesh)return
  const [key,hex]=parts[o.material.name]??(()=>{throw new Error('Unknown donor material '+o.material.name)})()
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
  const p=g.attributes.position,n=g.attributes.normal,index=g.index.array
  for(let i=0;i<index.length;i+=3){
    const v=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,index[i+k]))
    const c=v[0].clone().add(v[1]).add(v[2]).divideScalar(3)
    const running=(o.material.name==='auto_34'||o.material.name==='auto_36')&&c.y<1.4&&c.x>3&&c.x<22
    // The roof reaches 5.38 units. Only the red frame rises above it.
    const pantograph=o.material.name==='Color_A05'&&c.y>5.0
    // FrontColor carries the headlamps and most of the flat roof.
    const roof=o.material.name==='FrontColor'&&c.y>4
    const across=running||pantograph?unit:bodyAcross
    const axis=running?wheelAxis:bodyAxis
    // A non-uniform scale bends normals by the inverse transpose.
    const tri=[0,1,2].map(k=>{
      const q=place(v[k].toArray(),across,axis)
      const m=new T.Vector3().fromBufferAttribute(n,index[i+k])
      m.set(m.z/across,m.y/unit,-m.x/unit).normalize()
      return [q,m.toArray()]
    })
    if(running){
      const front=c.x>middle
      const centre=-((front?bogieX[1]:bogieX[0])-middle)*unit
      for(const t of tri)t[0][2]-=centre
      push(front?'bogieFront':'bogieRear','metal',colors.bogie,tri)
    }else if(pantograph)push('pantograph','metal',colors.pantograph,tri)
    else if(roof)push('body','cream',parts.auto_4[1],tri)
    else push('body',key,hex,tri)
  }
})

const root=new T.Group()
root.name='KTM5'
const nodes=new Map()
for(const [name,z] of [['body',0],['pantograph',0],['bogieFront',-bogieBase/2],['bogieRear',bogieBase/2]]){
  const group=new T.Group()
  group.name='KTM5_'+name
  group.position.z=z
  root.add(group)
  nodes.set(name,group)
}
let triangles=0
for(const [id,b] of buckets){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3))
  const body=b.node==='body'
  // The donor stores each facet with its own vertices. Weld the dark running
  // gear and pantograph on position alone so the simplifier can collapse
  // edges, then facet them again. Remove detail under 6 mm there (17 segments
  // round a 710 mm wheel remain) and under 2 mm on the body, weighting normals
  // as src/vehicleLod.ts does.
  if(!body)g.deleteAttribute('normal')
  const merged=mergeVertices(g,1e-4)
  const index=new Uint32Array(merged.index.array),position=new Float32Array(merged.attributes.position.array)
  const [kept]=body?
    MeshoptSimplifier.simplifyWithAttributes(index,position,3,new Float32Array(merged.attributes.normal.array),3,[.5,.5,.5],null,0,.002,['ErrorAbsolute']):
    MeshoptSimplifier.simplify(index,position,3,0,.006,['ErrorAbsolute'])
  merged.setIndex(new T.BufferAttribute(kept,1))
  const compact=merged.toNonIndexed()
  if(!body)compact.computeVertexNormals()
  const final=mergeVertices(compact,1e-5)
  const mesh=new T.Mesh(final,new T.MeshStandardMaterial({name:b.key,color:b.hex,side:T.DoubleSide}))
  mesh.name='KTM5_'+id
  nodes.get(b.node).add(mesh)
  triangles+=final.index.count/3
  console.log(mesh.name,final.index.count/3)
}
const box=new T.Box3().setFromObject(root)
console.log('triangles',triangles,'size',box.getSize(new T.Vector3()).toArray().map(v=>v.toFixed(3)).join(' × '),'bogie base',bogieBase.toFixed(3))
const data=await new GLTFExporter().parseAsync(root,{binary:true})
fs.writeFileSync('assets/tram.glb',Buffer.from(data))
