import mall from '../assets/mallMarks.webp'
import sheet from '../assets/retailMarks.webp'
import {loadMarks} from './chains.ts'

// Both the opening district and the full city can create the first sign atlas.
export const retailReady=loadMarks(sheet,mall)
