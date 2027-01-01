import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {AnimationClip,AnimationMixer,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {gesturePose} from '../src/gesturePose.ts'
import {waving} from '../src/gesture.ts'
import {naturalStride} from '../src/stride.ts'
import moves from '../data/capturedMoves.json' with {type:'json'}

const {fps,sole,wave,dance}=moves as unknown as {fps:number;sole:number[][][];wave:{frames:number};dance:{frames:number}}
async function sam(){
  const file=readFileSync('assets/sam-pedestrian.glb'),end=20+file.readUInt32LE(12)
  const g=JSON.parse(file.subarray(20,end).toString())
  g.materials=g.materials.map((m:{name:string})=>({name:m.name}))
  file.fill(32,20,end);Buffer.from(JSON.stringify(g)).copy(file,20)
  const {scene:body,animations}=await new GLTFLoader().parseAsync(new Uint8Array(file).buffer,'')
  const mixer=new AnimationMixer(body)
  mixer.clipAction(AnimationClip.findByName(naturalStride(body,animations),'Idle')!).play()
  const at=(name:string)=>body.getObjectByName(name)!.getWorldPosition(new Vector3())
  const ends=()=>['foot_l','foot_r'].map((name,i)=>sole[i].map(v=>body.getObjectByName(name)!.localToWorld(new Vector3().fromArray(v))))
  return {body,mixer,at,ends}
}
const step=1/60

test('the hopak dances on the ground: soles above it, the standing shoe planted, no jump where it repeats',async()=>{
  const {body,mixer,at,ends}=await sam(),pose=gesturePose(body)
  const once=dance.frames/fps
  let kicks=0,thrown=-1,lowest=9
  let before:{hip:Vector3;toes:Vector3[]}|undefined
  for(let t=0;t<once*2+1;t+=step){
    pose.restore();mixer.update(step);pose.apply('dance',step)
    const soles=ends(),low=soles.map(p=>Math.min(p[0].y,p[1].y)),hip=at('pelvis'),toes=soles.map(p=>p[1])
    assert.ok(Math.min(...low)>-.006,`sole ${Math.min(...low)} at ${t}`)
    assert.ok(Math.min(...low)<.035,`both shoes ${Math.min(...low)} above the ground at ${t}`)
    for(const s of ['l','r'])assert.ok(Math.abs(at('calf_'+s).distanceTo(at('foot_'+s))-.437)<.012,`torn ankle at ${t}`)
    if(before){
      assert.ok(hip.distanceTo(before.hip)<.045,`hips jump at ${t}`)
      // The shoe that carries the body stays where it is.
      const reach=toes.map(v=>v.z),on=reach[0]<reach[1]?0:1
      if(Math.abs(reach[0]-reach[1])>.35&&low[on]<.003)
        assert.ok(Math.hypot(toes[on].x-before.toes[on].x,toes[on].z-before.toes[on].z)<.006,`shoe slides at ${t}`)
      const now=reach[0]-reach[1]>.6?0:reach[1]-reach[0]>.6?1:-1
      if(now>=0&&now!==thrown){thrown=now;kicks++}
    }
    before={hip,toes};lowest=Math.min(lowest,hip.y)
  }
  assert.equal(kicks,16,'eight kicks a round, left and right in turn')
  assert.ok(lowest<.42,'a full squat')
})
test('hello raises the open left hand beside the head and leaves the legs to the walk',async()=>{
  const {body,mixer,at}=await sam(),pose=gesturePose(body)
  let high=0,turns=0,way=0,x=0
  for(let t=0;t<waving/1000;t+=step){
    pose.restore();mixer.update(step)
    const foot=at('foot_l');pose.apply('wave',step)
    assert.ok(foot.distanceTo(at('foot_l'))<1e-6)
    const hand=at('hand_l'),head=at('head')
    if(hand.y>head.y-.12){
      high+=step
      assert.ok(hand.x>head.x+.1,'hand over the face')
      const now=Math.sign(hand.x-x);if(now!==way){way=now;turns++}
    }
    x=hand.x
  }
  assert.ok(high>.9,`hand up for ${high}s`);assert.ok(turns>=5,`${turns} swings`)
  assert.ok(waving/1000<wave.frames/fps,'the recording lasts as long as the gesture')
})
test('either gesture can stop at any moment without a jump and gives the body back',async()=>{
  for(const move of ['wave','dance'] as const)for(const stop of [.1,.5,.7,1.4,1.9,2.7,3.3,4.8,5.3,5.7]){
    const {body,mixer,at,ends}=await sam(),pose=gesturePose(body)
    body.position.set(3,1,2);body.rotation.y=.7;body.updateMatrixWorld(true)
    let before=at('head')
    for(let t=0;t<stop+1.3;t+=step){
      pose.restore()
      assert.deepEqual(body.position.toArray(),[3,1,2])
      mixer.update(step);pose.apply(t<stop?move:undefined,step)
      const head=at('head');assert.ok(head.distanceTo(before)<.07,`${move} stopped at ${stop}: head jumps ${head.distanceTo(before)} at ${t}`);before=head
      const low=Math.min(...ends().flat().map(v=>v.y))-1
      assert.ok(low>-.008,`${move} stopped at ${stop}: shoe ${low} in the ground at ${t}`)
    }
    assert.equal(pose.active,false)
  }
})
