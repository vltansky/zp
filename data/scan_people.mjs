// Packs the scanned passers-by of assets/people*.glb.
// Sources are not in the repository: put `<id>/<id>_LOD2.obj` and its PNG from the
// `<id>-Scan-LOD2.zip` archives of huggingface.co/datasets/digitalrealitylab/HSRD-100 (CC BY 4.0)
// into one folder, take face_landmarker.task from
// storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/ and run
//   node data/scan_people.mjs <folder> <face_landmarker.task> [python]
import {execFile} from 'node:child_process'
import {mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {promisify} from 'node:util'
import {build} from 'esbuild'
import sharp from 'sharp'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'

const [folder,faces,python='python3']=process.argv.slice(2)
const run=promisify(execFile),here=name=>fileURLToPath(new URL(name,import.meta.url))
// Women first. After the id: what the game may dye, who is slim enough for the
// rucksack, and `rare` for a face that must not come round twice in one street.
// `jacket~head~hat:wool:scarf` is put together from scans, see rehead(); `gloves`
// and `boots` darken bare hands and light shoes, `capped` says that the crown is a hat,
// `black` covers rents in dark trousers, `ironed` clears the folds under a shirt tail.
const files={
  '':[['HSR0015-Body-023','female','pack'],['HSR0028-Body-058','female','pack'],['HSR0081-Body-020','female','pack'],['HSR0112-Body-062','female','black'],
    ['HSR0102-Body-042','female','rare'],['HSR0040-Body-086','male','shirt','hair'],['HSR0023-Body-042','male','hair','ironed'],['HSR0040-Body-037','male','shirt','hair'],['HSR0023-Body-017','male','hair']],
  '-winter':[['HSR0081-Body-004','female','coat','long','boots','trousers','capped','gloves'],['HSR0027-Body-004','female','coat','trousers'],['HSR0112-Body-007~HSR0112-Body-036~HSR0015-Body-009:wine:wine','female','coat','trousers','gloves','boots'],
    ['HSR0015-Body-009~HSR0028-Body-058~HSR0028-Body-016:navy:grey','female','coat','trousers','gloves'],['HSR0015-Body-009~HSR0081-Body-020~HSR0015-Body-009:sand:sand','female','coat','trousers','boots','gloves'],
    ['HSR0040-Body-012~HSR0040-Body-086~HSR0028-Body-016:grey:black','male','coat','short','trousers','gloves','boots'],['HSR0040-Body-012~HSR0023-Body-042~HSR0015-Body-009:black:green','male','coat','short','trousers','gloves'],
    ['HSR0040-Body-012~HSR0023-Body-017~HSR0028-Body-016:black:grey','male','coat','short','trousers','gloves','boots'],['HSR0042-Body-011','male','rare']]}
const work=await mkdtemp(join(tmpdir(),'scan-people-'))
console.log('fits in',work)

// Sam standing at ease and at six moments of his walk, as the game poses him.
const bundle=await build({bundle:true,write:false,format:'esm',platform:'node',stdin:{resolveDir:here('..'),loader:'ts',contents:`
  import {readFileSync} from 'node:fs'
  import * as T from 'three'
  import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
  import {naturalStride} from './src/stride.ts'
  const file=readFileSync(${JSON.stringify(here('../assets/sam-pedestrian.glb'))}),end=20+file.readUInt32LE(12),g=JSON.parse(file.subarray(20,end).toString())
  g.materials=g.materials.map((m:{name:string})=>({name:m.name}))
  file.fill(32,20,end);Buffer.from(JSON.stringify(g)).copy(file,20)
  const {scene,animations}=await new GLTFLoader().parseAsync(new Uint8Array(file).buffer,'')
  const mixer=new T.AnimationMixer(scene),clips=naturalStride(scene,animations)
  let skeleton:T.Skeleton|undefined
  scene.traverse(o=>{if(o instanceof T.SkinnedMesh)skeleton??=o.skeleton})
  console.log(JSON.stringify([['Idle',0],...[0,1,2,3,4,5].map(k=>['Walk',k/6])].map(([name,at])=>{
    const clip=clips.find(c=>c.name===name)!
    mixer.stopAllAction();mixer.clipAction(clip).play();mixer.setTime(Number(at)*clip.duration);scene.updateMatrixWorld(true);skeleton!.update()
    return Object.fromEntries(skeleton!.bones.map((b,i)=>[b.name,[...skeleton!.boneMatrices!.slice(i*16,i*16+16)]]))
  })))`}})
await writeFile(join(work,'poses.mjs'),bundle.outputFiles[0].text)
await writeFile(join(work,'poses.json'),(await run('node',[join(work,'poses.mjs')])).stdout)

const queue=Object.values(files).flat().map(([id,,...looks])=>[id,...looks.filter(l=>!['pack','rare'].includes(l))].join('+'))
await Promise.all([0,1,2,3].map(async()=>{
  while(queue.length){
    const {stdout}=await run(python,[here('scan_people.py'),folder,here('scanJoints.json'),join(work,'poses.json'),work,queue.shift()],{env:{...process.env,OPENBLAS_NUM_THREADS:'1'}})
    process.stdout.write(stdout)
  }
}))
const everyone=[...new Set(Object.values(files).flat().map(([id])=>id))]
process.stdout.write((await run(python,[here('scan_eyes.py'),work,faces,...everyone])).stdout)
await MeshoptSimplifier.ready

// Positions in 1/8 mm, enough for a face at arm's length.
const unit=1/8000
async function pack(list){
  const chunks=[],views=[],accessors=[],meshes=[],nodes=[],images=[],textures=[],materials=[];let offset=0
  const add=(array,type,componentType,target,extra={})=>{
    const bytes=Buffer.from(array.buffer,array.byteOffset,array.byteLength)
    views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,...target?{target}:{},...extra.stride?{byteStride:extra.stride}:{}})
    chunks.push(bytes);offset+=bytes.length
    const pad=(4-offset%4)%4;if(pad){chunks.push(Buffer.alloc(pad));offset+=pad}
    if(type)accessors.push({bufferView:views.length-1,componentType,count:extra.count,type,...extra.normalized?{normalized:true}:{},...extra.min?{min:extra.min,max:extra.max}:{}})
    return accessors.length-1
  }
  for(const [id,sex,...looks] of list){
    const p=JSON.parse(await readFile(join(work,id+'.json'),'utf8')),face=JSON.parse(await readFile(join(work,id+'.eyes.json'),'utf8')),count=p.position.length/3
    const f32=Float32Array.from(p.position),all=Uint32Array.from(p.index)
    // Colour seams weigh little: a smooth outline matters more at a distance.
    const cut=(triangles,options)=>MeshoptSimplifier.simplifyWithAttributes(all,f32,3,Float32Array.from(p.uv),2,[.6,.6],null,3*triangles,.05,options)[0]
    const near=cut(9000,[]),far=cut(2200,['Permissive'])
    const P=new Int16Array(count*4),N=new Int8Array(count*4),U=new Uint16Array(count*2),W=new Uint8Array(count*4),min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9]
    for(let i=0;i<count;i++){
      for(let k=0;k<3;k++){
        const q=Math.round(p.position[i*3+k]/unit);P[i*4+k]=q;min[k]=Math.min(min[k],q);max[k]=Math.max(max[k],q)
        N[i*4+k]=Math.round(p.normal[i*3+k]*127)
      }
      let sum=0
      for(let k=1;k<4;k++)sum+=W[i*4+k]=Math.round(p.weight[i*4+k]*255)
      W[i*4]=255-sum
    }
    p.uv.forEach((v,i)=>{U[i]=Math.round(v*65535)})
    const attributes={
      POSITION:add(P,'VEC3',5122,34962,{count,stride:8,min,max}),NORMAL:add(N,'VEC3',5120,34962,{count,stride:4,normalized:true}),
      TEXCOORD_0:add(U,'VEC2',5123,34962,{count,normalized:true,stride:4}),JOINTS_0:add(Uint8Array.from(p.joint),'VEC4',5121,34962,{count,stride:4}),
      WEIGHTS_0:add(W,'VEC4',5121,34962,{count,normalized:true,stride:4})}
    const levels=[near,far].map(i=>add(Uint16Array.from(i),'SCALAR',5123,34963,{count:i.length}))
    const atlas=await sharp(join(work,id+'.png')).webp({quality:80,alphaQuality:70}).toBuffer()
    add(atlas);images.push({bufferView:views.length-1,mimeType:'image/webp',name:id})
    textures.push({extensions:{EXT_texture_webp:{source:images.length-1}}})
    materials.push({name:id,extras:{...p.looks,sex,tags:looks,face},pbrMetallicRoughness:{baseColorTexture:{index:textures.length-1},metallicFactor:0,roughnessFactor:.8}})
    meshes.push({name:id,primitives:levels.map(indices=>({attributes,indices,material:materials.length-1}))})
    nodes.push({name:id,mesh:meshes.length-1,scale:[unit,unit,unit]})
    console.log(id,'triangles',near.length/3,far.length/3,'atlas KB',atlas.length>>10)
  }
  const json=Buffer.from(JSON.stringify({asset:{version:'2.0',copyright:'HSRD-100 (c) Digital Reality Lab, CC BY 4.0, adapted',generator:'data/scan_people.mjs'},
    extensionsUsed:['KHR_mesh_quantization','EXT_texture_webp'],extensionsRequired:['KHR_mesh_quantization','EXT_texture_webp'],
    scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials,textures,images,accessors,bufferViews:views,buffers:[{byteLength:offset}]}))
  const text=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]),bin=Buffer.concat(chunks),head=Buffer.alloc(20),mid=Buffer.alloc(8)
  head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+text.length+bin.length,8);head.writeUInt32LE(text.length,12);head.write('JSON',16)
  mid.writeUInt32LE(bin.length,0);mid.writeUInt32LE(0x004e4942,4)
  return Buffer.concat([head,text,mid,bin])
}
for(const [suffix,list] of Object.entries(files)){
  const glb=await pack(list)
  await writeFile(here(`../assets/people${suffix}.glb`),glb)
  console.log('people'+suffix,'MB',(glb.length/1e6).toFixed(2))
}
