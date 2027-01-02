import {AnimationClip,QuaternionKeyframeTrack,VectorKeyframeTrack} from 'three'
import moves from '../data/ajianMoves.json' with {type:'json'}

// The run and the check of a shoe, motions of Ajian Motion put on Sam's
// skeleton by data/ajian_moves.mjs. Bones they leave alone rest as in `idle`.
type Take={seconds:number;frames:number;turns:string;places:number[]}

export function madeMove(name:'Run'|'ShoeCheck',idle:AnimationClip){
  const take:Take=name==='Run'?moves.run:moves.shoe,{bones,placed}=moves,n=bones.length
  const turns=new Int16Array(Uint8Array.from(atob(take.turns),c=>c.charCodeAt(0)).buffer)
  const times=Array.from({length:take.frames},(_,i)=>i/(take.frames-1)*take.seconds)
  const own=new Map<string,QuaternionKeyframeTrack|VectorKeyframeTrack>()
  bones.forEach((bone,j)=>{
    const values=times.flatMap((_,i)=>Array.from(turns.subarray((i*n+j)*4,(i*n+j)*4+4),v=>v/32767))
    own.set(bone+'.quaternion',new QuaternionKeyframeTrack(bone+'.quaternion',times,values))
  })
  placed.forEach((bone,j)=>{
    const values=times.flatMap((_,i)=>take.places.slice((i*placed.length+j)*3,(i*placed.length+j)*3+3))
    own.set(bone+'.position',new VectorKeyframeTrack(bone+'.position',times,values))
  })
  if(name==='Run')for(const [bone,turn] of Object.entries(moves.fist))
    own.set(bone+'.quaternion',new QuaternionKeyframeTrack(bone+'.quaternion',[0],turn))
  const rest=idle.tracks.filter(t=>!own.has(t.name)).map(t=>{
    if(t.name.endsWith('.scale'))return t
    const Track=t.name.endsWith('.quaternion')?QuaternionKeyframeTrack:VectorKeyframeTrack
    return new Track(t.name,[0],Array.from(t.values.slice(0,t.getValueSize())))
  })
  return new AnimationClip(name,take.seconds,[...own.values(),...rest])
}
