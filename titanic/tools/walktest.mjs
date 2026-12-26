// 로봇 보행 검사: 시작점에서 0.3m 격자로 전 구역을 실제 물리로 걸어서 채움
import fs from 'fs';import zlib from 'zlib';import {Physics} from '../src/physics.js';
const D=new URL('../data/',import.meta.url).pathname,m=JSON.parse(fs.readFileSync(D+'ship.json')),b=zlib.gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(D+'ship.pack.json')),'base64')),P=new Physics(m,b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
const S=.3,seen=new Map,K=(i,j,y)=>i*1e7+j*1e4+Math.round((y+12)*3.3);const sp=m.spots[6],st=[Math.round(sp[2]/S),Math.round(sp[3]/S),P.ground(sp[2],sp[3],m.decks[sp[0]].y+.1)];const q=[st];seen.set(K(...st),st);
for(let h=0;h<q.length;h++){const[i,j,y]=q[h];for(const[a,c]of[[1,0],[-1,0],[0,1],[0,-1]]){const x=(i+a)*S,z=(j+c)*S;if(Math.abs(x)>132.5||Math.abs(z)>P.half(x,y)-.42)continue;const mx=(i+a/2)*S,mz=(j+c/2)*S;const g0=P.ground(mx,mz,y);if(g0<y-.5||P.blocked(mx,Math.max(g0,y-.3),mz))continue;const g=P.ground(x,z,g0);if(g<g0-.5||P.blocked(x,g,z))continue;const k=K(i+a,j+c,g);if(!seen.has(k)){const n=[i+a,j+c,g];seen.set(k,n);q.push(n)}}}
const pts=[...seen.values()],by=m.decks.map(()=>[]);for(const p of pts)by[P.deckAt(p[2])].push([p[0]*S,p[1]*S,p[2]]);
console.log('도달 칸',pts.length,'≈',(pts.length*S*S|0)+'㎡',by.map((a,i)=>m.decks[i].e+':'+(a.length*S*S|0)).join(' '));
let bad=0;for(const s of m.spots){const d=Math.min(...by[s[0]].map(p=>Math.hypot(p[0]-s[2],p[1]-s[3])),99),bl=P.blocked(s[2],m.decks[s[0]].y,s[3]);if(d>.6||bl){bad++;console.log('✗ 장소',s[0],s[1],s[2],s[3],'거리',d.toFixed(1),bl?'벽에 낌':'')}}
let rb=0;for(const r of m.rooms){if(/계단|복도/.test(r[5])&&0)continue;const n=by[r[0]].filter(p=>p[0]>r[1]&&p[0]<r[2]&&p[1]>r[3]&&p[1]<r[4]).length;if(n<8&&r[5]!='구명정'){rb++;console.log('✗ 구역',r[0],r[5],r.slice(1,5).map(v=>v.toFixed(1)).join(','),n)}}
let cb=0;for(const c of m.cabs){const n=by[c[0]].filter(p=>p[0]>c[1]+.2&&p[0]<c[2]-.2&&p[1]>c[3]+.4&&p[1]<c[4]-.2).length;if(n<3){cb++;console.log('✗ 객실',c.join(','),n)}}console.log('객실',m.cabs.length,'실패',cb);
console.log('장소 실패',bad,'/',m.spots.length,' 구역 실패',rb,'/',m.rooms.length);process.exitCode=bad+rb+cb?1:0;
