// Fits Microsoft Rocketbox people to Sam's skeleton, so the walk, the bench and
// the bus steps of src/crowd.ts move them unchanged. Sources are not in the
// repository: put the `objects/` GLB of each name below into one folder from
// huggingface.co/datasets/codepawl/rocketbox-avatars-glb (MIT) and run
//   node data/rocketbox_people.mjs <folder>
import {readFile,writeFile} from 'node:fs/promises'
import * as T from 'three'
import sharp from 'sharp'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'

const folder=process.argv[2]
// Summer clothes only: the game shows August.
const names=['female-adult-01','female-adult-02','female-adult-03','female-adult-08','female-adult-13','female-adult-17',
  'male-adult-01','male-adult-08','male-adult-09','male-adult-11','male-adult-14','male-adult-16']
await Promise.all([MeshoptDecoder.ready,MeshoptSimplifier.ready])
const arrays={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}
const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}

async function open(url){
  const b=await readFile(url),end=20+b.readUInt32LE(12),g=JSON.parse(b.subarray(20,end)),bin=b.subarray(end+8)
  const views=g.bufferViews.map(v=>{
    const packed=v.extensions?.EXT_meshopt_compression
    if(!packed)return bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength)
    const out=new Uint8Array(packed.count*packed.byteStride)
    MeshoptDecoder.decodeGltfBuffer(out,packed.count,packed.byteStride,bin.subarray(packed.byteOffset??0,(packed.byteOffset??0)+packed.byteLength),packed.mode,packed.filter)
    return out
  })
  const read=i=>{
    const a=g.accessors[i],v=g.bufferViews[a.bufferView],data=views[a.bufferView],K=arrays[a.componentType],n=widths[a.type],size=K.BYTES_PER_ELEMENT
    const stride=v.byteStride??n*size,out=new Float64Array(a.count*n),view=new DataView(data.buffer,data.byteOffset,data.byteLength)
    const get={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType]
    const unit=a.normalized?({5120:127,5121:255,5122:32767,5123:65535})[a.componentType]:1
    for(let k=0;k<a.count;k++)for(let c=0;c<n;c++)out[k*n+c]=view[get]((a.byteOffset??0)+k*stride+c*size,true)/unit
    return out
  }
  const world=g.nodes.map(()=>null),parent=g.nodes.map(()=>-1)
  g.nodes.forEach((n,i)=>n.children?.forEach(c=>{parent[c]=i}))
  const place=i=>{
    if(world[i])return world[i]
    const n=g.nodes[i],m=new T.Matrix4()
    if(n.matrix)m.fromArray(n.matrix)
    else m.compose(new T.Vector3(...n.translation??[0,0,0]),new T.Quaternion(...n.rotation??[0,0,0,1]),new T.Vector3(...n.scale??[1,1,1]))
    return world[i]=parent[i]<0?m:m.premultiply(place(parent[i]))
  }
  const skin=g.skins[0],inverse=read(skin.inverseBindMatrices)
  const bones=skin.joints.map((j,k)=>({name:g.nodes[j].name,bind:new T.Matrix4().fromArray(inverse,k*16),node:j}))
  return {g,views,read,place,bones}
}

// Joints of Sam in his bind pose. The game samples poses with an identity bind
// matrix, so these are metres in the space of its vertex buffers.
const sam=await open(new URL('../assets/sam-pedestrian.glb',import.meta.url))
const samAt=new Map(sam.bones.map(b=>[b.name,new T.Vector3().setFromMatrixPosition(b.bind.clone().invert())]))
const samIndex=new Map(sam.bones.map((b,i)=>[b.name,i]))

// Rocketbox joint: [Sam's joint, the next joint of the limb, a joint that fixes the roll].
const map={Pelvis:['pelvis'],Spine:['spine_01'],Spine1:['spine_02'],Spine2:['spine_03'],Neck:['neck_01'],Head:['head']}
for(const [S,s] of [['L','l'],['R','r']]){
  Object.assign(map,{[S+' Thigh']:['thigh_'+s,S+' Calf'],[S+' Calf']:['calf_'+s,S+' Foot'],[S+' Foot']:['foot_'+s],[S+' Toe0']:['ball_'+s],
    [S+' Clavicle']:['clavicle_'+s],[S+' UpperArm']:['upperarm_'+s,S+' Forearm'],[S+' Forearm']:['lowerarm_'+s,S+' Hand'],[S+' Hand']:['hand_'+s,S+' Finger2',S+' Finger1',S+' Finger4']})
  for(const [n,f] of ['thumb','index','middle','ring','pinky'].entries()){
    const at=S+' Finger'+n,own=[at,at+'1',at+'2']
    own.forEach((bone,k)=>{map[bone]=[`${f}_0${k+1}_${s}`,k<2?own[k+1]:undefined]})
  }
}

