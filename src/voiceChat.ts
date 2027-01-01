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
function capture(rate:number,size:number){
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
          if(peak>.006)tail=5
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

export function voiceChat(ui:Controls,camera:Camera,bodies:Map<string,Rider>,allows:(name:string)=>boolean){
  const bar=document.querySelector(ui.touch?'.phoneChatRow':'.cityBar')!
  const listen=document.createElement('button'),mic=document.createElement('button')
  listen.textContent=tr('Голос · 100 м')
  listen.hidden=mic.hidden=true
  listen.className=mic.className='cityVoice'
  bar.append(listen,mic)
  let socket:WebSocket|undefined,audio:AudioContext|undefined,stream:MediaStream|undefined
  let input:MediaStreamAudioSourceNode|undefined,node:AudioWorkletNode|undefined
  let timer=0,request=0,waiting=false,loaded=false
  const sources=new Map<string,{pan:PannerNode,gain:GainNode,end:number}>()
  const direction=new Vector3(),rotation=new Quaternion()
  function position(name:string){
    const b=bodies.get(name)
    return b&&!b.away&&allows(name)&&!sound.muted&&!ui.paused&&voiceGain(voiceDistance(ui.player,b))>0?b:undefined
  }
  function update(){
    if(!audio)return
    camera.getWorldQuaternion(rotation).invert()
    const time=audio.currentTime
    for(const [name,source] of sources){
      const b=position(name)
      if(!b||source.end<time-.25){
        source.gain.disconnect()
        source.pan.disconnect()
        sources.delete(name)
        continue
      }
      const p=ui.player
      direction.set(b.x-p.x,b.y-p.y,b.z-p.z).applyQuaternion(rotation)
      const {pan,gain}=source
      gain.gain.setTargetAtTime(voiceGain(direction.length()),time,.015)
      pan.positionX.setTargetAtTime(direction.x,time,.015)
      pan.positionY.setTargetAtTime(direction.y,time,.015)
      pan.positionZ.setTargetAtTime(direction.z,time,.015)
    }
  }
  function play(packet:ArrayBuffer){
    if(!audio||audio.state!=='running'||packet.byteLength!==4+voiceSamples*2)return
    const name='Гість '+new DataView(packet).getUint32(0)
    if(!position(name))return
    const now=audio.currentTime
    let source=sources.get(name)
    if(!source){
      const pan=new PannerNode(audio,{panningModel:'HRTF',rolloffFactor:0})
      const gain=new GainNode(audio,{gain:0})
      pan.connect(gain).connect(audio.destination)
      sources.set(name,source={pan,gain,end:now})
      update()
    }
    if(source.end>now+.24)return
    const samples=new Int16Array(packet,4),buffer=audio.createBuffer(1,voiceSamples,voiceRate)
    const data=buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=samples[i]/32768
    const chunk=audio.createBufferSource()
    chunk.buffer=buffer
    chunk.connect(source.pan)
    const start=source.end<=now?now+.075:source.end
    chunk.start(start)
    source.end=start+buffer.duration
  }
  function render(){
    listen.hidden=!socket
    listen.setAttribute('aria-pressed',String(!!audio))
    mic.hidden=!audio
    mic.textContent=waiting?tr('Скасувати'):stream?tr('Мікрофон увімкнено'):tr('Увімкнути мікрофон')
    mic.setAttribute('aria-pressed',String(!!stream))
  }
  function mute(){
    request++
    waiting=false
    stream?.getTracks().forEach(track=>track.stop())
    stream=undefined
    input?.disconnect()
    input=undefined
    node?.disconnect()
    node?.port.close()
    node=undefined
    render()
  }
  function stop(){
    mute()
    clearInterval(timer)
    sources.clear()
    if(audio&&socket?.readyState===WebSocket.OPEN)socket.send('voice:off')
    void audio?.close()
    audio=undefined
    loaded=false
    render()
  }
  listen.onclick=async()=>{
    if(audio)return stop()
    if(!socket)return
    const current=socket
    try{
      const context=audio=new AudioContext()
      await context.resume()
      if(context!==audio)return
      current.send('voice:on')
      timer=window.setInterval(update,50)
      render()
    }catch{
      if(socket===current){stop();ui.toast(tr('Голосовий чат недоступний'))}
    }
  }
  mic.onclick=async()=>{
    if(waiting||stream)return mute()
    if(!audio)return
    const id=++request,context=audio
    waiting=true
    render()
    try{
      const media=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})
      if(request!==id)return media.getTracks().forEach(track=>track.stop())
      stream=media
      media.getAudioTracks()[0].onended=()=>{if(id===request)mute()}
      if(!loaded){
        const url=URL.createObjectURL(new Blob(['('+capture.toString()+')('+voiceRate+','+voiceSamples+')'],{type:'text/javascript'}))
        try{await context.audioWorklet.addModule(url)}
        finally{URL.revokeObjectURL(url)}
        if(request!==id)return
        loaded=true
      }
      node=new AudioWorkletNode(context,'city-mic',{numberOfOutputs:0,channelCount:1,channelCountMode:'explicit'})
      node.onprocessorerror=()=>{
        if(id===request){mute();ui.toast(tr('Голосовий чат недоступний'))}
      }
      node.port.onmessage=({data})=>{
        if(id===request&&!ui.paused&&!document.hidden&&socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<4096)socket.send(data)
      }
      input=context.createMediaStreamSource(media)
      input.connect(node)
      waiting=false
      render()
    }catch{
      if(id===request){mute();ui.toast(tr('Не вдалося ввімкнути мікрофон. Перевірте дозвіл браузера.'))}
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  window.addEventListener('pagehide',stop)
  return {play,mute,connect(ws?:WebSocket){
    stop()
    socket=typeof AudioContext==='function'?ws:undefined
    render()
  }}
}
