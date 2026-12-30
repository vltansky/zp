import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'

const read=(file:string)=>readFileSync(new URL(`../src/${file}`,import.meta.url),'utf8')
const shader=read('lawnShader.ts'),sow=read('lawns.ts'),surface=read('surface.ts')

// Every noise the pattern reads, as frequency, offset and weight.
function octaves(source:string,name:string){
  const line=source.split('\n').find(l=>new RegExp(`(float|const) ${name}=`).test(l))
  assert.ok(line,`${name} is gone`)
  return [...line.matchAll(/groundNoise\((?:st|x)\*([\d.]+)(?:\+([\d.]+))?(?:,z\*[\d.]+(?:\+[\d.]+)?)?\)(?:-\.5\))?(?:\*([\d.]+))?/g)]
    .map(m=>[+m[1],+(m[2]??0),+(m[3]??1)])
}

test('blades grow on the clumps and gaps that the ground shader paints',()=>{
  const patchy=octaves(shader,'patchy')
  assert.equal(patchy.length,1)
  const weight=Number(shader.match(/patchy\*([\d.]+);/)?.[1])
  assert.deepEqual(octaves(sow,'clump'),[...octaves(shader,'clump'),[patchy[0][0],patchy[0][1],weight]])
  assert.equal(octaves(shader,'bare').length,2)
  assert.deepEqual(octaves(sow,'bare'),octaves(shader,'bare'))
})

test('the tended institute lawn is one circle in both places',()=>{
  const drawn=surface.match(/float lawn=1\.-smoothstep\(([\d.]+),([\d.]+),length\(st-vec2\((-?[\d.]+),(-?[\d.]+)\)\)\)/)
  const planted=sow.match(/Math\.hypot\(x\+(\d+),z\+(\d+)\)-(\d+)\)\/(\d+)/)
  assert.ok(drawn&&planted)
  const [inner,outer,x,z]=drawn.slice(1).map(Number)
  assert.deepEqual(planted.slice(1).map(Number),[-x,-z,inner,outer-inner])
})
