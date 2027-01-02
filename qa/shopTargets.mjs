import {surveyWorld} from './surveyWorld.ts'
import {shopTargetList} from './shopTargetList.mjs'
export {custom,periodTowers,surveyed} from './shopTargetList.mjs'

export const {targets,mappedTargets}=shopTargetList(surveyWorld.world.city.buildings)
