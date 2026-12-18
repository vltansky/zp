import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import type {Building,City} from '../src/types.ts'
import {Queue} from './campaign.ts'
import {survey} from './reconstruction.ts'
import {attachPhotos,locatePhoto,tileSlice,type Patch} from './fieldPack.ts'
import photos from './periodPhotos.json' with {type:'json'}

const block:Building={id:7,type:'apartments',p:[[-5,-1],[6,-1],[6,-13],[-5,-13]]}
const other:Building={...block,p:[[600,3],[600,9],[610,9],[610,3]]}
const [row]=survey([block])
const photo={...photos[0],key:row.key}

test('a catalog entry requires the current shell, a real capture date, source, author, rights, view and safe paired checksum',()=>{
  for(const changes of [{key:'missing'},{captured:'2016-02-30'},{captured:'2015-00'},{captured:'2017'},
    {captured:'published 2015'},{captured:'2014-12'},{captured:'2015-01-01T00:00'}, {dateBasis:''},
    {credit:''},{rights:''},{source:'http://example.org'}, {view:''},{file:'../secret.jpg'},{sha256:'unknown'}]){
    assert.throws(()=>attachPhotos(survey([block]),[{...photo,...changes}]))
  }
  assert.throws(()=>attachPhotos(survey([block]),[photo,photo]),/Duplicate/)
  attachPhotos(survey([block]),[{...photo,captured:'2016-02-29'}])
})

test('a failed pack releases the budget and dated claims own one shell even for a split relation',()=>{
  const rows=survey([block,other])
  attachPhotos(rows,[photo])
  const q=new Queue(new DatabaseSync(':memory:'))
  q.sync(rows)
  assert.throws(()=>q.claim('a',1,10,1000,100,undefined,{dated:true,prepare:()=>{throw Error('write failed')}}),/write failed/)
  assert.equal(q.status(1001).budget,null)
  const a=q.claim('a',1,20,1002,100,'0,-1',{dated:true})!
  assert.equal(a.key,row.key)
  assert.equal(a.photos.length,1)
  assert.equal(a.action,'match')
  assert.equal(q.claim('b',1,20,1003,100,undefined,{dated:true}),undefined)
  assert.equal(q.claim('b',1,20,1003)!.photos.length,0)
  q.db.close()
})

test('a slice includes crossing roads and seam walls, preserving the ordered source geometry',()=>{
  const road={id:13,type:'residential',p:[[-200,-60],[300,-60]],w:5}
  const city={roads:[road],buildings:[block,other],areas:[],items:[]} as unknown as City
  const slice=tileSlice(city,row)
  assert.deepEqual(slice.bounds,[0,-128,128,0])
  assert.deepEqual(slice.roads,[road])
  assert.deepEqual(slice.buildings,[block])
})

test('the merge freezes the reviewed geometry and refuses another revision, out-of-range or overlapping openings',()=>{
  const rows=survey([block])
  attachPhotos(rows,[photo])
  const q=new Queue(new DatabaseSync(':memory:'))
  q.sync(rows)
  const {ticket,key,revision}=q.claim('artist',1,20)!
  const patch:Patch={key,revision,photo:photo.id,observed:'two windows',uncertainty:'estimated width',
    openings:[[0,.1,.4,.4,.8],[0,.5,.4,.7,.8]]}
  for(const changes of [{key:'other'},{outline:[]},{revision:'stale'},{photo:'other'},{observed:''},{uncertainty:''},{openings:[]},
    {openings:[[4,0,0,1,1]]},{openings:[[0,0,0,1.01,1]]},{openings:[[0,0,0,NaN,1]]},{openings:[[0,.2,.5,.2,.7]]},
    {openings:[[0,0,0,.6,1],[0,.5,0,.7,1]]}]){
    assert.throws(()=>q.submitPatch(ticket,1,'pair',{...patch,...changes} as Patch))
  }
  assert.equal(q.status().spent,0)
  q.submitPatch(ticket,1,'pair',patch)
  patch.openings[0][1]=.15
  assert.equal(JSON.parse(String(q.pending()[0].patch)).openings[0][1],.1)
  assert.deepEqual(q.patches(rows),{})
  assert.throws(()=>q.review(ticket,'artist',true,'self'))
  q.review(ticket,'critic',true,'checked')
  assert.equal(q.patches(rows)[key].openings[0][1],.1)
  const newer=survey([{...block,p:block.p.toReversed()}])
  attachPhotos(newer,[photo])
  assert.equal(newer[0].key,key)
  assert.throws(()=>q.patches(newer),/Stale/)
  q.sync(newer)
  assert.deepEqual(q.patches(newer),{})
  assert.equal(q.status().current.queued,1)
  q.db.close()
})

test('all period references resolve against the complete corrected city, hashes are checked only for locally held files',()=>{
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const rows=survey(new World(city).city.buildings,city.buildings)
  attachPhotos(rows,photos)
  assert.equal(rows.reduce((sum,r)=>sum+r.photos.length,0),photos.length)
  for(const p of photos){
    assert.equal(p.rights,'reference only')
    locatePhoto(p,'.')
  }
})

test('only verified local files can supply a photo URL, including when the cache is missing',()=>{
  const forged={...photo,file:undefined,sha256:undefined,local:'file:///unverified.jpg'}
  assert.throws(()=>attachPhotos(survey([block]),[forged]),/local/)
  assert.throws(()=>locatePhoto({...photo,file:'missing-verification-fixture.jpg',local:forged.local},'.'),/local/)
})

test('a changed map cannot be paired with an old inventory or reserve a pack before sync',()=>{
  const db=new DatabaseSync(':memory:')
  const q=new Queue(db),worker=new Queue(db)
  const rows=survey([block])
  attachPhotos(rows,[photo])
  let packed=0
  const prepare=()=>{packed++}
  const claim=(cityHash:string,dated=false)=>worker.claim('a',1,10,1000,100,undefined,{cityHash,dated,prepare})
  q.sync(rows,'original')
  assert.throws(()=>claim('different'),/sync/)
  assert.throws(()=>claim('different',true),/sync/)
  assert.equal(q.status(1000).budget,null)
  assert.equal(packed,0)
  assert.throws(()=>q.sync([rows[0],rows[0]],'different'),/Duplicate/)
  assert.throws(()=>claim('different'),/sync/)
  q.sync(rows,'different')
  assert.equal(claim('different',true)?.key,row.key)
  assert.equal(packed,1)
  db.close()
})
