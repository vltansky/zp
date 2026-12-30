import burger from '../assets/driveBurger.jpg'
import fries from '../assets/driveFries.jpg'
import coffee from '../assets/driveCoffee.jpg'
import {driveMenu} from './driveMenu.ts'
import mall from '../assets/mallMarks.webp'
import sheet from '../assets/retailMarks.webp'
import {loadMarks} from './chains.ts'

// Both the opening district and the full city can create the first sign atlas.
export const foodPhotos={burger,fries,coffee}
export const retailReady=loadMarks(sheet,mall,driveMenu.map(item=>foodPhotos[item.id]))
