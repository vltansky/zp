import * as T from 'three'
import cheers from '../../assets/midnight-cheers.mp3'
import {sound} from '../radio.ts'
import type {Gala} from './showPlan.ts'
import {railings} from './balconyPlaces.ts'
import {skyGlow} from './skyGlow.ts'
import {Kit} from './kit.ts'

function neighbours(){
  const coat=new Kit(),arm=new Kit()
  coat.rod(.19,.24,.68,0x7b2340,0,1.04,0).ball(.148,0xe1a984,0,1.55,.04)
  coat.ball(.16,0xeac090,0,1.67,0,.7).ball(.05,0xfff5df,0,1.8,0)
  coat.rod(.15,.16,.1,0xf4b640,0,1.4,0).rod(.07,.085,.6,0x7b2340,.26,1.1,.09,0,-.32,-.23)
  for(const x of [-.11,.11])coat.rod(.08,.095,.79,0x182034,x,.41,0)
  arm.rod(.063,.085,.55,0x94274a,0,.26,0).ball(.076,0xffd490,0,.57,0)
  const group=new T.Group(),material=new T.MeshStandardMaterial({vertexColors:true})
  const body=new T.InstancedMesh(coat.geometry(),material,48),wave=new T.InstancedMesh(arm.geometry(),material,48)
  group.add(body,wave)
  const m=new T.Matrix4(),rot=new T.Matrix4()
  return {group,frame(t:number,eye:T.Vector3){
    let i=0
    for(const {x,y,z,yaw} of railings.values()){
      if((x-eye.x)**2+(z-eye.z)**2>95**2)continue
      m.makeRotationY(yaw).setPosition(x,y,z)
      body.setMatrixAt(i,m)
      m.multiply(rot.makeTranslation(-.2,1.27,.03)).multiply(rot.makeRotationZ(.71+.5*Math.sin(t*5+x)))
      wave.setMatrixAt(i++,m)
      if(i===48)break
    }
    body.count=wave.count=i
    group.visible=i>0
    if(!i)return
    body.computeBoundingSphere()
    wave.computeBoundingSphere()
    body.instanceMatrix.needsUpdate=wave.instanceMatrix.needsUpdate=true
  }}
}

export function midnightCity(scene:T.Scene){
  let crowd:ReturnType<typeof neighbours>|undefined,clip:AudioBuffer|undefined,loading=false
  let source:AudioBufferSourceNode|undefined,played=false
  return (gala:Gala|undefined,now:number,eye:T.Vector3,audio?:AudioContext,hushed=false)=>{
    const seconds=gala?(now-gala.starts)/1000:-Infinity,left=gala?gala.duration/1000-seconds:0,quiet=sound.muted||hushed
    if(seconds< -60||left<=0){
      skyGlow.festivalTime.value=0
      if(crowd)crowd.group.visible=false
      if(source){source.stop();source=undefined}
      return
    }
    // The cheering belongs to the New Year itself.
    if(!loading&&audio&&gala?.kind==='midnight'){
      loading=true
      void fetch(cheers).then(r=>r.arrayBuffer()).then(b=>audio.decodeAudioData(b)).then(b=>{clip=b}).catch(()=>{})
    }
    if(seconds< -10)return
    if(!crowd){crowd=neighbours();scene.add(crowd.group)}
    crowd.group.visible=true
    crowd.frame(seconds,eye)
    skyGlow.festivalTime.value=Math.min(1,(seconds+10)/8,left/4)
    if(source&&quiet){source.stop();source=undefined}
    if(!played&&gala?.kind==='midnight'&&audio?.state==='running'&&clip&&!quiet&&seconds>=0&&seconds<clip.duration){
      played=true
      const gain=audio.createGain()
      gain.gain.value=.54
      const cheer=source=audio.createBufferSource()
      cheer.buffer=clip
      cheer.connect(gain).connect(audio.destination)
      cheer.onended=()=>{cheer.disconnect();gain.disconnect();source=undefined}
      cheer.start(0,seconds)
    }
  }
}
