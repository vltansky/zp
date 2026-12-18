import {wrapSlices} from '../src/anglerMural.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cell,chainFor,chainRows,prints,printCell} from '../src/chains.ts'
import {retailStyle,citrusPair} from '../src/retail.ts'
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

test('two Citrus pins at 190 share one fascia without taking over other shops',()=>{
  const pin=(node:number,name:string,retail:string,center:number)=>({
    center,width:3.46,name,source:{...shop(name,retail),node}
  })
  const a=pin(4433275889,'Citrus','mobile_phone',30)
  const b=pin(4407435589,'Цитрус','trade',36.5)
  const pair=citrusPair([b,a])
  assert.equal(pair?.center,33.25)
  assert.ok(pair&&Math.abs(pair.width-9.96)<1e-6)
  assert.equal(retailStyle(b.source,0).index,retailStyle(a.source,0).index)
  assert.equal(citrusPair([a]),undefined)
  assert.equal(citrusPair([a,{...b,center:45}]),undefined)
  assert.equal(citrusPair([a,b,pin(3,'Other','trade',33)]),undefined)
})

const additional=[
  ['Київстар','mobile_phone','kyivstar'],
  ['Алло','mobile_phone','allo'],
  ['lifecell','mobile_phone','life'],
  ['Vodafone','mobile_phone','vodafone'],
  ['Dnipro-M','hardware','dnipro'],
  ['Ощадбанк','bank','oschad'],
  ['УкрСиббанк','bank','ukrsib'],
  ['ПУМБ','bank','pumb'],
  ['Благо','pawnbroker','blago'],
  ['Капітал','pawnbroker','capital'],
  ['АНЦ','pharmacy','anc'],
  ['Аптека оптових цін','pharmacy','opt'],
  ['Економ Продукти','supermarket','econom'],
  ['Золотий Вік','jewelry','gold'],
] as const

test('additional chains are restricted to matching trades and observed spellings',()=>{
  for(const [name,tag,id] of additional){
    assert.equal(chainFor(shop(name,tag))?.id,id)
    assert.equal(chainFor(shop(name,'atm')),undefined)
  }
  assert.equal(chainFor(shop('Ощад Банк','bank'))?.id,'oschad')
  assert.equal(chainFor(shop('Аптека АНЦ','pharmacy'))?.id,'anc')
  assert.equal(chainFor(shop('Економ+','supermarket')),undefined)
  assert.equal(retailStyle(shop('Економ Продукти','yes'),1).kind,'market')
})

test('all retail marks occupy distinct padded atlas cells above civic plates',()=>{
  const cells=new Set<string>()
  for(const [name,tag] of [['EVA','chemist'],['ПриватБанк','bank'],['Апельмон','supermarket'],['Мавра Піца','restaurant'],
    ['Подорожник','pharmacy'],['АТБ','supermarket'],['Lviv Croissants','bakery'],...additional]){
    const {l,t}=cell(chainFor(shop(name,tag))!)
    assert.ok(t>=-128*chainRows+4&&t+120<=-4&&l>0&&l+500<1024)
    for(const slice of wrapSlices)assert.ok(slice.l!==l||slice.t!==t,'chain overlaps fishing scene '+name)
    cells.add(l+','+t)
  }
  assert.equal(cells.size,7+additional.length)
  assert.ok(chainRows<=13)
  for(const print of prints){
    const {l,t}=printCell(print)
    assert.ok(!cells.has((l<512?6:518)+','+t))
    for(const slice of wrapSlices)assert.ok(slice.l!==518||slice.t!==t,'poster overlaps fishing scene')
    assert.ok(l+76<1024&&t+120<0)
  }
})
