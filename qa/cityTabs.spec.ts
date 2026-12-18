import test from 'node:test'
import assert from 'node:assert/strict'
import {tabRoute} from '../src/cityTabs.ts'

test('only ordinary game tabs without a configured relay can participate',()=>{
  for(const path of ['/zp','/zp/','/zp/index.html']){
    const url=new URL(path,'https://site.test')
    assert.ok(tabRoute(url,''))
    for(const host of ['wss://relay.test/','invalid'])assert.equal(tabRoute(url,host),false)
    for(const suffix of ['?qa','?reference','?benchmark=qa','?multiplayer=local','#arch-afina'])
      assert.equal(tabRoute(new URL(path+suffix,url),''),false)
  }
  for(const url of ['file:///zp/index.html','https://site.test/','https://site.test/zp/changelog/'])
    assert.equal(tabRoute(new URL(url),''),false)
})
