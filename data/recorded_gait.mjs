// The trunk and the arms of people who walk and wait, for src/recordedGait.ts.
//   node data/recorded_gait.mjs <folder with the BVH files named below>
// Recordings: CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, free
// for all uses. BVH conversion by B. Hahne. See assets/people-CREDITS.txt.
import {writeFileSync} from 'node:fs'
import {Quaternion as Q,Vector3 as V} from 'three'
import {bvh} from './bvh.mjs'

const folder=process.argv[2]
if(!folder)throw new Error('Give the folder with the BVH recordings')
const {PI,round,sin,cos,atan2,max,min}=Math
const up=new V(0,1,0),limbs=[['LeftArm','LeftForeArm'],['LeftForeArm','LeftHand'],['RightArm','RightForeArm'],['RightForeArm','RightHand']]
// Turns of the hips, the chest and the head, then the directions of both upper
// arms and forearms, with Sam's axes: left +x, up +y, ahead +z.
const channels=21
const vector=q=>{const w=min(1,Math.abs(q.w)),a=2*Math.acos(w),s=Math.sqrt(1-w*w);return s<1e-6?[0,0,0]:[q.x,q.y,q.z].map(v=>Math.sign(q.w||1)*v/s*a)}
function read(pose,home){
  const turns=['Hips','Spine1','Head'].flatMap(j=>vector(home.clone().multiply(pose.get(j).q)))
  const arms=limbs.flatMap(([a,b])=>pose.get(b).p.clone().sub(pose.get(a).p).normalize().applyQuaternion(home).toArray())
  return [...turns,...arms]
}
const ahead=q=>new V(0,0,1).applyQuaternion(q)
const homeward=v=>new Q().setFromAxisAngle(up,-atan2(v.x,v.z))
const mean=list=>list[0].map((_,i)=>list.reduce((s,r)=>s+r[i],0)/list.length)

// One walk: every whole cycle between right heel strikes, averaged, as a mean
// and three harmonics. The average drops what happened once.
const harmonics=3
function walk(name,from=.2,to=Infinity){
  const take=bvh(`${folder}/${name}.bvh`),rate=120,end=min(to,take.seconds-.2)
  const reach=t=>{const p=take.at(t),h=p.get('Hips').p,f=p.get('RightFoot').p.clone().sub(h);const d=travel(t);return f.dot(d)}
  const travel=t=>take.at(min(end,t+.25)).get('Hips').p.clone().sub(take.at(max(0,t-.25)).get('Hips').p).setY(0).normalize()
  const strikes=[],series=[]
  for(let t=from;t<=end;t+=1/rate)series.push([t,reach(t)])
  for(let i=20;i<series.length-20;i++)if(series.slice(i-20,i+21).every(s=>s[1]<=series[i][1])&&(!strikes.length||series[i][0]-strikes.at(-1)>.6))strikes.push(series[i][0])
  const cycles=[]
  for(let k=1;k<strikes.length;k++){
    const a=strikes[k-1],b=strikes[k],n=64
    const way=take.at(b).get('Hips').p.clone().sub(take.at(a).get('Hips').p).setY(0),home=homeward(way)
    const rows=Array.from({length:n+1},(_,i)=>read(take.at(a+(b-a)*i/n),home))
    // A slight bend of the path is not a part of the gait.
    cycles.push(rows.slice(0,n).map((r,i)=>r.map((v,j)=>v-(rows[n][j]-rows[0][j])*(i/n-.5))))
  }
  const n=cycles[0].length,rows=Array.from({length:n},(_,i)=>mean(cycles.map(c=>c[i])))
  const waves=Array.from({length:channels},(_,j)=>[mean(rows)[j],...Array.from({length:harmonics},(_,h)=>[cos,sin].map(f=>rows.reduce((s,r,i)=>s+r[j]*f(2*PI*(h+1)*i/n),0)*2/n)).flat()])
  return {name,cycles:cycles.length,period:(strikes.at(-1)-strikes[0])/(strikes.length-1),waves}
}
// Someone waiting: samples in order, the last second flows into the first.
function wait(name,from,to,samples=48){
  const take=bvh(`${folder}/${name}.bvh`),facing=new V()
  const times=Array.from({length:samples},(_,i)=>from+(to-from)*i/samples)
  for(const t of times)facing.add(ahead(take.at(t).get('Hips').q))
  const home=homeward(facing),scale=.937/(take.at(from).get('Hips').p.y-take.floor)
  const at=t=>{
    // A light blur: eight samples a second cannot carry a tremor.
    const near=[-.08,-.04,0,.04,.08].map(d=>{const p=take.at(max(.02,t+d)),h=p.get('Hips').p.clone().applyQuaternion(home).multiplyScalar(scale);return [...read(p,home),...h.toArray()]})
    return mean(near)
  }
  const rows=times.map(at),last=at(to),first=rows[0]
  const tail=round(samples/5)
  for(let i=0;i<tail;i++){const r=rows[samples-tail+i],u=(i+1)/tail,k=u*u*(3-2*u);r.forEach((v,j)=>r[j]=v-(last[j]-first[j])*k)}
  return {name,rows}
}

const walks=[['Walk','39_12'],['WalkRegular','07_01'],['WalkEasy','08_04']]
const waits=[['Idle','77_02',.1,7.7],['WaitLeft','40_10',39,43.5],['WaitRight','82_08',.2,8.3]]
const short=v=>+v.toFixed(3)
const out={walks:{},waits:{}}
for(const [clip,name] of walks){
  const w=walk(name)
  // Sam keeps the posture and the distance of the arms from the coat: only the
  // swing around the mean is taken.
  out.walks[clip]=w.waves.map(c=>c.slice(1).map(short))
  console.log(clip,name,'cycles',w.cycles,'period',w.period.toFixed(2))
}
for(const [clip,name,from,to] of waits){
  const {rows}=wait(name,from,to),middle=mean(rows)
  // Hips travel in the last three. A wide stance lets the performer go farther
  // over one foot than Sam's.
  const wide=max(...rows.map(r=>Math.abs(r[21]-middle[21]))),fit=min(1.6,.055/wide)
  out.waits[clip]=rows.map(r=>r.map((v,j)=>{
    const d=v-middle[j]
    if(j===22)return short(min(0,d))
    if(j>20)return short(d*fit)
    // The neck of a scanned body creases past this. Long looks stay long.
    return short(j===7?.72*Math.tanh(d/.72):j===6?.3*Math.tanh(d/.3):d)
  }))
  console.log(clip,name,'sway',wide.toFixed(3))
}
writeFileSync(new URL('./recordedGait.json',import.meta.url),JSON.stringify(out)+'\n')
console.log('bytes',JSON.stringify(out).length)
