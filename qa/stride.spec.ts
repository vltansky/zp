import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {AnimationMixer,Vector3,Group,type InstancedMesh,type SkinnedMesh} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {personalEffects} from '../src/personalEffects.ts'
import {seatedModels} from '../src/seated.ts'
import {naturalStride} from '../src/stride.ts'

async function rigSource(){
  // Strip texture references only in this private in-memory copy. The Node
  // skeleton test needs the real clip and rig without a browser image loader.
  const file=readFileSync('assets/sam-pedestrian.glb')
  const end=20+file.readUInt32LE(12)
  const g=JSON.parse(file.subarray(20,end).toString())
  g.materials=g.materials.map((m:{name:string})=>({name:m.name}))
  file.fill(32,20,end)
  Buffer.from(JSON.stringify(g)).copy(file,20)
  return new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'')
}

test('the shared walk rolls onto each toe, plants the stance foot and swings the opposite hand',async()=>{
  const {scene,animations}=await rigSource()
  const mixer=new AnimationMixer(scene)
  const original=animations.find(a=>a.name==='Walk')!.tracks.map(t=>t.values.slice())
  const clips=naturalStride(scene,animations)
  const clip=clips.find(a=>a.name==='Walk')!
  assert.deepEqual(animations.find(a=>a.name==='Walk')!.tracks.map(t=>t.values),original)
  mixer.clipAction(clip).play()
  const rig=(scene.getObjectByName('eyebrow001') as SkinnedMesh).skeleton
  const z=(name:string)=>rig.getBoneByName(name)!.getWorldPosition(new Vector3()).z
  let sum=0,arms=0,feet=0
  let lift=0
  const joint=(name:string)=>rig.getBoneByName(name)!.getWorldPosition(new Vector3())
  for(let i=0;i<32;i++){
    mixer.setTime(i/32*clip.duration)
    const lane=joint('foot_l').x
    assert.ok(lane>.055&&lane<.115,'walking lane '+lane)
    const footR=joint('foot_r')
    assert.ok(Math.abs(footR.distanceTo(joint('calf_r'))-.437)<.004)
    if(i===0)assert.ok(joint('ball_r').y>.033)
    if(i===16)assert.ok(joint('ball_r').y<.04)
    lift=Math.max(lift,footR.y)
    if(i>=4&&i<=11)assert.ok(Math.abs(z('foot_r')+1.7*i/32*clip.duration-.37)<.002)
    const hand=z('hand_l')-z('hand_r'),foot=z('foot_l')-z('foot_r')
    arms+=hand**2;feet+=foot**2;sum+=hand*foot
  }
  assert.ok(lift>.15)
  assert.ok(sum/Math.sqrt(arms*feet)<-.85)
  mixer.stopAllAction()
  const run=clips.find(a=>a.name==='Run')!
  mixer.clipAction(run).play()
  for(let i=0;i<48;i++){
    mixer.setTime(i/48*run.duration)
    for(const side of ['l','r']){
      const elbow=joint('lowerarm_'+side),wrist=joint('hand_'+side)
      assert.ok(wrist.z-elbow.z>.12,'forearm folded behind the elbow')
    }
  }
})

test('the seated bake restores the player rig and has bounded, distinct poses',async()=>{
  const {scene,animations}=await rigSource()
  const clips=naturalStride(scene,animations)
  const rig=(scene.getObjectByName('eyebrow001') as SkinnedMesh).skeleton
  const state=()=>rig.bones.flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray()])
  const bind=state()
  const riders=seatedModels(scene,clips)
  assert.deepEqual(state(),bind,'seated pose leaked into player or pedestrians')
  assert.notDeepEqual(riders.left.attributes.position.array,riders.right.attributes.position.array)
  for(const g of Object.values(riders)){
    g.computeBoundingBox()
    const {min,max}=g.boundingBox!
    assert.ok(max.y>.7&&max.y<.85&&min.y>-.64&&min.y<-.47)
    assert.ok(min.z>-.3&&max.z<.3&&min.x>-.16&&max.x<.72)
    assert.equal(g.index!.count%3,0)
    assert.equal(g.attributes.fabric.count,g.attributes.position.count)
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
  }
})

test('idle glances change head direction while both feet stay planted',async()=>{
  const {scene,animations}=await rigSource()
  const clips=naturalStride(scene,animations)
  const mixer=new AnimationMixer(scene)
  const idle=clips.find(c=>c.name==='Idle')!
  mixer.clipAction(idle).play()
  const gaze:number[]=[]
  const stance=()=>['foot_l','foot_r'].map(k=>scene.getObjectByName(k)!.getWorldPosition(new Vector3()))
  mixer.setTime(0)
  const planted=stance()
  for(let i=0;i<=48;i++){
    mixer.setTime(i*idle.duration/48)
    const f=scene.getObjectByName('head')!.getWorldDirection(new Vector3())
    gaze.push(f.x)
    stance().forEach((foot,j)=>assert.ok(foot.distanceTo(planted[j])<.002))
  }
  assert.ok(Math.max(...gaze)-Math.min(...gaze)>.5)
  assert.ok(Math.abs(gaze[0]-gaze.at(-1)!)<.0001)
})

test('the shoulder straps stay close to the original sweater through the chest',async()=>{
  const {scene}=await rigSource()
  const rig=(scene.getObjectByName('eyebrow001') as SkinnedMesh).skeleton
  const group=new Group()
  personalEffects(group,rig,new Float32Array(),32)
  const pack=group.children[1] as InstancedMesh
  const sweater=(scene.getObjectByName('male_casualsuit02_1') as SkinnedMesh).geometry.attributes.position
  const straps=pack.geometry.attributes.position
  for(const y of [1.25,1.29,1.33,1.37,1.41]){
    const front=(g:typeof sweater)=>{
      let z=-Infinity
      for(let i=0;i<g.count;i++)if(Math.abs(g.getX(i)-.132)<.037&&Math.abs(g.getY(i)-y)<.026)z=Math.max(z,g.getZ(i))
      return z
    }
    const gap=front(straps)-front(sweater)
    assert.ok(gap>-.006&&gap<.028,'strap offset '+gap+' at '+y)
  }
})
