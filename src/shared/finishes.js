// Each finish has its own real paint palette so a vehicle's existing paint
// value survives the mechanic, autosaves and even old backup readers.
export const finishes=[
  {name:'Gloss',cost:0,paints:[0x8e1717,0x2a5aa8,0x2f4f3a,0xd4651c,0xb8bcc0,0xf1f1ee,0x16171a]},
  {name:'Satin',cost:10,paints:[0xb62d42,0x275b87,0x387e74,0xd97035,0x909fae,0xeae4da,0x343542]},
  {name:'GT stripes',cost:20,paints:[0xc41423,0x104dbc,0x006e5c,0xfb551b,0x8e9bac,0xeceff8,0x141421]}
];
export const finishOf=paint=>finishes.find(f=>f.paints.includes(paint)) || finishes[0];
