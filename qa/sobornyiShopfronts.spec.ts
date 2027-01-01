import assert from 'node:assert/strict'
import test from 'node:test'
import {markCell} from '../src/chains.ts'
import {importSource} from './mount.mjs'

const {Face,batches,matorinFront,storefront}=await importSource(`
  export {Face,batches} from './src/masonry.ts'
  export {matorinFront} from './src/matorin.ts'
  export {storefront} from './src/facades.ts'`)

test('the bank spans three bays at Sobornyi 153 without hiding SIVAK',()=>{
  for(const lod of [0,1,2]){
    const f=new Face([0,0],[99,0],batches())
    const words=new Map<string,number>()
    f.text=(name:string,x:number)=>words.set(name,x)
    assert.equal(matorinFront(f,164367202,4,0,3.57,18,lod,[],()=>0),true)
    const x=words.get('Банк Кредит Дніпро')!
    assert.ok(x>0&&x+6<words.get('SIVAK')!)
    assert.ok(words.get('Ювелірна майстерня')!>49.5&&words.get('Mode Yes')!>49.5)
  }
})

test('long photographed stores keep the centre and both ends inside the glass atlas range',()=>{
  for(const width of [30.5,37])for(const near of [false,true]){
    const b=batches(),f=new Face([0,0],[60,0],b)
    storefront(f,{name:'Лексика',source:{type:'shop',retail:'books',p:[30,0]},center:30,width},0,1,4,near)
    const p=b.glass.positions,uv=b.glass.uvs
    assert.equal(p.length,36)
    assert.ok(Math.abs(p[0]-(30-width/2+.13))<.001)
    assert.ok(Math.abs((p[12]+p[15])/2-30)<.001)
    assert.ok(Math.abs(p[27]-(30+width/2-.13))<.001)
    for(const i of [0,1,2]){
      const span=p[12*i+3]-p[12*i]
      assert.equal((Math.floor(uv[i*8])-2)%256,Math.round(span*10))
    }
  }
})

test('the September signs keep their column bays and projecting faces at all distances',async()=>{
  const {buildingHooks,city,Face,batches,arcade}=await importSource(`
    export {buildingHooks} from './src/places/registry.ts'
    export {default as city} from './data/city.json'
    export {Face,batches} from './src/masonry.ts'
    export {arcade} from './src/sobornyi186.ts'`)
  const leaflet=['Купівля-продаж','банківських','металів','золота й срібла','Продаж монет']
  const panelWidth=new Map<string,number>([
    ['ОБМІН ВАЛЮТ',1.04],['ПРЕСТИЖНІ',1.72],['КАНЦТОВАРИ',1.72],['АТЕЛЬЄ МОД',2.09]
  ])
  for(const line of leaflet)panelWidth.set(line,.53)
  const expected:[number,string[]][]=[
    [214177913,['Эконом','Мережа продуктових магазинів']],
    [353774274,['otpbank','0-24']],
    [1350643077,['ФОКСТРОТ']],
    [52500705,['ADRENALINE','S-TELL','lenovo']],
    [60905849,[...'DEMOS','Ціни радують!','КАПІТАЛ']],
    [353755043,['ЗІРКА','kodi','КОСМЕТИКА','ОБМІН ВАЛЮТ','ПРЕСТИЖНІ','КАНЦТОВАРИ','АТЕЛЬЄ МОД']],
    // Frame 81, with Ukrainian copy on the Unex rate board and leaflet.
    [1498754240,['0-24','ОБМІН ВАЛЮТ',...leaflet,'Sir Lancelot']],
    [60905886,['ПРОДУКТЫ','СЫР','РЫБА','КАНЦТОВАРОВ','AVON','МІГ-ТУР','ОФІС 413']],
    [428986870,['WESTERN','MoneyGram','БАНКОМАТ']],
    [164362728,[...'АПТЕКА']],
    [114432057,['ДОВІРА','АЗБУКА','МАЛЕН','РЕМОНТ']],
    [430218954,['ФОТО','лаборатория']],
    [163553690,['ЗДІА','ІНЖЕНЕРНА  АКАДЕМІЯ']]
  ]
  const words:string[]=[]
  const original=Face.prototype.text
  try{
    Face.prototype.text=function(word:string,x:number,y:number,h:number,d:number){
      assert.ok(x>=0&&x<=this.length&&Number.isFinite(y)&&h>0,word)
      const width=panelWidth.get(word)
      if(width){
        const p=this.batches.sign.positions
        const start=p.length
        original.call(this,word,x,y,h,d)
        // Each glyph is four XYZ vertices. Measure from the first lower left
        // to the last upper right in the horizontal plane of the street.
        assert.equal(p.length-start,word.replaceAll(' ','').length*12,word)
        assert.ok(Math.hypot(p.at(-6)-p[start],p.at(-4)-p[start+2])<width,word)
      }
      words.push(word)
    }
    for(const lod of [0,1,2]){
      for(const [id,labels] of expected){
        const building=city.buildings.find((b:{id:number})=>b.id===id)
        words.length=0
        const ctx={b:batches(),building,elevation:()=>0,lod,y:0,top:17}
        assert.equal(buildingHooks.get(id).facade(ctx),false)
        for(const label of labels)assert.ok(words.includes(label),id+' '+label)
        if(id===164362728)assert.equal(words.join(''),'АПТЕКААПТЕКА')
        if(id===1350643077)assert.deepEqual(words,['ФОКСТРОТ','ФОКСТРОТ'])
        if(id===52500705)assert.equal(words.filter(w=>w==='ADRENALINE').length,2)
      }
      words.length=0
      arcade(new Face([0,0],[145,0],batches()),0,0,18,lod,()=>0,[])
      for(const label of ['КНИГОМАНИЯ','CDMA','ВАНДА'])assert.ok(words.includes(label))
    }
  }finally{Face.prototype.text=original}
})

test('No. 149 keeps two distinct long pharmacy fascias at both shop distances',()=>{
  for(const near of [false,true])for(const clearance of [2.9,4]){
    for(const [design,width,name,expected] of [
      ['lowPrices149',9,'Аптека низьких цін',['АПТЕКА НИЗЬКИХ ЦІН']],
      ['discount149',10.2,'Аптека Знижки',['ЗНИЖКИ','АПТЕКА']]
    ] as const){
      const f=new Face([0,0],[25,0],batches()),words:string[]=[]
      f.text=(word:string,x:number,_y:number,h:number,_d:number,_color:number,lit:boolean)=>{
        if(!lit)return
        assert.ok(Math.abs(x-12)+word.length*.28*h<width/2)
        words.push(word)
      }
      storefront(f,{name,source:{name,type:'shop',retail:'pharmacy',p:[12,0],fascia:{design,width,tone:0xebaf19}},center:12,width},0,1,clearance,near)
      assert.deepEqual(words,expected)
    }
  }
})

test('only the Apelmon at 208 has a single arched display with a centred logo',()=>{
  for(const node of [4314573490,1013320888]){
    const f=new Face([0,0],[20,0],batches()),logos:number[]=[]
    const name='Апельмон'
    const cell=markCell('apelmon')
    f.imprint=(x:number,y:number,_w:number,_h:number,_d:number,l:number,t:number)=>{
      if(l===1024+cell.l&&t===cell.t&&y<2)logos.push(x)
    }
    storefront(f,{name,source:{name,type:'shop',retail:'convenience',p:[10,0],node},center:10,width:4.24},0,1,4,true)
    assert.equal(logos.length,1)
    assert.equal(Math.abs(logos[0]-(10+(1.5-.17)/2))<.01,node===4314573490)
  }
})
