import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {Matrix4,Vector2,Vector3} from 'three'
import {World} from '../src/geography.ts'
import {walkGrade} from '../src/walkGrade.ts'
import {strides,strikeRatio} from '../src/stride.ts'

test('a planted point stays at the same world position through uphill, downhill and cross-slope strides',()=>{
  const ground=(x:number,z:number)=>47+.133*x-.085*z
  for(const {length} of strides)for(const scale of [.91,1,1.058])for(const angle of [0,.78,1.9,Math.PI,-1.3]){
    const root=new Matrix4(),grade=new Vector2()
    let planted:Vector3|undefined
    for(let i=0;i<=16;i++){
      const advance=length*i/40,x=advance*scale*Math.sin(angle),z=advance*scale*Math.cos(angle)
      root.makeRotationY(angle).setPosition(x,ground(x,z),z).scale(new Vector3(.89*scale,scale,scale))
      walkGrade(grade,root,ground,ground)
      const p=new Vector3(.082,0,length*strikeRatio-advance)
      p.y=grade.x*p.x+grade.y*p.z
      p.applyMatrix4(root)
      assert.ok(Math.abs(p.y-ground(p.x,p.z))<1e-8)
      planted??=p
      assert.ok(p.distanceTo(planted)<1e-8)
    }
  }
})

test('a probe below a deck cannot pull a standing foot through the floor',()=>{
  const grade=walkGrade(new Vector2(),new Matrix4(),(x,z)=>x>.25?-9:z*.06,()=>-12)
  assert.equal(grade.x,0)
  assert.ok(Math.abs(grade.y-.06)<1e-7)
})

test('footway 163458171 and lowered curb approach 1442414678 support both heel and toe',()=>{
  const read=(name:string)=>JSON.parse(readFileSync('data/'+name+'.json','utf8'))
  const world=new World({...read('city'),details:read('details'),signals:read('signals'),trees:read('trees')})
  // Reference heights from the rendered grid triangles at the two contacts.
  for(const [x,z,u,v,front,back] of [
    [449.38091549,-145.78246479,.77511,.63183,59.463642,59.525117],
    [322.85166667,60.14583333,-.77398,-.63321,62.428389,62.366681]
  ]){
    const root=new Matrix4().makeRotationY(Math.atan2(u,v)).setPosition(x,world.ground(x,z),z)
    const grade=walkGrade(new Vector2(),root,world.ground,world.height)
    for(const [side,forward,y] of [[.082,.336,front],[-.082,-.3,back]]){
      const p=new Vector3(side,side*grade.x+forward*grade.y,forward).applyMatrix4(root)
      assert.ok(Math.abs(p.y-y)<.002)
    }
  }
})

test('the shoe rests on the visible four-metre paving triangles, preserving raised decks',()=>{
  const terrain=(x:number,z:number)=>10+.02*x*z
  const root=new Matrix4().makeTranslation(1,terrain(1,1),1)
  walkGrade(new Vector2(),root,terrain,terrain)
  assert.equal(root.elements[13],10)
  const deck=()=>12
  root.makeTranslation(1,12,1)
  walkGrade(new Vector2(),root,deck,terrain)
  assert.equal(root.elements[13],12)
})
