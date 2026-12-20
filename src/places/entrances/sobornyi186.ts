import {rear186Doors,rear186Floor,sobornyi186} from '../../quarter24.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={
  name:'sobornyi186',
  approaches:[[sobornyi186,(_building,push)=>{
    for(const door of rear186Doors.values())push(door.edge,{...door,floor:rear186Floor})
    return false
  }]],
}
