import {inner} from './zavodskaMarket.ts'

// Trading rows outside a mapped market ground. Keep the imported footprint.
export const standaloneMarketRows=new Set([
  inner, // Covered row inside the Zavodska market
  476436599 // Beside ATB, see docs/places/makovskoho-market.md
])
