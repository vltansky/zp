// The wall classes that only houses of another town carry.
import {oldTownBays,oldTownFront} from './oldTownFront.ts'
import {tradeHallFront} from './tradeHall.ts'
import type {Face} from './masonry.ts'
import type {Elevation,Point} from './types.ts'
import type {WallScope} from './wallScope.ts'

interface TownWall {
  edge:number
  ring:readonly Point[]
  y:number
  top:number
  rise:number
  height:number
  levels:number
  walkBays:number
  start:number
  seed:number
  /** Surveyed doors along the wall, if the map has any. */
  doors:number[]|undefined
  shops:readonly {center:number;width:number}[]
  elevation:Elevation
}

/** Draw the wall of a marked house. False leaves it to the stock facade. */
export function townFront(f:Face,{building,mat,lod,blocked,wet}:WallScope,wall:TownWall){
  const {id,tradeHall:hall,oldTown:house}=building,{edge,ring,y,top,rise,levels,walkBays,shops,elevation}=wall
  if(hall)tradeHallFront(f,{id,street:hall.includes(edge),main:edge===hall[0],y,top,rise,levels,entrances:wall.doors??[],shops,elevation,lod})
  else if(!house)return false
  else if(lod===2&&mat.windows){
    mat.windows.wall(wall.start,oldTownBays(f.length),levels,rise,wall.height,.44,wall.seed)
    if(house.street.includes(edge))f.box(f.length/2,top-.42,f.length+.1,.42,.4,.43,0xe9e0cf)
  }else oldTownFront(f,{id,house,edge,ring,y,top,walkBays,mapped:wall.doors,shops,elevation,blocked,wet,lod})
  return true
}
