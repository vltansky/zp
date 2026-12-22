import {schedules} from './shopHours.ts'

// Small printed matter for doors and windows. It fills two half rows of the
// chain sheet that hold no chain mark, so the sign texture grows by one row.
// The wording is generic and the exchange rates and hours are artistic.
type Rect=readonly [l:number,t:number,w:number,h:number]
const a=-254,b=-382
const cells={
  rates:[4,a,92,122],open:[100,a,120,40],closed:[100,a+44,120,40],nonstop:[100,a+88,120,34],
  sale:[518,b,116,78],topup:[518,b+82,116,40],copy:[638,b,116,78],
  price0:[638,b+82,36,40],price1:[678,b+82,36,40],price2:[718,b+82,36,40],
  offer:[758,b,84,122],arrivals:[846,b,84,122],card:[934,b,84,70],pull:[934,b+74,84,48]
} satisfies Record<string,Rect>
export type ShopPrint=keyof typeof cells
export const shopPrint=(id:ShopPrint):Rect=>cells[id]
// Rows 2 and up have a plate each. Round-the-clock shops use their sticker.
export const hoursPlate=(row:number):Rect=>[224+((row-2)%5)*57,a+Math.floor((row-2)/5)*62,54,60]
// The closed sign hangs one step below the open one in the sheet.
export const plaqueStep=cells.closed[1]-cells.open[1]
export const printRects=()=>[...Object.values(cells),...schedules.slice(2).map((_,i)=>hoursPlate(i+2))]

export function shopPrints(c:CanvasRenderingContext2D,plates:number){
  c.save()
  c.textAlign='center';c.textBaseline='middle'
  function sheet([l,t,w,h]:Rect,ground:string,draw:(w:number,h:number)=>void){
    c.save();c.translate(l,plates+t)
    c.beginPath();c.rect(0,0,w,h);c.clip()
    c.fillStyle=ground;c.fillRect(0,0,w,h)
    draw(w,h);c.restore()
  }
  const word=(text:string,x:number,y:number,size:number,width:number,ink:string,font='bold')=>{
    c.fillStyle=ink;c.font=font+' '+size+'px Arial';c.fillText(text,x,y,width)
  }
  const bar=(x:number,y:number,w:number,h:number,ink:string)=>{c.fillStyle=ink;c.fillRect(x,y,w,h)}
  sheet(cells.open,'#1d7a3f',(w,h)=>{bar(3,3,w-6,h-6,'#f6f6ee');word('ВІДЧИНЕНО',w/2,h/2+1,20,w-14,'#176b36')})
  sheet(cells.closed,'#a81f24',(w,h)=>{bar(3,3,w-6,h-6,'#f6f1ea');word('ЗАЧИНЕНО',w/2,h/2+1,20,w-14,'#a01b20')})
  sheet(cells.nonstop,'#f4c81d',(w,h)=>{word('24',16,h/2+1,20,26,'#a3151b','900');word('ЦІЛОДОБОВО',w/2+13,h/2+1,16,w-36,'#1b2230')})
  // Early 2016 levels, rounded. Not a record of any branch on any day.
  sheet(cells.rates,'#16202c',(w)=>{
    bar(0,0,w,20,'#f0c419');word('ОБМІН ВАЛЮТ',w/2,11,12,w-6,'#16202c')
    word('купівля',42,30,8,30,'#c9d2da','normal');word('продаж',74,30,8,30,'#c9d2da','normal')
    for(const [i,[name,buy,sell]] of [['USD','25,10','25,60'],['EUR','27,40','28,10']].entries()){
      const y=52+i*32
      bar(3,y-14,w-6,28,'#0b1118');word(name,15,y,12,22,'#f4f4ee')
      word(buy,43,y,14,28,'#ff5a3c');word(sell,75,y,14,28,'#ff5a3c')
    }
    word('КАСА',w/2,109,13,w-10,'#f4f4ee')
  })
  for(const [i,[opens,closes]] of schedules.entries())if(i>1)sheet(hoursPlate(i),'#f3f1e8',(w,h)=>{
    const long=closes>=21,span=(from:number,to:number)=>from+':00–'+to+':00'
    bar(0,0,w,14,'#1f4a7d');word('ГРАФІК РОБОТИ',w/2,7.5,7,w-4,'#fff')
    word('ПН–ПТ',w/2,21,7,w-6,'#303338','normal');word(span(opens,closes),w/2,30,10,w-4,'#16181b')
    word(long?'СБ–НД':'СБ',w/2,39,7,w-6,'#303338','normal')
    word(long?span(opens,closes):span(opens+1,closes-2),w/2,47,9,w-4,'#16181b')
    if(!long)word('НД ВИХІДНИЙ',w/2,55.5,6,w-6,'#a01b20')
    bar(0,h-1,w,1,'#8c8a80')
  })
  sheet(cells.sale,'#cf1d24',(w)=>{word('ЗНИЖКИ',w/2,28,29,w-8,'#fff','900');bar(0,49,w,29,'#ffd92e');word('до −30%',w/2,65,20,w-14,'#b3151b','900')})
  sheet(cells.topup,'#1e5fae',(w)=>{word('ПОПОВНЕННЯ',w/2,12,15,w-8,'#fff');word('РАХУНКУ',w/2,29,15,w-8,'#ffe04a')})
  sheet(cells.copy,'#fbfaf4',(w,h)=>{bar(0,0,w,6,'#20262d');bar(0,h-6,w,6,'#20262d');word('КСЕРОКОПІЯ',w/2,28,18,w-8,'#16181b','900');word('друк · скан',w/2,53,15,w-14,'#2a5d9a')})
  for(const [i,price] of ['49','129','9.90'].entries())sheet(cells[('price'+i) as 'price0'],i===1?'#d3242a':'#ffe23e',(w,h)=>{
    word(price,w/2,h/2-3,i===2?14:18,w-4,i===1?'#fff':'#a3151b','900');word('грн',w/2,h-8,9,w-8,i===1?'#fff':'#33302a')
  })
  sheet(cells.offer,'#ffd42a',(w,h)=>{word('АКЦІЯ',w/2,25,25,w-8,'#b3151b','900');bar(8,44,w-16,h-60,'#fff8df');word('1+1',w/2,75,34,w-24,'#b3151b','900');word('тільки цього тижня',w/2,h-8,8,w-8,'#4a2f12','normal')})
  sheet(cells.arrivals,'#2e4f73',(w)=>{word('НОВЕ',w/2,28,25,w-10,'#fff','900');word('НАДХОДЖЕННЯ',w/2,53,12,w-8,'#ffe04a');for(let i=0;i<3;i++)bar(12,74+i*14,w-24-i*11,5,'#d8e1e8aa')})
  sheet(cells.card,'#eef1f2',(w)=>{word('ОПЛАТА',w/2,12,12,w-8,'#20262d');word('КАРТКОЮ',w/2,26,12,w-8,'#20262d');bar(24,38,36,23,'#38699c');bar(24,43,36,5,'#1d2c3c');bar(29,53,14,3,'#e6d9a4')})
  sheet(cells.pull,'#f7f4ec',(w,h)=>{word('ДО',w/2,15,16,w-12,'#8d1f22');word('СЕБЕ',w/2,33,16,w-12,'#8d1f22');bar(0,h-3,w,3,'#8d1f22')})
  c.restore()
}
