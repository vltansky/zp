// The site signs a pass for a member whose confirmed email is on the admin
// list. The relay checks it, so a changed client cannot give itself the badge.
export const badgeFor=12*3600000
export const badgeClaim=(until:number)=>'zp-admin:'+until
export const readBadge=(v:unknown)=>typeof v==='string'&&/^\d{13}\.[\w-]{86}$/.test(v)?v:undefined

// This player's own pass. Empty for guests and ordinary members.
export const own={badge:''}
