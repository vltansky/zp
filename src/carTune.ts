// Kept without imports: the start screen reads the driven axle from here and
// must not pull in the city that handling.ts needs.
// Arcade tuning in garage order. The shorter Tavria responds sooner.
// `road` is the tune of free driving. `launch` is the pull off the line and
// `stop` the pedal in m/s², `power` the engine per kilogram in W/kg, `top` in
// m/s, `grip` the cornering limit in m/s², `scrub` the speed a full bend
// costs, `soft` how far the body leans.
// Livelier than the real cars, which need 12 to 30 s to 100 km/h, in their order.
type Road={launch:number;power:number;top:number;stop:number;grip:number;soft:number;scrub:number}
const swift:Road={launch:7.6,power:130,top:47,stop:11,grip:15.5,soft:0.8,scrub:2.6}
const cars=[
  {wheelbase:2.42,power:.97,steering:1,drive:'rear',
    road:{launch:5.2,power:72,top:42,stop:9.2,grip:13.2,soft:1.25,scrub:2.6}},
  {wheelbase:2.56,power:1,steering:1,drive:'front',
    road:{launch:5.4,power:80,top:43,stop:9.8,grip:14.4,soft:0.9,scrub:2.5}},
  {wheelbase:2.32,power:.9,steering:1.08,drive:'front',
    road:{launch:5.1,power:74,top:41,stop:9.5,grip:13.8,soft:1.05,scrub:2.5}},
  {wheelbase:2.52,power:1.08,steering:.94,drive:'front',
    road:{launch:5.6,power:90,top:46,stop:10.2,grip:14.2,soft:1,scrub:2.6}},
  {wheelbase:2.16,power:.75,steering:1.02,drive:'rear',
    road:{launch:4.6,power:63,top:36,stop:8.6,grip:12.4,soft:1.2,scrub:2.5}},
  {wheelbase:2.02,power:.66,steering:1.05,drive:'rear',
    road:{launch:4.3,power:55,top:32,stop:8.2,grip:12,soft:1.25,scrub:2.4}},
  {wheelbase:2.52,power:1.03,steering:.99,drive:'front',
    road:{launch:5.5,power:86,top:45,stop:10,grip:14.3,soft:0.95,scrub:2.6}}
] as const
type Tune={wheelbase:number;power:number;steering:number;drive:'rear'|'front'|'all';road:Road}
// The VIP cars by street model. Their long wheelbase and driven axles are real,
// the power stays at the best of the garage: a pass must not win a race.
const guests=new Map<number,Tune>([
  [14,{wheelbase:2.83,power:1.08,steering:.99,drive:'rear',road:swift}],
  [15,{wheelbase:2.846,power:1.08,steering:.95,drive:'all',road:swift}]
])
export const tuneOf=(model:number,street?:number):Tune=>guests.get(street??-1)??cars[model]
