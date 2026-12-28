import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {compactFacade} from '../src/facadeStorage.ts'

test('street façades keep normal direction, dark paint and atlas coordinates in 20 bytes per vertex',()=>{
  const g=new T.BoxGeometry()
  const n=g.attributes.normal
  n.setXYZ(0,-.6,0,.8)
  g.setAttribute('color',new T.Float32BufferAttribute([.002,.41,1],3))
  g.setAttribute('uv1',new T.Float32BufferAttribute([.12,.99],2))
  const pos=g.attributes.position
  compactFacade(g)
  assert.equal(g.attributes.position,pos)
  const {normal,color,uv1}=g.attributes
  assert.equal(normal.array.byteLength/n.count+color.array.byteLength+uv1.array.byteLength,20)
  assert.ok(Math.abs(normal.getX(0)+.6)<.004&&Math.abs(normal.getZ(0)-.8)<.004)
  assert.ok(Math.abs(color.getX(0)-.002)<.00001&&color.getZ(0)===1)
  assert.ok(Math.abs(uv1.getY(0)-.99)<.00001)
  compactFacade(g)
  assert.equal(g.attributes.normal,normal)
})

test('out-of-range attributes keep their full dynamic range',()=>{
  const g=new T.BufferGeometry()
  const color=new T.Float32BufferAttribute([1.2,.5,.3],3)
  const uv=new T.Float32BufferAttribute([-.1,2],2)
  g.setAttribute('color',color)
  g.setAttribute('uv1',uv)
  compactFacade(g)
  assert.equal(g.attributes.color,color)
  assert.equal(g.attributes.uv1,uv)
})
