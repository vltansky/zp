import {mallPrints} from './ukrainaPrints.ts'
import {ornament} from './arcadeRelief.ts'
// Only street/district pairs in the local survey consume space. The
// house numbers use printed cells in the same unlit draw.
const streets=new Map([
  ['sob',['проспект','Соборний','prospekt Sobornyi']],
  ['fan',['вулиця','Фанатська','vulytsia Fanatska']],
  ['zai',['вулиця','В’ячеслава Зайцева','vulytsia Viacheslava Zaitseva']],
  ['don',['вулиця','Дмитра Донцова','vulytsia Dmytra Dontsova']],
  ['pry',['бульвар','Марії Примаченко','bulvar Marii Prymachenko']]
])
const districts=new Map([
  ['voz',['Вознесенівський','Voznesenivskyi','#008b74']],
  ['dni',['Дніпровський','Dniprovskyi','#16589d']],
  ['ole',['Олександрівський','Oleksandrivskyi','#9c2041']],
  ['kos',['Космічний','Kosmichnyi','#ffcb32']]
])
export const styles=['voz-sob','dni-sob','ole-sob','kos-sob','dni-fan','voz-zai','voz-don','voz-pry']
export const bandRows=8
export const digits='0123456789-АБВГЖЕ/ '
export function districtHeaders(c:CanvasRenderingContext2D,top:number){
  c.save()
  mallPrints(c,top)
  c.translate(768,top)
  ornament(c)
  c.restore()
  // Opaque glyph backgrounds retain filtered edges at grazing angles.
  // Alpha-tested shop glyphs fracture into dots on small house numbers.
  for(const [i,ink] of ['#f3eedf','#252e35','#efefeb'].entries()){
    for(const [j,char] of [...digits].entries()){
      const x=(j%12)*64,y=top+448+i*192+(j>=12?96:0)
      c.fillStyle=['#193f63','#efefeb','#222528'][i]
      c.fillRect(x,y,64,96)
      c.fillStyle=ink;c.font=(i?'':'bold ')+'82px Arial'
      c.textAlign='center';c.textBaseline='middle'
      c.fillText(char,x+32,y+51,55)
    }
  }
  styles.forEach((style,i)=>{
    const [area,street]=style.split('-')
    const [name,latin,colour]=districts.get(area)!
    const [type,title,second]=streets.get(street)!
    const dark=area==='kos'
    c.save()
    c.translate((i%4)*192,top+Math.floor(i/4)*224)
    c.scale(.75,.875)
    c.fillStyle=dark?'#222528':'#efefeb'
    c.fillRect(0,0,256,256)
    c.fillStyle=colour
    c.fillRect(0,0,256,54)
    c.textBaseline='middle'
    c.textAlign='center'
    c.font='bold 18px Arial'
    c.fillStyle=dark?'#262626':'#fafaf6'
    c.fillText(name+' район',128,17,226)
    c.fillText(latin+' raion',128,37,221)
    c.fillStyle=dark?'#efefeb':'#252e35'
    c.textAlign='left'
    c.font='32px Arial'
    c.fillText(type,24,103,211)
    c.font='37px Arial'
    c.fillText(title,24,143,213)
    c.font='bold 18px Arial'
    c.fillText(second,24,187,212)
    c.restore()
  })
}
