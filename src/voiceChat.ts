import {voiceCurve,voiceLevel} from './voiceLevel.ts'
import {saveVoiceMutes,voiceMutes} from './voiceMutes.ts'
import {plainKey} from './cardKeys.ts'
import {micAccess} from './micAccess.ts'
import {micKey,voiceControls} from './voiceControls.ts'
import {voiceGaps,voiceGate,voiceQueue} from './voiceQueue.ts'
import {voiceStats} from './voiceStats.ts'
import {telemetry} from './telemetry.ts'
import {withTerms} from './termsGate.ts'
import {Quaternion,Vector3,type Camera} from 'three'
import {tr} from './i18n.ts'
import {sound} from './radio.ts'
import {voiceDistance,voiceGain,voiceRate,voiceSamples} from './voiceWire.ts'
import type {Controls} from './control.ts'
import type {Rider} from './sharedRide.ts'

declare class AudioWorkletProcessor{port:MessagePort}
declare const sampleRate:number
declare function registerProcessor(name:string,processor:typeof AudioWorkletProcessor):void

// Serialized into a standalone module. Average input samples across each
// output interval, retaining fractional timing for 44.1 kHz devices.
function capture(rate:number,size:number,gate:number){
  // One node per context. Class fields would inject a bundler helper
  // that isn't present in the isolated AudioWorklet global scope.
  let frame=new Int16Array(size),index=0,phase=0,count=0,sum=0,peak=0,tail=0
  class Microphone extends AudioWorkletProcessor{
    process(inputs:Float32Array[][]){
      const channel=inputs[0]?.[0]
      if(channel)for(const sample of channel){
        sum+=sample
        count++
        phase+=rate
        if(phase<sampleRate)continue
        phase-=sampleRate
        const value=Math.min(1,Math.max(-1,sum/count))
        sum=count=0
        peak=Math.max(peak,Math.abs(value))
        frame[index++]=value*32767
        if(index===size){
          this.port.postMessage(peak)
          if(peak>gate)tail=5
          if(tail>0){
            this.port.postMessage(frame.buffer,[frame.buffer])
            frame=new Int16Array(size)
            tail--
          }
          index=peak=0
        }
      }
      return true
    }
  }
  registerProcessor('city-mic',Microphone)
}

