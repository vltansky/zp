import type {Lot} from './parking.ts'
import type {Survey} from './treeSurvey.ts'
import type {MapDetail} from './mapDetail.ts'
import type {OldTown} from './oldTown.ts'
export type Point = [number,number] // x east, z south, metres
export interface Building {party?:[Point,Point];id:number;p:Point[];levels?:number;height?:number;type:string;
  garageEdges?:number[] // clockwise fronts selected against the access lanes
  // Storeys inferred from similar mapped neighbours (floorGuess.ts). Never a measurement.
  guess?:number;name?:string;number?:string;material?:string;roof?:string;colour?:string;shop?:string;entrances?:Point[];amenity?:string;tourism?:string;startDate?:string;roofLevels?:number;
  // Standing but empty in 2014–2016 (data/ruins.json): no shop, cafe or name sign.
  abandoned?:true
  // Set for other towns only (oldTown.ts), before the first reader of buildingStyle.
  oldTown?:OldTown
  /** Street edges of a shopping hall, longest first. Other towns only (tradeHall.ts). */
  tradeHall?:number[]}
export interface Road {
  footway?:'sidewalk'|'crossing'
  sidewalk?:'left'|'right'|'both'|'no'
  widthTagged?:boolean
  gauge?:number;tramPower?:string;yard?:boolean
  // Outline of the open lot it runs across: traffic follows it, but it has no kerb, pavement, lines or poles there.
  open?:Point[]
  // Lamps stand along both kerbs. Without it they line the right one only.
  bothLit?:boolean
  id:number;p:Point[];type:string;name?:string;w:number;bridge?:boolean;lanes?:number;surface?:string;oneway?:boolean;trolley?:'forward'|'backward'|'both'}
export interface Area {gradedChannel?:boolean;woodedShore?:boolean;id?:number;use?:'platform'|'footway'|'forecourt';surface?:string;parking?:Lot;type:string;p:Point[]; holes?:Point[][]}
export interface StopFeatures {shelter?:boolean;bench?:boolean;bin?:boolean;trolleybus?:boolean;lit?:boolean;surface?:string;board?:'timetable'|'realtime'|'no'}
export interface Seat {seats?:number;backrest?:boolean;armrest?:boolean;bin?:boolean;material?:'wood';forged?:boolean;iron?:boolean;binEnd?:1|-1}
export interface Item {type:string;basin?:{way?:number;relation?:number;ring:Point[]};seat?:Seat;retail?:string;fascia?:{width:number;tone:number;doorOffset?:number;ink?:number;textOnly?:boolean;design?:'lowPrices153'|'lowPrices149'|'discount149'};stop?:StopFeatures;p:Point;name?:string;angle?:number;node?:number;crossing?:string;markings?:string;signals?:string}
// Grounds mapped without a building tag (OSM way or relation, e.g. 'w154388619').
export interface Campus {id:string;type:string;p:Point[];name?:string}
export interface Place {id:string;name:string;current:string;p:Point;target:Point;way?:number;note:string}
interface Terrain {x:number;z:number;step:number;nx:number;nz:number;h:number[]}
interface EdgeScenery {crowns:[number,number,string][];bounds:City['bounds'];roads:Road[];buildings:Building[];outlines:[number,Point[]][]}
export interface City {/** Set on every map but Запоріжжя: its hand-made corrections do not apply. */town?:string;rockShelves?:Point[][];islandBanks?:import('./khortytsia/banks.ts').IslandBanks;lots?:[number,number,string][];regions?:Record<string,string>;lamps?:string;surveyIndex?:import('./geography.ts').SurveyIndex;scenery?:EdgeScenery;river?:import('./riverGrade.ts').RiverGrade;shore?:import('./quayPlan.ts').Shore;signals?:import('./signalPlan.ts').SignalNode[];trees?:Survey;details?:MapDetail[];buildings:Building[];campuses?:Campus[];roads:Road[];areas:Area[];items:Item[];places:Place[];terrain:Terrain;bounds:[number,number,number,number]}
export type Elevation = (x:number,z:number)=>number
