import {academyRack} from './academy226Plan.ts'
import {drawLiftGate,liftGates} from './liftGates.ts'
import {detailFrame,drawPlay,dome,round,wornSteel} from './detailPlay.ts'
import type {MapDetail} from './mapDetail.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

type Frame=ReturnType<typeof detailFrame>
const galvanised=0x828983,coal=0x303432
const radii=new Map<string,number>([['signal',.18],['bollard',.16],['waste_basket',.24],['waste_disposal',.61]])

export function propBlocks(record:MapDetail):[number,number,number][]{
  const point=record.p[0],radius=radii.get(record.kind)
  return point&&radius!==undefined?[[point[0],point[1],radius]]:[]
}

function signal({block,rod,shadow}:Frame,lod:number){
  block([0,.064,0],.31,.128,.31,0x979083,0,round)
  block([0,1.73,0],.132,3.46,.132,galvanised,0,round)
  block([0,.22,0],.162,.44,.162,wornSteel,0,round)
  rod([0,3.21,0],[0,3.21,.32],.04,galvanised)
  block([0,3.21,.32],.22,.91,.31,coal)
  block([0,3.21,.32],.25,.85,.265,0x292e2e)
  for(const side of [-1,1]){
    for(const [y,color] of [[3.49,0x883e36],[3.21,0x766032],[2.93,0x385e4a]]){
      block([side*.127,y,.32],.135,.198,.198,0x212624,0,dome)
      block([side*.173,y-.012,.32],.047,.146,.146,color,0,dome)
      if(lod===0)block([side*.182,y+.079,.32],.137,.025,.185,coal)
    }
  }
  if(lod===0){
    block([0,.43,.068],.066,.17,.014,0x74766b)
    shadow(0,.07,.8)
  }
}

function bollard({block,shadow}:Frame,lod:number,vary:number){
  const concrete=vary%3===0
  const color=concrete?0xa6a094:0x515951
  const width=concrete?.27:.145,top=concrete?.61:.84
  block([0,top/2,0],width,top,width,color,0,round)
  block([0,top,0],width,.105,width,color,0,dome)
  block([0,.055,0],width*1.17,.11,width*1.17,concrete?0x8d8374:0x656354,0,round)
  if(!concrete&&lod<2)block([0,.65,0],width+.008,.055,width+.008,0xc0b68c,0,round)
  if(lod===0)shadow(0,0,.6)
}

function gate({block,rod,ground,shadow}:Frame,lod:number){
  if(lod>1)return
  const rail=0x626d62,cos=Math.cos(85*Math.PI/180),sin=Math.sin(85*Math.PI/180)
  for(const dir of [-1,1]){
    const hinge=2.05*dir,g=ground(hinge,0),length=1.88
    block([hinge,g+.76,0],.134,1.52,.134,0x626761)
    block([hinge,g+1.54,0],.15,.05,.15,0x767a6c)
    // Both leaves open to the same side of the threshold, keeping its center clear.
    const leaf=(d:number,y:number):[number,number,number]=>[hinge-dir*d*cos,g+y,d*sin]
    for(const y of [.18,1.27])rod(leaf(.06,y),leaf(length,y),.055,rail)
    rod(leaf(length,.18),leaf(length,1.27),.055,rail)
    rod(leaf(.06,.19),leaf(length,1.25),.042,0x707563)
    if(lod===0){
      for(let i=1;i<13;i++){
        const d=i*length/13
        rod(leaf(d,.22),leaf(d,1.23),.022,0x7c7e70)
      }
      block(leaf(length-.06,.87),.115,.052,.061,0x797466)
      shadow(hinge,.82,.69,2.24)
    }
  }
}

