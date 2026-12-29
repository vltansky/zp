import assert from 'node:assert/strict'
import test from 'node:test'
import {plantingPixels,rememberPlanting,uploadSize} from '../src/plantingPixels.ts'

// Records the readbacks and resizes a page would ask of its canvas.
class Canvas{
  reads=0
  drawn:unknown[]=[]
  width:number
  height:number
  constructor(width:number,height=width){this.width=width;this.height=height}
  getContext(){
    return {
      drawImage:(...args:unknown[])=>{this.drawn.push(args)},
      getImageData:(_x:number,_y:number,width:number,height:number)=>{
        this.reads++
        const data=new Uint8ClampedArray(4*width*height)
        for(let i=0;i<data.length;i+=4)data.set([201,0,0,255],i)
        return {data}
      }
    }
  }
}
Object.assign(globalThis,{OffscreenCanvas:Canvas})
const painted=()=>new Canvas(8) as unknown as OffscreenCanvas&Canvas

// Reading a painted page back on the main thread stalls the drive for tens of
// milliseconds, so the worker owes every near page its coverage.
for(const [name,limit] of [['desktop',Infinity],['phone',4]] as const)test('near '+name+' ground leaves the worker with its coverage',()=>{
  const canvas=painted(),{image,planting,cover}=uploadSize(canvas,0,limit)
  assert.deepEqual([...cover!],Array(4).fill(192))
  assert.equal(canvas.reads,1)
  assert.deepEqual([...planting!],Array(16).fill(201))
  assert.equal(image.width,Math.min(8,limit))
  const page=new Canvas(8) as unknown as HTMLCanvasElement&Canvas
  rememberPlanting(page,planting!)
  assert.equal(plantingPixels(page),planting)
  assert.equal(page.reads,0,'the page itself is never read back')
})

test('distant ground grows no grass and keeps its painted size',()=>{
  const canvas=painted(),{image,planting}=uploadSize(canvas,1,4)
  assert.equal(planting,undefined)
  assert.equal(image,canvas)
  assert.equal(canvas.reads,0)
})
