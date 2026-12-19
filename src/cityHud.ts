// Ukrainian count of people: 1 гравець, 2 гравці, 5 гравців, 21 гравець.
export function players(n:number){
  const ten=n%10,hundred=n%100
  const word=ten===1&&hundred!==11?'гравець':ten>=2&&ten<=4&&(hundred<12||hundred>14)?'гравці':'гравців'
  return n+' '+word
}

export type Link='connecting'|'reconnecting'|'online'|'tabs'|'friend'|'solo'|'friendLeft'|'outdated'|'full'|'noTabs'
export type Hud={status:string,action:string,tone:'online'|'pending'|'offline',online:boolean,name:string}

// The status names the session, the button names what pressing it does.
export function hud(link:Link,count=0,name=''):Hud{
  const off=(status:string,action='У місто')=>({status,action,tone:'offline' as const,online:false,name:''})
  switch(link){
  case 'online':return {status:'Онлайн · '+players(count),action:'У соло',tone:'online',online:true,name}
  case 'tabs':return {status:'Вкладки · '+players(count),action:'У соло',tone:count>1?'online':'pending',online:count>1,name}
  case 'friend':return {status:'Вдвох',action:'Вийти',tone:'online',online:true,name}
  case 'connecting':return {status:'З’єднання…',action:'У соло',tone:'pending',online:false,name:''}
  case 'reconnecting':return {status:'Відновлення…',action:'У соло',tone:'pending',online:false,name:''}
  case 'friendLeft':return off('Друг вийшов')
  case 'outdated':return off('Оновіть гру','Повторити')
  case 'full':return off('Місто зайняте','Повторити')
  case 'noTabs':return off('Вкладки недоступні','Повторити')
  case 'solo':return off('Соло')
  }
}

type Member={type:string,name:string,roster?:{name:string}[]}
// Everyone in the room, including this player, keyed for chat order.
export function roster(peers:Map<string,number>,event:Member,self:string){
  if(event.type==='welcome'){
    peers.set(self,0)
    for(const peer of event.roster??[])peers.set(peer.name,0)
  }else if(event.type==='join'&&!peers.has(event.name))peers.set(event.name,0)
  else if(event.type==='leave')return peers.delete(event.name)
  else return false
  return true
}
