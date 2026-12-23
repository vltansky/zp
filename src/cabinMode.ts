import type {Player} from './motion.ts'

// Lighting reads this mode on foot without loading dashboards or engine samples.
export const cabin={on:false}
// Looking back, photos and fixed reference frames keep the outside camera.
export const inCabin=(p:Pick<Player,'drive'|'rear'>,still:boolean)=>cabin.on&&p.drive&&!p.rear&&!still
