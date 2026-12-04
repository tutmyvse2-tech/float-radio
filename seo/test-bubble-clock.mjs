// Render all five clock faces without a browser, network, or geolocation.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { transform } from 'esbuild';
const source=readFileSync('src/components/BubbleClock.tsx','utf8');
const {code}=await transform(source,{loader:'tsx',format:'cjs',jsx:'transform'});
const module={exports:{}};
new Function('require','module','exports',code)(createRequire(import.meta.url),module,module.exports);
const {CLOCK_STYLES,clockStyle,ClockFace}=module.exports;
assert.deepEqual(CLOCK_STYLES,['minimal','led','analog','flip','date']);assert.equal(clockStyle('bad'),'minimal');
const now=new Date(2026,0,2,13,45,30);
for(const style of CLOCK_STYLES){
 const html=renderToStaticMarkup(React.createElement(ClockFace,{now,style,isEn:false}));
 assert(html.includes(`data-clock-style="${style}"`));assert(html.includes('<time'));assert(!html.includes('<img'));
 if(['led','analog'].includes(style))assert(html.includes('<svg'));
 if(style==='flip')assert(html.includes('fr-bubble-flip-digit'));
 if(style==='minimal')assert(html.includes('13:45'));
 console.log('PASS clock face: '+style);
}
assert(!/fetch\(|navigator\.|geolocation/.test(source.replace(/\/\*\*[\s\S]*?\*\//g,'')));
console.log('PASS clock component has no network or geolocation dependency.');
