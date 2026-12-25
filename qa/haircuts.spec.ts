import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {features,garb,haircut,hemline,trouserDye} from '../src/portrait.ts'

test('pedestrians retain distinct silhouettes without a second haircut under a cap',()=>{
  const styles=new Set<string>()
  for(let i=0;i<1000;i++){
    const seed=Math.imul(i,2654435761)>>>0
    const style=haircut(seed)
    styles.add(style)
    if(style==='cap')assert.equal(features(seed).length,-.5)
    else assert.notEqual(features(seed).length,-.5)
    if(style==='bob02'||style==='ponytail01')assert.equal(features(seed).stubble,0)
    assert.equal(style,haircut(seed))
  }
  assert.deepEqual(styles,new Set(['cap','short01','short04','short03','bob02','ponytail01']))
})

test('real hair cards retain valid UVs and a smaller mesh in the distance',()=>{
  const assets=JSON.parse(readFileSync('data/haircuts.json','utf8'))
  assert.equal(assets.length,4)
  for(const {name,position,uv,tri,far} of assets){
    assert.equal(position.length*2,uv.length*3)
    assert.ok(position.every(Number.isInteger)&&uv.every(Number.isInteger))
    assert.ok(far.length>300&&far.length<tri.length*.65,name)
    for(const list of [tri,far]){
      assert.equal(list.length%3,0)
      assert.ok(list.every((i:number)=>i>=0&&i*3<position.length))
      const y=list.map((i:number)=>position[3*i+1]/10000)
      assert.ok(Math.min(...y)>1.36&&Math.max(...y)>1.76&&Math.max(...y)<1.86,name)
    }
    assert.equal(readFileSync('assets/'+name+'.webp').toString('ascii',8,12),'WEBP')
  }
})

// Intersect projected triangles along the viewing axis. Bounding boxes
// alone miss the bare patch below the crown and the fringe over one eye.
function depths(points:number[],faces:number[],x:number,y:number){
  const hits:number[]=[]
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3
    const u=points[b]-points[a],v=points[b+1]-points[a+1]
    const s=points[c]-points[a],t=points[c+1]-points[a+1]
    const det=u*t-v*s
    if(Math.abs(det)<1e-10)continue
    const l=((x-points[a])*t-(y-points[a+1])*s)/det
    const r=((y-points[a+1])*u-(x-points[a])*v)/det
    if(l>=0&&r>=0&&l+r<=1)hits.push(points[a+2]*(1-l-r)+l*points[b+2]+r*points[c+2])
  }
  return hits
}

test('the hair clears both pupils and covers the occiput in the neutral pose',()=>{
  const blob=readFileSync('assets/sam-pedestrian.glb')
  const end=20+blob.readUInt32LE(12)
  const gl=JSON.parse(blob.subarray(20,end).toString())
  const skin=gl.meshes.flatMap((m:{primitives:{material:number}[]})=>m.primitives).find((p:{material:number})=>gl.materials[p.material].name.endsWith('.body'))
  function read(i:number){
    const a=gl.accessors[i],v=gl.bufferViews[a.bufferView]
    const Type=a.componentType===5126?Float32Array:a.componentType===5125?Uint32Array:Uint16Array
    return Array.from(new Type(blob.buffer,blob.byteOffset+end+8+(v.byteOffset??0)+(a.byteOffset??0),a.count*(a.type==='VEC3'?3:1)))
  }
  const head=read(skin.attributes.POSITION),faces=read(skin.indices)
  for(const {name,position,tri} of JSON.parse(readFileSync('data/haircuts.json','utf8'))){
    const hair=position.map((x:number)=>x/1e4)
    for(const x of [-.04,-.025,0,.025,.04])for(const y of [1.65,1.67,1.69,1.71]){
      const gap=Math.min(...depths(head,faces,x,y))-Math.min(...depths(hair,tri,x,y))
      assert.ok(gap>.001,name+' rear gap '+gap+' at '+x+','+y)
    }
    for(const x of [-.032,.032])assert.ok(Math.max(...depths(hair,tri,x,1.654))<.12,name+' fringe over eye')
  }
})

test('summer clothes do not depend on the hair above them',()=>{
  const share=(list:boolean[])=>list.filter(Boolean).length/list.length
  const seeds=Array.from({length:20000},(_,i)=>Math.imul(i+1,0x9e3779b1)>>>0)
  const long=(s:number)=>garb(s)<3,capped=seeds.filter(s=>haircut(s)==='cap')
  // Both once came from the low bits of one product: every cap wore a sweater.
  assert.ok(share(capped.map(long))<.12,'caps still come with sweaters')
  assert.ok(share(seeds.map(long))>.03&&share(seeds.map(long))<.12)
  for(let cut=3;cut<8;cut++)assert.ok(share(seeds.map(s=>garb(s)===cut))>.1,'missing cut '+cut)
  const bare=(s:number)=>hemline(s,garb(s),features(s).tile)>0
  const old=seeds.filter(s=>features(s).tile%4===3),rest=seeds.filter(s=>features(s).tile%4!==3)
  assert.ok(share(rest.map(bare))>.38&&share(rest.map(bare))<.55)
  assert.ok(share(old.map(bare))<.2)
  assert.ok(seeds.every(s=>!long(s)||!bare(s)),'shorts under a sweater')
  // Grey hair once always meant beige trousers.
  for(let k=0;k<5;k++)assert.ok(share(old.map(s=>Math.floor(trouserDye(s)*5)===k))>.15)
})
