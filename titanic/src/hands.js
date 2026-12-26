// 1인칭 손. 벽에 파묻히지 않도록 눈 쪽으로 축소(K)해서 그린다(화면에 보이는 크기는 같음).
import * as THREE from 'three';
const K=.45;
export class Hands{
 constructor(scene,ship){this.g=new THREE.Group;this.g.matrixAutoUpdate=false;scene.add(this.g);this.bake=new THREE.InstancedBufferAttribute(new Float32Array(4),4);const ti=new THREE.InstancedBufferAttribute(new Float32Array([1,1,1]),3),id=new THREE.InstancedBufferAttribute(new Float32Array(new THREE.Matrix4().elements),16);
  // 왼손은 x를 뒤집은 별도 지오메트리
  const flip=g=>{const h=new THREE.BufferGeometry;for(const k in g.attributes)h.setAttribute(k,g.attributes[k]);const p=g.attributes.position.clone(),n=g.attributes.normal.clone();for(let i=0;i<p.count;i++)p.array[i*3]*=-1;for(let i=0;i<n.count;i++)n.array[i*4]*=-1;h.setAttribute('position',p);h.setAttribute('normal',n);const x=Array.from(g.index.array);for(let i=0;i<x.length;i+=3)[x[i+1],x[i+2]]=[x[i+2],x[i+1]];h.setIndex(x);return h};
  const make=(name,left)=>{const o=new THREE.Group;for(const{g,m}of ship.PG[ship.meta.protoNames.indexOf(name)]){const h=left?flip(g):new THREE.BufferGeometry;if(!left){for(const k in g.attributes)h.setAttribute(k,g.attributes[k]);h.setIndex(g.index)}h.setAttribute('iBake',this.bake);h.setAttribute('iTint',ti);const q=new THREE.InstancedMesh(h,m,1);q.instanceMatrix=id;q.frustumCulled=false;q.receiveShadow=true;o.add(q)}this.g.add(o);return o};
  this.R=make('handA');this.L=make('handA',1);this.P=make('handB');this.act=9;this.sw=0;this.lag=[0,0];this.b=[0,0,0,0];this.e=new THREE.Euler(0,0,0,'YXZ');this.q=new THREE.Quaternion;this.v=new THREE.Vector3;this.s=new THREE.Vector3}
 use(){this.act=0}
 place(o,x,y,z,rx,ry,rz){o.position.set(x*K,y*K,z*K);o.rotation.set(rx,ry,rz,'YXZ');o.scale.setScalar(K)}
 // st: 걸음 위상, sp: 속도 비율(0~1.6), dy/dp: 이번 프레임 시선 변화, air: 공중
 update(cam,ship,S,dt,t,st,sp,dy,dp,air){this.act+=dt;const k=1-Math.exp(-dt*9);this.sw+=(Math.min(1.5,sp)-this.sw)*k;this.lag[0]+=(Math.max(-.09,Math.min(.09,dy*1.6))-this.lag[0])*k;this.lag[1]+=(Math.max(-.07,Math.min(.07,dp*1.4))-this.lag[1])*k;
  const b=ship.probe(S.x,S.z,S.y,[0,0,0,0]);for(let i=0;i<4;i++)this.b[i]+=(b[i]-this.b[i])*(1-Math.exp(-dt*6));this.bake.array.set(this.b);this.bake.needsUpdate=true;
  const w=this.sw,s=Math.sin(st),c=Math.cos(st*2),br=Math.sin(t*1.5)*.004,X=Math.min(.215,.06+.105*cam.aspect),Z=-.4,Y=-.238-.026*Math.max(0,1-w)+br+(air?.02:0),lx=-this.lag[0]*.5,ly=-this.lag[1]*.5;
  const a=this.act,r=a<.22?a/.22:a<.5?1:a<.85?1-(a-.5)/.35:0,e=r*r*(3-2*r);
  this.place(this.L,-X+lx+.012*s*w,Y+ly+(-.03*s+.008*c)*w,Z+.05*s*w,.42+.12*s*w,-.13+lx,.5);
  const px=X+lx+.012*s*w,py=Y+ly+(.03*s+.008*c)*w,pz=Z-.05*s*w;this.R.visible=e<.35;this.P.visible=!this.R.visible;
  this.place(this.R.visible?this.R:this.P,px+(.075-px)*e*.8,py+(-.115-py)*e,pz-.1*e,.42-.12*s*w*(1-e)-.02*e,.13+lx+.3*e,-.5*(1-e*.7));
  this.g.matrix.compose(cam.position,cam.quaternion,this.s.set(1,1,1));this.g.matrixWorldNeedsUpdate=true}
}
