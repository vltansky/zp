import test from 'node:test'
import assert from 'node:assert/strict'
import {lesson,lessonHtml,type Step} from '../src/lesson.ts'

function ride(){
  const seen:(Step|undefined)[]=[],l=lesson(step=>seen.push(step))
  l.start()
  const run=(seconds:number,p:{speed?:number;steer?:number;drive?:boolean}={})=>{
    for(let t=0;t<seconds;t+=.05)l.tick(.05,{drive:true,speed:0,steer:0,...p})
  }
  return {l,seen,run}
}

test('the first line waits for the car to move, however long that takes',()=>{
  const {l,run}=ride()
  run(120)
  assert.equal(l.step,'gas')
  run(1,{speed:8})
  assert.ok(l.done)
  run(.8,{speed:8})
  assert.equal(l.step,'steer')
})
test('steering ends its line, and a straight road does not hold the player',()=>{
  const turning=ride(),straight=ride()
  for(const {run} of [turning,straight])run(1.6,{speed:8})
  turning.run(1.2,{speed:8,steer:1})
  assert.equal(turning.l.step,'more')
  straight.run(5,{speed:8})
  assert.equal(straight.l.step,'steer')
  straight.run(6,{speed:8})
  assert.equal(straight.l.step,'more')
})
test('a parked car keeps the steering line, and the whole lesson ends by itself',()=>{
  const {l,seen,run}=ride()
  run(1.6,{speed:8})
  run(60)
  assert.equal(l.step,'steer')
  run(40,{speed:8})
  assert.equal(l.step,undefined)
  assert.deepEqual(seen,['gas','steer','more',undefined])
})
test('leaving the car ends the lesson at any line',()=>{
  const {l,run}=ride()
  run(.1,{drive:false})
  assert.equal(l.step,undefined)
  run(5,{speed:8})
  assert.equal(l.step,undefined)
})
test('no line offers a button or a destination',()=>{
  for(const step of ['gas','steer','more'] as const)for(const input of ['keys','touch','pad'] as const)
    assert.doesNotMatch(lessonHtml(step,input),/<(button|a)\b|стріл/)
})

test('split pedals point new drivers at the gas button, leaving other controls alone',()=>{
  assert.match(lessonHtml('gas','touch'),/Потягніть униз — гальмо й задній хід/)
  assert.doesNotMatch(lessonHtml('gas','touch',true),/Потягніть униз/)
  assert.match(lessonHtml('gas','touch',true),/газ праворуч/)
  for(const input of ['keys','pad'] as const)
    assert.equal(lessonHtml('gas',input,true),lessonHtml('gas',input))
})

test('the last temporary hint distinguishes walking, transport and time controls',()=>{
  const keys=lessonHtml('more','keys'),touch=lessonHtml('more','touch')
  assert.match(keys,/<kbd>F<\/kbd>Вийти й піти пішки/)
  assert.match(keys,/<kbd>Z<\/kbd>Камера: салон або ззовні/)
  assert.match(keys,/<kbd>V<\/kbd>Інший транспорт/)
  assert.match(keys,/<kbd>Esc<\/kbd>Сезон і час доби/)
  assert.match(touch,/Сезон і час доби/)
  assert.match(touch,/пішки, зупиніться й натисніть «Вийти»/)
  assert.match(touch,/Камера — кнопка внизу екрана/)
  assert.doesNotMatch(touch,/<kbd>/)
})
