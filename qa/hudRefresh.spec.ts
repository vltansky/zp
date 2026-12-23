import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {World} from '../src/geography.ts'
import {hudText} from '../src/hudText.ts'
import {MiniLayer,layerMargin,type LayerBounds,type MiniView} from '../src/miniLayer.ts'

test('interface text reaches the page only when it changes',()=>{
  let writes=0
  const node={
    set textContent(_:string){writes++},
    set innerHTML(_:string){writes++}
  }
  const shown=hudText((_:'name'|'addr')=>node)
  assert.equal(shown.text('name',''),true,'the first empty text replaces the page markup')
  for(let i=0;i<9;i++)shown.text('name','Соборний проспект')
  assert.equal(writes,2)
  shown.text('addr','Соборний проспект')
  shown.html('name','Правди, 6')
  shown.text('name','Соборний проспект')
  assert.equal(writes,5)
})

// Records where the kept picture lands, without a real canvas.
function stage(){
  const sizes:string[]=[],areas:LayerBounds[]=[],copies:[number,number][]=[]
  const size={width:0,height:0}
  const canvas={
    get width(){return size.width},set width(v:number){size.width=v;sizes.push('w')},
    get height(){return size.height},set height(v:number){size.height=v;sizes.push('h')},
    getContext:()=>({setTransform(){}})
  } as unknown as HTMLCanvasElement
  const target={drawImage:(_:unknown,x:number,y:number)=>{copies.push([x,y])}} as unknown as CanvasRenderingContext2D
  const layer=new MiniLayer(canvas,(_g,_v,area)=>{areas.push(area)})
  return {sizes,areas,copies,size,draw:(v:MiniView)=>layer.draw(target,v)}
}
const world={} as World
const view=(x:number,z:number,more:Partial<MiniView>={}):MiniView=>({world,x,z,width:140,height:140,k:140/228,ratio:2,...more})

test('a drive across the margin draws the streets once and never shows an empty edge',()=>{
  const s=stage(),scale=140/228*2
  for(let x=0;x<=layerMargin;x+=2)s.draw(view(x,-x))
  assert.equal(s.areas.length,1)
  assert.equal(s.sizes.length,2,'the canvas memory is kept')
  for(const [x,y] of s.copies){
    assert.ok(Number.isInteger(x)&&Number.isInteger(y),'thin streets stay sharp')
    assert.ok(x<=0&&y<=0&&x+s.size.width>=280&&y+s.size.height>=280)
  }
  // The copied picture keeps the player in the middle to within a pixel.
  const [first,last]=[s.copies[0],s.copies.at(-1)!]
  assert.ok(Math.abs(first[0]-last[0]-layerMargin*scale)<=1)
  s.draw(view(layerMargin+1,0))
  assert.equal(s.areas.length,2)
  assert.equal(s.sizes.length,2)
  assert.equal(s.areas[1].x,layerMargin+1)
})

test('a new size, screen density or world draws the streets again',()=>{
  const s=stage()
  s.draw(view(0,0));s.draw(view(0,0))
  s.draw(view(0,0,{width:106,height:106,k:106/228}))
  s.draw(view(0,0,{width:106,height:106,k:106/228,ratio:1}))
  s.draw(view(0,0,{width:106,height:106,k:106/228,ratio:1,world:{} as World}))
  assert.equal(s.areas.length,4)
})
