// 1인칭 손: 음함수(SDF) → surface nets 메시. 오른손, 손등 위(+y), 손가락 −z, 엄지 −x. 내부 단위 cm.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),D=Math.PI/180,mix=(a,b,t)=>a+(b-a)*t;
const nz=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)},cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
const cap=(p,a,b,r0,r1)=>{const x=p[0]-a[0],y=p[1]-a[1],z=p[2]-a[2],u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],t=cl((x*u+y*v+z*w)/(u*u+v*v+w*w));return Math.hypot(x-u*t,y-v*t,z-w*t)-(r0+(r1-r0)*t)};
// 손가락: 뿌리, 벌림각, 마디 길이, 반지름, 굽힘각
const F=(b,a,L,R,C)=>{const pts=[b],dir=[],up=[];let c=0,p=b;for(let i=0;i<3;i++){c+=C[i]*D;const d=[Math.sin(a*D)*Math.cos(c),-Math.sin(c),-Math.cos(a*D)*Math.cos(c)];p=p.map((v,k)=>v+d[k]*L[i]);pts.push(p);dir.push(d);up.push([Math.sin(a*D)*Math.sin(c),Math.cos(c),-Math.cos(a*D)*Math.sin(c)])}return{pts,dir,up,R}};
const POSE={
 relax:{f:[F([-2.95,.05,-9.1],-5,[4.3,2.5,1.75],[.98,.86,.78,.64],[20,26,16]),F([-.95,.25,-9.6],-1,[4.8,2.9,1.8],[1,.88,.8,.66],[25,31,18]),F([1.05,.12,-9.1],3,[4.4,2.7,1.8],[.95,.83,.76,.62],[30,34,20]),F([2.85,-.15,-8.2],9,[3.4,2,1.6],[.84,.72,.66,.54],[34,34,20])],t:[[-2.1,-.7,-2.2],[-4.3,-1.5,-5.6],[-5,-2.1,-8.6],[-4.75,-2.55,-11]]},
 point:{f:[F([-2.95,.1,-9.1],-2,[4.4,2.6,1.8],[.98,.86,.78,.64],[3,7,4]),F([-.95,.2,-9.5],0,[4.6,2.8,1.8],[1,.9,.82,.68],[58,84,48]),F([1.05,.05,-9],2,[4.2,2.6,1.8],[.95,.85,.78,.64],[62,86,50]),F([2.85,-.2,-8.1],5,[3.3,2,1.6],[.84,.74,.68,.56],[64,84,50])],t:[[-2.1,-.9,-2.2],[-3.7,-2.4,-5.4],[-2.7,-3.5,-8],[-.7,-3.9,-9.4]]}};
POSE.glass={f:[F([-2.95,.05,-9.1],-3,[4.3,2.5,1.75],[.98,.86,.78,.64],[38,46,30]),F([-.95,.25,-9.6],-1,[4.8,2.9,1.8],[1,.88,.8,.66],[42,48,32]),F([1.05,.12,-9.1],2,[4.4,2.7,1.8],[.95,.83,.76,.62],[44,50,32]),F([2.85,-.15,-8.2],5,[3.4,2,1.6],[.84,.72,.66,.54],[46,50,32])],t:[[-2.1,-1,-2],[-3.4,-3,-2.9],[-3.3,-6.2,-3.3],[-2.6,-8.9,-5]]};
POSE.fist={f:[F([-2.95,.1,-9.1],-2,[4.2,2.5,1.75],[.98,.86,.78,.64],[62,84,46]),F([-.95,.2,-9.5],0,[4.6,2.8,1.8],[1,.9,.82,.68],[64,86,48]),F([1.05,.05,-9],2,[4.2,2.6,1.8],[.95,.85,.78,.64],[66,86,50]),F([2.85,-.2,-8.1],4,[3.3,2,1.6],[.84,.74,.68,.56],[68,84,50])],t:[[-2.1,-.9,-2.2],[-4,-2.6,-5.2],[-3.4,-4.6,-7.4],[-1.4,-5.3,-8.7]]};
const tR=[1.45,1.08,.95,.74];
function field(P){const T=P.t;return p=>{let g=1e9;for(const f of P.f){let d=1e9;for(let i=0;i<3;i++)d=smin(d,cap(p,f.pts[i],f.pts[i+1],f.R[i],f.R[i+1]),.25);d=smin(d,Math.hypot(...sub(p,f.pts[1]))-f.R[1]*1.06,.2);g=smin(g,d,.16)}
 let m=1e9;const W=[[-1.5,0,0],[-.5,.15,0],[.5,.1,0],[1.5,-.1,0]];P.f.forEach((f,i)=>{m=smin(m,cap(p,W[i],f.pts[0],1.35,i==3?.98:1.1),1.1);m=smin(m,Math.hypot(p[0]-f.pts[0][0],p[1]-f.pts[0][1]-.22,p[2]-f.pts[0][2])-.92,.5)});
 m=smin(m,cap(p,[-2,-1.1,-2.4],[-2.6,-1.2,-6],1.35,1),1);m=smin(m,cap(p,[2,-.9,-1.6],[2.7,-.9,-6.2],1.25,.9),1);
 let t=1e9;for(let i=0;i<3;i++)t=smin(t,cap(p,T[i],T[i+1],tR[i],tR[i+1]),.35);
 let w=smin(cap(p,[-1.05,-.05,-.6],[-1.15,0,9],1.72,1.95),cap(p,[1.05,-.05,-.6],[1.15,0,9],1.62,1.9),1.4);m=smin(m,w,1.5);m=smin(m,g,.75);return smin(m,t,.95)}}
