import assert from 'node:assert/strict'
import test from 'node:test'
import type {Face} from '../src/masonry.ts'
import {workshopWall} from '../src/workshopWall.ts'

test('long workshop walls retain high glazing through LOD changes and keep delivery doors on grade',()=>{
  for(const lod of [0,1,2] as const){
    const panes:number[][]=[],boxes:number[][]=[]
    const face={panel(){},x:0,z:0,u:1,v:0,length:96,pane:(...a:number[])=>panes.push(a),box:(...a:number[])=>boxes.push(a)} as unknown as Face
    workshopWall(face,4,1,()=>0,lod,()=>false)
    assert.ok(panes.length>5)
    assert.ok(panes.every(([x,y,w,h])=>x>=w/2&&x+w/2<=96&&y>1.3&&y+h<4))
    if(lod<2)assert.ok(boxes.some(([,y,w,h])=>y<.1&&h>2&&w>2.5))
  }
})

test('no delivery door on a blocked apron, and no glazing in a low shed',()=>{
  for(const top of [2,4]){
    const panes:number[][]=[],boxes:number[][]=[]
    const f={x:0,z:0,u:1,v:0,length:27,pane:(...a:number[])=>panes.push(a),box:(...a:number[])=>boxes.push(a)} as unknown as Face
    workshopWall(f,top,1,()=>0,0,()=>true)
    assert.ok(!boxes.some(([,y,w,h])=>y<.1&&h>2&&w>2.5))
    assert.equal(panes.length===0,top===2)
  }
})

test('workshop glazing keeps four lights per opening without adding frame boxes',()=>{
  const rows:number[][][]=[]
  for(const lod of [0,1,2] as const){
    const panes:number[][]=[],boxes:number[][]=[]
    const face={x:0,z:0,u:1,v:0,length:30,pane:(...a:number[])=>panes.push(a),box:(...a:number[])=>boxes.push(a)} as unknown as Face
    workshopWall(face,4,1,()=>0,lod,()=>true)
    rows.push(panes)
    assert.equal(panes.length,5)
    assert.ok(panes.every(p=>p[5]===2&&p[7]),'plain sash without curtains or blinds')
    assert.equal(boxes.length,lod===2?0:4+panes.length*(lod===0?5:4))
    if(lod===2)continue
    for(const [x,y,w,h] of panes){
      const bars=boxes.filter(([cx,cy,,height])=>cy===y&&height===h&&Math.abs(cx-x)<w/2)
      assert.deepEqual(bars.map(([cx])=>cx),[x-w/4,x,x+w/4])
    }
  }
  assert.deepEqual(rows[0],rows[1])
  assert.deepEqual(rows[0],rows[2])
})