const size=1024,cells={body:[0,0,1024,640],head:[0,640,640,384],opacity:[640,640,384,384]}
const linear=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4

// Marks the shirt in alpha, so the game can dye it, and measures the clothes
// for the plain figures far away. The library shares two texture layouts.
function dress(sheet,female){
  const [,,width,height]=cells.body,sums={shirt:[0,0,0,0],legs:[0,0,0,0],hair:[0,0,0,0]}
  const add=(k,i)=>{for(let c=0;c<3;c++)sums[k][c]+=linear(sheet[i+c]);sums[k][3]++}
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*size+x)*4,[r,g,b]=sheet.subarray(i,i+3),u=x/width,v=y/height,side=Math.abs(u-.5)
    const top=Math.max(r,g,b),low=Math.min(r,g,b),hue=top===r&&top>low?60*(g-b)/(top-low):-1
    const skin=hue>4&&hue<34&&(top-low)/top>.26&&top>105
    const shirt=side<(v<.26||v>.68?.165:.2)||(female?v>.24&&v<.54:v>.42&&v<.7)
    sheet[i+3]=shirt&&!skin?150:255
    if(top<18)continue
    if(side<.12&&!skin)add('shirt',i)
    if(!skin&&side>.2&&(female?v>.6&&v<.7:v>.05&&v<.2))add('legs',i)
  }
  // Hair above the forehead in the head texture.
  for(let y=cells.head[1]+8;y<cells.head[1]+90;y+=2)for(const x of [60,90,540,570]){
    const i=(y*size+x)*4
    if(Math.max(sheet[i],sheet[i+1],sheet[i+2])>18)add('hair',i)
  }
  return Object.fromEntries(Object.entries(sums).map(([k,v])=>[k,v.slice(0,3).map(c=>+(c/Math.max(1,v[3])).toFixed(3))]))
}
const people=[]
for(const name of names){
  const file=await open(`${folder}/${name}.glb`),{g}=file
  const node=g.nodes.findIndex(n=>n.mesh!==undefined&&n.skin!==undefined)
  const joints=new Map(file.bones.map((b,i)=>[b.name.replace('Bip01 ',''),i]))
  const rest=file.bones.map(b=>file.place(b.node))
  const at=n=>new T.Vector3().setFromMatrixPosition(rest[joints.get(n)])
  const pull=rest.map((m,i)=>m.clone().multiply(file.bones[i].bind))
  // Sam has long legs. Meet him half way: the person keeps their own bulk, the
  // legs stretch to his stride and the trunk shortens to his neck.
  const legs=(samAt.get('thigh_l').y-samAt.get('foot_l').y)/(at('L Thigh').y-at('L Foot').y),scale=legs*.93
  const hips=samAt.get('pelvis'),trunk=(samAt.get('neck_01').y-hips.y)/((at('Neck').y-at('Pelvis').y)*scale)
  const fit=new Map(),aim=new Map()
  for(const n of Object.keys(map))aim.set(n,samAt.get(map[n][0]).clone())
  const body=n=>{const p=at(n).sub(at('Pelvis')).multiplyScalar(scale);p.y*=trunk;return p.add(hips)}
  const soft=['Pelvis','Spine','Spine1','Spine2','L Clavicle','R Clavicle']
  for(const n of [...soft,'Neck'])aim.set(n,body(n))
  aim.set('Head',at('Head').sub(at('Neck')).multiplyScalar(scale).add(aim.get('Neck')))
  // Shoulders keep the person's own width. With the arms down the sleeves add to
  // it, so women's come in a little more.
  for(const S of ['L','R']){
    const shift=(body(S+' UpperArm').x-aim.get(S+' UpperArm').x)*(name.startsWith('female')?1.35:1.1)
    for(const n of Object.keys(map))if(n.startsWith(S+' ')&&/UpperArm|Forearm|Hand|Finger/.test(n))aim.get(n).x+=shift
  }
  const spin=(a,b)=>new T.Quaternion().setFromUnitVectors(a.clone().normalize(),b.clone().normalize())
  for(const [n,[,next,left,right]] of Object.entries(map)){
    const a=at(n),b=aim.get(n),q=new T.Quaternion(),along=new T.Vector3(0,1,0);let long=1
    // The trunk is one soft volume and keeps its posture.
    if(soft.includes(n))long=trunk
    else if(next){
      const da=at(next).sub(a),db=aim.get(next).clone().sub(b)
      q.copy(spin(da,db));along.copy(da).normalize();long=db.length()/(da.length()*scale)
      if(left){
        // Turn the palm the same way too.
        const pa=at(right).sub(at(left)).applyQuaternion(q),pb=aim.get(right).clone().sub(aim.get(left)),axis=db.clone().normalize()
        pa.addScaledVector(axis,-pa.dot(axis));pb.addScaledVector(axis,-pb.dot(axis))
        q.premultiply(spin(pa,pb))
      }
    }
    // The last joint of a finger follows the one before it.
    else if(/Finger\d2$/.test(n))q.copy(fit.get(n.slice(0,-1)+'1').q)
    const stretch=new T.Matrix4(),{x,y,z}=along,thin=/UpperArm|Forearm/.test(n)?name.startsWith('female')?.84:.94:1,k=Math.min(1.35,Math.max(.7,long))-thin
    // Longer or shorter along the bone; the library's upper arms are heavy.
    stretch.set(thin+k*x*x,k*x*y,k*x*z,0,k*x*y,thin+k*y*y,k*y*z,0,k*x*z,k*y*z,thin+k*z*z,0,0,0,0,1)
    const m=new T.Matrix4().makeTranslation(b).multiply(new T.Matrix4().makeRotationFromQuaternion(q)).multiply(new T.Matrix4().makeScale(scale,scale,scale)).multiply(stretch).multiply(new T.Matrix4().makeTranslation(a.negate()))
    fit.set(n,{m,q,long})
  }
  const names_=file.bones.map(b=>b.name.replace('Bip01 ',''))
  const face=n=>map[n]?n:'Head'
  const position=[],normal=[],uv=[],joint=[],weight=[],index=[]
  const v=new T.Vector3(),d=new T.Vector3(),sumV=new T.Vector3(),sumN=new T.Vector3()
  for(const prim of g.meshes[g.nodes[node].mesh].primitives){
    const mat=g.materials[prim.material],part=mat.name.split('_').pop(),cell=cells[part]
    const P=file.read(prim.attributes.POSITION),N=file.read(prim.attributes.NORMAL),U=file.read(prim.attributes.TEXCOORD_0),J=file.read(prim.attributes.JOINTS_0),W=file.read(prim.attributes.WEIGHTS_0)
    const tx=mat.pbrMetallicRoughness?.baseColorTexture?.extensions?.KHR_texture_transform
    const base=position.length/3
    for(let i=0;i<P.length/3;i++){
      sumV.set(0,0,0);sumN.set(0,0,0)
      const own=new Map();let total=0
      for(let k=0;k<4;k++)total+=W[i*4+k]
      for(let k=0;k<4;k++){
        const w=W[i*4+k]/total
        if(!w)continue
        const b=J[i*4+k],to=face(names_[b]),m=fit.get(to).m
        v.fromArray(P,i*3).applyMatrix4(pull[b]).applyMatrix4(m);sumV.addScaledVector(v,w)
        d.fromArray(N,i*3).transformDirection(pull[b]).transformDirection(m);sumN.addScaledVector(d,w)
        const s=samIndex.get(map[to][0]);own.set(s,(own.get(s)??0)+w)
      }
      sumN.normalize()
      position.push(...sumV);normal.push(...sumN)
      let s=U[i*2],t=U[i*2+1]
      if(tx){s=s*(tx.scale?.[0]??1)+(tx.offset?.[0]??0);t=t*(tx.scale?.[1]??1)+(tx.offset?.[1]??0)}
      const pad=1.5
      uv.push((cell[0]+pad+Math.min(1,Math.max(0,s))*(cell[2]-2*pad))/size,(cell[1]+pad+Math.min(1,Math.max(0,t))*(cell[3]-2*pad))/size)
      const list=[...own].sort((a,b)=>b[1]-a[1]).slice(0,4),bytes=list.map(([,w])=>Math.round(w*255))
      bytes[0]+=255-bytes.reduce((a,b)=>a+b,0)
      for(let k=0;k<4;k++){joint.push(list[k]?.[0]??0);weight.push(bytes[k]??0)}
    }
    for(const k of file.read(prim.indices))index.push(base+k)
  }
  let low=Infinity,high=-Infinity
  for(let i=1;i<position.length;i+=3){low=Math.min(low,position[i]);high=Math.max(high,position[i])}
  const f32=Float32Array.from(position),far=MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(index),f32,3,Float32Array.from(uv),2,[.6,.6],null,3*2200,.05,['Permissive'])[0]
  const layers=[]
  for(const mat of g.materials){
    const part=mat.name.split('_').pop(),cell=cells[part],tex=g.textures[mat.pbrMetallicRoughness.baseColorTexture.index]
    const image=g.images[tex.extensions?.EXT_texture_webp?.source??tex.source]
    let picture=sharp(file.views[image.bufferView]).resize(cell[2],cell[3],{fit:'fill',kernel:'lanczos3'})
    layers.push({input:await picture.ensureAlpha().png().toBuffer(),left:cell[0],top:cell[1]})
  }
  const sheet=await sharp({create:{width:size,height:size,channels:4,background:{r:60,g:45,b:35,alpha:0}}}).composite(layers).raw().toBuffer()
  const looks=dress(sheet,name.startsWith('female'))
  const atlas=await sharp(sheet,{raw:{width:size,height:size,channels:4}}).webp({quality:82,alphaQuality:70}).toBuffer()
  console.log(JSON.stringify(looks));console.log(name,'vertices',position.length/3,'triangles',index.length/3,far.length/3,'scale',scale.toFixed(3),'y',low.toFixed(3),high.toFixed(3),'atlas KB',atlas.length>>10)
  people.push({name,position,normal,uv,joint,weight,index,far,atlas,looks})
}

