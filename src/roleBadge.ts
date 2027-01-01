// The site signs a pass for a member whose confirmed email has a role. The
// relay checks it, so a changed client cannot give itself a badge.
export type Role='admin'|'vip'
export const isRole=(v:unknown):v is Role=>v==='admin'||v==='vip'
// Short, because the pass gives power: someone taken off the list loses it
// within the hour. The game asks for a new pass well before that.
export const badgeFor=3600000,badgeRenew=40*60000
export const badgeClaim=(role:string,until:number)=>'zp-'+role+':'+until
export const readBadge=(v:unknown)=>typeof v==='string'&&/^(?:admin|vip)\.\d{13}\.[\w-]{86}$/.test(v)?v:undefined

// This player's own pass. Empty for guests and ordinary members.
export const own={badge:'',remaining:0}
