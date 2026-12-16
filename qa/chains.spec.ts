import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cell,chainFor,chainRows} from '../src/chains.ts'
import {retailStyle} from '../src/retail.ts'
import type {Item} from '../src/types.ts'

const shop=(name:string,retail:string):Item=>({type:'shop',name,retail,p:[0,0]})

test('only a matching name and trade can claim a chain fascia',()=>{
  const atb=chainFor(shop(' АТБ-маркет ','supermarket'))
  assert.equal(atb?.id,'atb')
  assert.equal(chainFor({id:1,p:[],type:'retail',shop:'supermarket',name:'АТБ-Маркет'}),atb)
  assert.equal(chainFor(shop('Супермаркет «Апельмон»','convenience'))?.id,'apelmon')
  assert.equal(chainFor(shop('ПриватБанк','atm')),undefined)
  assert.equal(chainFor(shop('EVA Beauty','chemist')),undefined)
  assert.equal(chainFor(shop('EVA','cafe')),undefined)
  assert.equal(retailStyle(shop('Eva','convenience'),22).kind,'studio')
  assert.equal(retailStyle(shop('Eva','chemist'),2).tone,retailStyle(shop('EVA','cosmetics'),7).tone)
})

test('all seven marks occupy distinct padded atlas cells above civic plates',()=>{
  const cells=new Set<string>()
  for(const [name,tag] of [['EVA','chemist'],['ПриватБанк','bank'],['Апельмон','supermarket'],['Мавра Піца','restaurant'],
    ['Подорожник','pharmacy'],['АТБ','supermarket'],['Lviv Croissants','bakery']]){
    const {l,t}=cell(chainFor(shop(name,tag))!)
    assert.ok(t>=-128*chainRows+4&&t+120<=-4&&l>0&&l+500<1024)
    cells.add(l+','+t)
  }
  assert.equal(cells.size,7)
})
