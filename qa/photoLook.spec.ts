import assert from 'node:assert/strict'
import {test} from 'node:test'
import {develop,filter,isPlain,plain,steps} from '../src/photoLook.ts'

const shot=(look:Partial<typeof plain>,...rgb:number[])=>{
  const data=new Uint8ClampedArray([...rgb,255])
  develop(data,{...plain,...look})
  return [...data]
}
test('an untouched picture stays as it was, with no filter on the screen',()=>{
  assert.ok(isPlain(plain));assert.equal(filter(plain),'')
  assert.deepEqual(shot({},12,130,240),[12,130,240,255])
})
test('each slider does what its name says and keeps greys grey',()=>{
  const sum=(a:number[])=>a[0]+a[1]+a[2]
  assert.ok(sum(shot({light:60},90,90,90))>270&&sum(shot({light:-60},90,90,90))<270)
  assert.ok(shot({contrast:80},60,60,60)[0]<60&&shot({contrast:80},200,200,200)[0]>200)
  const [r,g,b]=shot({colour:-100},220,90,20);assert.ok(Math.max(r,g,b)-Math.min(r,g,b)<=1,'no colour left')
  const warm=shot({warmth:80},120,120,120),cold=shot({warmth:-80},120,120,120)
  assert.ok(warm[0]>warm[2]+8);assert.ok(cold[2]>cold[0]+8)
  // Grey survives everything but warmth: each row adds up to one.
  for(const [m] of steps({light:0,contrast:0,colour:70,warmth:0}))for(let i=0;i<9;i+=3)assert.ok(Math.abs(m[i]+m[i+1]+m[i+2]-1)<.002)
})
test('the strongest settings still leave a picture',()=>{
  for(const light of [-100,100])for(const contrast of [-100,100]){
    const dark=shot({light,contrast},40,40,40)[0],pale=shot({light,contrast},200,200,200)[0]
    assert.ok(pale-dark>12,light+' '+contrast+': '+dark+' '+pale)
  }
})
