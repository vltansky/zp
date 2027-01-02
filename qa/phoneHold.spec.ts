import assert from 'node:assert/strict'
import {test} from 'node:test'
import {lessonHtml} from '../src/lesson.ts'
import {armOf,share} from '../src/phoneHold.ts'

const store=(kept?:string)=>{
  const all=new Map(kept?[['zp-steer-test',kept]]:[])
  return {getItem:(k:string)=>all.get(k)??null,setItem:(k:string,v:string)=>void all.set(k,v)}
}
test('nobody gets the arrows before the test starts, and the address can show them',()=>{
  assert.equal(share,0)
  assert.equal(armOf('',true,store()),'stick')
  assert.equal(armOf('?steer=arrows',false,store()),'arrows')
  assert.equal(armOf('?steer=wheel',true,store()),'stick')
})
test('a test takes only new players, once, in two halves',()=>{
  const saved=store()
  assert.equal(armOf('',true,saved,.5,()=>.2),'arrows')
  assert.equal(armOf('',false,saved,.5,()=>.9),'arrows','kept on the next visit')
  assert.equal(armOf('',true,store(),.5,()=>.7),'stick')
  assert.equal(armOf('',false,store(),.5,()=>.1),'stick','a known player keeps the joystick')
})
test('the first lesson names what is on the screen',()=>{
  assert.match(lessonHtml('steer','touch','arrows'),/Стрілки ліворуч/)
  assert.match(lessonHtml('gas','touch','arrows'),/газ праворуч/)
  assert.match(lessonHtml('steer','touch',true),/Джойстик/)
})
