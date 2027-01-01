// Zaporizhzhia Oblast registrations under DSTU 4278 as seen in 2015-2016:
// region AP, four digits and a two-letter series. Only the twelve Latin
// letters that share a shape with Cyrillic are issued.
export const plateLetters='ABCEHIKMOPTX'
const pattern=new RegExp(`^AP \\d{4} [${plateLetters}]{2}$`)

export const isZaporizhzhiaPlate=(text:string)=>pattern.test(text)

// Ordinary cars are white. Licensed route buses and minibuses carry the
// same layout on a yellow field.
export type PlateKind='private'|'transit'
export const plateFields:Record<PlateKind,string>={private:'#dddcd1',transit:'#f5c400'}
export const flagBlue='#005bbb',flagYellow='#ffd500'

// One registration per model. Every traffic instance shares its model's mesh,
// and the baked texture plates in data/bakedPlates.json reuse these numbers.
export const fleetPlates={
  'VAZ-2107':'AP 7621 BA',
  'ВАЗ-2109':'AP 2109 BT',
  'ЗАЗ-1102 Таврія':'AP 1102 AT',
  'Daewoo Nexia':'AP 7215 CO',
  'ЗАЗ-968М Запорожець':'AP 1968 KA',
  'ЗАЗ-965 Запорожець':'AP 0965 HA',
  'Daewoo Lanos':'AP 1548 CM',
  'VAZ-2104':'AP 4204 EK',
  'VAZ-2101':'AP 1983 AK',
  'Skoda Octavia':'AP 5284 CE',
  'Chevrolet Aveo':'AP 2056 CA',
  'BMW M5':'AP 0005 MM',
  'Audi RS6':'AP 0006 MM',
  'Peugeot Boxer 103':'AP 2316 EH',
  Bogdan:'AP 0642 AA',
  Ruta:'AP 3521 BE',
  Sprinter:'AP 7315 BT'
}

// Numbered blue patrol series, distinct from ordinary AP plates.
export const patrolPlate='08 0641'

type Pen=Pick<CanvasRenderingContext2D,'fillStyle'|'font'|'fillRect'|'fillText'>

// Draw into a w by h box at the origin. The left band holds the national
// flag above UA; there is no right-hand region box on Ukrainian plates.
export function drawPlate(c:Pen,number:string,kind:PlateKind,w:number,h:number){
  if(!isZaporizhzhiaPlate(number))throw new Error('Not a Zaporizhzhia plate: '+number)
  const rim=h*.054,band=h*.42
  c.fillStyle='#151717';c.fillRect(0,0,w,h)
  c.fillStyle=plateFields[kind];c.fillRect(rim,rim,w-2*rim,h-2*rim)
  const fx=rim+h*.07,fw=band-h*.14
  c.fillStyle=flagBlue;c.fillRect(fx,h*.16,fw,h*.13)
  c.fillStyle=flagYellow;c.fillRect(fx,h*.29,fw,h*.13)
  c.fillStyle='#151717'
  c.font=`bold ${Math.round(h*.25)}px Arial`;c.fillText('UA',fx,h*.75,fw)
  c.font=`bold ${Math.round(h*.78)}px Arial`
  c.fillText(number.split(' ').join('  '),rim+band,h*.79,w-2*rim-band-h*.05)
}
