import test from 'node:test'
import assert from 'node:assert/strict'
import {carriage,type Carriage} from '../src/recordedGait.ts'

const walks=['Walk','WalkRegular','WalkEasy'],waits=['Idle','WaitLeft','WaitRight']
const flat=({hips,chest,head,arms,sway}:Carriage)=>[hips,chest,head,arms[1].upper,arms[1].fore,arms[-1].upper,arms[-1].fore,sway].flatMap(v=>v.toArray())
const at=(name:string,phase:number,weight=1)=>flat(carriage(name,phase,weight)!)
const apart=(a:number[],b:number[])=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])))

test('recorded carriage repeats without a jump and stays within human turns',()=>{
  for(const name of [...walks,...waits]){
    assert.ok(apart(at(name,0),at(name,1-1e-9))<1e-6,name+' seam')
    let last=at(name,0),widest=0
    for(let i=1;i<=128;i++){
      const now=at(name,i/128)
      assert.ok(now.every(Number.isFinite))
      // A quick glance turns the head by 200 degrees a second, nothing else is that fast.
      for(const [j,v] of now.entries())assert.ok(Math.abs(v-last[j])<(j===7?.24:.12),`${name} jumps at ${i} in ${j} by ${v-last[j]}`)
      // Hips, chest and head, in radians.
      widest=Math.max(widest,...now.slice(0,9).map(Math.abs))
      last=now
    }
    assert.ok(widest>.02&&widest<.75,`${name} turns by ${widest}`)
  }
})

test('every gait and every wait belongs to a different person',()=>{
  const whole=(name:string)=>Array.from({length:16},(_,i)=>at(name,i/16)).flat()
  for(const group of [walks,waits])for(const [i,a] of group.entries())for(const b of group.slice(i+1))
    assert.ok(apart(whole(a),whole(b))>.03,`${a} and ${b} move alike`)
})

test('the carriage fades out with its weight, and runners and sitters have none',()=>{
  assert.equal(carriage('Idle',.3,0),undefined)
  assert.equal(carriage('Run',.3),undefined)
  assert.equal(carriage('Bench',.3),undefined)
  assert.ok(apart(at('Idle',.3,.5),at('Idle',.3).map(v=>v/2))<1e-9)
})
