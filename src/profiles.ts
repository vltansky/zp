import {baburkaPavilionProfiles} from './baburkaMarkets.ts'
import {instituteId,instituteStorey} from './institutePlan.ts'
import {dobrolubova19} from './quarter08.ts'
import {clinic7} from './quarter22ClinicPlan.ts'
import {workTops} from './works/plan.ts'
import {eduExcluded,eduProfiles} from './edu/index.ts'

// The district archive (heritage.zp.ua, 514/37774) records this loggia type.
// Only the repeated L footprints around the school qualify. Their finishes are estimates.
export const quarterColors = new Map<number,number>([
  [138150858,0xd9ac8e],[118587619,0xe1bf9d],[137939389,0xcda38e],
  [137939396,0xd7be9d],[137939398,0xe5c7a8],[137939400,0xd9b698],
  [137939401,0xd5ada0],[164433977,0xd79a62],[164433990,0xe6a98e]
])

export const HOME=138150860
export const yuvileinyiFloors=9 // Соборний, 111, docs/places/sobornyi-111.md
export const profiles = new Map<number, [number,number,number]>([
  ...baburkaPavilionProfiles,
  [167623494,[2,5.13,0xe2bba5]], // Titan Palace, foyer below raised stage. docs/places/titan-palace.md
  [164033407,[2,6.74,0xb4a58e]], // Youth Theatre, including pediment. docs/places/youth-theatre.md
  [119030694,[3,4.1,0xe0ddd4]], // ZTR glazed wing. The stage rises above it (docs/places/ztr.md).
  [360828828,[1,3.84,0xe3d8c1]], // Café and terrace under a fabric awning (docs/places/aleksandr.md).
  [113199747,[2,3.63,0xedd499]], // Сахара. Two-storey wing behind the low club, docs/places/sahara.md
  [129559733,[1,6.97,0xe3cca0]], // Поштова, 43. One storey including the ridge, docs/places/poshtova-43.md
  [353918991,[2,6.85,0xeadbc2]], // Шкільна, 27. Raised portal over the prayer hall.
  [234448587,[2,3.44,0xf0e7d7]], // Charivna 115. The drum rises above these two floors.
  [300601890,[1,4.65,0xd9d0b7]], // Banana terrace railing (docs/places/banana.md)
  [300601884,[1,4.8,0xc4a982]], // Soho, including the shallow roof (docs/places/soho.md)
  [1011546417,[2,4.8,0x92bee0]], // ТРК Алекс, includes the raised entrance parapet (docs/places/aleks.md)
  [235262443,[1,18,0xad5f2e]], // Wooden church at the market, crosses included.
  [283632961,[1,23.4,0xfff1db]], // Sanctuary: include the crosses in flight clearance.
  // The archive locates the old shell but not its door or balconies.
  [dobrolubova19,[2,3.38,0xc5b6a1]],
  // The A-5 record covers 152. The attached street wing follows the
  // same bay rhythm in the photograph, with estimated storey height.
  [60905886,[5,3.62,0xd0c7ba]], [60905879,[5,3.62,0xd0c7ba]],
  [198779500,[1,7.14,0x93aea6]],
  [768655275,[3,4.68,0xddd9d7]],
  [60905887,[4,3.65,0xd7b79f]],
  [242350182,[4,4.5,0xdcd5c4]],
  [60905957,[5,3.15,0xbdb5a7]], [60905894,[5,3.15,0xc7bda9]],
  [60905952,[9,3.05,0xd6d3c8]], [60905920,[9,3.05,0xdad4c5]],
  [2090338,[1,4.55,0xbcb5a6]],
  [199547954,[1,5.8,0xbd7853]], [199547956,[2,4.18,0xdcd9cb]],
  [60905925,[6,3.83,0xd5c8b1]], [127596501,[3,4.78,0xe5d6bc]], [127570682,[1,12.8,0xf5ead5]],
  [9298375,[9,3.42,0xded6c9]], [9298376,[8,3.42,0xded6c9]],
  [9298377,[6,3.54,0xe5ddd0]], [9298378,[4,3.54,0xcac2b4]],
  [163553722,[7,3.74,0xedd2a7]], [164367166,[4,3.52,0xce976f]],
  [52501586,[3,4.62,0xc8bca3]], [5390583,[2,4.68,0xe6e1d5]],
  [5390584,[yuvileinyiFloors,3.38,0xd2c7b3]], [162939761,[4,3.91,0xc6b79f]], [162939762,[6,4.42,0xc1b9a7]],
  [312042813,[3,4.75,0xd0aa74]], [163553678,[3,3.66,0xbc8b69]], [163559988,[3,3.73,0xc4d8d5]],
  [113560155,[2,4.12,0x735447]],
  [clinic7,[2,3.35,0xe5d8b8]],
  [60905932,[4,3.95,0xeadac3]], [164367174,[5,3.57,0xf4dca0]],
  [164367202,[5,3.57,0xe6c5a9]], [164367169,[5,3.57,0xf4dca0]],
  [112577396,[5,3.62,0xd6c3a0]], [769123812,[5,3.62,0xd6c3a0]],
  [163559972,[5,3.56,0xcd9178]], [163559967,[5,3.56,0xd49e81]],
  [112577435,[5,3.68,0xba987b]], [HOME,[3,3.55,0xd79982]], [164372326,[2,3.52,0xefd0a1]],
  [164372305,[5,2.95,0xe6ded2]], [5674898,[3,4.38,0xf4dbad]],
  [5674899,[3,3.5,0xc9c0a8]], [instituteId,[3,instituteStorey,0xdce1e4]],
  [47497166,[3,3.55,0xd2bda4]], [156580012,[3,4.07,0xeebc92]],
  [680080215,[5,3.75,0xe9c18e]], [163559970,[5,3.75,0xebc1a5]], [52501585,[5,3.81,0xffe2aa]], [87150230,[5,3.74,0xf5ecd8]],
  [91461846,[5,3.74,0xf2e5d1]], [92417267,[5,3.74,0xffe2a4]]
])
for(const [id,tint] of quarterColors) profiles.set(id,[3,3.55,tint])
profiles.set(118587605,[4,3.76,0xf4ecd4])
profiles.set(164372316,[2,3.52,0xd6987c])
profiles.set(118587485,[3,3.55,0xd9c9b4])
profiles.set(118587612,[3,3.55,0xd6cab8])
export const delegated = new Set([426011451,532082992,532082993,1087072858,...eduExcluded])
export const cornices = new Set([163559970,52501585,87150230,91461846,92417267,176074424,118587478,118587477])

// One continuous 1956 frontage split into two address polygons.
profiles.set(1383635459,profiles.get(112577435)!)
for(const [id,profile] of eduProfiles)profiles.set(id,profile)
// Halls, cooling towers and chimneys of the steelworks are one mesh of their own.
for(const [id,height] of workTops){profiles.set(id,[1,height,0x7a675a]);delegated.add(id)}