// Positions in 1/8 mm, enough for a face at arm's length.
const unit=1/8000,chunks=[],views=[],accessors=[];let offset=0
const add=(array,type,componentType,target,extra={})=>{
  const bytes=Buffer.from(array.buffer,array.byteOffset,array.byteLength)
  views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,...target?{target}:{},...extra.stride?{byteStride:extra.stride}:{}})
  chunks.push(bytes);offset+=bytes.length
  const pad=(4-offset%4)%4;if(pad){chunks.push(Buffer.alloc(pad));offset+=pad}
  if(type)accessors.push({bufferView:views.length-1,componentType,count:extra.count,type,...extra.normalized?{normalized:true}:{},...extra.min?{min:extra.min,max:extra.max}:{}})
  return accessors.length-1
}
const meshes=[],nodes=[],images=[],textures=[],materials=[]
for(const p of people){
  const count=p.position.length/3,P=new Int16Array(count*4),N=new Int8Array(count*4),U=new Uint16Array(count*2),min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9]
  for(let i=0;i<count;i++)for(let k=0;k<3;k++){
    const q=Math.round(p.position[i*3+k]/unit);P[i*4+k]=q;min[k]=Math.min(min[k],q);max[k]=Math.max(max[k],q)
    N[i*4+k]=Math.round(p.normal[i*3+k]*127)
  }
  p.uv.forEach((v,i)=>{U[i]=Math.round(v*65535)})
  const attributes={
    POSITION:add(P,'VEC3',5122,34962,{count,stride:8,min,max}),NORMAL:add(N,'VEC3',5120,34962,{count,stride:4,normalized:true}),
    TEXCOORD_0:add(U,'VEC2',5123,34962,{count,normalized:true,stride:4}),JOINTS_0:add(Uint8Array.from(p.joint),'VEC4',5121,34962,{count,stride:4}),
    WEIGHTS_0:add(Uint8Array.from(p.weight),'VEC4',5121,34962,{count,normalized:true,stride:4})}
  const near=add(Uint16Array.from(p.index),'SCALAR',5123,34963,{count:p.index.length}),far=add(Uint16Array.from(p.far),'SCALAR',5123,34963,{count:p.far.length})
  add(p.atlas);images.push({bufferView:views.length-1,mimeType:'image/webp',name:p.name})
  textures.push({extensions:{EXT_texture_webp:{source:images.length-1}}})
  materials.push({name:p.name,extras:p.looks,pbrMetallicRoughness:{baseColorTexture:{index:textures.length-1},metallicFactor:0,roughnessFactor:.8}})
  meshes.push({name:p.name,primitives:[near,far].map(indices=>({attributes,indices,material:materials.length-1}))})
  nodes.push({name:p.name,mesh:meshes.length-1,scale:[unit,unit,unit]})
}
const json=Buffer.from(JSON.stringify({asset:{version:'2.0',copyright:'Microsoft Rocketbox Avatar Library (c) 2020 Microsoft, MIT License',generator:'data/rocketbox_people.mjs'},
  extensionsUsed:['KHR_mesh_quantization','EXT_texture_webp'],extensionsRequired:['KHR_mesh_quantization','EXT_texture_webp'],
  scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials,textures,images,accessors,bufferViews:views,buffers:[{byteLength:offset}]}))
const text=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]),bin=Buffer.concat(chunks),head=Buffer.alloc(20),mid=Buffer.alloc(8)
head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+text.length+bin.length,8);head.writeUInt32LE(text.length,12);head.write('JSON',16)
mid.writeUInt32LE(bin.length,0);mid.writeUInt32LE(0x004e4942,4)
await writeFile(new URL('../assets/people.glb',import.meta.url),Buffer.concat([head,text,mid,bin]))
console.log('MB',((28+text.length+bin.length)/1e6).toFixed(2))
