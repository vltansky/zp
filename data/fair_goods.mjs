// Packs scanned goods for the City Day fair into assets/fair-goods.glb: one
// material, one atlas, two levels of detail per thing. All scans are CC0 from
// polyhaven.com, listed in assets/fair-CREDITS.txt. Run it where the packages
// @gltf-transform/core, /functions, /extensions, meshoptimizer and sharp are
// installed; the folder holds models/<id>/<id>.gltf at 1k:
//   node data/fair_goods.mjs <folder> assets/fair-goods.glb
import {Document,NodeIO} from '@gltf-transform/core'
import {EXTTextureWebP,KHRMeshQuantization} from '@gltf-transform/extensions'
import {quantize,prune,dedup} from '@gltf-transform/functions'
import {MeshoptSimplifier} from 'meshoptimizer'
import sharp from 'sharp'

const [,,from,to]=process.argv
// name, scan, nodes to keep, atlas cells (of 256), triangles near and far
const things=[
  ['hamper','wicker_basket_02',/base/,2,1300,140],
  ['vase','antique_ceramic_vase_01',/./,2,700,110],['jug','jug_01',/./,2,900,130],
  ['apple','food_apple_01',/./,1,130,26],['pear','food_pears_asian_01',/_e$/,1,130,26],['pomegranate','food_pomegranate_01',/./,1,140,28],
  ['lemon','lemon',/./,1,100,24],['onion','yellow_onion',/./,1,130,28],['potato','sweet_potato',/./,1,110,24],
  ['croissant','croissant',/./,1,380,50],['bun','hamburger_buns',/_01$/,1,320,40],['bowl','wooden_bowl_02',/./,1,420,70],
  ['board','wooden_cutting_board',/./,1,160,28],['pot','ceramic_vase_02',/./,1,420,70],['bottle','ceramic_vase_01',/./,1,420,70],['cake','carrot_cake',/./,1,620,70]]
