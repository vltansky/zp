import {ekonom} from '../scenery/ekonomPlus.ts'
import type {EntrancePlace} from '../place.ts'

export const stair={edge:2,center:.47,width:8.6,landing:1.35,count:4,rise:0,flare:0}
export const place:EntrancePlace={name:'ekonom-plus',toeAligned:[ekonom.id],stairs:[[ekonom.id,stair]]}
