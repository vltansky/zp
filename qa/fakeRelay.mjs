// A relay inside the page: this check needs peers, not a network.
export function fakeRelay(){
  const Native=window.WebSocket
  window.WebSocket=class extends EventTarget{
    static OPEN=1;static CONNECTING=0;static CLOSED=3
    readyState=1;bufferedAmount=0
    constructor(url,...rest){
      if(!String(url).includes(':8787'))return new Native(url,...rest)
      super()
      window.__relay=this
      setTimeout(()=>this.say({type:'welcome',name:'Гість 1',roomId:'r',roster:[{name:'Гість 1'}],chat:true,stream:true,host:true}),0)
    }
    say(e){this.onmessage?.({data:JSON.stringify(e)})}
    send(raw){if(String(raw).includes('ping'))setTimeout(()=>this.onmessage?.({data:'pong'}),0)}
    close(){this.readyState=3}
  }
  const names=new Set();let seq=0
  // Peers stand ahead of the camera in rows, 10 to 150 m away.
  window.__crowd=(n,pose)=>{
    const p=sim.player,say=e=>window.__relay.say(e),yaw=window.__yaw??=p.yaw,at=window.__at??={x:p.x,y:p.y,z:p.z}
    for(const name of [...names])if(+name.split(' ')[1]-2>=n){names.delete(name);say({type:'leave',name,count:names.size+1})}
    const list=[]
    for(let i=0;i<n;i++){
      const name='Гість '+(i+2)
      if(!names.has(name)){names.add(name);say({type:'join',name,count:names.size+1})}
      const d=10+i*(n>1?140/29:0),side=((i*7)%5-2)*Math.min(3,d*.12)
      list.push({type:'pose',name,seq:++seq,sent:Math.round(performance.now()),jump:false,
        x:at.x+Math.sin(yaw)*d+Math.cos(yaw)*side,y:at.y,z:at.z-Math.cos(yaw)*d+Math.sin(yaw)*side,
        yaw:0,model:i%6-1,...(pose??{})})
    }
    say({type:'poses',list})
  }
}
