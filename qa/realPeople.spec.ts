import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {eyeCode,eyesAt,eyesOf,type ScanFace} from '../src/scanFace.ts'
import {blink} from '../src/portrait.ts'

function open(path:string){
  const b=readFileSync(path),n=b.readUInt32LE(12)
  return {scene:JSON.parse(b.subarray(20,20+n).toString()),bin:b.subarray(28+n)}
}
const sam=open('assets/sam-pedestrian.glb').scene
const joint=(name:string)=>sam.skins[0].joints.findIndex((j:number)=>sam.nodes[j].name===name)
const view=(scene:any,i:number)=>{
  const a=scene.accessors[i],v=scene.bufferViews[a.bufferView]
  return {count:a.count as number,at:v.byteOffset as number}
}

test('the head turn in the crowd shader names the neck and head of the shared skeleton',()=>{
  const shader=readFileSync('src/realPeople.ts','utf8')
  assert.ok(shader.includes(`skinIndex-${joint('head')}.`))
  assert.ok(shader.includes(`skinIndex-${joint('neck_01')}.`))
})

const shape=(name:string)=>{
  const {scene,bin}=open(`assets/${name}.glb`)
  return {scene,bin,extras:scene.materials.map((m:any)=>m.extras) as {sex:string;tags:string[];shirt:number[];hair:number[]}[]}
}

for(const file of ['people','people-winter'])test(`${file}: scans stand on the ground, share the bind pose and carry a light distance mesh`,()=>{
  const {scene,bin}=shape(file)
  assert.ok(scene.meshes.length>=6&&scene.meshes.length<=9)
  for(const {name,primitives} of scene.meshes){
    const [near,far]=primitives,{POSITION,JOINTS_0,WEIGHTS_0}=near.attributes
    assert.deepEqual(far.attributes,near.attributes,name)
    assert.ok(view(scene,near.indices).count/3<9500,name)
    assert.ok(view(scene,far.indices).count/3<2300,name)
    const {min,max}=scene.accessors[POSITION]
    // Metres in Sam's bind pose: soles at his, crown near his, hats above it.
    assert.ok(Math.abs(min[1]/8000)<.05&&max[1]/8000>1.7&&max[1]/8000<1.92,name+' '+min[1]/8000+' '+max[1]/8000)
    const joints=view(scene,JOINTS_0),weights=view(scene,WEIGHTS_0)
    const hands=[0,0]
    for(let i=0;i<weights.count;i++){
      let sum=0
      for(let k=0;k<4;k++){
        sum+=bin[weights.at+i*4+k]
        assert.ok(bin[joints.at+i*4+k]<sam.skins[0].joints.length)
      }
      assert.equal(sum,255,name)
      ;['hand_l','hand_r'].forEach((h,k)=>{if(bin[joints.at+i*4]===joint(h))hands[k]++})
    }
    assert.ok(Math.min(...hands)>10,name+' keeps the hands')
  }
})

test('either season has ordinary and rare people of both kinds to draw from',()=>{
  for(const file of ['people','people-winter']){
    const {extras}=shape(file)
    for(const sex of ['female','male'])assert.ok(extras.filter(e=>e.sex===sex&&!e.tags.includes('rare')).length>=2,file+' '+sex)
    // A dye multiplies by the brightness of the cloth, so a black one would divide by nothing.
    for(const {tags,shirt,hair} of extras){
      if(tags.includes('shirt'))assert.ok(Math.max(...shirt)>.01,file)
      if(tags.includes('hair'))assert.ok(Math.max(...hair)>.01,file)
    }
  }
})

test('the licence travels with the game',()=>{
  assert.match(readFileSync('assets/people-CREDITS.txt','utf8'),/HSRD-100[^]*Digital Reality Lab[^]*creativecommons\.org\/licenses\/by\/4\.0/)
  for(const file of ['build.mjs','vite.config.mjs'])assert.ok(readFileSync(file,'utf8').includes('assets/people-CREDITS.txt'),file)
})

test('every scan knows where its eyes, lids and mouth are',()=>{
  for(const file of ['people','people-winter'])for(const [i,{face}] of (shape(file).scene.materials.map((m:any)=>m.extras) as {face:ScanFace}[]).entries()){
    const who=file+' '+i
    assert.equal(face.eyes.length,2,who)
    const [right,left]=face.eyes
    // The person's left is +x; eyes are 5 to 8 cm apart and level.
    const gap=left.at[0]-right.at[0]
    assert.ok(gap>.05&&gap<.08&&Math.abs(left.at[1]-right.at[1])<.02,who+' '+gap)
    for(const {at,half,tilt,lid} of face.eyes){
      assert.ok(at[1]>1.5&&at[1]<1.8,who+' '+at)
      assert.ok(half[0]>.008&&half[0]<.022&&half[1]>.002&&half[1]<.012&&Math.abs(tilt)<.5,who+' '+half)
      assert.equal(lid.length,3,who)
      assert.ok(lid.every(c=>c.length===3)&&lid[0].every(c=>c>.005&&c<1),who+' '+lid)
    }
    assert.ok(face.mouth[0][0]<0&&face.mouth[1][0]>0&&face.mouth.every(c=>c[1]<right.at[1]-.03),who)
  }
})

// The code travels as a 32-bit length. An open eye that sat on the end of a step
// rounded into the one below it, and both eyes shut for a single frame.
test('the crowd reads the lids it was sent',()=>{
  let shut=0
  for(let seed=1;seed<4e4;seed+=97)for(let t=0;t<12;t+=.31){
    const code=eyeCode(seed,t),turn=seed*.7
    const x=Math.fround(Math.sin(turn)*code),y=Math.fround(Math.cos(turn)*code)
    const {lids,look}=eyesOf(Math.fround(Math.hypot(x,y)))
    assert.ok(Math.abs(lids-blink(seed,t))<.001,seed+' '+t+' '+lids)
    assert.ok(Math.abs(look-eyesAt(seed,t))<=1/32+1e-6,seed+' '+t+' '+look)
    if(lids>.5)shut++
  }
  assert.ok(shut>0)
})

test('people are drawn after the sunflecks, which would light their shoes',()=>{
  assert.match(readFileSync('src/sunflecks.ts','utf8'),/transparent:false[\s\S]*mesh\.renderOrder=\.5\n/)
  for(const file of ['realPeople','crowdFar','playerScan'])assert.match(readFileSync(`src/${file}.ts`,'utf8'),/renderOrder=overFlecks/,file)
})
