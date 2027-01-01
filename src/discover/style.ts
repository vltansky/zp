// Loaded with the discoveries. Colours are the tokens of game.css.
export const style=`
#found{position:absolute;left:50%;translate:-50% 0;top:max(var(--pad),var(--matchday-below,0px));max-width:min(320px,60vw);min-height:0;justify-content:flex-start;gap:11px;padding:9px 15px 10px 12px;border:1px solid var(--line);border-radius:16px;background:var(--panel);text-align:left;box-shadow:0 2px 12px #0005}
#ui:has(#goal:not([hidden]),#fireworkStatus:not([hidden])) #found{top:max(calc(var(--pad) + 54px),var(--matchday-below,0px))}
#ui:has(#goal:not([hidden])):has(:is(#fairHint,#release)) #found{top:calc(var(--pad) + 140px)}
@media(max-width:900px){#found{top:calc(var(--pad) + 54px)}}
#found[hidden]{display:none}
#found svg{flex:none;width:22px;height:22px;color:var(--accent)}
#found small{display:block;color:var(--muted);font-size:.78rem;font-variant-numeric:tabular-nums}
#found b{font-weight:640;line-height:1.25}
.touchUi #ui #found{top:calc(var(--top) + 142px);width:max-content;max-width:min(340px,92vw)}
.touchUi #ui:has(#goal:not([hidden])) #found{top:calc(var(--top) + 158px)}
.touchUi #ui:has(#phoneFeed:not(:empty)) #found{top:calc(var(--top) + 240px)}
body:is(.clean,.photograph,.gaming,.learning) #found,body:has(dialog[open]) #found{visibility:hidden}
#foundSaid{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#finds{width:min(560px,95vw);max-height:88dvh;border-radius:16px}
#finds[open]{display:flex;flex-direction:column}
#finds>header{align-items:flex-start;gap:14px;padding:18px 16px 10px 22px}
#finds h2{font-size:1.4rem;line-height:1.2}
#finds .eyebrow{margin:0 0 3px;color:var(--accent);font-size:.82rem;font-weight:600;font-variant-numeric:tabular-nums}
#finds .body{overflow:auto;min-height:0;padding:0 22px 18px;overscroll-behavior:contain;touch-action:pan-y}
#finds .body>p{margin:0 0 11px;color:var(--ink);font-size:1.02rem;line-height:1.55;max-width:60ch}
#finds figure{margin:0 0 14px}
#finds figure img{display:block;width:100%;height:auto;max-height:44dvh;object-fit:contain;border-radius:11px;background:#0004}
#finds figcaption{margin-top:5px;color:var(--muted);font-size:.78rem;line-height:1.4}
#finds figcaption a{color:inherit}
#finds .body>.source{color:var(--muted);font-size:.84rem}
#finds .source a{color:inherit}
#finds .try{margin:14px 0;padding:11px 14px;border:1px solid var(--line);border-radius:11px}
#finds .try p{margin:3px 0 4px;color:var(--muted);font-size:.92rem;line-height:1.4}
#finds .try button{color:var(--accent);gap:8px;padding-left:0}
#finds .try svg{width:20px;height:20px}
#finds .acts{display:flex;flex-wrap:wrap;gap:4px 22px;margin-top:6px}
#finds .acts svg{width:19px;height:19px;color:var(--accent)}
#finds h3{margin:14px 0 2px;color:var(--muted);font-size:.86rem;font-weight:600}
#finds :is(ol,ul){list-style:none;margin:6px -10px 10px;padding:0}
#finds li>*{display:grid;grid-template-columns:30px 1fr;gap:12px;justify-content:stretch;align-items:center;width:100%;padding:8px 10px;border-radius:9px;text-align:left}
#finds li svg{width:22px;height:22px;color:var(--accent)}
#finds li b{display:block;font-weight:620}
#finds li small{display:block;color:var(--muted);line-height:1.35;font-size:.86rem}
#finds li .seen svg{color:#9df5cc}
#finds .stops{margin:2px 0 6px}
#finds .stops li{display:grid;grid-template-columns:30px 1fr auto;gap:12px;align-items:center;min-height:40px;padding:0 10px}
#finds .stops li>*{display:block;width:auto;padding:0}
#finds .stops li>b{color:var(--accent);font-variant-numeric:tabular-nums}
#finds .stops li>button{display:grid;place-items:center;width:40px;min-height:40px}
#finds .when{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0 12px}
#finds .when label{border:0;padding:0;display:grid;gap:4px;justify-items:start;color:var(--muted);font-size:.86rem}
#finds .when label[hidden]{display:none}
#finds .when select,#finds .when input,#finds .link{min-height:42px;padding:0 11px;border:1px solid var(--line);border-radius:9px;background:#0003;color:var(--ink);font:inherit;color-scheme:dark}
#finds .link{width:100%;margin-bottom:6px;font-size:.88rem;color:var(--muted)}
#finds label{border-top:1px solid var(--line);padding-top:10px}
@media(prefers-reduced-motion:no-preference){#found{animation:hintIn .3s ease-out}}
`
