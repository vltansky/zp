import type {Building} from '../../types.ts'

// Distant red-brown west end above the works fence. The silhouette
// gives the envelope, not a count of internal floors (kichkas-east-hall.md).
export function kichkasHall(b:Building):Building{
  if(b.id!==475604263||b.type!=='industrial'||b.height!=null||b.levels!=null)return b
  return {...b,levels:1,height:11,colour:'#78524c'}
}
