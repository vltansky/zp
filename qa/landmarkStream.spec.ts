import assert from 'node:assert/strict'
import {test} from 'node:test'
import {LandmarkStream,landmarkBounds,type LandmarkWork} from '../src/landmarkStream.ts'

test('the opening loads the nearby landmark footprint before farther districts',()=>{
  const drawn:string[]=[]
  const jobs:LandmarkWork[]=[
    {bounds:landmarkBounds([[5300,3420]],12),build:()=>{drawn.push('station')}},
    {bounds:landmarkBounds([[360,30],[475,-110]],6),build:()=>{drawn.push('boulevard')}},
    {bounds:landmarkBounds([[-108,-389],[-197,-342]],75),build:()=>{drawn.push('stadium')}}
  ]
  const stream=new LandmarkStream(jobs)
  for(const _ of stream.prepare(80,-472,800)){}
  assert.deepEqual(drawn,['stadium','boulevard'])
  assert.equal(stream.revision,2)
  for(const _ of stream.prepare(5290,3400,120)){}
  assert.deepEqual(drawn,['stadium','boulevard','station'])
})

test('a map waits for complete landmarks with more distant prefetch left in progress',()=>{
  const drawn:string[]=[]
  const stream=new LandmarkStream([
    {bounds:landmarkBounds([[10,0]],2),*build(){yield;drawn.push('map')}},
    {bounds:landmarkBounds([[150,0]],2),*build(){yield;drawn.push('prefetch')}}
  ])
  assert.equal(stream.load(0,0,40,0,200),false)
  assert.equal(stream.revision,0)
  assert.deepEqual(drawn,[])
  assert.equal(stream.load(0,0,40,0,200),true)
  assert.deepEqual(drawn,['map'])
  assert.equal(stream.load(150,0,40,0,200),false)
  assert.equal(stream.load(150,0,40,0,200),true)
  assert.deepEqual(drawn,['map','prefetch'])
  assert.equal(stream.revision,2)
})

test('jumping elsewhere can pause an unfinished site and resume it without rebuilding',()=>{
  const events:string[]=[]
  const stream=new LandmarkStream([
    {bounds:landmarkBounds([[0,0]],2),*build(){events.push('start');yield;events.push('finish')}},
    {bounds:landmarkBounds([[2400,0]],2),build(){events.push('jump')}}
  ])
  assert.equal(stream.load(0,0,100,0),false)
  assert.equal(stream.load(2400,0,100,0),true)
  assert.equal(stream.load(0,0,100,0),true)
  assert.equal(stream.load(0,0,100,0),true)
  assert.deepEqual(events,['start','jump','finish'])
})
