import test from 'node:test'
import assert from 'node:assert/strict'
import {newInvite,invitation,signalBox} from '../src/citySignals.ts'

test('only explicit game links join, never gallery, QA or third-party pages',()=>{
  const code=newInvite()
  const url='https://www.vltansky.com/zp/'
  assert.equal(invitation(new URL(url+'#join='+code)),code)
  for(const page of [url+'#home',url+'#join=a',url+'?qa#join='+code,'https://other.example/zp/#join='+code])
    assert.equal(invitation(new URL(page)),undefined)
})
test('Wix stores opaque signals, rejects tampering, wrong roles, reused ciphertext and expiry',async()=>{
  const code=newInvite(),host=await signalBox(code,'offer'),guest=await signalBox(code,'answer')
  const peer=await signalBox(code,'offer'),other=await signalBox(newInvite(),'offer')
  const now=Date.now(),sdp='v=0 test secret'
  const box=await host.seal(sdp,now)
  assert.equal(peer.id,host.id)
  assert.notEqual(guest.id,host.id)
  assert.ok(!box.includes(sdp)&&!box.includes(code)&&!host.id.includes(code))
  assert.equal(await peer.open(box,now),sdp)
  await assert.rejects(guest.open(box,now))
  await assert.rejects(other.open(box,now))
  await assert.rejects(peer.open(box,now+301000))
  await assert.rejects(peer.open(box.slice(0,19)+'!'+box.slice(20),now))
})
