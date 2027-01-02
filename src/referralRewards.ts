// Both the account service and the progress card use the same milestones.
export const qualifyingSeconds=600,guestSeconds=900
export const rewards=[
  {goal:1,hours:.5},{goal:10,hours:4},{goal:25,hours:3},{goal:50,hours:10},{goal:100,hours:30},
  {goal:250,title:'permanent'},{goal:500,title:'diamond'},{goal:1000,title:'legend'}
] as const

export function entitlement(count:number){
  let seconds=0
  let title:'permanent'|'diamond'|'legend'|undefined
  for(const step of rewards){
    if(count<step.goal)break
    if('hours' in step)seconds+=step.hours*3600
    else title=step.title
  }
  return {seconds,title}
}
