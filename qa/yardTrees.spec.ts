import {besideAvenue,nearAvenueTree} from '../src/avenueTrees.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest,key} from '../src/geography.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import type {City,Point} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()) as City)
const seen=(x:number,z:number)=>{
  const c=world.near(x,z)
  return [...decodeCrowns(c.i,c.j,c.crowns??'')].filter(([a,b])=>x===a&&z===b)
}

test('a supported crown behind the approach at Hvardiiskyi 30 survives the road-edge peak mask',()=>{
  assert.equal(seen(-960.25,525.25).length,1)
})

test('courtyard estimates are packed once, clear of approaches, roads, walls and the authored court',()=>{
  const trees:[number,number,number,number,number,number,number][]=JSON.parse(readFileSync('data/yardTrees.json','utf8'))
  const used:Point[]=[]
  for(const [x,z,h,older,green,score] of trees){
    assert.ok(h>=6&&older>=6&&green>=5&&score>=5.6)
    assert.equal(seen(x,z).length,1)
    assert.ok(Math.hypot(x,z+144)>=135)
    assert.ok(!world.wet(x,z)&&!world.wall(x,z,2.6))
    for(const e of world.near(x,z).edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>=e.r.w*.5+1.17)
    for(const d of world.near(x,z).walks)if(d.to)assert.ok(distance([x,z],nearest(x,z,d.p,d.to))>=1.86)
    assert.ok(used.every(p=>distance([x,z],p)>=10))
    used.push([x,z])
  }
  assert.ok(used.length>50)
})

test('Sobornyi fill preserves measured sizes and lane clearance across page seams',()=>{
  const fill:[number,number,number,number][]=JSON.parse(readFileSync('data/canopyFill.json','utf8'))
  const bands=new Set<number>()
  for(const [x,z,h,d] of fill){
    assert.ok(h>=5&&h<=31&&d>=3&&d<=10)
    // The kerb strip of the avenue belongs to data/avenueTrees.json.
    if(besideAvenue(world.near(x,z).edges,x,z))continue
    assert.deepEqual(seen(x,z),[[x,z,h,d]])
    const c=world.near(x,z)
    // Surveyed crowns hang over the low fence of the sports ground (#189) and the
    // yard wall by Героїв Крут 173 (#192), the bars around Slavutych Arena and the high net of the Myru court. Only the trunk has to stand clear there.
    const reach=Math.max(2.6,h*.23)
    const near=[-reach,0,reach].flatMap(a=>[-reach,0,reach].flatMap(b=>world.near(x+a,z+b).details))
    const under=near.some(f=>/^(april\/grounds|krut\/173-wall|arena\/fence|myru\/court-net)/.test(f.id??'')&&f.p.some((p,i,line)=>i>0&&distance([x,z],nearest(x,z,line[i-1],p))<reach+.3))
    assert.ok(!world.wet(x,z)&&!world.wall(x,z,under?.6:reach))
    for(const e of c.edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>=e.r.w*.5+1.17)
    for(const a of c.walks)if(a.to)assert.ok(distance([x,z],nearest(x,z,a.p,a.to))>=1.86)
    for(let i=c.i-1;i<=c.i+1;i++)for(let j=c.j-1;j<=c.j+1;j++){
      const page=world.cells.get(key(i,j))
      if(!page?.crowns)continue
      for(const [u,v] of decodeCrowns(i,j,page.crowns)){
        if((x!==u||z!==v)&&!nearAvenueTree(u,v,.01))assert.ok((x-u)**2+(z-v)**2>=6.5**2)
      }
    }
    bands.add(Math.floor((x+800)/500))
  }
  for(let i=0;i<6;i++)assert.ok(bands.has(i))
})
