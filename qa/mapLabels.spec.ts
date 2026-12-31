import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MapLabels} from '../src/mapLabels.ts'

function fake(){
  const made:{fonts:number;texts:string[]}[]=[]
  const create=()=>{
    const log={fonts:0,texts:[] as string[]};made.push(log)
    const g={set font(_:string){log.fonts++},measureText:(t:string)=>({width:t.length*6}),scale(){},
      strokeText(t:string){log.texts.push('stroke '+t)},fillText(t:string){log.texts.push('fill '+t)}}
    return {width:0,height:0,getContext:()=>g} as unknown as HTMLCanvasElement
  }
  return {made,labels:new MapLabels(create)}
}
const style={font:'600 10px system-ui',size:10,fill:'#fff',stroke:'#000'}

test('a repeated minimap label is rasterised once and anchored like centred text',()=>{
  const {made,labels}=fake(),drawn:number[][]=[]
  const g={drawImage:(_:unknown,...at:number[])=>drawn.push(at)} as unknown as CanvasRenderingContext2D
  for(let i=0;i<50;i++)labels.draw(g,'Маяк',100,40,style,1.5)
  assert.equal(made.length,1)
  assert.deepEqual(made[0].texts,['stroke Маяк','fill Маяк'])
  const [x,y,w]=drawn[0]
  assert.equal(x+w/2,100)
  assert.ok(y<40-style.size)
})
test('styles and screen density do not share a sprite, and the cache stays bounded',()=>{
  const {made,labels}=fake()
  labels.get('А',style,1);labels.get('А',{...style,fill:'#f00'},1);labels.get('А',style,2)
  assert.equal(made.length,3)
  const first=labels.get('0',style,2)
  for(let i=1;i<400;i++)labels.get(String(i),style,2)
  assert.notEqual(labels.get('0',style,2),first)
})
test('measuring a name happens once and makes no sprite',()=>{
  const {made,labels}=fake();let measured=0
  const g={save(){},restore(){},measureText:(t:string)=>{measured++;return {width:t.length*6}}} as unknown as CanvasRenderingContext2D
  for(let i=0;i<9;i++)assert.equal(labels.width(g,'Маяк',style.font),24)
  assert.equal(measured,1);assert.equal(made.length,0)
})
test('the horizon survey canvas is released after its pixels are read',()=>{
  const src=readFileSync(new URL('../src/riverHorizon.ts',import.meta.url),'utf8')
  assert.ok(src.indexOf('canvas.width=canvas.height=0')>src.indexOf('getImageData'))
})
