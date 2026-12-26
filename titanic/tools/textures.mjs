// 텍스처 생성: node textures.mjs  (Chromium 캔버스로 전부 직접 그림)
import {createRequire} from 'module';import fs from 'fs';import {MATS} from './mats.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');const dir=new URL('../textures/',import.meta.url).pathname;
const b=await chromium.launch(),p=await b.newPage({viewport:{width:1240,height:1000}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file://'+new URL('./textures.html',import.meta.url).pathname);const need={};
for(const[k,m]of Object.entries(MATS))if(m.tex){const t=m.tex===1?k:m.tex;need[t]??={};need[t].n||=m.nrm;need[t].a||=m.alpha}
let tot=0;for(const[t,o]of Object.entries(need)){const r=await p.evaluate(([t,n,a])=>make(t,n,a),[t,o.n,o.a]);for(const[s,f]of[[r.c,t+(o.a?'.png':'.jpg')],[r.n,t+'_n.jpg']])if(s){const d=Buffer.from(s.split(',')[1],'base64');tot+=d.length;fs.writeFileSync(dir+f,d)}}
console.log(Object.keys(need).length,'textures',(tot/1e6).toFixed(2)+'MB');if(process.argv[2]){await p.evaluate(()=>sheet());await p.screenshot({path:process.argv[2],fullPage:true})}await b.close();
