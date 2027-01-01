import test from 'node:test'
import assert from 'node:assert/strict'
import {body,outcome,reusable} from './monitorIssue.mjs'

const good={login:'success',photo:'success'}

test('a Cloudflare challenge is not a broken game until the monitor stays blind',()=>{
  assert.equal(outcome(good,[false]).state,'ok')
  assert.equal(outcome(good,[true,false,true]).state,'blocked')
  assert.equal(outcome(good,[true,true]).state,'blocked')
  assert.equal(outcome(good,[true,true,true]).state,'broken')
})

test('a failed, timed out or skipped job is broken even when the other one was blocked',()=>{
  for(const login of ['failure','cancelled','skipped'])assert.equal(outcome({...good,login},[true,false,false]).state,'broken')
  assert.deepEqual(outcome({login:'failure',photo:'failure'},[false]).broken?.length,2)
})

test('repeated failures extend one issue',()=>{
  const first=body(undefined,{broken:['вхід'],at:'2027-01-01 10:17 UTC',url:'https://example.com/1'})
  const second=body(first,{broken:['гра'],at:'2027-01-01 11:17 UTC',url:'https://example.com/2'})
  assert.equal(second.match(/^- /gm)?.length,2)
  assert.ok(second.indexOf('/2')<second.indexOf('/1'),'the latest run comes first')
  let long=first
  for(let i=0;i<40;i++)long=body(long,{broken:['гра'],at:'x',url:'u'})
  assert.equal(long.match(/^- /gm)?.length,20)
  const now=Date.parse('2027-01-02T10:00:00Z')
  assert.equal(reusable([{number:1,state:'CLOSED',closedAt:'2027-01-02T09:00:00Z'}],now)?.number,1)
  assert.equal(reusable([{number:1,state:'CLOSED',closedAt:'2026-12-30T09:00:00Z'}],now),undefined)
})
