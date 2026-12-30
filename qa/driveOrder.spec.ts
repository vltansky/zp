// Own process: drive-through purchases leave 52 in the cached wallet shared with shop.spec.ts.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DriveOrder} from '../src/pastimes/driveOrder.ts'
import {driveMenu,type DriveItem} from '../src/driveMenu.ts'
import {left} from '../src/pastimes/wallet.ts'
import {driveAt} from '../src/restaurantCourt.ts'

test('McDrive only charges on collection by a stopped driver, once per order',()=>{
  let pay=0
  Object.assign(globalThis,{localStorage:{getItem:(key:string)=>key==='zp-games'?JSON.stringify({v:1,best:{run:{pay}}}):null,setItem(){}}})
  let choice:DriveItem|undefined
  const messages:string[]=[],order=new DriveOrder(s=>messages.push(s),select=>{if(choice)select(choice)})
  const [x,z]=driveAt(6.5,0),p={drive:true,x,z,speed:0,side:0,pep:0}
  const pickup={...p,x:-405.35,z:-946.32}
  assert.equal(order.deed(pickup),undefined)
  assert.equal(order.deed({...p,drive:false}),undefined)
  assert.equal(order.deed({...p,speed:-4}),undefined)
  order.deed(p)!.use(0,0)
  assert.equal(order.deed(pickup),undefined)
  choice=driveMenu[0]
  order.deed(p)!.use(0,0)
  assert.match(messages.pop()!,/бракує/i)
  pay=60
  const offer=order.deed(p)!
  offer.use(0,0)
  assert.equal(left(),60)
  const collect=order.deed(pickup)!
  pickup.speed=8
  collect.use(0,0)
  assert.equal(left(),60)
  pickup.speed=0
  collect.use(0,0)
  collect.use(0,0)
  assert.equal(left(),35)
  assert.equal(pickup.pep,300)
  assert.equal(order.deed(pickup),undefined)
  order.deed(p)!.use(0,0)
  order.deed({...p,x:0,z:0})
  pickup.pep=0
  assert.equal(order.deed(pickup),undefined)
  for(const item of driveMenu.slice(1)){
    choice=item
    const before=left()
    order.deed(p)!.use(0,0)
    assert.equal(left(),before)
    order.deed(pickup)!.use(0,0)
    assert.equal(left(),before-item.price)
    assert.equal(pickup.pep,item.minutes*60)
    pickup.pep=0
  }
})
