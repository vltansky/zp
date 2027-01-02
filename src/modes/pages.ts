import type {ModeId} from './list.ts'
import type {PageMode} from './page.ts'

/** The page's side of every mode, loaded only where the mode is open. */
export const pages:Record<ModeId,()=>Promise<PageMode>>={
  football:()=>import('../fiveaside/page.ts').then(m=>m.football),
  snowfight:()=>import('../snowfight/page.ts').then(m=>m.snowfight),
  paintball:()=>import('../paintball/page.ts').then(m=>m.paintball)
}
