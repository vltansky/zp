import type {Point} from './types.ts'

// August 2016. See docs/places/sobornyi-advertising.md for bearings,
// paired views and less certain anchors. The long axis runs across traffic.
export type Ad='demos'|'plain-demos'|'bank'|'welcome'|'landscape'|'drum'|'miraton'|'banner'
export const avenueAds:[Ad,Point][]=[
  ['demos',[1058.2,340.8]],
  ['welcome',[1065.4,347.7]],
  ['demos',[1079.2,315.9]],
  ['landscape',[1089.8,324.5]],
  ['landscape',[1107.9,382]],
  ['demos',[1109.8,340.6]],
  ['demos',[1121.5,389.6]],
  ['bank',[1155,377]],
  ['demos',[1271.1,510.7]],
  ['demos',[1291.4,486.6]],
  ['demos',[1317.2,507.6]],
  ['landscape',[1358,526]],
  ['drum',[1364,532]],
  ['plain-demos',[1462.8,666.2]],
  ['landscape',[1505.8,703.6]],
  ['drum',[1518.1,712.3]],
  ['demos',[1522.1,714.2]],
  ['banner',[1531.8,702.75]],
  ['landscape',[1534,682.7]],
  ['demos',[1541.5,691.3]],
  ['miraton',[1619,740]]
]
