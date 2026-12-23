// Events that carry user activation in WebKit. iOS ignores resume() from
// pointerdown and from anything after an await ("not processing user gesture").
export const audioGestures=['pointerup','touchend','click','keydown'] as const
