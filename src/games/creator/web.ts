import type {creator} from './index.ts'

// Only web builds have a shared catalog. Keep the editor and bot out of offline bundles.
export const workshop:{load?:()=>Promise<{creator:typeof creator}>}={}
