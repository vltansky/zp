import {drawBazaar} from "../src/bazaar.ts"
import type {Batch} from "../src/street.ts"
import {decodeCrowns} from '../src/treeSurvey.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,inside,nearest,distance} from '../src/geography.ts'
import {frame} from '../src/mapDetail.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const rows=[...world.cells.values()].flatMap(c=>c.details.filter(d=>d.kind==='bazaar'))
const markets=world.city.campuses!.filter(c=>c.type==='marketplace')

test('market inventory distinguishes existing buildings, unverified sites and open stalls',()=>{
  const expected=new Map([['w162824582',72],['w179278321',38],['w235262446',0],
    ['w418518344',90],['w890726459',0],['w890726461',22]])
  assert.deepEqual(new Set(markets.map(c=>c.id)),new Set(expected.keys()))
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
  for(const [id,count] of expected)assert.equal(rows.filter(r=>r.id.split('/')[1]===id).length,count,id)
})

test('counters stay inside the site, off lanes and footways, with open ends and continuous aisles',()=>{
  for(const r of rows){
    const at=frame(r),site=markets.find(m=>m.id===r.id.split('/')[1])!
    for(let i=-7;i<=7;i++){
      assert.ok(!world.wall(...at(i,2.9),.45),r.id)
      if(Math.abs(i)===7)assert.ok(!world.wall(...at(i,0),.4),r.id)
      else for(const v of [-.75,0,.75]){
        const p=at(i,v),cell=world.near(...p)
        assert.ok(inside(...p,site.p)&&world.wall(...p,.1)&&cell.solids.includes(r),r.id)
        assert.ok(cell.edges.every(e=>distance(p,nearest(...p,e.a,e.b))>e.r.w/2+1),r.id)
        assert.ok(!cell.covers.some(o=>o.kind==='kiosk'&&distance(p,o.p[0])<5),r.id)
      }
    }
  }
  for(const v of JSON.parse(readFileSync(new URL('bazaarViews.json',import.meta.url),'utf8')))
    assert.ok(!world.wall(v.x,v.z,.4),v.id)
})

test('mapped trunks and estimated crown centres stay clear of every canopy',()=>{
  for(const r of rows){
    const [[x,z]]=r.p,a=r.angle!,c=Math.cos(a),s=Math.sin(a)
    const nearby=new Set([-10,0,10].flatMap(i=>[-10,0,10].map(j=>world.near(x+i,z+j))))
    function check(u:number,v:number){
      const dx=u-x,dz=v-z
      assert.ok(Math.abs(dx*c+dz*s)>6.35||Math.abs(dz*c-dx*s)>1.7,r.id+' tree '+u+','+v)
    }
    for(const cell of nearby){
      if(cell.crowns)for(const [u,v] of decodeCrowns(cell.i,cell.j,cell.crowns))check(u,v)
      for(const row of cell.treeRows??[])for(const [u,v] of row.stems)check(u,v)
      for(const item of cell.items)if(item.type==='tree')check(...item.p)
    }
  }
})

test('all three levels keep the counters and shelter with a bounded distant batch',()=>{
  for(const r of rows){
    const counts=[0,1,2].map(lod=>{
      let parts=0,roof=false,counter=false
      const batch={
        shadow(){},rod(){parts++},
        block(x:number,y:number,z:number,width:number,height:number){
          parts++
          const h=y-world.height(x,z)
          if(width>=3&&h>2)roof=true
          if(width>=2.9&&height>1&&h<.8)counter=true
        }
      } as unknown as Batch
      drawBazaar(batch,r,world.height,lod)
      assert.ok(roof&&counter,r.id)
      return parts
    })
    assert.ok(counts[0]>=counts[1]&&counts[1]>counts[2]&&counts[2]<=9,r.id)
  }
})
