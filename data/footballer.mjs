// Packs the footballer of src/matchday/players.ts into assets/footballer.glb: one young
// man in a plain kit, three haircuts, three levels of detail and twelve clips of moves.
// Sources are not in the repository. Put into one folder:
//   makehuman/  github.com/makehumancommunity/makehuman (body and shapes, CC0)
//   mpfb2/      github.com/makehumancommunity/mpfb2 (weights of the game rig, CC0)
//   system/     files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip
//   football/   github.com/google-research/football (moves, third_party/gfootball_engine, Unlicense)
// and run, with a Python that has numpy and pillow:
//   node data/footballer.mjs <folder> [python]
import {execFile} from 'node:child_process'
import {mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {promisify} from 'node:util'
import sharp from 'sharp'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'

const [folder,python='python3']=process.argv.slice(2)
const run=promisify(execFile),here=name=>fileURLToPath(new URL(name,import.meta.url))
const work=await mkdtemp(join(tmpdir(),'footballer-'))
for(const script of ['footballer_figure.py','footballer_moves.py'])process.stdout.write((await run(python,[here(script),folder,work])).stdout)
const json=async name=>JSON.parse(await readFile(join(work,name),'utf8'))
const p=await json('figure.json'),rig=await json('rig.json'),moves=await json('moves.json')
await MeshoptSimplifier.ready

// Triangles of every part (see `part` in footballer_figure.py) at each level.
const levels=[
  {skin:5200,jersey:2000,shorts:700,socks:700,boots:1300,eyes:172,brow:96,hair:900},
  {skin:1500,jersey:620,shorts:260,socks:240,boots:300,eyes:24,brow:24,hair:300},
  {skin:520,jersey:260,shorts:120,socks:100,boots:110,eyes:0,brow:0,hair:110},
]
const partNames=['skin','jersey','shorts','socks','boots','eyes','brow','hair','hair','hair']
const unit=1/8000,count=p.P.length/3,position=Float32Array.from(p.P),uv=Float32Array.from(p.UV)
const chunks=[],views=[],accessors=[];let offset=0
const add=(array,type,componentType,target,extra={})=>{
  const bytes=Buffer.from(array.buffer,array.byteOffset,array.byteLength)
  views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,...target?{target}:{},...extra.stride?{byteStride:extra.stride}:{}})
  chunks.push(bytes);offset+=bytes.length
  const pad=(4-offset%4)%4;if(pad){chunks.push(Buffer.alloc(pad));offset+=pad}
  if(type)accessors.push({bufferView:views.length-1,componentType,count:extra.count,type,...extra.normalized?{normalized:true}:{},...extra.min?{min:extra.min,max:extra.max}:{}})
  return accessors.length-1
}
const cuts=levels.map((level,l)=>partNames.flatMap((name,part)=>{
  if(!level[name])return []
  const own=[]
  for(let i=0;i<p.F.length;i+=3)if(p.part[p.F[i]]===part)own.push(p.F[i],p.F[i+1],p.F[i+2])
  return [...MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(own),position,3,uv,2,[.4,.4],null,3*level[name],1,l?['Permissive']:[])[0]]
}))
// Only the vertices some level still uses.
const used=new Map();for(const cut of cuts)for(const i of cut)if(!used.has(i))used.set(i,used.size)
const n=used.size,P=new Int16Array(n*4),N=new Int8Array(n*4),U=new Uint16Array(n*2),J=new Uint8Array(n*4),W=new Uint8Array(n*4),C=new Uint8Array(n*4),min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9]
for(const [i,o] of used){
  for(let k=0;k<3;k++){const q=Math.round(p.P[i*3+k]/unit);P[o*4+k]=q;min[k]=Math.min(min[k],q);max[k]=Math.max(max[k],q);N[o*4+k]=Math.round(p.N[i*3+k]*127)}
  let sum=0;for(let k=1;k<4;k++)sum+=W[o*4+k]=Math.round(p.W[i*4+k]*255)
  W[o*4]=255-sum
  for(let k=0;k<4;k++)J[o*4+k]=p.J[i*4+k]
  U[o*2]=Math.round(p.UV[i*2]*65535);U[o*2+1]=Math.round(p.UV[i*2+1]*65535)
  C[o*4]=p.part[i]
}
const attributes={
  POSITION:add(P,'VEC3',5122,34962,{count:n,stride:8,min,max}),NORMAL:add(N,'VEC3',5120,34962,{count:n,stride:4,normalized:true}),
  TEXCOORD_0:add(U,'VEC2',5123,34962,{count:n,normalized:true,stride:4}),JOINTS_0:add(J,'VEC4',5121,34962,{count:n,stride:4}),
  WEIGHTS_0:add(W,'VEC4',5121,34962,{count:n,normalized:true,stride:4}),_PART:add(C,'SCALAR',5121,34962,{count:n,stride:4})}
const indices=cuts.map(c=>add(Uint16Array.from(c,i=>used.get(i)),'SCALAR',5123,34963,{count:c.length}))
// The clips: for each frame and bone three rows of the matrix, in 1/8192. They travel as
// text beside the node: dracoModels.mjs drops every accessor that no mesh or animation names.
const clips=Object.keys(moves.clips),frames=moves.clips[clips[0]].length,bones=rig.names.length
const poses=new Int16Array(clips.length*frames*bones*12)
clips.forEach((name,c)=>moves.clips[name].forEach((m,f)=>{for(let b=0;b<bones;b++)for(let row=0;row<3;row++)for(let col=0;col<4;col++)
  poses[((c*frames+f)*bones+b)*12+row*4+col]=Math.round(m[b*16+col*4+row]*8192)}))
const sheet=await sharp(join(work,'sheet.png')).webp({quality:82,alphaQuality:80}).toBuffer()
add(sheet)
const scene=Buffer.from(JSON.stringify({asset:{version:'2.0',copyright:'MakeHuman (CC0), Gameplay Football (Unlicense), adapted',generator:'data/footballer.mjs'},
  extensionsUsed:['KHR_mesh_quantization','EXT_texture_webp'],extensionsRequired:['KHR_mesh_quantization','EXT_texture_webp'],
  scene:0,scenes:[{nodes:[0]}],nodes:[{name:'Footballer',mesh:0,scale:[unit,unit,unit],extras:{clips,frames,bones,poses:Buffer.from(poses.buffer).toString('base64'),cycles:moves.cycles,contact:moves.contact}}],
  meshes:[{name:'Footballer',primitives:indices.map(i=>({attributes,indices:i,material:0}))}],
  materials:[{name:'Footballer',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.8}}],
  textures:[{extensions:{EXT_texture_webp:{source:0}}}],images:[{bufferView:views.length-1,mimeType:'image/webp',name:'Footballer'}],
  accessors,bufferViews:views,buffers:[{byteLength:offset}]}))
const text=Buffer.concat([scene,Buffer.alloc((4-scene.length%4)%4,32)]),bin=Buffer.concat(chunks),head=Buffer.alloc(20),mid=Buffer.alloc(8)
head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+text.length+bin.length,8);head.writeUInt32LE(text.length,12);head.write('JSON',16)
mid.writeUInt32LE(bin.length,0);mid.writeUInt32LE(0x004e4942,4)
await writeFile(here('../assets/footballer.glb'),Buffer.concat([head,text,mid,bin]))
console.log('vertices',n,'triangles',cuts.map(c=>c.length/3),'sheet KB',sheet.length>>10,'file KB',bin.length>>10)