export function voiceChat(ui:Controls,camera:Camera,bodies:Map<string,Rider>,blocked:Set<string>,
  display:(name:string)=>string,speaking:(name:string,on:boolean)=>void,report:(name:string)=>boolean){
  let socket:WebSocket|undefined,audio:AudioContext|undefined,stream:MediaStream|undefined
  let room:string|undefined,v2=false,subscribed=false,invited=false,watching=false,clock=0
  let preference:string|null=null
  try{preference=localStorage.getItem('zp-listen')}catch{/* Session only. */}
  const stats=telemetry&&voiceStats(telemetry.voice,telemetry.voiceQuality)
  const gaps=stats?.quality??voiceGaps()
  const muted=new Set<string>()
  let held=0
  // The key went up while the browser was still asking: nobody is holding it to talk.
  let letGo=false
  const access=micAccess(ui.touch,()=>ui.toast(ui.touch?tr('Мікрофон дозволено. Торкніться його, щоб говорити.'):tr('Мікрофон дозволено. Натисніть ~, щоб говорити.'),6000))
  let pendingMutes:string[]=[]
  const controls=voiceControls(ui.touch,display,muted,(name,flag)=>{
    if(flag&&!report(name))return ui.toast(tr('Немає зв’язку'))
    if(flag||!muted.has(name)){
      muted.add(name)
      drop(name)
      if(stats)stats.data[flag?'reports':'mutes']++
      ui.toast(display(name)+(flag?tr(' · скаргу надіслано, голос вимкнено'):tr(' · голос вимкнено')))
    }else muted.delete(name)
    if(room){
      const saved=saveVoiceMutes(room,muted)
      telemetry?.used('voice-mute-save',saved?'ok':'failed')
    }
    syncMute(name)
  })
  function send(raw:string){
    if(socket?.readyState===WebSocket.OPEN)socket.send(raw)
  }
  function syncMute(name:string){
    if(v2)send('voice:'+(muted.has(name)||blocked.has(name)?'mute:':'unmute:')+name.slice('Гість '.length))
  }
  function remember(choice:string){
    preference=choice
    try{localStorage.setItem('zp-listen',choice)}catch{/* Session only. */}
  }
  let input:MediaStreamAudioSourceNode|undefined,node:AudioWorkletNode|undefined
  let timer=0,request=0,waiting=false,loaded=false
  let mix:WaveShaperNode|undefined,limited=false
  // A source ends with every phrase. What is known about the speaker's link outlives it.
  const queues=new Map<string,ReturnType<typeof voiceQueue>>()
  const sources=new Map<string,{pan:PannerNode,gain:GainNode,queue:ReturnType<typeof voiceQueue>,level:ReturnType<typeof voiceLevel>,audibleUntil:number}>()
  const direction=new Vector3(),rotation=new Quaternion()
  function position(name:string){
    const b=bodies.get(name)
    return b&&!b.away&&!blocked.has(name)&&!muted.has(name)&&!sound.muted&&!ui.paused&&voiceGain(voiceDistance(ui.player,b))>0?b:undefined
  }
  function drop(name:string){
    const source=sources.get(name)
    if(!source)return
    source.gain.disconnect()
    source.pan.disconnect()
    sources.delete(name)
    speaking(name,false)
  }
  function update(){
    if(!audio)return
    camera.getWorldQuaternion(rotation).invert()
    const time=audio.currentTime
    let audible=false
    const voices:{name:string;metres:number}[]=[]
    for(const [name,source] of sources){
      const b=position(name)
      if(!b||source.queue.end<time-.25){
        drop(name)
        continue
      }
      const p=ui.player
      direction.set(b.x-p.x,b.y-p.y,b.z-p.z).applyQuaternion(rotation)
      const metres=direction.length()
      voices.push({name,metres})
      controls.heard(name,performance.now())
      speaking(name,true)
      const {pan,gain}=source
      if(source.audibleUntil>time)audible=true
      gain.gain.setTargetAtTime(voiceGain(metres),time,.015)
      pan.positionX.setTargetAtTime(direction.x,time,.015)
      pan.positionY.setTargetAtTime(direction.y,time,.015)
      pan.positionZ.setTargetAtTime(direction.z,time,.015)
    }
    if(ui.engine?.speech(audible)&&ui.player.drive)telemetry?.used('voice-engine-dip')
    controls.active(voices.sort((a,b)=>a.metres-b.metres),performance.now())
    if(!sources.size){clearInterval(timer);timer=0}
  }
  function play(packet:ArrayBuffer){
    if(!subscribed||!audio||audio.state!=='running'||packet.byteLength!==4+voiceSamples*2)return
    if(stats)stats.data.received++
    const name='Гість '+new DataView(packet).getUint32(0)
    const body=position(name)
    if(!body)return
    const now=audio.currentTime
    let source=sources.get(name)
    const first=!source
    if(!source){
      const pan=new PannerNode(audio,{panningModel:'HRTF',rolloffFactor:0})
      const gain=new GainNode(audio,{gain:0})
      if(!mix){
        mix=audio.createWaveShaper()
        mix.curve=voiceCurve()
        mix.connect(audio.destination)
      }
      pan.connect(gain).connect(mix)
      let queue=queues.get(name)
      if(!queue)queues.set(name,queue=voiceQueue(gaps))
      sources.set(name,source={pan,gain,queue,level:voiceLevel(),audibleUntil:0})
    }
    const samples=new Int16Array(packet,4),buffer=audio.createBuffer(1,voiceSamples,voiceRate)
    const data=buffer.getChannelData(0)
    const result=source.level(samples,data)
    if(result.limited&&!limited){limited=true;telemetry?.used('voice-limited')}
    const place=source.queue.place(now,buffer.duration,result.peak)
    if(!place){if(first)drop(name);return}
    const chunk=audio.createBufferSource()
    chunk.buffer=buffer
    chunk.connect(source.pan)
    chunk.playbackRate.value=place.rate
    chunk.start(place.start)
    stats?.frame('played',performance.now())
    if(result.level*voiceGain(voiceDistance(ui.player,body))>.003)source.audibleUntil=source.queue.end+.3
    if(first)update()
    if(!timer)timer=window.setInterval(update,75)
  }
  function render(){
    controls.render(!!socket,subscribed,waiting,!!node)
  }
  // The microphone went off without the player's hand: another window, a lost
  // connection, a phone call. Say so once the player is back and can switch it on.
  let off=false,asking=false
  function interrupted(why:string){
    if(!stream||held)return
    off=true
    if(stats){stats.quality.losses++;stats.quality.lost=why}
  }
  function tellOff(){
    if(!off||!socket||document.hidden||!document.hasFocus())return
    off=false
    ui.toast(tr('Мікрофон вимкнувся. Увімкніть його знову, якщо хочете говорити.'),5000)
  }
  function mute(){
    if(node&&v2)send('voice:quiet')
    request++
    waiting=false
    // A card about a refusal stays: the player may have left for the settings it names.
    if(asking)access.close()
    asking=false
    stream?.getTracks().forEach(track=>track.stop())
    stream=undefined
    input?.disconnect()
    input=undefined
    node?.disconnect()
    node?.port.close()
    node=undefined
    controls.status(false)
    render()
  }
  function stop(){
    mute()
    clearInterval(timer)
    timer=0
    for(const name of sources.keys())drop(name)
    queues.clear()
    if(subscribed||watching)send('voice:off')
    subscribed=watching=false
    ui.engine?.speech(false)
    mix?.disconnect()
    mix=undefined
    void audio?.close()
    audio=undefined
    loaded=false
    render()
    stats?.resetWindow()
  }
  function disable(){
    remember('off')
    if(stats)stats.data.off=1
    stop()
  }
  function subscribe(context:AudioContext,entry:string){
    if(context!==audio||subscribed||context.state!=='running'||document.hidden)return
    subscribed=true
    watching=false
    controls.hideHint()
    send('voice:on')
    if(entry==='listen'||entry==='hint')remember('on')
    if(stats)stats.data.entry||=entry
    render()
  }
  function start(entry:string){
    if(!socket||document.hidden)return
    controls.hideHint()
    try{
      const context=audio??=new AudioContext()
      const resume=()=>subscribe(context,entry)
      context.onstatechange=()=>{
        if(context!==audio)return
        if(context.state==='running')resume()
        else if(subscribed){interrupted('audio');stop();tellOff()}
      }
      if(context.state==='running')resume()
      else void context.resume().then(resume,()=>{if(context===audio)stop()})
      return context
    }catch{
      if(stats)stats.data.failure='audio'
      stop()
      ui.toast(tr('Голосовий чат недоступний'))
    }
  }
  controls.listen.onchange=()=>{
    if(subscribed)disable()
    else start('listen')
    // The box follows what really happened.
    render()
  }
  controls.dismiss.onclick=disable
  controls.join.onclick=()=>{start('hint')}
  // A tap of the key switches the microphone, a long press talks while it is held.
  window.addEventListener('keydown',e=>{
    if(!micKey(e)||!plainKey(e)||controls.mic.hidden||ui.paused)return
    e.preventDefault()
    held=waiting||stream?0:performance.now()
    controls.mic.click()
  })
  window.addEventListener('keyup',e=>{
    if(!micKey(e)||!held)return
    const long=performance.now()-held>450
    held=0
    if(!long)return
    // A question of the browser outlives the press. Dropping it here would lose the answer.
    if(asking)letGo=true
    else if(waiting||stream)mute()
  })
  controls.mic.onclick=()=>{
    off=false
    if(waiting||stream)return mute()
    withTerms('voice',locked=>{void speak(locked)},ui)
  }
  async function speak(locked:boolean){
    const context=start('talk')
    if(!context)return
    if(stats)stats.data.attempt=1
    const id=++request
    waiting=true
    letGo=false
    access.close()
    asking=access.asks()
    if(asking){
      // The captured mouse cannot reach the browser's question, and Esc would open the menu.
      access.asking()
      if(document.pointerLockElement)document.exitPointerLock()
    }
    render()
    const answered=()=>{
      if(id!==request)return
      asking=false
      access.close()
      if(locked&&!ui.paused&&!document.pointerLockElement&&document.hasFocus())document.getElementById('game')?.requestPointerLock?.()?.catch(()=>{})
    }
    try{
      const media=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
      if(request!==id)return media.getTracks().forEach(track=>track.stop())
      if(stats)stats.data.granted=1
      answered()
      if(letGo){
        media.getTracks().forEach(track=>track.stop())
        mute()
        return ui.toast(tr('Мікрофон дозволено. Натисніть ~, щоб говорити.'),6000)
      }
      stream=media
      media.getAudioTracks()[0].onended=()=>{if(id===request){interrupted('device');mute();tellOff()}}
      if(!loaded){
        const url=URL.createObjectURL(new Blob(['('+capture.toString()+')('+voiceRate+','+voiceSamples+','+voiceGate+')'],{type:'text/javascript'}))
        try{await context.audioWorklet.addModule(url)}
        finally{URL.revokeObjectURL(url)}
        if(request!==id)return
        loaded=true
      }
      node=new AudioWorkletNode(context,'city-mic',{numberOfOutputs:0,channelCount:1,channelCountMode:'explicit'})
      node.onprocessorerror=()=>{
        if(id===request){if(stats)stats.data.failure='capture';mute();ui.toast(tr('Голосовий чат недоступний'))}
      }
      // Six seconds without one sound through the gate: a wrong or switched-off device.
      let silence=0
      node.port.onmessage=({data})=>{
        if(id!==request)return
        if(typeof data==='number'){
          controls.level(data)
          if(silence<0)return
          if(data>voiceGate){
            if(silence>=100)controls.status(false)
            silence=-1
          }else if(++silence===100){
            controls.status(true)
            if(stats)stats.quality.silent=1
            ui.toast(tr('Мікрофон нічого не чує. Перевірте, чи ввімкнений він і чи той пристрій вибрано в браузері.'),6000)
          }
          return
        }
        if(!subscribed||ui.paused||document.hidden||socket?.readyState!==WebSocket.OPEN)return
        // About 0.7 s of speech. A slow frame of the game hands over several packets
        // at once, and a limit of two used to cut words there.
        if(socket.bufferedAmount>=12*voiceSamples*2){if(stats)stats.quality.unsent++;return}
        socket.send(data)
        stats?.frame('sent',performance.now())
      }
      input=context.createMediaStreamSource(media)
      input.connect(node)
      waiting=false
      if(stats)stats.data.ready=1
      render()
      ui.toast(tr('Мікрофон увімкнено · до 100 м'))
    }catch(error){
      if(id!==request)return
      answered()
      mute()
      const why=access.refused(error)
      if(stats)stats.data.failure=why
    }
  }
  const visible=()=>!document.hidden&&!ui.paused&&!document.body.dataset.lesson&&
    !document.querySelector('dialog[open],#cityChat.writing,#loading')&&
    (controls.mic.checkVisibility?.({visibilityProperty:true,opacityProperty:true})??true)
  function tick(){
    if(!socket||document.hidden)return
    // A large saved list must not consume the relay's movement budget at join.
    // Local filtering is immediate, even while the server catches up.
    if(pendingMutes.length)for(const name of pendingMutes.splice(0,3))syncMute(name)
    if(v2&&!ui.paused&&stats){
      const data=stats.data
      data.seconds++
      for(const b of bodies.values())if(!b.away&&voiceGain(voiceDistance(ui.player,b))>0){data.near_s++;break}
      if(!data.shown&&visible())data.shown=1
      if(data.seconds%60===0)stats.flush()
    }
    if(!sources.size&&subscribed)controls.active([],performance.now())
    if(v2&&!subscribed&&!preference&&!watching&&!invited&&!sound.muted&&visible()){
      send('voice:watch')
      watching=true
    }
  }
  function signal(type:string,count=0){
    if(!v2)return false
    if(type==='voice-ready'){
      if(stats&&subscribed)stats.data.listening=1
    }else if(type==='voice-forwarded'){
      if(stats)stats.data.forwarded=1
    }else if(type==='voice-heard'){
      if(node)controls.status(false,count)
      if(stats){
        stats.quality.heard_max=Math.max(stats.quality.heard_max,count)
        if(!count)stats.quality.unheard++
      }
    }else if(type==='voice-near'){
      watching=false
      if(!invited&&!preference&&!audio&&!sound.muted&&visible()){
        invited=true
        controls.showHint()
        if(stats)stats.data.hint=1
      }
    }else return false
    return true
  }
  // Play can precede the welcome, or the socket can open before any gesture.
  // Only explicit choices persist. Restoring playback never requests capture.
  let interacted=false
  function restore(){
    interacted||=navigator.userActivation?.hasBeenActive??false
    if(!socket||!interacted||preference==='off'||sound.muted||document.hidden||subscribed)return
    if(!audio||audio.state==='suspended')start(preference==='on'?'saved':'')
  }
  function hide(why:string){
    interrupted(why)
    if(v2&&stats&&(stats.data.seconds||stats.data.attempt))stats.flush()
    stop()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hide('hidden');else{restore();tellOff()}})
  window.addEventListener('pagehide',()=>{if(!document.hidden)hide('hidden')})
  window.addEventListener('blur',()=>{if(stream){interrupted('blur');mute()}})
  window.addEventListener('focus',tellOff)
  function gesture(e:Event){
    if(!e.isTrusted)return
    interacted=true
    // These answer for themselves: playing first would turn their press into the opposite.
    if(subscribed||preference==='off'||e instanceof KeyboardEvent&&micKey(e)||e.composedPath().some(target=>
      target===controls.listen.closest('label')||target===controls.listen||target===controls.mic||target===controls.dismiss||target===controls.join))return
    restore()
  }
  document.addEventListener('pointerup',gesture,true)
  document.addEventListener('keydown',gesture,true)
  return {play,mute,signal,syncMute,connect(ws?:WebSocket,advanced=false,id?:string){
    if(socket)hide('connection')
    clearInterval(clock)
    pendingMutes=[]
    socket=typeof AudioContext==='function'?ws:undefined
    v2=!!socket&&advanced
    if(socket){
      if(!id||id!==room){
        muted.clear()
        if(id)for(const name of voiceMutes(id))muted.add(name)
        if(muted.size)telemetry?.used('voice-mute-restored')
      }
      room=id
      if(v2){
        pendingMutes=[...new Set([...muted,...blocked])]
        for(const name of pendingMutes.splice(0,12))syncMute(name)
      }
      clock=window.setInterval(tick,1000)
      restore()
      tellOff()
    }
    render()
  }}
}
