import {deepEqual,equal,ok} from 'node:assert/strict'
import {test} from 'node:test'
import {mergeProgress,type AccountProgress} from '../src/accountProgress.ts'
import {shape} from '../src/controlIcons.ts'
import english from '../src/en.ts'
import {badges} from '../src/playerBadges.ts'

const earned=(data:AccountProgress)=>badges(data).filter(b=>b.earned).map(b=>b.id)
const album=(...ids:string[])=>({'zp-album':JSON.stringify(ids)})
const visits=(...ids:string[])=>({'zp-finds':JSON.stringify(Object.fromEntries(ids.map(id=>[id,{at:100}])))})
const campaign=(best:Record<string,{stars:number}>)=>JSON.stringify({v:1,best})

test('badge IDs, icons, titles and unlock hints work before the first trip',()=>{
  const all=badges({})
  equal(new Set(all.map(b=>b.id)).size,all.length)
  equal(new Set(all.map(b=>b.title)).size,all.length)
  deepEqual(earned({}),[])
  for(const b of all){
    ok(shape(b.icon),b.icon)
    ok(english[b.title],b.title)
    ok(english[b.hint],b.hint)
  }
})

test('existing visits and photo finds unlock sets together, without counting visits as shots',()=>{
  const first=visits('clock','round-house','steelworker')
  const second=album('clock','tower','yard','tower')
  const record=mergeProgress(first,second)
  deepEqual(earned(first),['scout'])
  deepEqual(earned(record),['scout','sotsmisto','photographer','domino'])
  deepEqual(earned(mergeProgress(record,second)),earned(record))
  ok(earned(mergeProgress(record,visits('lovers-stairs'))).includes('romantic'))
  ok(!earned(mergeProgress(record,visits('dam','circus','cascade'))).includes('chronicler'))
})

test('personal bests award titles retroactively without storing another score',()=>{
  deepEqual(earned({'zp-games':campaign({a:{stars:0}}),'zp-taxi-best':'NaN','zp-turbo-taxi-best':'Infinity','zp-album':'bad'}),[])
  deepEqual(earned({'zp-racing':campaign({'race-2':{stars:3}})}),['racer'])
  deepEqual(earned({'zp-games':campaign({a:{stars:3},b:{stars:2},c:{stars:1}}),
    'zp-racing':campaign({'race-2':{stars:3},'race-3':{stars:3}}),
    'zp-taxi-best':'1','zp-turbo-taxi-best':'10'}),
    ['helper','ace','all-rounder','racer','rain','taxi','turbo'])
})

test('a twentieth distinct discovery unlocks the guide title even across two devices',()=>{
  const photos=album('clock','round-house','tower','steelworker','dam','cascade','ladle','circus','plane','yard')
  const stories=visits('clock','station','sich','oak','dovzhenko','library','bus-station','lovers-stairs','arch-bridge','preobrazhensky-bridge')
  const record=mergeProgress(photos,stories)
  ok(earned(record).includes('chronicler'))
  ok(earned(record).includes('bridges'))
  ok(!earned(record).includes('guide'))
  ok(earned(mergeProgress(record,visits('station-two'))).includes('guide'))
})

test('time titles count merged device saves once, including exact thresholds',()=>{
  const saved=(id:string,s:number)=>({'zp-stats':JSON.stringify([[id,s,0,[],1]])})
  const targets=[300,900,1800,3600,7200,18000,36000]
  const names=['guest','mint','purple','plate','gold','frame','pearl'].map(id=>'time-'+id)
  for(const [i,target] of targets.entries()){
    const before=saved('phone',target-1)
    deepEqual(earned(before),names.slice(0,i))
    const merged=mergeProgress(before,saved('desktop',1))
    deepEqual(earned(mergeProgress(merged,before)),names.slice(0,i+1))
  }
})
