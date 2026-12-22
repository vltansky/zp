declare module '*.jpg' {const data:string;export default data}
declare module '*.png' {const data:string;export default data}
declare module '*.webp' {const data:string;export default data}
declare module '*.json' {const data:unknown;export default data}
declare module '*.glb' {const url:string;export default url}
declare module '*?worker' {const worker:new()=>Worker;export default worker}
declare module '*?worker&inline' {const worker:new()=>Worker;export default worker}
declare module '*.mp3' {const url:string;export default url}
