import {wrapSlices} from '../src/anglerMural.ts'
import {fileURLToPath} from 'node:url'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cell,foodCell,markCell,chainFor,chainRows,prints,printCell} from '../src/chains.ts'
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

test('street branches reuse mall signs only for the matching trade',()=>{
  for(const [name,tag,id] of [["Colin's",'clothes','colins'],['COLIN’S','clothes','colins'],['VARUS','supermarket','varus']] as const){
    const chain=chainFor(shop(name,tag))!
    assert.equal(chain.id,id)
    assert.deepEqual(cell(chain),markCell(id))
    assert.equal(chainFor(shop(name,'cafe')),undefined)
  }
  assert.equal(chainFor(shop('BILLA','supermarket')),undefined)
})

test('period pharmacy boards take precedence over the current logo',()=>{
  for(const name of ['Аптека низьких цін','Аптека Низких Цен']){
    const pharmacy=shop(name,'pharmacy')
    assert.equal(chainFor(pharmacy)?.id,'anc')
    assert.equal(chainFor({...pharmacy,fascia:{width:9,tone:0x285987}}),undefined)
  }
  assert.equal(chainFor(shop('Мед-Сервіс','pharmacy'))?.id,'med')
  assert.equal(chainFor(shop('МТС','mobile_phone')),undefined)
  assert.equal(chainFor(shop('Апельмон','chocolate')),undefined)
  assert.equal(chainFor({id:300567274,p:[],type:'retail',name:'Апельмон'})?.id,'apelmon')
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

const order=['atb','apelmon','eva','privat','leaf','mavra','lviv','kyivstar','allo','life','vodafone',
  'dnipro','oschad','ukrsib','pumb','blago','capital','anc','opt','econom','gold','silpo','station'] as const
const malls=['amstor','foxtrot','toys','comfy','jysk','auchan','colins','varus','med','coffeeLife','chocolate'] as const

test('all retail marks occupy distinct padded atlas cells above civic plates',()=>{
  const cells=new Set<string>()
  const photos=[0,1,2].map(foodCell)
  assert.equal(new Set(photos.map(p=>p.t)).size,3)
  for(const p of photos)assert.ok(p.l+116<1024&&p.t+120<0)
  for(const id of [...order,...malls,'kinto','toki','narodna','water','kopiyka','presto','francua'] as const){
    const {l,t,w}=markCell(id)
    assert.ok(t>=-128*chainRows+4&&t+120<=-4&&l>0&&l+w<1024)
    for(const p of photos)assert.ok(p.t!==t||p.l+116<l||l+w<p.l)
    for(const {l:x,t:y,w:width} of ([...order,...malls,'kinto','toki','narodna','water','kopiyka','presto','francua'] as const).filter(other=>other!==id).map(markCell))
      assert.ok(t!==y||l+w<x||x+width<l,'overlap at '+id)
    for(const slice of wrapSlices)assert.ok(slice.t!==t||slice.l+500<l||l+w<slice.l)
    for(const {l:x,t:y} of prints.map(printCell))assert.ok(t!==y||x+76<l||l+w<x)
  }
  for(const [name,tag] of [['EVA','chemist'],['ПриватБанк','bank'],['Апельмон','supermarket'],['Мавра Піца','restaurant'],
    ['Сільпо','supermarket'],['Подорожник','pharmacy'],['АТБ','supermarket'],['Lviv Croissants','bakery'],...additional]){
    const chain=chainFor(shop(name,tag))!
    const {l,t}=cell(chain)
    assert.equal(order[((t-4)/128+chainRows)*2+(l-6)/512],chain.id)
    assert.ok(t>=-128*chainRows+4&&t+120<=-4&&l>0&&l+500<1024)
    for(const slice of wrapSlices)assert.ok(slice.l!==l||slice.t!==t,'chain overlaps fishing scene '+name)
    cells.add(l+','+t)
  }
  assert.equal(cells.size,8+additional.length)
  assert.ok(chainRows<=14)
  for(const print of prints){
    const {l,t}=printCell(print)
    assert.ok(!cells.has((l<512?6:518)+','+t))
    for(const slice of wrapSlices)assert.ok(slice.l!==518||slice.t!==t,'poster overlaps fishing scene')
    assert.ok(l+76<1024&&t+120<0)
  }
})

for(const [file,brands] of [['retailMarks',order],['mallMarks',malls]] as const)
test(file+'.webp slots match the brands used on the street',async()=>{
  const sharp=(await import('sharp')).default
  const {data,info}=await sharp(fileURLToPath(new URL('../assets/'+file+'.webp',import.meta.url)))
    .extractChannel('alpha').raw().toBuffer({resolveWithObject:true})
  const width=file==='mallMarks'?240:400
  assert.equal(info.width,4*width)
  assert.equal(info.height,Math.ceil(brands.length/4)*100)
  for(const [i,id] of brands.entries()){
    const start=Math.floor(i/4)*100*info.width+i%4*width
    let ink=0
    for(let y=0;y<100;y++){
      const row=start+y*info.width
      for(const alpha of data.subarray(row,row+width))if(alpha>110)ink++
    }
    assert.ok(ink>1000,id+' has no legible mark')
  }
})

test('the three period pharmacy emblems require a pharmacy and an identified tenant',()=>{
  for(const [name,id] of [['Аптека Жива Вода','water'],['Копійка','kopiyka'],['Народная аптека','narodna']] as const){
    assert.equal(chainFor(shop(name,'pharmacy'))?.id,id)
    assert.equal(chainFor(shop(name,'supermarket')),undefined)
  }
  assert.equal(chainFor(shop('Аптека','pharmacy')),undefined)
})

test('period bakery and pizzeria marks require the matching trade',()=>{
  assert.equal(chainFor(shop('Франс.уа','bakery'))?.id,'francua')
  assert.equal(chainFor(shop('Presto','restaurant'))?.id,'presto')
  assert.equal(chainFor(shop('Presto','clothes')),undefined)
})
