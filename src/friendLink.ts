import {nickname} from './playerProfile.ts'

// A link that leads to a player instead of a place. It names the server, the guest
// number with the start of the room it belongs to, and the nickname. The number is
// certain, but a server restart begins a new room with new numbers. The lobby knows
// only the nickname. Neither is ever shown from the address: the game prints the name
// of the player it has found, so a link cannot put its own text on the screen.
export interface Friend{number?:number;room?:string;nick?:string}
export interface Seen{peer:string;nick?:string}

const short=(room?:string)=>room?.replace(/[^\da-z]/gi,'').slice(0,8).toLowerCase()||undefined
const numberOf=(peer:string)=>Number(/^Гість (\d{1,9})$/.exec(peer)?.[1]??NaN)
const plain=(nick:string)=>nickname(nick).toLowerCase()

export function friendLink(base:string,{peer,room,nick}:{peer?:string;room?:string;nick?:string},city?:number){
  const number=numberOf(peer??''),place=short(room),name=nickname(nick)
  if((Number.isNaN(number)||!place)&&!name)return
  const url=new URL(base)
  url.searchParams.set('friend',Number.isNaN(number)||!place?'':number+'.'+place)
  if(name)url.searchParams.set('nick',name)
  if(city)url.searchParams.set('city',String(city))
  return url.href
}
export function readFriend(search:string):Friend|undefined{
  const query=new URLSearchParams(search),code=query.get('friend')
  if(code===null)return
  const [,number,room]=/^(\d{1,9})\.([\da-z]{1,8})$/.exec(code)??[],nick=nickname(query.get('nick'))
  if(!number&&!nick)return
  return {...number&&{number:Number(number),room},...nick&&{nick}}
}
/** The player the link means, if they are here. */
export function findFriend(friend:Friend,room:string|undefined,others:Iterable<Seen>){
  const list=[...others]
  if(friend.number!==undefined&&friend.room===short(room)){
    const exact=list.find(o=>numberOf(o.peer)===friend.number)
    if(exact)return exact.peer
  }
  if(!friend.nick)return
  const wanted=plain(friend.nick)
  return list.find(o=>o.nick&&plain(o.nick)===wanted)?.peer
}

/** Who came to this player after they sent a link: new here, and beside them soon after joining. */
export function arrivals(reach=45,soon=60_000){
  const known=new Map<string,number>()
  let until=0
  return {
    sent(now:number,here:Iterable<string>,lasts=30*60_000){
      if(now>=until){known.clear();for(const peer of here)known.set(peer,-Infinity)}
      until=now+lasts
    },
    step(now:number,here:Iterable<{peer:string;far:number}>){
      if(now>=until)return
      for(const {peer,far} of here){
        const first=known.get(peer)
        if(first===undefined)known.set(peer,now)
        if(now-(first??now)>soon||far>reach)continue
        known.set(peer,-Infinity)
        return peer
      }
    }
  }
}
