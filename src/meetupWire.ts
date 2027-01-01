// Player meetups («Збори»): a player marks a spot on the map and others in the
// same city see it, join it and get a reminder. There is no free text: the label
// is the kind, the creator's name and a place the client looks up itself.
export const meetupKinds=['meet','drift','race','column','rp'] as const
export type MeetupKind=typeof meetupKinds[number]
export const meetupWaits=[0,10,20] as const
export const meetupLimits={perCity:10,cooldown:15*60_000,life:30*60_000,joins:8,joinWindow:10_000}
export type MeetupRequest=
  |{type:'meetup',kind:MeetupKind,wait:number,x:number,z:number}
  |{type:'meetup-join',id:number,on:boolean}
  |{type:'meetup-drop',id:number}
export type Meetup={id:number,kind:MeetupKind,x:number,z:number,start:number,by:string,nick?:string,going:number,joined?:true,mine?:true}
export type MeetupList={type:'meetups',now:number,list:Meetup[]}
export type MeetupNo={type:'meetup-no',why:'muted'|'active'|'cooldown'|'full'|'gone'|'rate'|'bad',until?:number}
export const meetupTypes=['meetup','meetup-join','meetup-drop']

const coord=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<50000
const id=(v:unknown):v is number=>Number.isSafeInteger(v)&&typeof v==='number'&&v>0

/** A meetup message from a player, or null when it is malformed. */
export function readMeetup(data:Record<string,unknown>):MeetupRequest|null{
  const {type}=data
  if(type==='meetup'){
    const {kind,wait,x,z}=data
    if(!meetupKinds.includes(kind as MeetupKind)||!meetupWaits.includes(wait as 0)||!coord(x)||!coord(z))return null
    return {type,kind:kind as MeetupKind,wait:wait as number,x:x as number,z:z as number}
  }
  if(type==='meetup-join'){
    if(!id(data.id)||typeof data.on!=='boolean')return null
    return {type,id:data.id,on:data.on}
  }
  if(type==='meetup-drop')return id(data.id)?{type,id:data.id}:null
  return null
}
