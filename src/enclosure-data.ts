import type {Point} from './types.ts'

// Street-facing traces from © OpenStreetMap contributors, ODbL 1.0.
// Only the alignments and bin locations are mapped. Gaps, colours, heights,
// bin shapes and metalwork are estimates. See data/SOURCES.md for the extract.
interface Frontage {way:number; p:Point[]; paint:number; height:number}
export const frontages:Frontage[]=[
  // Player report #100. The way identifies the street, not a surveyed
  // barrier. Fit three bays between the driveway and the В-195 apron.
  {way:36577543,paint:0x385650,height:1.13,p:[
    [17.17,-347.15],[12.9,-341.61]
  ]},
  {way:138219149,paint:0x355e56,height:1.62,p:[
    [-36.64,-49.04],[8.79,-106.21]
  ]},
  {way:138219149,paint:0x355e56,height:1.62,p:[
    [11.92,-110.11],[40.29,-145.15],[119.24,-78.62],[43.47,14.89],[7.17,-14.38]
  ]},
  {way:138219149,paint:0x355e56,height:1.62,p:[
    [3.26,-17.5],[-36.64,-49.04]
  ]},
  {way:1451573416,paint:0x425964,height:1.46,p:[
    [58.16,-283.44],[63.58,-290.94],[117.72,-247.73],[71.61,-190.24],
    [20.09,-231.53],[23.4,-237.1]
  ]},
  // Leave six metres around each mapped gate node. OSM supplies the centre,
  // not the leaf width, and the service loop must remain passable both ways.
  {way:1451573417,paint:0x425964,height:1.46,p:[
    [23.4,-237.1],[24.82,-238.99]
  ]},
  {way:1451573417,paint:0x425964,height:1.46,p:[
    [56.92,-281.78],[58.16,-283.44]
  ]},
  {way:1451573417,paint:0x425964,height:1.46,p:[
    [28.42,-243.79],[53.32,-276.98]
  ]},
  // Report #102. The mapped way is the parking lot. Only the edge facing
  // Heroiv Krut has evidence of a fence. Access from the north stays open.
  {way:1441597770,paint:0x405e55,height:1.5,p:[
    [-8.98,-352.85],[-57.57,-296.8]
  ]}
]
export const bins:[node:number,point:Point,kind:'basket'|'container'][]=[
  [1515188573,[17.94,-109.87],'container'],
  [13313067047,[24.47,-233.4],'basket']
]
