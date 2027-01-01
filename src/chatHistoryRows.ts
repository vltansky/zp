// One stored message, as relay/historyReader.js sends it to /zp-chat.
export type Stored={id:number,at:number,city:number,room:string,name:string,nick:string|null,text:string}

// The live row that already shows this stored message, or -1. The oldest twin
// comes first, so a phrase said twice matches two rows in order.
export const waitingRow=(live:readonly {room:string,name:string,text:string}[],m:Stored)=>
  live.findIndex(l=>l.room===m.room&&l.name===m.name&&l.text===m.text)
