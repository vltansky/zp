import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Color,Matrix4,Vector3} from 'three'
import {lightUniforms} from '../src/lightUniforms.ts'

function setup(){
  let frame=1
  const watch=lightUniforms(()=>frame),sent:string[]=[]
  const shader=(name:string,...ids:string[])=>{
    const seq=ids.map(id=>({id,setValue:(_gl:unknown,_value:unknown)=>{sent.push(name+':'+id)}}))
    watch({seq})
    return (id:string,value:unknown)=>seq.find(u=>u.id===id)!.setValue(null,value)
  }
  return {shader,next:()=>{frame++},take:()=>sent.splice(0)}
}

test('a shader gets the shadow matrices once until they change',()=>{
  const {shader,next,take}=setup(),matrices=[new Matrix4(),new Matrix4()]
  const a=shader('a','directionalShadowMatrix'),b=shader('b','directionalShadowMatrix')
  for(let i=0;i<3;i++){a('directionalShadowMatrix',matrices);b('directionalShadowMatrix',matrices);next()}
  assert.deepEqual(take(),['a:directionalShadowMatrix','b:directionalShadowMatrix'])
  matrices[1].makeTranslation(1,0,0)
  a('directionalShadowMatrix',matrices);a('directionalShadowMatrix',matrices);next()
  assert.deepEqual(take(),['a:directionalShadowMatrix'])
  // A shader that sat out the change still catches up later.
  b('directionalShadowMatrix',matrices)
  assert.deepEqual(take(),['b:directionalShadowMatrix'])
})

test('another view of the same scene has its own lights',()=>{
  const {shader,take}=setup(),main=[.1,.2,.3],mirror=[.1,.2,.3],a=shader('a','ambientLightColor')
  a('ambientLightColor',main);a('ambientLightColor',mirror);a('ambientLightColor',main)
  assert.equal(take().length,3)
})

test('lamps that are off are not sent again when the camera turns',()=>{
  const {shader,next,take}=setup(),a=shader('a','pointLights')
  const lights=[0,0].map(()=>({position:new Vector3(),color:new Color(0,0,0),distance:9,decay:2}))
  const turn=(x:number)=>{next();lights[1].position.x=x;a('pointLights',lights);return take().length}
  assert.equal(turn(1),1)
  assert.equal(turn(2),0)
  lights[0].color.r=.5
  assert.equal(turn(3),1)
  assert.equal(turn(4),1)
  lights[0].color.r=0
  assert.equal(turn(5),1)
  assert.equal(turn(6),0)
})

test('other uniforms pass through every time',()=>{
  const {shader,take}=setup(),a=shader('a','diffuse')
  a('diffuse',1);a('diffuse',1)
  assert.equal(take().length,2)
})
