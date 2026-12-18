import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drawProp,propBlocks} from '../src/detailProps.ts'
import type {MapDetail} from '../src/mapDetail.ts'
import type {Batch} from '../src/street.ts'

function stamps(record:MapDetail,lod=0,ground=(x:number,z:number)=>.02*x-.01*z){
  const blocks:Parameters<Batch['block']>[]=[],rods:Parameters<Batch['rod']>[]=[]
  const surfaces:Parameters<Batch['stamp']>[]=[],batch={
    block(...args:Parameters<Batch['block']>){blocks.push(args)},
    rod(...args:Parameters<Batch['rod']>){rods.push(args)},
    stamp(...args:Parameters<Batch['stamp']>){surfaces.push(args)},
    shadow(){},
  }
  drawProp(batch as Batch,record,ground,lod)
  for(const stamp of [...blocks,...rods,...surfaces]){
    for(const value of stamp)if(typeof value==='number')assert.ok(Number.isFinite(value))
  }
  return {blocks,rods,surfaces}
}

test('open gate leaves retain a clear width around the mapped middle',()=>{
  const gate:MapDetail={id:'gate',kind:'gate',p:[[14,10]]}
  const {blocks,rods}=stamps(gate)
  assert.deepEqual(blocks.filter(b=>b[4]===1.52).map(b=>b[0]),[11.95,16.05])
  assert.ok(rods.length>12)
  for(const [x,,,x2] of rods){
    assert.ok(Math.abs(x-14)>1.8)
    assert.ok(Math.abs(x2-14)>1.8)
  }
  assert.deepEqual(propBlocks(gate),[])
})

test('signal lenses face both directions along the road heading',()=>{
  const signal:MapDetail={id:'signal',kind:'signal',p:[[14,10]],angle:Math.PI/3}
  const colors=[0x883e36,0x766032,0x385e4a]
  const lenses=stamps(signal).blocks.filter(b=>colors.includes(b[6]))
  assert.equal(lenses.length,6)
  for(const color of colors){
    const [[x,,z],[x2,,z2]]=lenses.filter(b=>b[6]===color)
    assert.ok(Math.abs(Math.atan2(z2-z,x2-x)-signal.angle!)<1e-6)
  }
  assert.deepEqual(propBlocks(signal),[[14,10,.18]])
})

test('tennis markings follow the terrain inside the mapped pitch and near detail adds net mesh',()=>{
  const pitch:MapDetail={id:'tennis',kind:'pitch',sport:'tennis',p:[[0,0],[30,0],[30,16],[0,16]]}
  const ground=(x:number,z:number)=>x*.017-z*.031
  const near=stamps(pitch,0,ground),far=stamps(pitch,2,ground)
  const marks=near.surfaces.filter(stamp=>stamp[9]===0xafada0)
  assert.ok(marks.length>20)
  assert.equal(far.blocks.length,0)
  assert.ok(near.rods.length>far.rods.length)
  for(const [,,x,y,z,,,,rotation] of marks){
    assert.ok(x>0&&x<30&&z>0&&z<16)
    assert.ok(Math.abs(y-ground(x,z)-.026)<1e-6)
    assert.ok(Math.abs(rotation.x)+Math.abs(rotation.z)>1e-4)
  }
  assert.deepEqual(propBlocks(pitch),[])
})

test('container styles keep deterministic color and use a localized collision radius',()=>{
  const bin:MapDetail={id:'1234',kind:'waste_disposal',p:[[11,49]],angle:-.73}
  assert.deepEqual(stamps(bin),stamps(bin))
  assert.ok(stamps(bin).blocks.length>stamps(bin,2).blocks.length)
  assert.deepEqual(propBlocks(bin),[[11,49,.61]])
})

test('mapped table tennis pitches get a centered freestanding table',()=>{
  const pitch:MapDetail={id:'ping',kind:'pitch',sport:'table_tennis',p:[[1,1],[13,1],[13,9],[1,9]]}
  const tables=stamps(pitch).blocks.filter(b=>b[3]===2.74&&b[5]===1.525)
  assert.equal(tables.length,1)
  const [x,,z]=tables[0]
  assert.ok(x>2&&x<12&&z>2&&z<8)
})

test('both basketball hoops face inward of their backboards',()=>{
  const pitch:MapDetail={id:'court',kind:'pitch',sport:'basketball',p:[[-16,-10],[16,-10],[16,10],[-16,10]]}
  const {blocks,rods}=stamps(pitch)
  const boards=blocks.filter(b=>b[4]===.68)
  const hoop=rods.filter(r=>r[7]===0x98543a)
  assert.equal(boards.length,2)
  assert.equal(hoop.length,24)
  for(const [x] of boards){
    assert.equal(hoop.filter(([edge])=>Math.sign(edge)===Math.sign(x)&&Math.abs(edge)<Math.abs(x)).length,12)
  }
})

test('court interiors carry sport-specific paint on the slope at both visible levels',()=>{
  const ground=(x:number,z:number)=>x*.021-z*.034
  for(const sport of ['basketball','soccer','volleyball']){
    const pitch:MapDetail={id:sport,kind:'pitch',sport,p:[[-16,-10],[16,-10],[16,10],[-16,10]]}
    for(const lod of [0,1]){
      const paint=stamps(pitch,lod,ground).surfaces.filter(s=>s[9]===0xafada0)
      const half=Math.max(...paint.map(s=>s[2])),side=Math.max(...paint.map(s=>s[4]))
      const interior=paint.filter(([,,x,,z])=>Math.abs(x)>.01&&Math.abs(x)<half-.01&&Math.abs(z)<side-.01)
      for(const [,,x,y,z] of interior)assert.ok(Math.abs(y-ground(x,z)-.026)<1e-6)
      for(const sign of [-1,1]){
        const end=interior.filter(([,,x])=>sign*x>0)
        if(sport==='volleyball'){
          assert.ok(end.length>2&&end.every(([,,x])=>Math.abs(sign*x-half/3)<.001))
        }else{
          assert.ok(end.some(([,,x,,z])=>Math.abs(x)<half*.25&&Math.abs(z)>.2),sport+' centre circle')
          assert.ok(end.some(([,,x,,z])=>Math.abs(x)>half*.6&&Math.abs(z)>.6),sport+' end markings')
        }
      }
    }
    assert.equal(stamps(pitch,2,ground).surfaces.filter(s=>s[9]===0xafada0).length,0)
  }
})

test('pitch stripes use partially covered pixels at a distance without writing a wide depth mask',()=>{
  const pitch:MapDetail={id:'long',kind:'pitch',sport:'soccer',p:[[0,0],[100,0],[100,70],[0,70]]}
  const marks=stamps(pitch,1).surfaces
  assert.ok(marks.length>0)
  for(const [,,x,,,length,,width] of marks){
    assert.ok(Number.isFinite(x)&&length<1.27&&width<=.12)
  }
  const material=marks[0][1]
  assert.ok(material.transparent)
  assert.equal(material.depthWrite,false)
})
