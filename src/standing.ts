// Ankles of a standing person and how far each toe points out. The idle, the
// turns, the stumble, boarding and the bench all share them, or the shoes jump
// as one pose hands over to the next.
export const stand=(side:number)=>({x:side*.118,z:-.004+side*.026,yaw:side*.14})