// 색·미세 굴곡: 손톱, 마디 주름, 붉은 기
function detail(P,p,n){let nail=0,edge=0,red=0,cre=0;const seg=(a,b,u,r)=>{const d=nz(sub(b,a)),q=sub(p,b),t=dot(q,d),h=dot(q,u),s=dot(q,cr(d,u)),L=[(t+.28)/.62,s/(r*.92)],e=Math.max(Math.abs(L[0])**2.6,Math.abs(L[1])**2.6)**(1/2.6),up=dot(n,u);if(h>0&&up>.25){nail=Math.max(nail,cl((1-e)*7));edge=Math.max(edge,cl(1-Math.abs(e-1.03)*9))}};
 for(const f of P.f){seg(f.pts[2],f.pts[3],f.up[2],f.R[3]);for(const j of[1,2]){const q=sub(p,f.pts[j]),d=nz([0,1,2].map(k=>f.dir[j-1][k]+f.dir[j][k])),u=nz([0,1,2].map(k=>f.up[j-1][k]+f.up[j][k])),t=dot(q,d),up=dot(n,u),dist=Math.hypot(...q);if(dist<1.6){const w=Math.exp(-t*t*(j==1?3.2:7))*cl(up*1.6);red=Math.max(red,w*.8);cre=Math.max(cre,w*(.5+.5*Math.cos(t*(j==1?15:20)))**3);if(up<0)cre=Math.max(cre,Math.exp(-t*t*60)*-up)}}red=Math.max(red,cl(1-Math.hypot(...sub(p,f.pts[3]))/1)*.55);const k=sub(p,f.pts[0]);red=Math.max(red,Math.exp(-dot(k,k)*.55)*cl(n[1]*1.4)*.75)}
 {const a=P.t[2],b=P.t[3],d=nz(sub(b,a)),u=nz([-.75-d[0]*0,.62,.1]),uu=nz(sub(u,d.map(v=>v*dot(u,d))));seg(a,b,uu,tR[3]*1.08)}
 return{nail,edge,red,cre}}
