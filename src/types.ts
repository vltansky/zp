import type {Survey} from './treeSurvey.ts'
import type {MapDetail} from './mapDetail.ts'
export type Point = [number,number] // x east, z south, metres
export interface Building {id:number;p:Point[];levels?:number;height?:number;type:string;name?:string;number?:string;material?:string;roof?:string;colour?:string;shop?:string;entrances?:Point[]}
export interface Road {id:number;p:Point[];type:string;name?:string;w:number;bridge?:boolean;lanes?:number;surface?:string;oneway?:boolean}
export interface Area {type:string;p:Point[]; holes?:Point[][]}
export interface Item {type:string;p:Point;name?:string;angle?:number}
export interface Place {id:string;name:string;current:string;p:Point;target:Point;way?:number;note:string}
interface Terrain {x:number;z:number;step:number;nx:number;nz:number;h:number[]}
export interface City {trees?:Survey;details?:MapDetail[];buildings:Building[];roads:Road[];areas:Area[];items:Item[];places:Place[];terrain:Terrain;bounds:[number,number,number,number]}
export type Elevation = (x:number,z:number)=>number