const cell=256,cols=8,rows=5,W=cols*cell,H=rows*cell
const taken=Array.from({length:rows},()=>Array(cols).fill(false))
function room(n){
  for(let y=0;y+n<=rows;y++)for(let x=0;x+n<=cols;x++){
    let free=true
    for(let j=0;j<n;j++)for(let i=0;i<n;i++)free&&=!taken[y+j][x+i]
    if(!free)continue
    for(let j=0;j<n;j++)for(let i=0;i<n;i++)taken[y+j][x+i]=true
    return [x,y]
  }
  throw Error('atlas is full')
}
await MeshoptSimplifier.ready
const io=new NodeIO().registerExtensions([EXTTextureWebP,KHRMeshQuantization])
const out=new Document(),scene=out.createScene(),buffer=out.createBuffer(),sheets={colour:[],normal:[],rough:[]}
out.createExtension(EXTTextureWebP).setRequired(true)
const material=out.createMaterial('Fair goods').setRoughnessFactor(1).setMetallicFactor(0)
const turn=(m,v,w)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12]*w,m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13]*w,m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]*w]
for(const [name,scan,keep,n,near,far] of things){
  const doc=await io.read(`${from}/${scan}/${scan}.gltf`),[cx,cy]=room(n)
  const position=[],normal=[],uv=[],index=[]
  let skin
  for(const node of doc.getRoot().listNodes()){
    if(!node.getMesh()||!keep.test(node.getName()))continue
    const m=node.getWorldMatrix()
    for(const p of node.getMesh().listPrimitives()){
      skin=p.getMaterial()
      const base=position.length/3,at=s=>p.getAttribute(s),count=at('POSITION').getCount()
      for(let i=0;i<count;i++){
        position.push(...turn(m,at('POSITION').getElement(i,[]),1));normal.push(...turn(m,at('NORMAL').getElement(i,[]),0));uv.push(...at('TEXCOORD_0').getElement(i,[]))
      }
      for(const i of p.getIndices().getArray())index.push(base+i)
    }
  }
  // Stand it on the origin.
  const lo=[9,9,9],hi=[-9,-9,-9]
  for(let i=0;i<position.length;i++){lo[i%3]=Math.min(lo[i%3],position[i]);hi[i%3]=Math.max(hi[i%3],position[i])}
  for(let i=0;i<position.length;i+=3){position[i]-=(lo[0]+hi[0])/2;position[i+1]-=lo[1];position[i+2]-=(lo[2]+hi[2])/2}
  const P=new Float32Array(position),attributes=new Float32Array(position.length/3*5)
  for(let i=0;i<P.length/3;i++){attributes.set(normal.slice(i*3,i*3+3),i*5);attributes.set(uv.slice(i*2,i*2+2),i*5+3)}
  for(const [suffix,tris] of [['',near],['_far',far]]){
    let [list,error]=MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(index),P,3,attributes,5,[.3,.3,.3,.6,.6],null,tris*3,1,suffix?['Permissive']:[])
    if(list.length>tris*3*1.3)[list,error]=MeshoptSimplifier.simplifySloppy(new Uint32Array(index),P,3,null,tris*3,1)
    const used=new Map(),a=[],b=[],c=[],d=[]
    for(const i of list){
      if(!used.has(i)){
        used.set(i,used.size);a.push(...P.subarray(i*3,i*3+3));b.push(...normal.slice(i*3,i*3+3))
        const inset=1.5/(n*cell),u=uv[i*2]%1,v=uv[i*2+1]%1
        c.push((cx+n*(inset+u*(1-2*inset)))/cols,(cy+n*(inset+v*(1-2*inset)))/rows)
      }
      d.push(used.get(i))
    }
    const acc=(t,v)=>out.createAccessor().setType(t).setArray(v).setBuffer(buffer)
    const prim=out.createPrimitive().setMaterial(material).setIndices(acc('SCALAR',new Uint16Array(d)))
      .setAttribute('POSITION',acc('VEC3',new Float32Array(a))).setAttribute('NORMAL',acc('VEC3',new Float32Array(b))).setAttribute('TEXCOORD_0',acc('VEC2',new Float32Array(c)))
    scene.addChild(out.createNode(name+suffix).setMesh(out.createMesh(name+suffix).addPrimitive(prim)))
    console.log(name+suffix,d.length/3,'triangles, error',error.toFixed(4),'size',hi.map((h,i)=>(h-lo[i]).toFixed(2)).join(' x '))
  }
  const left=cx*cell,top=cy*cell,size=n*cell
  const add=async(sheet,texture,fit=x=>x)=>{if(texture)sheets[sheet].push({input:await fit(sharp(Buffer.from(texture.getImage())).resize(size,size,{fit:'fill'}).removeAlpha()).png().toBuffer(),left,top})}
  await add('colour',skin.getBaseColorTexture())
  await add('normal',skin.getNormalTexture())
  await add('rough',skin.getMetallicRoughnessTexture())
}
const sheet=async(list,background,size,quality)=>{
  const raw=await sharp({create:{width:W,height:H,channels:3,background}}).composite(list).png().toBuffer()
  return sharp(raw).resize(Math.round(W*size),Math.round(H*size)).webp({quality,smartSubsample:true}).toBuffer()
}
const picture=(name,image)=>out.createTexture(name).setMimeType('image/webp').setImage(new Uint8Array(image))
material.setBaseColorTexture(picture('colour',await sheet(sheets.colour,'#777',1,80)))
  .setNormalTexture(picture('normal',await sheet(sheets.normal,'#8080ff',.5,82)))
  .setMetallicRoughnessTexture(picture('rough',await sheet(sheets.rough,'#00c000',.25,75)))
await out.transform(dedup(),prune(),quantize({quantizePosition:12,quantizeNormal:8,quantizeTexcoord:12}))
await io.write(to,out)