function bicycleParking({block,rod,ground,shadow}:Frame,lod:number,count:number){
  if(lod>1&&count===3)return
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*.8
    const y=ground(x,0)
    for(const side of [-1,1]){
      const z=side*.355
      rod([x,ground(x,z)-.02,z],[x,y+.69,z],.051,galvanised)
      rod([x,y+.69,z],[x,y+.805,side*.24],.051,galvanised)
      if(lod===0)block([x,ground(x,z)+.018,z],.138,.034,.129,0x676a5f,0,round)
    }
    rod([x,y+.805,-.24],[x,y+.805,.24],.051,galvanised)
  }
  if(lod===0)shadow(0,0,.58+.8*(count-1),1.14)
}

function basket({block,rod,shadow}:Frame,lod:number,vary:number){
  if(lod>1)return
  const color=[0x606d59,0x65786d,0x64675e][vary%3]
  block([0,.48,0],.392,.55,.392,color,0,round)
  block([0,.738,0],.436,.052,.436,wornSteel,0,round)
  block([0,.769,0],.342,.014,.342,0x242821,0,round)
  for(const side of [-1,1]){
    rod([side*.214,.065,0],[side*.214,.65,0],.034,0x625e53)
    block([side*.214,.029,0],.10,.056,.10,0x6e6a60,0,round)
  }
  if(lod===0){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=.193*Math.cos(a),z=.193*Math.sin(a)
      block([x,.465,z],.025,.44,.026,color+0x070501,-a)
    }
    shadow(0,0,.8)
  }
}

export function disposal({block,shadow}:Frame,lod:number,vary:number){
  const painted=[0x929692,0x526e69,0x5c6957,0x686a52][vary%4]
  block([0,.505,0],1.19,.72,.74,painted)
  block([0,.92,0],1.29,.112,.82,painted+0x080805,.057)
  block([0,.835,0],1.20,.057,.756,0x52594e)
  if(lod===2)return
  for(const side of [-1,1]){
    for(const v of [-.27,.27]){
      block([side*.462,.107,v],.081,.218,.196,coal)
      if(lod===0)block([side*.503,.106,v],.014,.106,.106,0x8d8b80,0,round)
    }
    block([side*.614,.751,0],.07,.081,.28,0x6a7161)
    for(const v of [-.248,.248])block([side*.599,.49,v],.022,.55,.038,painted+0x070806)
  }
  if(lod===0){
    for(const side of [-1,1]){
      for(let j=-2;j<=2;j++)block([j*.19,.427,side*.374],.039,.436,.022,painted+0x090909)
      block([side*.37,.977,0],.16,.046,.052,coal)
      block([side*.49,.217,.377],.092,.038,.013,0x77563d)
    }
    block([.1,.681,.374],.285,.115,.013,0x9c9a82)
    block([.1,.682,.383],.208,.017,.005,0x6b7062)
    block([-.25,.149,.343],.35,.034,.061,0x73604c)
    shadow(0,0,1.88,1.44)
  }
}

export function drawProp(batch:Batch,record:MapDetail,height:Elevation,lod:number){
  const point=record.p[0]
  if(!point)return
  if(record.kind==='pitch'||record.kind==='playground'||record.kind==='stadium'){
    drawPlay(batch,record,height,lod)
    return
  }
  const frame=detailFrame(batch,point,record.angle??0,height)
  let vary=0
  // Use the map ID so colors stay stable across rebuilds and LOD changes.
  for(const char of record.id)vary=(Math.imul(vary,31)+char.charCodeAt(0))>>>0
  switch(record.kind){
    case 'signal':signal(frame,lod);break
    case 'bollard':bollard(frame,lod,vary);break
    case 'gate':{
      const lift=liftGates.get(record.id)
      if(lift)drawLiftGate(frame,lod,lift)
      else gate(frame,lod)
      break
    }
    case 'bicycle_parking':bicycleParking(frame,lod,record.id===academyRack?5:3);break
    case 'waste_basket':basket(frame,lod,vary);break
    case 'waste_disposal':disposal(frame,lod,vary);break
  }
}
