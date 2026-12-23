import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Area,City,Point} from '../src/types.ts'
import {shoreline} from '../src/shoreline.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const waters=city.areas.filter(a=>a.type==='water')
// A fixed sequence, so a failing point can be found again.
let seed=11
const random=()=>(seed=(seed*16807)%2147483647)/2147483647

// The plain ray test over every edge, with the same endpoint order.
function inside(p:Point[],x:number,z:number){
  let yes=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [ax,az]=p[i],[bx,bz]=p[j]
    if((az>z)!=(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
  }
  return yes
}
const plain=(a:Area,x:number,z:number)=>inside(a.p,x,z)&&!a.holes?.some(h=>inside(h,x,z))

test('stored water squares answer exactly like the ray test over every edge',()=>{
  assert.ok(waters.length>3)
  let wet=0,dry=0
  for(const a of waters){
    const hit=shoreline(a)
    const check=(x:number,z:number)=>{
      const slow=plain(a,x,z)
      if(slow)wet++
      else dry++
      // The second question is the stored one.
      assert.equal(hit(x,z),slow,`first ${x} ${z}`)
      assert.equal(hit(x,z),slow,`again ${x} ${z}`)
    }
    const xs=a.p.map(p=>p[0]),zs=a.p.map(p=>p[1])
    const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...zs),b=Math.max(...zs)
    for(let n=0;n<400;n++)check(l-20+random()*(r-l+40),t-20+random()*(b-t+40))
    const rings=[a.p,...a.holes??[]]
    const step=Math.max(1,Math.floor(rings.reduce((n,p)=>n+p.length,0)/400))
    let n=0
    for(const p of rings)for(let i=0,j=p.length-1;i<p.length;j=i++){
      if(n++%step)continue
      const [ax,az]=p[i],[bx,bz]=p[j],m=random()
      // On a corner, along an edge, on both sides of it and on the square borders.
      check(ax,az)
      const x=ax+(bx-ax)*m,z=az+(bz-az)*m
      for(const d of [0,1e-9,.001,.02,.4,3,17])for(const s of [-1,1]){check(x+s*d,z);check(x,z+s*d)}
      check(Math.round(x/16)*16,z);check(x,Math.round(z/16)*16)
    }
  }
  assert.ok(wet>1000&&dry>1000,`${wet} wet and ${dry} dry points`)
})
