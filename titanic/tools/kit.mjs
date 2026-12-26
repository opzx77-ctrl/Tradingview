// 선체 좌표: +x 선수, +y 위(0=수면), +z 우현. 단위 m.
import {MATS} from './mats.mjs';
export const DECKS=[['보트 갑판','Boat Deck',18.4,2.9],['A 갑판 (프롬나드)','A Deck',15.5,2.9],['B 갑판 (브리지)','B Deck',12.75,2.75],['C 갑판 (셸터)','C Deck',10,2.75],['D 갑판 (살롱)','D Deck',6.8,3.2],['E 갑판 (어퍼)','E Deck',4.05,2.75],['F 갑판 (미들)','F Deck',1.45,2.6],['G 갑판 (로어)','G Deck',-1,2.45],['탱크 톱 (기관 구역)','Tank Top',-8.7,7.5]].map(([n,e,y,h])=>({n,e,y,h}));
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ss=t=>(t=cl(t),t*t*(3-2*t));
const half=(x,f0,f1,pf,a0,a1,pa,qa)=>x>f0?14.1*(1-cl((x-f0)/(f1-f0))**pf):x<-a0?14.1*(1-cl((-x-a0)/(a1-a0))**pa)**qa:14.1;
export const Hd=x=>half(x,35,134.5,2.6,60,134.5,3.2,.7),Hw=x=>half(x,35,132.5,1.7,45,122,2,1);
export function H(x,y){const a=Hd(x),w=Hw(x);if(y>=0)return w+(a-w)*ss(y/13);const k=cl(-y/10.5),mid=cl(w/14.1),p=2+6*mid*mid;return w*Math.max(0,1-k**p)**.5}
export const sheer=x=>x>40?2.4*((x-40)/94.5)**2:x<-40?1.2*((-x-40)/94.5)**2:0;
export const CH=12;
const tc=(t,M)=>rgb(t=='#ffffff'&&M.col?M.col:t);
const rgb=h=>Array.isArray(h)?h:h.length==4?[1,2,3].map(i=>parseInt(h[i]+h[i],16)):[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nz=a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
export class Kit{
 constructor(){this.meshes=new Map;this.protos=new Map;this.inst=[];this.walls=[];this.ramps=[];this.floors=[];this.areas=DECKS.map(()=>[]);this.holes=DECKS.map(()=>[]);this.lin=DECKS.map(()=>[]);this.lamps=[];this.rooms=[];this.lifts=[];this.acts=[];this.cabs=[];this.cur=null;this.deck=0;this.s=99173}
 rnd(){return(this.s=this.s*16807%2147483647)/2147483647}
 sink(mat,x,y){const M=MATS[mat];if(!M)throw Error('mat '+mat);let map=this.cur,key=mat;if(!map){map=this.meshes;const d=this.port??(M.ext?-1:this.deck);key=d+'|'+Math.floor(x/(M.ext||this.port?48:CH))+'|'+mat}let s=map.get(key);if(!s)map.set(key,s={mat,deck:this.port??(M.ext?-1:this.deck),p:[],n:[],u:[],t:[],b:[],i:[]});return s}
 vert(s,p,n,u,t,b){s.p.push(...p);s.n.push(...n);s.u.push(...u);s.t.push(...t);s.b.push(...(b||[p[0]+n[0]*.28,p[1]+n[1]*.28,p[2]+n[2]*.28]));return s.p.length/3-1}
 // 평행사변형 면. n = u×v 방향이 앞면
 patch(o,u,v,mat,{tint='#ffffff',uv,seg,uo=0,vo=0,clamp,def}={}){const M=MATS[mat],lu=Math.hypot(...u),lv=Math.hypot(...v);if(lu<1e-4||lv<1e-4)return;if(this.port&&!uv&&!M.fit)for(const[w,l,t]of[[u,lu,M.tile[0]],[v,lv,M.tile[1]]])if(l/t>28){const n=Math.ceil(l/t/28),s=w.map(q=>q/n);for(let i=0;i<n;i++)this.patch(o.map((q,j)=>q+s[j]*i),w===u?s:u,w===u?v:s,mat,{tint,seg,clamp});return}seg??=this.cur?99:M.ext?2:this.port?2.2:.85;let ou=null,ov=0;const nu=Math.max(1,Math.round(lu/seg)),nv=Math.max(1,Math.round(lv/seg)),n=nz(cr(u,v)),T=tc(tint,M),s=this.sink(mat,o[0]+u[0]/2,o[1]),b0=s.p.length/3,iu=Math.min(.28,lu/2)/lu,iv=Math.min(.28,lv/2)/lv;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const a=i/nu,c=j/nv,A=cl(a,iu,1-iu),C=cl(c,iv,1-iv);let p=[0,1,2].map(k=>o[k]+u[k]*a+v[k]*c),b=[0,1,2].map(k=>o[k]+u[k]*A+v[k]*C+n[k]*.28);if(clamp){const h=clamp(p[0]);p[2]=cl(p[2],-h,h);b[2]=cl(b[2],-h+.28,h-.28)}
   let U,V;if(uv){U=uv[0]+(uv[2]-uv[0])*a;V=uv[1]+(uv[3]-uv[1])*c}else if(M.fit){U=(uo+a*lu)/M.tile[0];V=c}else if(clamp){U=p[0]/M.tile[0];V=p[2]/M.tile[1]}else{U=(uo+a*lu)/M.tile[0];V=(vo+c*lv)/M.tile[1]}
   if(ou===null){ou=Math.floor(U);ov=Math.floor(V)}this.vert(s,p,n,[U-ou,V-ov],T,b)}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=b0+j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;if(clamp){const z=k=>s.p[k*3+2];if(Math.abs(z(a)-z(c))<1e-4&&Math.abs(z(b)-z(d))<1e-4)continue}s.i.push(a,b,d,a,d,c)}}
 box(x0,y0,z0,x1,y1,z1,mat,o={}){const f=o.faces||'nsewud',P=(a,b,c)=>this.patch(a,b,c,mat,{uo:a[0]+a[2],...o}),X=x1-x0,Y=y1-y0,Z=z1-z0;
  if(f.includes('s'))P([x0,y0,z1],[X,0,0],[0,Y,0]);if(f.includes('n'))P([x1,y0,z0],[-X,0,0],[0,Y,0]);if(f.includes('e'))P([x1,y0,z1],[0,0,-Z],[0,Y,0]);if(f.includes('w'))P([x0,y0,z0],[0,0,Z],[0,Y,0]);if(f.includes('u'))P([x0,y1,z1],[X,0,0],[0,0,-Z]);if(f.includes('d'))P([x0,y0,z0],[X,0,0],[0,0,Z])}
 bx(cx,y,cz,w,h,d,mat,o){this.box(cx-w/2,y,cz-d/2,cx+w/2,y+h,cz+d/2,mat,o)}
 tri(s,a,b,c){s.i.push(a,b,c)}
 // 회전체: prof=[[r,y],...] 아래→위
 lathe(x,y,z,prof,mat,{n=10,tint='#ffffff',ax='y',sx=1,sz=1,a0=0,a1=Math.PI*2,smooth=1,ur=1}={}){const M=MATS[mat],T=tc(tint,M),s=this.sink(mat,x,y),b0=s.p.length/3;const A=(p)=>ax=='y'?[x+p[0]*sx,y+p[1],z+p[2]*sz]:ax=='x'?[x+p[1],y+p[0],z+p[2]]:[x+p[0],y+p[2],z+p[1]],N=p=>nz(ax=='y'?[p[0]/sx,p[1],p[2]/sz]:ax=='x'?[p[1],p[0],p[2]]:[p[0],p[2],p[1]]);let L=0,m=prof.length;const fl=ax!='y';
  for(let j=0;j<m;j++){const a=prof[Math.max(0,j-1)],b=prof[Math.min(m-1,j+1)],dr=b[0]-a[0],dy=b[1]-a[1];if(j)L+=Math.hypot(prof[j][0]-prof[j-1][0],prof[j][1]-prof[j-1][1]);const l=Math.hypot(dr,dy)||1;for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n,c=Math.cos(t),q=Math.sin(t);this.vert(s,A([c*prof[j][0],prof[j][1],q*prof[j][0]]),N([c*dy/l,-dr/l,q*dy/l]),M.dbl||M.tile[0]==1&&M.tex?[i/n*4*ur,j/(m-1)]:[t*Math.max(.02,Math.max(...prof.map(p=>p[0])))/M.tile[0],L/M.tile[1]],T)}}
  for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){const a=b0+j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;fl?s.i.push(a,b,d,a,d,c):s.i.push(a,d,b,a,c,d)}}
 cyl(x,y,z,r0,r1,h,mat,o={}){this.lathe(x,y,z,[[r0,0],[r1,h]],mat,o);if(o.cap!==0){this.disc(x,y,z,r1,mat,{...o,off:h});if(o.cap==2)this.disc(x,y,z,r0,mat,{...o,off:0,flip:1})}}
 disc(x,y,z,r,mat,{n=10,tint='#ffffff',ax='y',off=0,flip,uv01,sx=1,sz=1}={}){const s=this.sink(mat,x,y),T=tc(tint,MATS[mat]),d=flip?-1:1,nn=ax=='y'?[0,d,0]:ax=='x'?[d,0,0]:[0,0,d],P=(c,q)=>ax=='y'?[x+c*r*sx,y+off,z+q*r*sz]:ax=='x'?[x+off,y+c*r,z+q*r]:[x+c*r,y+q*r,z+off],UV=(c,q)=>ax=='x'?[.5+q*.5*d,.5+c*.5]:[.5+c*.5*(ax=='z'?d:1),.5+q*.5],c0=this.vert(s,P(0,0),nn,[.5,.5],T);for(let i=0;i<=n;i++){const t=i/n*Math.PI*2,c=Math.cos(t),q=Math.sin(t);this.vert(s,P(c,q),nn,UV(c,q),T)}for(let i=0;i<n;i++){const a=c0+1+i,b=a+1,f=(ax!='y')!==!!flip;f?s.i.push(c0,a,b):s.i.push(c0,b,a)}}
 ball(x,y,z,r,mat,o={}){const m=o.m||6,pr=[];for(let j=0;j<=m;j++){const t=-Math.PI/2+j/m*Math.PI*(o.half?.5:1)+(o.half?Math.PI/2:0);pr.push([Math.max(1e-3,Math.cos(t)*r),Math.sin(t)*r*(o.sy||1)])}this.lathe(x,y,z,pr,mat,o)}
 tube(pts,r,mat,{n=6,tint='#ffffff'}={}){const s=this.sink(mat,pts[0][0],pts[0][1]),T=tc(tint,MATS[mat]),b0=s.p.length/3,m=pts.length;let L=0;for(let j=0;j<m;j++){const d=nz(sub(pts[Math.min(m-1,j+1)],pts[Math.max(0,j-1)])),a=nz(cr(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),b=cr(d,a);if(j)L+=Math.hypot(...sub(pts[j],pts[j-1]));for(let i=0;i<=n;i++){const t=i/n*Math.PI*2,q=[0,1,2].map(k=>a[k]*Math.cos(t)+b[k]*Math.sin(t));this.vert(s,[0,1,2].map(k=>pts[j][k]+q[k]*r),q,[i/n,L],T)}}for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){const a=b0+j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;s.i.push(a,b,d,a,d,c)}}
 proto(name,fn,col=[]){this.cur=new Map;fn(this);this.protos.set(name,{m:this.cur,col});this.cur=null}
 put(name,x,y,z,rot=0,{s=1,tint='#ffffff',ext,col=1,lit,dyn,ex}={}){const P=this.protos.get(name);if(!P)throw Error('proto '+name);if(!Array.isArray(s))s=[s,s,s];this.inst.push({name,x,y,z,rot,s,tint:rgb(tint),deck:this.port??(ext?-1:this.deck),lit,dyn,ex,d0:this.deck});if(col)for(const c of P.col){const C=Math.cos(rot),S=Math.sin(rot);let a=[1e9,1e9,-1e9,-1e9];for(const[X,Z]of[[c[0],c[1]],[c[2],c[1]],[c[0],c[3]],[c[2],c[3]]]){const px=x+(X*C*s[0]+Z*S*s[2]),pz=z+(-X*S*s[0]+Z*C*s[2]);a=[Math.min(a[0],px),Math.min(a[1],pz),Math.max(a[2],px),Math.max(a[3],pz)]}this.col(a[0],y+(c[5]||0)*s[1],a[1],a[2],y+c[4]*s[1],a[3],c[4]>.35?3:1)}}
 col(x0,y0,z0,x1,y1,z1,f=3){this.walls.push([x0,y0,z0,x1,y1,z1,f])}
 lamp(x,y,z,I=3,fire=0){this.lamps.push([x,y,z,I,fire])}
 area(d,x0,x1,z0,z1,o={}){this.areas[d].push({x0,x1,z0,z1,...o})}
 hole(d,x0,x1,z0,z1,m){this.holes[d].push({x0,x1,z0,z1,m})}
 lining(d,x0,x1,side,mat){this.lin[d].push({x0,x1,side,mat})}
 name(d,x0,x1,z0,z1,n,i,k){this.rooms.push({d,x0,x1,z0,z1,n,i,k})}
 // 축 정렬 벽. a=+쪽 면 재질, b=-쪽 면 재질. op=[중심,폭,종류(d|o|w),sill,top,문재질]
 wall(x0,z0,x1,z1,y,h,a,b,op=[],{t=.12,trim='#6b4a2c',col=3,ra=0,rb=0}={}){const ax=z0===z1,s0=ax?Math.min(x0,x1):Math.min(z0,z1),s1=ax?Math.max(x0,x1):Math.max(z0,z1),c=ax?z0:x0,T=t/2;if(s1-s0<.02)return;
  const sl=(p,q,lo,hi)=>{if(q-p<.01||hi-lo<.01)return;const v0=lo/h,v1=hi/h;for(const[m,sg]of[[a,1],[b,-1]]){if(!m)continue;const M=MATS[m],TT=T-(sg>0?ra:rb),f=sg>0===ax?1:-1,A=f>0?p:q,o=ax?[A,y+lo,c+sg*TT]:[c+sg*TT,y+lo,A],u=ax?[f*(q-p),0,0]:[0,0,f*(q-p)],uv=[A/M.tile[0]*f,M.fit?v0:lo/M.tile[1],(A+f*(q-p))/M.tile[0]*f,M.fit?v1:hi/M.tile[1]];this.patch(o,u,[0,hi-lo,0],m,{uv})}
   const B=ax?[p,y+lo,c-T,q,y+hi,c+T]:[c-T,y+lo,p,c+T,y+hi,q];return B};
  const add=(B,f)=>B&&this.col(...B,f);let at=s0;const O=op.map(o=>({c:o[0],w:o[1],k:o[2]||'o',lo:o[2]=='w'?o[3]??.9:0,hi:o[2]=='w'?o[4]??2.2:o[2]=='d'?2.08:o[3]||2.3,m:o[5]})).filter(o=>o.c-o.w/2>=s0-.01&&o.c+o.w/2<=s1+.01).sort((p,q)=>p.c-q.c);
  for(const o of O){const p=o.c-o.w/2,q=o.c+o.w/2;add(sl(at,p,0,h),col);add(sl(p,q,o.hi,h),2);if(o.lo)add(sl(p,q,0,o.lo),col);const m=a||b,E=MATS[m]?.ext,W=E?'xwood':'wood';
   if(o.k=='w'){const g=o.m||(E?'xglass':'glass');for(const sg of o.m?[1,-1]:[1]){const f=(sg>0)===ax?1:-1,A=f>0?p:q;this.patch(ax?[A,y+o.lo,c+sg*.01]:[c+sg*.01,y+o.lo,A],ax?[f*o.w,0,0]:[0,0,f*o.w],[0,o.hi-o.lo,0],g,{seg:99,uv:[0,0,Math.max(1,Math.round(o.w/1.2)),1]})}ax?this.col(p,y+o.lo,c-T,q,y+o.hi,c+T,1):this.col(c-T,y+o.lo,p,c+T,y+o.hi,q,1)}
   const J=T+.03,k=.07,bx=(p0,q0,l,u)=>ax?this.box(p0,y+l,c-J,q0,y+u,c+J,W,{tint:trim,seg:99}):this.box(c-J,y+l,p0,c+J,y+u,q0,W,{tint:trim,seg:99});bx(p-k,p,o.lo,o.hi+k);bx(q,q+k,o.lo,o.hi+k);bx(p,q,o.hi,o.hi+k);if(o.lo)bx(p-k,q+k,o.lo-k,o.lo);at=q}
  add(sl(at,s1,0,h),col)}
 // 안이 비지 않은 구조물(케이싱): 바깥면만
 block(x0,x1,z0,z1,y,h,m){this.box(x0,y,z0,x1,y+h,z1,m,{faces:'nsew'});this.col(x0,y,z0,x1,y+h,z1)}
 // 갑판 바닥/천장 확정
 solve(){DECKS.forEach((D,d)=>{this.deck=d;const A=this.areas[d],Ho=this.holes[d],Up=d?this.holes[d-1]:[],xs=new Set,zs=new Set;for(const r of[...A,...Ho,...Up]){xs.add(r.x0).add(r.x1);zs.add(r.z0).add(r.z1)}const f=s=>[...s].sort((a,b)=>a-b).filter((v,i,a)=>!i||v-a[i-1]>.004),X=f(xs),Z=f(zs),at=(L,x,z)=>{for(let i=L.length-1;i>=0;i--){const r=L[i];if(x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1)return i}return-1};
   const nx=X.length-1,nzz=Z.length-1,F=[],C=[];for(let j=0;j<nzz;j++)for(let i=0;i<nx;i++){const x=(X[i]+X[i+1])/2,z=(Z[j]+Z[j+1])/2,a=at(A,x,z);F.push(a<0||at(Ho,x,z)>=0||A[a].nof?-1:a);C.push(a<0||!A[a].c||at(Up,x,z)>=0&&!(A[a].ch>D.h)?-1:a)}
   const merge=(G,cb)=>{const U=new Uint8Array(G.length);for(let j=0;j<nzz;j++)for(let i=0;i<nx;i++){const k=j*nx+i;if(U[k]||G[k]<0)continue;let w=1,h=1;while(i+w<nx&&G[k+w]===G[k]&&!U[k+w])w++;o:while(j+h<nzz){for(let q=0;q<w;q++)if(G[k+h*nx+q]!==G[k]||U[k+h*nx+q])break o;h++}for(let q=0;q<h;q++)U.fill(1,k+q*nx,k+q*nx+w);cb(A[G[k]],X[i],X[i+w],Z[j],Z[j+h])}};
   const chop=(x0,x1,fn)=>{for(let a=x0;a<x1-1e-6;){const b=Math.min(x1,(Math.floor(a/CH+1e-6)+1)*CH);fn(a,b);a=b}};
   merge(F,(r,x0,x1,z0,z1)=>{const y=D.y+(r.dy||0);this.floors.push([x0,x1,z0,z1,y]);this.col(x0,y-.12,z0,x1,y,z1,2);chop(x0,x1,(a,b)=>this.patch([a,y,z1],[b-a,0,0],[0,0,z0-z1],r.f||'lino2',{clamp:x=>H(x,y)-.03,tint:r.ft||'#ffffff'}))});
   merge(C,(r,x0,x1,z0,z1)=>{const y=D.y+(r.ch||D.h-.14);chop(x0,x1,(a,b)=>this.patch([a,y,z0],[b-a,0,0],[0,0,z1-z0],r.c,{clamp:x=>H(x,y)-.03,tint:r.ct||'#ffffff'}));if(d>7||r.ch>D.h)this.col(x0,y,z0,x1,y+.12,z1,2)});
   // 구멍 테두리
   const isH=(i,j)=>i>=0&&j>=0&&i<nx&&j<nzz&&at(Ho,(X[i]+X[i+1])/2,(Z[j]+Z[j+1])/2)>=0,T=.3;this.deck=Math.min(d+1,8);
   for(let j=0;j<nzz;j++)for(let i=0;i<nx;i++)if(isH(i,j)){const y=D.y-T,m=Ho[at(Ho,(X[i]+X[i+1])/2,(Z[j]+Z[j+1])/2)].m||'ceilw';if(m=='-')continue;if(!isH(i-1,j))this.patch([X[i],y,Z[j+1]],[0,0,Z[j]-Z[j+1]],[0,T,0],m,{vo:0});if(!isH(i+1,j))this.patch([X[i+1],y,Z[j]],[0,0,Z[j+1]-Z[j]],[0,T,0],m);if(!isH(i,j-1))this.patch([X[i],y,Z[j]],[X[i+1]-X[i],0,0],[0,T,0],m);if(!isH(i,j+1))this.patch([X[i+1],y,Z[j+1]],[X[i]-X[i+1],0,0],[0,T,0],m)}
   // 선체 안쪽 벽
   this.deck=d;const L=this.lin[d],lx=f(new Set(L.flatMap(r=>[r.x0,r.x1])));for(const s of[1,-1])for(let i=0;i<lx.length-1;i++){const xm=(lx[i]+lx[i+1])/2;let r=null;for(const q of L)if(xm>q.x0&&xm<q.x1&&(!q.side||q.side===s))r=q;if(!r||!r.mat)continue;const ch=r.ch||D.h-.1,M=MATS[r.mat],st=Math.max(1,Math.round((lx[i+1]-lx[i])/1.5));for(let k=0;k<st;k++){const a=lx[i]+(lx[i+1]-lx[i])*k/st,b=lx[i]+(lx[i+1]-lx[i])*(k+1)/st;this.skin(a,b,D.y,D.y+ch,s,r.mat,ch)}}
  })}
 skin(a,b,y0,y1,s,mat,ch){const M=MATS[mat],n=3,T=[255,255,255];const S=this.sink(mat,(a+b)/2,y0),b0=S.p.length/3,P=(x,y)=>[x,y,s*(H(x,y)-.1)];const nn=nz(cr(sub(P(b,(y0+y1)/2),P(a,(y0+y1)/2)),sub(P(a,y1),P(a,y0)))).map(v=>v*(s>0?-1:1));const g=s<0&&this.gates&&this.gates.find(g=>g.x-g.w/2<b&&g.x+g.w/2>a&&g.y<y1-.05&&g.y+g.h>y0+.05);if(g){const xs=[a,...[g.x-g.w/2,g.x+g.w/2].filter(v=>v>a+1e-3&&v<b-1e-3),b],ys=[y0,...[g.y+g.h/2,g.y+g.h].filter(v=>v<y1-1e-3),y1],V=(x,y)=>{const p=P(x,y);return this.vert(S,p,nn,[x/M.tile[0]*-s-Math.floor(a/M.tile[0]*-s),(y-y0)/(M.fit?ch:M.tile[1])],T,[p[0]+nn[0]*.3,cl(p[1],y0+.25,y1-.25),p[2]+nn[2]*.3])};for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){if(Math.abs((xs[i]+xs[i+1])/2-g.x)<g.w/2&&(ys[j]+ys[j+1])/2<g.y+g.h)continue;const q=V(xs[i],ys[j]),r=V(xs[i+1],ys[j]),t=V(xs[i],ys[j+1]),u=V(xs[i+1],ys[j+1]);S.i.push(q,r,u,q,u,t)}return}for(let j=0;j<=n;j++)for(const x of[a,b]){const y=y0+(y1-y0)*j/n,p=P(x,y);this.vert(S,p,nn,[x/M.tile[0]*-s-Math.floor(a/M.tile[0]*-s),(y-y0)/(M.fit?ch:M.tile[1])],T,[p[0]+nn[0]*.3,cl(p[1],y0+.25,y1-.25),p[2]+nn[2]*.3])}for(let j=0;j<n;j++){const q=b0+j*2;s>0?S.i.push(q,q+3,q+1,q,q+2,q+3):S.i.push(q,q+1,q+3,q,q+3,q+2)}}
}
