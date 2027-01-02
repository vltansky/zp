import {glassTimes,rimTimes,bodyTimes} from './finishCodes.ts'
export * from './finishCodes.ts'
const milestones=[...new Set([...glassTimes,...rimTimes,...bodyTimes])].sort((a,b)=>a-b).slice(1)
export const nextTuning=(seconds:number)=>milestones.find(t=>t>seconds)