export function hands(k){
 for(const[name,pose]of[['handA','relax'],['handB','point'],['handG','glass'],['handF','fist']])k.proto(name,()=>{const P=POSE[pose],f=field(P),S=.21,X0=-7.2,Y0=-7,Z0=-20.5,NX=62,NY=50,NZ=124,G=new Float32Array(NX*NY*NZ),I=(i,j,q)=>(q*NY+j)*NX+i;
  for(let q=0;q<NZ;q++)for(let j=0;j<NY;j++)for(let i=0;i<NX;i++)G[I(i,j,q)]=f([X0+i*S,Y0+j*S,Z0+q*S]);
  const id=new Int32Array(NX*NY*NZ).fill(-1),s=k.sink('skin',0,0);s.ao=[];const grad=p=>{const h=.045;return nz([0,1,2].map(a=>{const u=[...p],v=[...p];u[a]+=h;v[a]-=h;return f(u)-f(v)}))};
  for(let q=0;q<NZ-1;q++)for(let j=0;j<NY-1;j++)for(let i=0;i<NX-1;i++){let c=[0,0,0],n=0;const V=(a,b,d)=>G[I(i+a,j+b,q+d)];for(let e=0;e<12;e++){const ax=e>>2,b=e&1,d=e>>1&1,A=[0,0,0],B=[0,0,0];A[(ax+1)%3]=B[(ax+1)%3]=b;A[(ax+2)%3]=B[(ax+2)%3]=d;B[ax]=1;const u=V(...A),v=V(...B);if(u<0===v<0)continue;const t=u/(u-v);for(let a=0;a<3;a++)c[a]+=A[a]+(B[a]-A[a])*t;n++}if(!n)continue;let p=[X0+(i+c[0]/n)*S,Y0+(j+c[1]/n)*S,Z0+(q+c[2]/n)*S];for(let t=0;t<3;t++){const g=grad(p),d=f(p);p=p.map((v,a)=>v-g[a]*d)}let g=grad(p);const o=detail(P,p,g);
   // 미세 굴곡 → 법선에 반영
   const H=(r)=>{const d=detail(P,r,g);return d.nail*.05-d.edge*.035-d.cre*.035},h=.07,h0=H(p),dv=[0,1,2].map(a=>{const r=[...p];r[a]+=h;return(H(r)-h0)/h}),dn=dot(dv,g);g=nz(g.map((v,a)=>v-(dv[a]-dn*v)));p=p.map((v,a)=>v+g[a]*h0);
   let ao=1;for(const[d,w]of[[.5,.5],[1.2,.4],[2.4,.3]])ao-=w*cl((d-f(p.map((v,a)=>v+g[a]*d)))/d);const back=cl(g[1]*.5+.5),m=.5+.5*Math.sin(p[0]*2.1+p[2]*1.3)*Math.sin(p[2]*1.7-p[0]*.9);
   const base=[mix(232,214,back)-m*5,mix(176,160,back)-m*7,mix(150,130,back)-m*7],R=[206,128,108],C=[150,92,74],Nl=[236,190,174];const col=base.map((v,a)=>{v=mix(v,R[a],o.red*.55);v=mix(v,C[a],cl(o.cre*.45+o.edge*.5));return Math.round(mix(v,Nl[a],o.nail))});
   id[I(i,j,q)]=k.vert(s,p.map(v=>v/100),g,[p[0]/4,p[2]/4],col);s.ao.push(cl(ao,.25,1))}
  const Q=(a,b,c,d,fl)=>{if(Math.min(a,b,c,d)<0)return;fl?s.i.push(a,b,c,a,c,d):s.i.push(a,c,b,a,d,c)};
  for(let q=1;q<NZ-1;q++)for(let j=1;j<NY-1;j++)for(let i=1;i<NX-1;i++){const u=G[I(i,j,q)]<0;if(u!==G[I(i+1,j,q)]<0)Q(id[I(i,j-1,q-1)],id[I(i,j,q-1)],id[I(i,j,q)],id[I(i,j-1,q)],u);if(u!==G[I(i,j+1,q)]<0)Q(id[I(i-1,j,q-1)],id[I(i-1,j,q)],id[I(i,j,q)],id[I(i,j,q-1)],u);if(u!==G[I(i,j,q+1)]<0)Q(id[I(i-1,j-1,q)],id[I(i,j-1,q)],id[I(i,j,q)],id[I(i-1,j,q)],u)}
  // 셔츠 소매와 모직 재킷 소매
  const ring=(mat,tint,R,wr=0)=>{const s=k.sink(mat,0,0);s.ao??=[];const b0=s.p.length/3,n=40;R.forEach(([z,x,y,ao],j)=>{const a=R[Math.max(0,j-1)],b=R[Math.min(R.length-1,j+1)],dz=b[0]-a[0],dr=(b[1]-a[1]+b[2]-a[2])/2,l=Math.hypot(dz,dr)||1;for(let i=0;i<=n;i++){const t=i/n*Math.PI*2,c=Math.cos(t),q=Math.sin(t),w=1+wr*Math.sin(z*1.1+Math.sin(t*2)*1.6)*(.6+.4*Math.sin(t*3+z*.4))*cl((z-5)/3),N=nz([c/x*dz/l*x*y/((x+y)/2),q*dz/l,-dr/l-wr*8*Math.cos(z*1.1+Math.sin(t*2)*1.6)*cl((z-5)/3)*.35]);k.vert(s,[c*x*w/100,q*y*w/100,z/100],N,[t*x/9,z/9],tint);s.ao.push(ao)}});for(let j=0;j<R.length-1;j++)for(let i=0;i<n;i++){const a=b0+j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;s.i.push(a,b,d,a,d,c)}};
  ring('linen',[250,248,242],[[5,3.2,2.55,.2],[1.7,3.25,2.6,.45],[1.5,3.38,2.73,.8],[1.7,3.5,2.85,1],[4.2,3.6,2.95,.75],[5,3.6,2.95,.4]]);const SL=[[6.5,3.7,3.05,.15],[3.5,3.95,3.3,.4],[3.25,4.12,3.47,.8],[3.5,4.28,3.62,1]];for(let z=4.5;z<=33;z+=1)SL.push([z,4.28+(z-3.5)*.075,3.62+(z-3.5)*.075,1]);ring('cloth',[44,48,60],SL,.018);
  for(const z of[5,6.6,8.2]){const s=k.sink('brass',0,0),q=s.p.length/3;k.ball(.0436,-.006,z/100,.0045,'brass',{n:12,m:8,tint:'#c9974a'});s.ao??=[];while(s.ao.length<s.p.length/3)s.ao.push(1)}
 })}
