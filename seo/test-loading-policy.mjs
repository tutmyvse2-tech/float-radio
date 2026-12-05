import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
async function load(entry) {
  const result=await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'cjs',packages:'external'});
  const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);return mod.exports;
}
let live=0,maximum=0,created=0;
class TestAudio extends EventTarget {
  src=''; muted=false; volume=0; preload=''; running=false;
  constructor(){super();created++;}
  load(){if(!this.src || this.running)return;this.running=true;live++;maximum=Math.max(maximum,live);setTimeout(()=>this.dispatchEvent(new Event(this.src.includes('bad')?'error':'canplay')),8);}
  pause(){if(this.running){live--;this.running=false;}}
  removeAttribute(name){if(name==='src')this.src='';}
}
globalThis.Audio=TestAudio;
const api=await load('src/services/radioApi.ts');
const same=api.probeAudioStreamCached('https://audio.invalid/same');
assert.equal(api.probeAudioStreamCached('https://audio.invalid/same'),same);
const jobs=Array.from({length:18},(_,i)=>api.probeAudioStreamCached('https://audio.invalid/'+i));
assert.deepEqual(await Promise.all(jobs),Array(18).fill(true));assert.equal(await same,true);
assert.equal(maximum,4);assert.equal(live,0);assert.equal(created,19);
assert.equal(await api.probeAudioStreamCached('https://audio.invalid/same'),true);assert.equal(created,19);
assert.equal(await api.probeAudioStreamCached('https://audio.invalid/bad'),false);
assert.equal(await api.probeAudioStreamCached('http://audio.invalid/insecure'),false);
console.log('PASS shared cap=4, queued completion, in-flight dedup, cache, failed/insecure probes and cleanup (synthetic audio events, not external availability).');
let requests=0;globalThis.fetch=async()=>{requests++;throw Error('No AI networking permitted in this test')};
const ai=await load('src/services/aiProxy.ts');
const station={id:'test',name:'Test',url:'https://audio.invalid/test',genre:'jazz',country:'US',countryName:'United States',favicon:'',bitrate:128};
assert.equal(await ai.fetchAiStationDescription(station,'en'),null);
assert.equal(await ai.fetchAiTrackInfo({raw:'Artist - Title',artist:'Artist',title:'Title',timestamp:1},station,'en'),null);
assert.equal(await ai.fetchAiRecommendations({station}),null);assert.equal(requests,0);
const {onRequest}=await import('../functions/api/ai/[[path]].js');
for(const suffix of ['describe-station','track-info','recommend']) {
  const response=await onRequest({request:new Request('https://radio.invalid/api/ai/'+suffix,{method:'POST',body:'{}'}),env:{}});
  assert.equal(response.status,503);assert.equal((await response.json()).error,'ai_paused');
}
const health=await onRequest({request:new Request('https://radio.invalid/api/ai/health'),env:{}});assert.equal((await health.json()).enabled,false);assert.equal(requests,0);
console.log('PASS client AI helpers and public endpoint make zero upstream requests; health reports disabled, no model/key/billing changes.');
const derivatives=JSON.parse(fs.readFileSync('seo/loading-derivatives.json','utf8'));
for(const item of derivatives){assert(fs.existsSync(item.source));assert(fs.existsSync(item.output));assert.equal(fs.statSync(item.output).size,item.bytes);assert(item.bytes<item.sourceBytes);}
assert.equal(derivatives.length,75);
const feature=fs.readFileSync('src/components/FeaturedStations.tsx','utf8');assert(feature.includes('artworkReady.has'));assert(feature.includes('rootMargin:'));assert(feature.includes('connection?.saveData'));assert(feature.includes('document.hidden'));assert(!feature.includes('index * 650'));
const generator=fs.readFileSync('seo/generate-home-shell.mjs','utf8');assert(generator.includes('seo-shell-noscript'));assert(generator.includes('html.fr-shell-pending body{width:100%;height:100%;overflow:hidden}'));
console.log('PASS 75 lighter derivatives with original files retained; viewport/SaveData/visibility guards and no-JS shell fallback.');
