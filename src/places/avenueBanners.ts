import type {Place} from './place.ts'
import {behindBanner} from '../sobornyiAds2016.ts'

// Соборний, 161 and 177, Металургів, 15: blank masonry behind the wall cloths
// of August 2016 (docs/places/sobornyi-ads-2016.md). №155 has its own place.
export const place:Place={name:'avenueBanners',buildings:[162939770,163559967,163559989].map(id=>[id,{covered:behindBanner}] as const)}
