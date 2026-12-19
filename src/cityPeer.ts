import {decode,revision,type Npc,type Pose} from './cityWire.ts'
import {mailbox} from './citySignals.ts'
import type {cityTabs} from './cityTabs.ts'

type Receive=Parameters<typeof cityTabs>[0]
const label='city-'+revision
function wait(ms:number,signal:AbortSignal){
  return new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},ms)
    function cancel(){clearTimeout(timer);reject(Error('Cancelled'))}
    if(signal.aborted)cancel()
    else signal.addEventListener('abort',cancel,{once:true})
  })
}

// Gather candidates before writing the description. Wix is only used to rendezvous,
// never to poll the other car's position or carry chat.
export function cityPeer(code:string,joining:boolean,share:()=>void,ready:(peer:ReturnType<typeof cityTabs>)=>void,
  receive:Receive,ended:(connected:boolean)=>void){
  const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
  const controller=new AbortController(),{signal}=controller
  const timer=setTimeout(fail,300000)
  const name=joining?'Гість':'Водій',other=joining?'Водій':'Гість'
  let channel:RTCDataChannel|undefined,connected=false,timeout=0
  function close(){
    clearTimeout(timer)
    clearTimeout(timeout)
    controller.abort()
    channel?.close()
    pc.close()
  }
  function fail(){
    if(signal.aborted)return
    close()
    ended(connected)
  }
  pc.onconnectionstatechange=()=>{
    clearTimeout(timeout)
    if(pc.connectionState==='failed')fail()
    else if(pc.connectionState==='disconnected')timeout=window.setTimeout(fail,10000)
  }
  function bind(data:RTCDataChannel){
    if(channel||data.label!==label){data.close();return}
    channel=data
    data.onclose=fail
    data.onerror=fail
    let lastChat=-Infinity
    data.onmessage=event=>{
      if(!connected||signal.aborted)return
      const packet=decode(event.data)
      if(!packet)return
      if(packet.type==='chat'){
        if(performance.now()-lastChat<300)return
        lastChat=performance.now()
      }
      receive({...packet,name:other})
    }
    // Traffic snapshots are the largest and most replaceable packets. Send one
    // only into a near-empty buffer so poses and chat are never queued behind it.
    function send(packet:Pose|Npc|{type:'chat',id:number,text:string}){
      if(data.readyState!=='open'||data.bufferedAmount>(packet.type==='npc'?8192:32768))return false
      try{data.send(JSON.stringify(packet));return true}catch{return false}
    }
    data.onopen=()=>{
      if(signal.aborted)return
      clearTimeout(timer)
      clearTimeout(timeout)
      connected=true
      ready({name,pose:send,npc:send,chat:(id,text)=>send({type:'chat',id,text}),close})
    }
  }
  async function exchange(){
    const store=await mailbox(code,signal)
    if(joining){
      const sdp=await store.read('offer')
      if(!sdp)throw Error('No offer')
      pc.ondatachannel=e=>bind(e.channel)
      await pc.setRemoteDescription({type:'offer',sdp})
    }else bind(pc.createDataChannel(label))
    await pc.setLocalDescription(joining?await pc.createAnswer():await pc.createOffer())
    for(let i=0;i<50&&pc.iceGatheringState!=='complete';i++)await wait(100,signal)
    await store.post(joining?'answer':'offer',pc.localDescription!.sdp)
    if(!joining){
      if(signal.aborted)return
      share()
      for(;;){
        await wait(2500,signal)
        const sdp=await store.read('answer')
        if(sdp){await pc.setRemoteDescription({type:'answer',sdp});break}
      }
    }
    if(!connected&&!signal.aborted)timeout=window.setTimeout(fail,20000)
  }
  exchange().catch(fail)
  return close
}
