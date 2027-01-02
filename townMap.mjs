// The map of data/towns/extract.mjs with the street network of street.mjs on it.
// Every reader joins the two files here, so the game and its checks agree.
export function joinStreet(map,street){
  const wired=new Set(street.trolley)
  return {...map,signals:street.signals,details:[...map.details??[],...street.details],
    roads:map.roads.map(r=>wired.has(r.id)&&!r.trolley?{...r,trolley:r.oneway?'forward':'both'}:r)}
}
