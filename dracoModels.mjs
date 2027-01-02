import draco3d from 'draco3dgltf'
import {writeModel} from './mobileModels.mjs'

let module
const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
const arrays={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}
const adders={5120:'AddInt8Attribute',5121:'AddUInt8Attribute',5122:'AddInt16Attribute',5123:'AddUInt16Attribute',5125:'AddUInt32Attribute',5126:'AddFloatAttributeToMesh'}
// Bits per float value, no coarser than the steps in compactModel. Draco keeps integers exactly.
const kinds={POSITION:['POSITION',16],NORMAL:['NORMAL',10],TEXCOORD:['TEX_COORD',14],COLOR:['COLOR',10]}

// data/pedestrians.json, forearms.json and crowdShapes.json name this model's
// vertices by number, and Draco renumbers them.
export const numbered=new Set(['sam-pedestrian.glb'])

// Same nodes, materials, types and pictures. Only the order of vertices and
// triangles inside a primitive changes.
export async function dracoModel(bytes){
  const end=20+bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,end))
  const views=gltf.bufferViews.map(({byteOffset=0,byteLength})=>bytes.subarray(end+8+byteOffset,end+8+byteOffset+byteLength))
  const E=await (module??=draco3d.createEncoderModule({}))
  const read=index=>{
    const a=gltf.accessors[index],n=sizes[a.type],out=new arrays[a.componentType](a.count*n),item=n*out.BYTES_PER_ELEMENT
    const stride=gltf.bufferViews[a.bufferView].byteStride??item,from=a.byteOffset??0,to=new Uint8Array(out.buffer)
    for(let v=0;v<a.count;v++)to.set(views[a.bufferView].subarray(from+v*stride,from+v*stride+item),v*item)
    return out
  }
  const packed=[],accessors=[...gltf.accessors]
  for(const mesh of gltf.meshes)for(const primitive of mesh.primitives){
    if((primitive.mode??4)!==4||primitive.indices===undefined||primitive.targets)throw Error('Draco needs plain indexed triangles')
    const encoder=new E.Encoder(),builder=new E.MeshBuilder(),shape=new E.Mesh(),out=new E.DracoInt8Array()
    try{
      const index=read(primitive.indices),ids={}
      builder.AddFacesToMesh(shape,index.length/3,Uint32Array.from(index))
      for(const [name,i] of Object.entries(primitive.attributes)){
        const a=gltf.accessors[i],float=a.componentType===5126,[kind,bits]=kinds[name.split('_')[0]]??['GENERIC',12]
        // The normal coder takes floats only.
        const type=E[!float&&kind==='NORMAL'?'GENERIC':kind]
        if(float)encoder.SetAttributeQuantization(type,bits)
        ids[name]=builder[adders[a.componentType]](shape,type,a.count,sizes[a.type],read(i))
      }
      encoder.SetSpeedOptions(0,0)
      // Layers of glass blend in triangle order, so glass keeps it. The rest packs far smaller without.
      const glass=gltf.materials?.[primitive.material]?.alphaMode==='BLEND'
      encoder.SetEncodingMethod(glass?E.MESH_SEQUENTIAL_ENCODING:E.MESH_EDGEBREAKER_ENCODING)
      encoder.SetTrackEncodedProperties(true)
      const length=encoder.EncodeMeshToDracoBuffer(shape,out)
      if(length<=0)throw Error('Draco could not encode a mesh')
      const data=Buffer.alloc(length)
      for(let i=0;i<length;i++)data[i]=out.GetValue(i)
      // Primitives that shared an accessor now have points of their own.
      const own=(i,count)=>{
        const {bufferView:_view,byteOffset:_offset,...a}=gltf.accessors[i]
        return accessors.push({...a,count})-1
      }
      primitive.indices=own(primitive.indices,encoder.GetNumberOfEncodedFaces()*3)
      for(const [name,i] of Object.entries(primitive.attributes))primitive.attributes[name]=own(i,encoder.GetNumberOfEncodedPoints())
      primitive.extensions={...primitive.extensions,KHR_draco_mesh_compression:{bufferView:packed.push(data)-1,attributes:ids}}
    }finally{for(const x of [out,shape,builder,encoder])E.destroy(x)}
  }
  // Drop what only the plain geometry used and number the rest anew.
  const parts=[],bufferViews=[],moved=new Map(),slots=new Map()
  const keep=(data,view={})=>{const {byteOffset:_offset,...rest}=view;parts.push(data);return bufferViews.push({...rest,buffer:0,byteLength:data.length})-1}
  const view=i=>{if(!moved.has(i))moved.set(i,keep(views[i],gltf.bufferViews[i]));return moved.get(i)}
  const kept=[]
  const accessor=i=>{
    if(!slots.has(i)){
      const a=accessors[i]
      slots.set(i,kept.push(a.bufferView===undefined?a:{...a,bufferView:view(a.bufferView)})-1)
    }
    return slots.get(i)
  }
  for(const mesh of gltf.meshes)for(const p of mesh.primitives){
    p.indices=accessor(p.indices)
    for(const name in p.attributes)p.attributes[name]=accessor(p.attributes[name])
    const draco=p.extensions.KHR_draco_mesh_compression
    draco.bufferView=keep(packed[draco.bufferView])
  }
  for(const skin of gltf.skins??[])if(skin.inverseBindMatrices!==undefined)skin.inverseBindMatrices=accessor(skin.inverseBindMatrices)
  for(const {samplers} of gltf.animations??[])for(const s of samplers){s.input=accessor(s.input);s.output=accessor(s.output)}
  for(const image of gltf.images??[])if(image.bufferView!==undefined)image.bufferView=view(image.bufferView)
  for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=[...new Set([...gltf[key]??[],'KHR_draco_mesh_compression'])]
  return writeModel(bytes,{...gltf,accessors:kept,bufferViews},parts)
}
