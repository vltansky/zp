import type {AdPrint} from './avenuePosters.ts'
import type {Point} from './types.ts'

// August 2016. See docs/places/sobornyi-advertising.md for bearings,
// paired views and less certain anchors. The long axis runs across traffic.
type Pair='welcome'|'white'|'clinic'|'wog'|'arista'|'giordano'|'dentist'|'eva'|'cucinelli'|'lisod'|'collections'
export type Ad='demos'|'plain-demos'|'bank'|Pair|'drum'|'miraton'|'banner'|'caesar'
// Seen heading northwest, then heading southeast. Unread sides keep the plain
// colour fields.
export const boardFaces:Record<Pair,[AdPrint,AdPrint]>={
  welcome:['welcome','sep:galaxyBoard'],white:['sep:whiteBoard','field'],clinic:['sep:clinicBridge','sep:clinicPoppies'],
  wog:['sep:wog','sep:kyrylivka'],arista:['sep:arista','field'],giordano:['sep:giordano','field'],dentist:['field','sep:dentist'],
  eva:['field','sep:eva'],cucinelli:['field','sep:cucinelli'],lisod:['field','sep:lisod'],collections:['sep:collections','field']
}
export const hasFaces=(ad:Ad):ad is Pair=>ad in boardFaces
export const avenueAds:[Ad,Point][]=[
  ['demos',[1058.2,340.8]],
  ['welcome',[1065.4,347.7]],
  ['demos',[1079.2,315.9]],
  ['white',[1089.8,324.5]],
  ['clinic',[1107.9,382]],
  ['demos',[1109.8,340.6]],
  ['demos',[1121.5,389.6]],
  ['bank',[1155,377]],
  ['demos',[1271.1,510.7]],
  ['demos',[1291.4,486.6]],
  ['demos',[1317.2,507.6]],
  ['wog',[1358,526]],
  ['drum',[1364,532]],
  ['plain-demos',[1462.8,666.2]],
  ['arista',[1505.8,703.6]],
  ['drum',[1518.1,712.3]],
  ['demos',[1522.1,714.2]],
  ['banner',[1531.8,702.75]],
  ['giordano',[1534,682.7]],
  ['demos',[1541.5,691.3]],
  ['miraton',[1619,740]],
  ['cucinelli',[738,79]],
  ['caesar',[1235,481]],
  ['dentist',[1417,633]],
  ['eva',[1632,762]],
  ['lisod',[-1018,-1340]],
  ['collections',[352,-234]]
]
