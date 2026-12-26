// 충돌·보행 (Unity 쪽 TitanicPhysics.cs 와 같은 로직)
export const R=.27,STEP=.45,HEAD=1.66,EYE=1.64;
const C=3,key=(i,j)=>(i+100)*1000+(j+20);
export class Physics{
 constructor(meta,buf){const f=(r,k)=>new Float32Array(buf,r.o,r.n*k);this.W=f(meta.walls,6);this.F=f(meta.floors,5);this.Rm=f(meta.ramps,6);this.dy=meta.decks.map(d=>d.y);this.edge=meta.edge.o.map(o=>new Float32Array(buf,o,meta.edge.n));this.ex=meta.edge.x0;this.es=meta.edge.step;this.sh=new Float32Array(buf,meta.sheer,meta.edge.n);
  const grid=(A,n,s,ix)=>{const g=new Map;for(let i=0;i<n;i++){const[a,b,c,d]=ix.map(k=>A[i*s+k]);for(let x=Math.floor((a-.4)/C);x<=Math.floor((b+.4)/C);x++)for(let z=Math.floor((c-.4)/C);z<=Math.floor((d+.4)/C);z++){const k=key(x,z);let l=g.get(k);if(!l)g.set(k,l=[]);l.push(i*s)}}return g};
  if(meta.port){const p=meta.port,W=f(p.walls,6),F=f(p.floors,5),R=f(p.ramps,7);this.P={W,F,R,gates:p.gates,gang:p.gang,gw:grid(W,p.walls.n,6,[0,3,2,5]),gf:grid(F,p.floors.n,5,[0,1,2,3]),gr:grid(R,p.ramps.n,7,[0,1,2,3])}}this.port=null;this.DB=[];this.DC=[];this.gw=grid(this.W,meta.walls.n,6,[0,3,2,5]);this.gf=grid(this.F,meta.floors.n,5,[0,1,2,3]);this.gr=grid(this.Rm,meta.ramps.n,6,[0,1,2,3])}
 lut(t,x){const p=Math.max(0,Math.min(t.length-1.001,(x-this.ex)/this.es)),i=p|0;return t[i]+(t[i+1]-t[i])*(p-i)}
 sheer(x){return this.lut(this.sh,x)}
 deckAt(y){for(let i=0;i<this.dy.length;i++)if(y>=this.dy[i]-.6)return i;return this.dy.length-1}
 half(x,y){return this.lut(this.edge[this.deckAt(y)],x)}
 // 항구: 좌현(−z) 선체 바깥이면 부두 쪽 바닥·벽을 쓴다
 outside(x,y,z){return!!this.port&&z<-this.half(x,y)+.02}
 gate(x,y){for(const g of this.port.gates)if(Math.abs(x-g.x)<g.w/2-R*.6&&Math.abs(y-g.y)<.7)return g;return null}
 // 발 높이 y인 곳의 현호 보정(배 안은 갑판의 휜 만큼, 다리 위는 점점, 부두는 0)
 lift(x,y,z){if(!this.outside(x,y,z))return this.sheer(x);for(const g of this.port.gang)if(Math.abs(x-g.x)<1.2&&z>g.z0-.1&&y>g.y0-.2)return this.sheer(x)*Math.max(0,Math.min(1,(y-g.y0)/(g.y1-g.y0)));return 0}
 pground(x,z,y){const P=this.port,k=key(Math.floor(x/C),Math.floor(z/C)),F=P.F,Q=P.R;let g=-1e9;for(const i of P.gf.get(k)||[])if(F[i+4]>g&&F[i+4]<=y+STEP&&x>=F[i]&&x<=F[i+1]&&z>=F[i+2]&&z<=F[i+3])g=F[i+4];for(const i of P.gr.get(k)||[])if(x>=Q[i]-.05&&x<=Q[i+1]+.05&&z>=Q[i+2]-.05&&z<=Q[i+3]+.3){const a=Q[i+6]?2:0,t=Math.max(0,Math.min(1,((a?z:x)-Q[i+a])/(Q[i+a+1]-Q[i+a]))),h=Q[i+4]+(Q[i+5]-Q[i+4])*t;if(h<=y+STEP&&h>g)g=h}return g}
 ground(x,z,y){if(this.outside(x,y,z))return this.pground(x,z,y);const k=key(Math.floor(x/C),Math.floor(z/C));let g=-1e9;const F=this.F,Q=this.Rm;for(const i of this.gf.get(k)||[])if(F[i+4]>g&&F[i+4]<=y+STEP&&x>=F[i]-.02&&x<=F[i+1]+.02&&z>=F[i+2]-.02&&z<=F[i+3]+.02)g=F[i+4];for(const i of this.gr.get(k)||[])if(x>=Q[i]-.05&&x<=Q[i+1]+.05&&z>=Q[i+2]-.1&&z<=Q[i+3]+.1){const t=Math.max(0,Math.min(1,(x-Q[i])/(Q[i+1]-Q[i]))),h=Q[i+4]+(Q[i+5]-Q[i+4])*t;if(h<=y+STEP&&h>g)g=h}return g}
 // 원기둥을 벽 밖으로 밀어냄. p=[x,y,z]
 push(p){const out=this.outside(p[0],p[1],p[2]),A=out?this.port:this;let hit=this.box(p,A.W,A.gw.get(key(Math.floor(p[0]/C),Math.floor(p[2]/C)))||[]);for(const b of this.DB)if(this.box(p,b,[0]))hit=true;for(const c of this.DC){if(p[1]>c[4]||p[1]+HEAD<c[3])continue;const dx=p[0]-c[0],dz=p[2]-c[1],d=Math.hypot(dx,dz),r=c[2]+R;if(d<r&&d>1e-4){p[0]=c[0]+dx*r/d;p[2]=c[1]+dz*r/d;hit=true}}
  const hw=this.half(p[0],p[1]),h=Math.max(.05,hw-.42);if(p[2]>h)p[2]=h;if(p[2]<-h){const g=this.port&&this.gate(p[0],p[1]);if(!g){if(out){if(p[2]>-hw-.35)p[2]=-hw-.35}else p[2]=-h}}p[0]=Math.max(out?-164:-133,Math.min(out?169:132.5,p[0]));return hit}
 box(p,W,L){let hit=false;for(let it=0;it<3;it++){let any=false;for(const i of L){if(W[i+4]<=p[1]+STEP||W[i+1]>=p[1]+HEAD)continue;const cx=Math.max(W[i],Math.min(W[i+3],p[0])),cz=Math.max(W[i+2],Math.min(W[i+5],p[2])),dx=p[0]-cx,dz=p[2]-cz,d2=dx*dx+dz*dz;if(d2>=R*R)continue;any=hit=true;if(d2>1e-8){const d=Math.sqrt(d2),k=(R+1e-4)/d;p[0]=cx+dx*k;p[2]=cz+dz*k}else{const a=p[0]-W[i]+R,b=W[i+3]-p[0]+R,c=p[2]-W[i+2]+R,e=W[i+5]-p[2]+R,m=Math.min(a,b,c,e);if(m===a)p[0]-=a;else if(m===b)p[0]+=b;else if(m===c)p[2]-=c;else p[2]+=e}}if(!any)break}return hit}
 // 반지름 r 원을 벽 밖으로(자동차)
 circle(p,y0,y1,r){const W=this.W;let hit=false;for(let i=Math.floor((p[0]-r)/C);i<=Math.floor((p[0]+r)/C);i++)for(let j=Math.floor((p[1]-r)/C);j<=Math.floor((p[1]+r)/C);j++)for(const o of this.gw.get(key(i,j))||[]){if(W[o+4]<=y0||W[o+1]>=y1)continue;const dx=p[0]-Math.max(W[o],Math.min(W[o+3],p[0])),dz=p[1]-Math.max(W[o+2],Math.min(W[o+5],p[1])),d=Math.hypot(dx,dz);if(d<r&&d>1e-4){p[0]+=dx/d*(r-d);p[1]+=dz/d*(r-d);hit=true}}return hit}
 blocked(x,y,z){const p=[x,y,z];this.push(p);return Math.hypot(p[0]-x,p[2]-z)>.03}
 // s={x,y,z,vy}, 이동량 dx,dz
 move(s,dx,dz,dt){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));for(let i=0;i<n;i++){const p=[s.x+dx/n,s.y,s.z+dz/n];this.push(p);const g=this.ground(p[0],p[2],s.y);if(g<s.y-3.2)continue;s.x=p[0];s.z=p[2];if(s.vy<=0&&g>s.y-.5)s.y=g}
  const g=this.ground(s.x,s.z,s.y);if(s.vy>0||s.y>g+.02){s.vy-=12*dt;s.y+=s.vy*dt;if(s.y<=g){s.y=g;s.vy=0}}else{s.vy=0;s.y=g}s.g=s.y<=g+.03}
}
