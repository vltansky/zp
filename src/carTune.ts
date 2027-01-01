// Kept without imports: the start screen reads the driven axle from here and
// must not pull in the city that handling.ts needs.
// Arcade tuning in garage order. The shorter Tavria responds sooner.
const cars=[
  {wheelbase:2.42,power:.97,steering:1,drive:'rear'},
  {wheelbase:2.56,power:1,steering:1,drive:'front'},
  {wheelbase:2.32,power:.9,steering:1.08,drive:'front'},
  {wheelbase:2.52,power:1.08,steering:.94,drive:'front'},
  {wheelbase:2.16,power:.75,steering:1.02,drive:'rear'},
  {wheelbase:2.02,power:.66,steering:1.05,drive:'rear'},
  {wheelbase:2.52,power:1.03,steering:.99,drive:'front'}
] as const
type Tune={wheelbase:number;power:number;steering:number;drive:'rear'|'front'|'all'}
// The VIP cars by street model. Their long wheelbase and driven axles are real,
// the power stays at the best of the garage: a pass must not win a race.
const guests=new Map<number,Tune>([
  [14,{wheelbase:2.83,power:1.08,steering:.99,drive:'rear'}],
  [15,{wheelbase:2.846,power:1.08,steering:.95,drive:'all'}]
])
export const tuneOf=(model:number,street?:number):Tune=>guests.get(street??-1)??cars[model]
