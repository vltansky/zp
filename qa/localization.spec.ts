import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {AddressIndex,type AddressData} from '../src/addressSearch.ts'
import {destination} from '../src/blockLayout.ts'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

// Player-facing UI modules that must stay in Ukrainian (excluding search aliases
// in addressAliases.ts/addressSearch.ts and period 2011–2016 3D shop signage).
const uiFiles=[
  'index.html','changelog.mjs',
  'src/addressPanel.ts','src/atlasMarkets.ts','src/atlasPois.ts','src/blockLayout.ts',
  'src/changeRequestPanel.ts','src/changeRequests.ts','src/chatTags.ts','src/cityChat.ts',
  'src/cityTabs.ts','src/control.ts','src/fullscreen.ts','src/lobbyRide.ts','src/main.ts',
  'src/map.ts','src/menu.ts','src/multiplayer.ts','src/together.ts','src/pauseMenu.ts','src/photo.ts','src/playerTerms.ts','src/termsGate.ts',
  'src/radio.ts','src/requestFlow.ts','src/soundSwitches.ts','src/transport.ts','src/transportChooser.ts',
  'src/voiceRecorder.ts','src/wixRequests.ts'
]
const ruChars=/[ыэёъЫЭЁЪ]/
const ruUiWords=/(?<![\p{L}\p{N}])(рус|улица|улицы|улице|площадь|отметки|взяты|городского|настройки|играть|выход|закрыть|отмена)(?![\p{L}\p{N}])/iu
const ruStreet=/[ыэёъЫЭЁЪ]|(?<![\p{L}\p{N}])(улица|площадь|переулок|проезд|набережная|Металлургов|волгоградская|Фєлікса)(?![\p{L}\p{N}])/iu

test('player-facing UI modules contain no Russian wording',()=>{
  const offenders:string[]=[]
  for(const file of uiFiles){
    const lines=readFileSync(file,'utf8').split('\n')
    for(const [i,line] of lines.entries()){
      // Strip single-line comments so developer notes in English/code stay unconstrained.
      const code=line.replace(/\/\/.*$/,'')
      if(ruChars.test(code)||ruUiWords.test(code))offenders.push(`${file}:${i+1}: ${code.trim()}`)
    }
  }
  assert.deepEqual(offenders,[])
})

test('every curated place and blockLayout override renders in Ukrainian',()=>{
  const city:City=surveyCity
  for(const raw of city.places){
    const p=destination(raw)
    for(const field of [p.name,p.current,p.note]){
      assert.equal(ruChars.test(field),false,`${p.id}: ${field}`)
      assert.equal(ruUiWords.test(field),false,`${p.id}: ${field}`)
    }
  }
})

test('settings model selector localizes car names with carLabel',()=>{
  const src=readFileSync('src/control.ts','utf8')
  assert.match(src,/new Option\(carLabel\(name\)\)/)
})

test('address index exposes only Ukrainian primary street names and resolves merged addresses',()=>{
  const data:AddressData=JSON.parse(readFileSync('data/addresses.json','utf8'))
  const city:City=surveyCity
  const badStreets=data.streets.map((s,i)=>[i,s[0]] as const).filter(([,name])=>ruStreet.test(name))
  assert.deepEqual(badStreets,[])

  const index=new AddressIndex(data,city.places)
  const p75=index.search('Перемоги 75').filter(h=>h.category==='address')
  assert.equal(p75[0]?.label,'вулиця Перемоги, 75')
  assert.equal(p75.some(h=>/улица Победы/i.test(h.label)),false)

  const m6=index.search('Металургів 6').filter(h=>h.category==='address')
  assert.equal(m6[0]?.label,'проспект Металургів, 6')
  assert.equal(m6.some(h=>/Металлургов/i.test(h.label)),false)

  const nu63=index.search('Незалежної України 63').filter(h=>h.category==='address')
  assert.equal(nu63[0]?.label,'вулиця Незалежної України, 63')
  assert.equal(nu63[0]?.approximate,false)

  const mov50=index.search('Мовчановського 50').filter(h=>h.category==='address')
  assert.equal(mov50[0]?.label,'вулиця Фелікса Мовчановського, 50')
})

test('street aliases retain one reviewed destination per house across map expansions',()=>{
  const data:AddressData=JSON.parse(readFileSync('data/addresses.json','utf8'))
  for(const [street,number,ref] of [
    ['Волгоградська вулиця','25','n5580017122'],['Безіменний провулок','1','w387320365'],
    ['вулиця Перемоги','75','w85388116'],['вулиця Петра Сагайдачного','4-А','w163568117'],
    ['вулиця Каховська','19','w1304713740']
  ]){
    const hits=data.addresses.filter(([i,n])=>data.streets[i][0]===street&&n===number)
    assert.deepEqual(hits.map(r=>r[4]),[ref],street+' '+number)
  }
})
