// 실제로 움직이는 것들: 문, 배 운전, 구명정, 자동차, 술·차, 석탄, 앉기·눕기, 체육관 기구. Unity Interact.cs 와 같은 로직.
import * as THREE from 'three';import {T,RX,RY,RZ,SC,mul,DRINK} from './hands.js';
const Q=Math.PI/2,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
export const ORDERS=[['전속 후진',-.45],['반속 후진',-.22],['정지',0],['미속 전진',.28],['반속 전진',.6],['전속 전진',1]];
// 앉을 수 있는 가구: 방석 높이, 앞뒤 위치, 종류, 좌우 자리
const SEAT={chair:[.48,0,'sit'],swivel:[.48,0,'sit'],armchair:[.48,.05,'sit'],club:[.5,.06,'sit'],wchair:[.46,.02,'sit'],sofa:[.5,.05,'sit',[-.55,0,.55]],bench2:[.44,.02,'sit',[-.5,0,.5]],dchair:[.4,0,'recline'],dbench:[.45,0,'sit',[-.5,0,.5]],lbench:[.45,0,'sit',[-1,0,1]],bed:[.6,0,'lie'],bunk:[.5,0,'lie'],divan:[.45,0,'lie'],horse:[1.32,.05,'horse'],camel:[1.46,0,'camel'],cycle:[.95,0,'cycle'],rower:[.3,0,'row']};
export class Interact{
 constructor(o){Object.assign(this,o);const{meta,ship}=this;this.mode=null;this.hold=null;this.drunk=0;this.coal=0;this.flare=0;this.wheel=0;this.rudder=0;this.lean=0;this.roll=0;this.t=0;
  this.dyn=meta.dyn.map((a,i)=>({i,k:a[0],p:a[1],d:a[2],x:a[3],y:a[4],z:a[5],rot:a[6],s:a[7],...{sx:a[7],sy:a[8],sz:a[9]},b:a[10],ex:a[11],c:a[12],o:0,to:0}));this.doors=this.dyn.filter(d=>d.k=='door');this.doors.forEach((d,i)=>{if(i*7919%100<9)d.o=d.to=1});this.boats=this.dyn.filter(d=>d.k=='boat');this.davits=this.dyn.filter(d=>d.k=='davit');this.gates=this.dyn.filter(d=>d.k=='gate');this.car=this.dyn.find(d=>d.k=='car');this.wh=this.dyn.find(d=>d.k=='wheel');this.levers=this.dyn.filter(d=>d.k=='lever');for(const b of this.boats)Object.assign(b,{out:0,dn:0});Object.assign(this.car,{v:0,st:0,h:0});
  const N={};for(const d of this.dyn)N[d.p]=(N[d.p]||0)+1;this.B={};for(const p in N)this.B[p]=ship.batch(+p,Math.min(N[p],260));this.open=ship.batch('boatO',4);this.rope=ship.batch('rope',72);this.block=ship.batch('block',72);
  this.seats=[];const f=new Float32Array(ship.buf.slice(0,ship.buf.byteLength&~3));for(const q of meta.inst){const s=SEAT[meta.protoNames[q.p]];if(s)for(let i=0;i<q.n;i++){const o=q.o/4+i*9,x=f[o],y=f[o+1]-this.phys.sheer(x);this.seats.push({x,y,z:f[o+2],rot:f[o+3],s})}}}
 // ── 고를 수 있는 동작
 scan(yaw){const S=this.S,d=this.phys.deckAt(S.y),fx=Math.cos(yaw),fz=Math.sin(yaw);let best=null,bs=1e9;const tryIt=(x,z,r,label,run,w=0)=>{const dx=x-S.x,dz=z-S.z,l=Math.hypot(dx,dz);if(l>r)return;const f=l>.35?(dx*fx+dz*fz)/l:1,s=l-f*.9+w;if(f>-.2&&s<bs){bs=s;best={label,run}}};
  for(const a of this.meta.acts)if(a[0]==d&&!(a[5]=='drink'&&this.hold))tryIt(a[1],a[2],a[3],a[4],()=>this.act(a),a[5]=='drink'?.5:0);
  if(d>0&&d<6&&S.x>34.6&&S.x<38.6&&Math.abs(S.z)<2.7&&(!best||bs>.6))best={label:'승강기 타기',run:this.lift};
  const D=this.door(1.5,fx,fz);if(D&&(bs>.2||!best))best={label:D.to?'문 닫기':'문 열기',run:()=>{D.to=D.to?0:1;this.snd.play(D.to?'open':'shut')}};
  const c=this.car;if(best&&/자동차/.test(best.label)&&Math.hypot(c.x-S.x,c.z-S.z)>2.6)best=null;if(d==8&&!best&&Math.hypot(c.x-S.x,c.z-S.z)<2.6)best={label:'르노 자동차 운전하기',run:()=>this.enter('car')};
  if(this.hold&&!best)best={label:'한 모금 마시기',run:()=>this.sip()};
  let second=null;if(this.hold)second={label:'잔 내려놓기',run:()=>{this.hold.out=1;this.snd.play('clink')}};else{let m=1.25;for(const s of this.seats){if(Math.abs(s.y-S.y)>.6||Math.abs(s.x-S.x)>1.8||Math.abs(s.z-S.z)>1.8)continue;const c=Math.cos(s.rot),q=Math.sin(s.rot);for(const o of s.s[3]||[0]){const x=s.x+c*o,z=s.z-q*o,l=Math.hypot(x-S.x,z-S.z),f=((x-S.x)*fx+(z-S.z)*fz)/(l||1);if(l<m&&(f>0||l<.4)){m=l;const k=s.s[2];second={label:k=='lie'?'눕기':k=='sit'||k=='recline'?'앉기':'운동 기구 타기',run:()=>this.sit(s,x,z)}}}}}
  return[best,second]}
 // 앉은 자리에서 손 닿는 술상
 table(){const S=this.S,d=this.phys.deckAt(S.y);let b=null,m=1.9;for(const a of this.meta.acts)if(a[0]==d&&a[5]=='drink'){const l=Math.hypot(a[1]-this.seat.x,a[2]-this.seat.z);if(l<m){m=l;b=a}}return b&&{label:b[4],run:()=>this.act(b)}}
 door(r,fx,fz){const S=this.S;let b=null,m=r;for(const d of this.doors){if(Math.abs(d.x+.42-S.x)>r||Math.abs(d.y-S.y)>1)continue;const dx=d.x+.42-S.x,dz=d.z-S.z,l=Math.hypot(dx,dz);const f=l>.05?(dx*fx+dz*fz)/l:0,q=l-f*.9;if((l<.45&&f>-.3||f>.35)&&q<m){m=q;b=d}}return b}
 act(a){const k=a[5];if(k=='helm'||k=='car')this.enter(k);else if(k=='boat')this.enter('boat',this.dyn[a[6]]);else if(k=='drink'){this.hold={type:a[6],lvl:1,in:0,up:0,sip:-1,sips:0};this.snd.play('clink')}else if(k=='coal'){if(this.coal<=0){this.coal=1.9;this.snd.play('scoop')}}else if(k=='tele')this.setOrder((this.world.order+1)%6);else this.snd.play(k)}
 sip(){const h=this.hold;if(h&&h.sip<0&&h.lvl>0){h.sip=0}}
 setOrder(o){this.world.order=cl(o,0,5);this.snd.play('tele');this.toast('기관 명령: '+ORDERS[this.world.order][0])}
 enter(k,b){this.back={x:this.S.x,y:this.S.y,z:this.S.z};this.mode=k;this.boat=b;this.ext=false;this.S.vx=this.S.vz=0;if(k=='helm')this.look(0,-.1);if(k=='car'){this.look(this.carYaw(),-.08);this.snd.motor(1)}if(k=='boat'){b.busy=1;this.look(b.ex*Q*.9,-.1);this.snd.play('winch')}this.hold=k=='boat'?this.hold:null}
 sit(s,x,z){this.back={x:this.S.x,y:this.S.y,z:this.S.z};this.mode='seat';this.seat={s,x,z,e:0};this.S.vx=this.S.vz=0;const k=s.s[2],y=k=='lie'?-s.rot:Q-s.rot;this.look(y,k=='lie'?.55:k=='recline'?.12:0);this.snd.play('cloth')}
 leave(){const m=this.mode,S=this.S;this.mode=null;this.snd.motor(0);if(m=='car'){const y=this.carYaw(),p=[this.car.x+Math.sin(y)*1.5,this.back.y,this.car.z-Math.cos(y)*1.5];this.cars();this.phys.push(p);S.x=p[0];S.z=p[2];S.y=this.back.y;this.car.v=0}else if(m=='boat'){const b=this.boat;b.busy=0;this.fade(()=>{b.dn=b.out=0;Object.assign(S,this.back)})}else Object.assign(S,this.back)}
 carYaw(){return Q-this.car.rot}
 cars(){const c=this.car,s=Math.sin(c.rot),q=Math.cos(c.rot);this.phys.DC=[-1,.35,1.7].map(o=>[c.x+s*o,c.z+q*o,.85,c.y,c.y+1.9])}
 label(){return{helm:'타륜 놓기',car:'차에서 내리기',boat:'갑판으로 돌아가기',seat:this.seat?.s.s[2]=='lie'?'일어나기':'일어서기'}[this.mode]}
 panel(){const w=this.world,deg=v=>((Math.round(v*180/Math.PI)%360)+360)%360;if(this.mode=='helm'||(this.mode=='seat'&&0))return['침로 '+String(deg(w.h+4.64)).padStart(3,'0')+'° · '+(w.speed*22.5).toFixed(1)+'노트 · 타각 '+(Math.abs(this.rudder)<.02?'중앙':(this.rudder>0?'우현 ':'좌현 ')+Math.round(Math.abs(this.rudder)*35)+'°'),'기관: '+ORDERS[w.order][0]+(this.touch?' · 원: 좌우 타륜, 위아래 속도':' · A/D 타륜, W/S 속도')];
  if(this.mode=='boat'){const b=this.boat;return[b.dn>=1?'수면에 닿았습니다':b.out<1?'구명정을 뱃전 밖으로 내는 중':'수면까지 '+Math.max(0,(b.y+.6)*(1-b.dn)).toFixed(1)+'m',this.touch?'원을 아래로 밀면 내려가고, 위로 밀면 올라갑니다':'S 내리기 · W 올리기']}
  if(this.mode=='car')return[Math.abs(this.car.v*3.6).toFixed(0)+' km/h',this.touch?'원으로 운전합니다':'W 전진 · S 후진 · A/D 핸들'];return null}
 // 배 밖에서 보며 조종
 outside(){this.ext=!this.ext;this.ext?this.look(.5,-.17):this.look(0,-.1);this.ship.last=null}
 key(code){if(this.mode=='helm'){if(code=='KeyW'||code=='ArrowUp')this.setOrder(this.world.order+1);if(code=='KeyS'||code=='ArrowDown')this.setOrder(this.world.order-1)}}
 // 매 프레임. i={f,r,run,joy}. 걷기 대신 쓸 눈 위치를 돌려주면 그 자리에 고정
 tick(dt,i,yaw,pitch){this.t+=dt;const S=this.S,w=this.world,ph=this.phys,H=this.hands;let eye=null,pose=null,bodyYaw=yaw;
  // 배: 기관 명령을 서서히 따라감
  const helm=this.mode=='helm';w.speed+=cl(ORDERS[w.order][1]-w.speed,-1,1)*(1-Math.exp(-dt*.22));if(helm){if(i.joy){this.jt=(this.jt||0)-dt;if(Math.abs(i.f)>.8&&Math.abs(i.r)<.5&&this.jt<=0){this.setOrder(w.order+Math.sign(i.f));this.jt=.8}}this.wheel=cl(this.wheel+i.r*dt*2.6,-6.3,6.3)}if(!helm||!i.r)this.wheel=damp(this.wheel,0,helm?.25:.8,dt);this.rudder=damp(this.rudder,this.wheel/6.3,1.2,dt);
  if(w.sail(dt,this.rudder,helm)){w.shake=1;w.order=2;w.speed*=.15;this.snd.play('crash');this.toast('빙산과 충돌했습니다! 기관을 멈춥니다. 1912년 4월 14일 밤 11시 40분, 타이타닉은 오른쪽 옆구리를 약 90m에 걸쳐 긁혔습니다.',9)}w.shake=Math.max(0,w.shake-dt*.35);
  if(helm){const c=this.wh;if(this.ext){const cp=Math.cos(pitch);eye=[8-Math.cos(yaw)*cp*215,Math.max(4,16-Math.sin(pitch)*215),-Math.sin(yaw)*cp*215]}else{eye=[c.x-.84,this.back.y+1.68,0];bodyYaw=0;pose={k:'wheel',c:[0,c.y-this.back.y-1.68,-.84],R:.47,at:.8,a:this.wheel,spin:.55}}}
  // 문
  for(const d of this.doors)if(d.o!=d.to){const near=Math.abs(S.x-d.x-.42)<.7&&Math.abs(S.z-d.z)<.5&&Math.abs(S.y-d.y)<1;if(!(near&&!d.to&&d.o<.7))d.o=cl(d.o+(d.to?1:-1)*dt*1.9,0,1)}
  ph.DB=[];for(const d of this.doors)if(d.o<.55&&Math.abs(d.x-S.x)<3&&Math.abs(d.z-S.z)<2&&Math.abs(d.y-S.y)<1)ph.DB.push([d.x,d.y,d.z-.05,d.x+.84,d.y+2.04,d.z+.05]);
  // 자동차
  const c=this.car;if(this.mode=='car'){c.v=damp(c.v,i.f*(i.f<0?2:i.run&&!i.joy?6:4),i.f?1.1:2.2,dt);c.st=damp(c.st,i.r,5,dt);const dr=c.st*c.v*dt*.34;c.rot-=dr;this.addYaw(dr);const s=Math.sin(c.rot),q=Math.cos(c.rot);c.x+=s*c.v*dt;c.z+=q*c.v*dt;const hf=Math.max(0,ph.half(c.x,c.y+.5)-1.5);c.z=cl(c.z,-hf,hf);for(const o of[1.7,-1,.35]){const p=[c.x+s*o,c.z+q*o],a=[...p];if(ph.circle(p,c.y+.25,c.y+1.6,.85)){c.x+=p[0]-a[0];c.z+=p[1]-a[1];if(Math.abs(c.v)>1.2)this.snd.play('bump');c.v*=.4}}this.snd.motor(1,Math.abs(c.v)/6);
   eye=[c.x+s*-.35+q*.3,c.y+1.7+Math.sin(this.t*31)*.002*(1+Math.abs(c.v)),c.z+q*-.35-s*.3];S.x=c.x;S.z=c.z;bodyYaw=this.carYaw();pose={k:'wheel',c:[0,-.45,-1.02],R:.185,at:1.25,a:c.st*.5,g:1}}else this.cars();
  // 구명정
  if(this.mode=='boat'){const b=this.boat,dir=i.f<-.3?1:i.f>.3?-1:0;if(b.out<1&&b.dn<=0&&!(dir<0))b.out=Math.min(1,b.out+dt/2.6);else if(dir){const o=b.dn;b.dn=cl(b.dn+dir*dt*1.7/(b.y+.6),0,1);if(b.dn!=o){if((this.wt=(this.wt||0)-dt)<0){this.snd.play('winch');this.wt=1.1}if(b.dn==1){this.snd.play('splash');this.toast('물에 떠 있습니다. 위를 올려다보면 11층 높이의 선체가 보입니다.',6)}}else if(b.dn==0&&dir<0)b.out=Math.max(0,b.out-dt/2.6)}const p=this.boatPos(b);eye=[p[0]-1.75,p[1]+1.5,p[2]]}
  // 앉기·눕기·운동
  if(this.mode=='seat'){const q=this.seat,s=q.s,k=s.s[2],cR=Math.cos(s.rot),sR=Math.sin(s.rot),L=(x,z)=>[q.x+cR*x+sR*z,q.z-sR*x+cR*z];q.e=Math.min(1,q.e+dt*2.2);const e=q.e*q.e*(3-2*q.e);let p,y=s.y+s.s[0]+.76,rl=0;if(k=='lie'){p=L(-.62,0);y=s.y+s.s[0]+.2}else if(k=='recline'){p=L(0,-.25);y=s.y+1.05}else p=L(0,s.s[1]);
   if(k=='camel'||k=='horse'){const a=this.t*(k=='camel'?3.2:5);y+=Math.sin(a)*.09;p=L(0,s.s[1]+Math.cos(a)*.08);this.roll=Math.sin(a*.5)*.03;if((this.st=(this.st||0)-dt)<0){this.st=k=='camel'?.98:.63;this.snd.play('creak')}}if(k=='row'){const a=Math.sin(this.t*1.6);p=L(0,-.1+a*.25);pose={k:'bars',c:[0,-.42,-.5-a*.12],w:.2}}
   if(k=='camel'||k=='horse'||k=='cycle')pose={k:'bars',c:[0,k=='cycle'?-.5:-.52,-.42],w:.2};const f=this.back;eye=[f.x+(p[0]-f.x)*e,f.y+1.64+(y-f.y-1.64)*e,f.z+(p[1]-f.z)*e];bodyYaw=Q-s.rot;if(e<1)pose=null}
  // 잔
  const h=this.hold;if(h){h.in=cl(h.in+(h.out?-dt*2.4:dt*2.4),0,1);if(h.sip>=0){h.sip+=dt;h.up=h.sip<.6?h.sip/.6:h.sip<1.5?1:1-(h.sip-1.5)/.6;if(h.sip>.75&&!h.g){h.g=1;h.l0=h.lvl;this.snd.play('gulp')}if(h.g)h.lvl=Math.max(h.l0-.25*cl((h.sip-.75)/.7,0,1),0);if(h.sip>=2.1){h.sip=-1;h.up=h.g=0;h.sips++;this.drunk=Math.min(1.6,this.drunk+DRINK[h.type].a);if(h.lvl<.02){h.lvl=0;h.out=1;this.snd.play('clink');this.toast(DRINK[h.type].n+' 한 잔을 다 마셨습니다.')}}}if(h.out&&h.in<=0)this.hold=null;if(!pose)pose={k:'drink',...h}}this.drunk=Math.max(0,this.drunk-dt/55);
  // 석탄
  if(this.coal>0){const o=this.coal;this.coal-=dt;const u=1-this.coal/1.9;if(!pose||pose.k=='drink')pose={k:'shovel',t:cl(u,0,1)};if(o>1.9*.38&&this.coal<=1.9*.38){this.flare=1;this.snd.play('fire')}}this.flare=Math.max(0,this.flare-dt*.55);
  // 난간 너머 내려다보기
  let want=0;if(!this.mode&&this.out()>=1&&pitch<-.3){const s=Math.sign(S.z)||1,hf=ph.half(S.x,S.y);if(Math.abs(S.z)>hf-1.15&&Math.sin(yaw)*s>.35)want=s*cl((-pitch-.3)*2.2,0,1)*(hf-Math.abs(S.z)+.38)}this.lean=damp(this.lean,want,5,dt);
  if(this.mode!='seat')this.roll=0;const dk=this.drunk;this.sway={roll:this.roll+Math.sin(this.t*.8)*.035*dk+Math.sin(this.t*37)*.012*w.shake,yaw:Math.sin(this.t*.53)*.035*dk,pitch:Math.sin(this.t*.71)*.025*dk+Math.sin(this.t*43)*.008*w.shake};
  // 수영장
  this.swim=0;if(!this.mode&&ph.deckAt(S.y+1.7)==6&&S.x>45.4&&S.x<54.6&&S.z>7&&S.z<11.4&&S.y<1.45-.35){this.swim=cl((1.45-.35-S.y)/.9,0,1);if(!this.wet){this.wet=1;this.snd.play('splash')}}else this.wet=0;
  H.pose=pose;this.bodyYaw=bodyYaw;return eye}
 boatPos(b){const q=b.out*b.out*(3-2*b.out),wl=b.dn>=1?1:0;return[b.x,b.y+(-.42-b.y)*b.dn+Math.sin(this.t*1.1)*.1*wl+Math.sin(q*Math.PI)*.35,b.z+b.ex*(3.1*q)+Math.sin(this.t*.9)*.03*b.out]}
 // 그리기 행렬 갱신
 draw(c){const ph=this.phys,B=this.B;for(const p in B)B[p].begin();this.rope.begin();this.block.begin();this.open.begin();const S=this.S,dk=ph.deckAt(S.y),put=(d,M,b)=>{const q=B[d.p];if(q.n<260)q.add(M,b||d.b)},base=(d,x=d.x,y=d.y,z=d.z,r=d.rot)=>mul(T(x,y+ph.sheer(x),z),RY(r));
  for(const d of this.doors){const dx=d.x-c.x,dz=d.z-c.z,a=Math.abs(d.d-dk);if(dx*dx+dz*dz>(a?169:1100)||a>1)continue;const room=(c.z-d.z)*d.ex>0,t=room?1:d.o;put(d,base(d,d.x,d.y,d.z,d.rot*d.o),t==1?d.b:d.c.map((v,i)=>v+(d.b[i]-v)*t))}
  const far=dk<4||c.y>9||Math.abs(c.z)>14;if(far){const bo=new Map;for(const b of this.boats){const p=this.boatPos(b);bo.set(b,p);const M=mul(base(b,p[0],p[1],p[2]),SC(b.sx,b.sy,b.sz));b.busy||b.out>0?this.open.add(M,b.b):put(b,M)}
   for(const d of this.davits){let b=null;for(const q of this.boats)if(q.ex==d.ex&&Math.abs(q.x-d.x)<4.2)b=q;const a=b?b.out*b.out*(3-2*b.out):0,M=mul(base(d),T(0,0,1.91*a),RX(.55*a),SC(1,1,.9));put(d,M);if(b){const h=new THREE.Vector3(0,3.42,1.5).applyMatrix4(M),p=bo.get(b),e=new THREE.Vector3(d.x,p[1]+1.05*b.sy+ph.sheer(b.x),p[2]),v=e.clone().sub(h),l=v.length(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.divideScalar(l)),R=new THREE.Matrix4().makeRotationFromQuaternion(q);for(const o of[-.05,.05])this.rope.add(mul(T(h.x+o,h.y,h.z),R,SC(.014,l,.014)),d.b);this.block.add(T(e.x,e.y+.12,e.z),d.b);this.block.add(T(h.x,h.y-.12,h.z),d.b)}}}
  if(!ph.port)for(const d of this.gates)if(Math.abs(d.x-c.x)<140)put(d,base(d));
  for(const d of this.levers)put(d,mul(base(d),RZ((this.world.order-2.5)*-.5)));{const d=this.wh;put(d,mul(base(d),RZ(this.wheel)))}{const d=this.car;const p=[0,0,0,0];if(this.mode=='car'||Math.abs(d.x-68)>.1){const y=ph.deckAt(d.y),v=this.ship.probe(d.x,d.z,d.y,p).map(v=>Math.round(v*255));put(d,mul(T(d.x,d.y+ph.sheer(d.x),d.z),RY(d.rot)),v)}else put(d,mul(T(d.x,d.y+ph.sheer(d.x),d.z),RY(d.rot)))}
  for(const p in B)B[p].end();this.rope.end();this.block.end();this.open.end()}
}
