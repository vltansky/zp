// WebGL 2 reached iOS in Safari 15. esbuild lowers what it can for that
// floor, e.g. the static blocks in Three. Lookbehind cannot be lowered and
// only moves the SyntaxError to load time, so qa/oldSafari.spec.ts bans it.
export const browserTarget=['es2022','safari15']
