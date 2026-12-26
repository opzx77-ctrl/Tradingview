// 배 데이터 로드 → 재질·메시·인스턴스·가시성
import * as THREE from 'three';
export const U={lamp:{value:new THREE.Color()},fire:{value:new THREE.Color()},sky:{value:new THREE.Color()},gnd:{value:new THREE.Color()},min:{value:.03},night:{value:1},winday:{value:new THREE.Color()},t:{value:0}};
export async function loadData(base,onP){
 const get=async(u,w,off)=>{const r=await fetch(base+u);if(!r.ok)throw Error(u+' '+r.status);const L=[],rd=r.body.getReader();let n=0;for(;;){const{done,value}=await rd.read();if(done)break;L.push(value);n+=value.length;onP(off+w*Math.min(1,n/(u=='ship.json'?28e4:75e5)))}return new Blob(L)};
 const meta=JSON.parse(await(await get('ship.json',.06,0)).text());const t=await(await get('ship.pack.json',.74,.06)).text(),q=atob(t.slice(1,-1)),u8=new Uint8Array(q.length);for(let i=0;i<q.length;i++)u8[i]=q.charCodeAt(i);const b=await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).blob();return{meta,buf:await b.arrayBuffer()}}
const VS=`#include <common>
attribute vec4 aBake;varying vec4 vBk;varying vec3 vWN,vTi;
#ifdef USE_INSTANCING
attribute vec4 iBake;attribute vec3 iTint;
#endif`;
const VB=`#include <begin_vertex>
#ifdef USE_INSTANCING
 vBk=vec4(iBake.r*iBake.r*4.,iBake.g*iBake.g,iBake.b,iBake.a*iBake.a*4.)*aBake.b;vTi=iTint;vWN=mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal;
#else
 vBk=vec4(aBake.r*aBake.r*4.,aBake.g*aBake.g,aBake.b,aBake.a*aBake.a*4.);vWN=mat3(modelMatrix)*objectNormal;vTi=vec3(1.);
#endif`;
const FS=`#include <common>
varying vec4 vBk;varying vec3 vWN,vTi;uniform vec3 uLamp,uFire,uSky,uGnd,uWin;uniform float uMin,uNight,uT;`;
export function makeMaterials(meta,texBase,aniso,hq){
 const L=new THREE.TextureLoader,cache={},tx=(n,srgb)=>{const k=n;if(cache[k])return cache[k];const t=L.load(texBase+n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return cache[k]=t},out={};
 for(const[n,m]of Object.entries(meta.mats)){const M=new THREE.MeshStandardMaterial({roughness:m.rough,metalness:m.metal||0,vertexColors:true});M.name=n;if(m.gain)M.color.setScalar(m.gain);if(m.tex)M.map=tx(m.tex+(m.alpha?'.png':'.jpg'),1);if(m.nrm&&hq){M.normalMap=tx((m.tex===undefined?n:m.tex)+'_n.jpg');M.normalScale.set(.9,.9)}
  if(m.alpha){M.alphaTest=.42;M.side=THREE.DoubleSide}if(m.dbl)M.side=THREE.DoubleSide;if(m.glass){M.transparent=true;M.opacity=m.glass==2?.62:.16;M.depthWrite=false;M.color.set(m.glass==2?'#3fa8a4':'#dfeaf0');M.side=THREE.DoubleSide}
  const g=m.glow||0,port=m.port,it=m.it;M.onBeforeCompile=s=>{Object.assign(s.uniforms,{uLamp:U.lamp,uFire:U.fire,uSky:U.sky,uGnd:U.gnd,uMin:U.min,uNight:U.night,uWin:U.winday,uT:U.t});s.vertexShader=s.vertexShader.replace('#include <common>',VS).replace('#include <begin_vertex>',VB);
   let f=s.fragmentShader.replace('#include <common>',FS).replace('#include <color_fragment>','#include <color_fragment>'+(it?'\n diffuseColor.rgb*=vTi;':''));
   const glow=g==1?'totalEmissiveRadiance+=vColor.rgb*vColor.rgb*2.6;diffuseColor.rgb*=.3;':g==2?'totalEmissiveRadiance+=diffuseColor.rgb*(1.8+.5*sin(uT*9.)*sin(uT*5.3)+.25*sin(uT*17.));':g==3?'totalEmissiveRadiance+=diffuseColor.rgb*uWin;diffuseColor.rgb*=.5;':port?'totalEmissiveRadiance+=vec3(1.,.66,.3)*uNight*step(.5,vTi.r);diffuseColor.rgb=vec3(.03,.045,.06);':'';
   f=f.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+glow);
   const LB=THREE.ShaderChunk.lights_fragment_begin.replace(/(directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*;\s*#endif)/,'$1\n directLight.color*=smoothstep(.04,.3,vBk.y);').replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );','float hemi=normalize(vWN).y*.5+.5;vec3 envL=uLamp*vBk.x+uFire*vBk.w+mix(uGnd,uSky,hemi)*vBk.y;vec3 irradiance=(envL+uMin*(.4+.6*vBk.z)*vec3(1.,.95,.88))*3.14159;');
   f=f.replace('#include <lights_fragment_begin>',LB).replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\n radiance*=(envL*1.15+uMin)*mix(.5,1.,vBk.z);iblIrradiance=vec3(0.);');s.fragmentShader=f};M.customProgramCacheKey=()=>'t'+g+(port||0)+(it||0);out[n]=M}
 return out}
export class Ship{
 constructor(meta,buf,mats,phys){this.meta=meta;this.buf=buf;this.phys=phys;this.root=new THREE.Group;this.groups=[];this.port=new THREE.Group;this.gang=new THREE.Group;this.port.add(this.gang);this.port.visible=false;this.root.add(this.port);const names=Object.keys(meta.mats),dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  const geo=m=>{const g=new THREE.BufferGeometry,u=new Uint16Array(buf,m.v,m.c*12),i8=new Int8Array(buf,m.v,m.c*24),u8=new Uint8Array(buf,m.v,m.c*24),i16=new Int16Array(buf,m.v,m.c*12),B=(A,s)=>new THREE.InterleavedBuffer(A,s),[x,y,z,sx,sy,sz]=m.b;const p=new Float32Array(m.c*3);for(let i=0;i<m.c;i++){p[i*3]=x+u[i*12]/65535*sx;p[i*3+1]=y+u[i*12+1]/65535*sy;p[i*3+2]=z+u[i*12+2]/65535*sz}
   g.setAttribute('position',new THREE.BufferAttribute(p,3));const I8=B(i8,24),U8=B(u8,24),I16=B(i16,12);g.setAttribute('normal',new THREE.InterleavedBufferAttribute(I8,3,8,true));const uv=new Float32Array(m.c*2);for(let i=0;i<m.c;i++){uv[i*2]=i16[i*12+6]/1024;uv[i*2+1]=i16[i*12+7]/1024}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
   const bk=new Uint8Array(m.c*4),cl=new Uint8Array(m.c*4);for(let i=0;i<m.c;i++)for(let a=0;a<4;a++){bk[i*4+a]=u8[i*24+16+a];cl[i*4+a]=a==3?255:u8[i*24+20+a]}const nr=new Int8Array(m.c*4);for(let i=0;i<m.c;i++)for(let a=0;a<3;a++)nr[i*4+a]=i8[i*24+8+a];g.setAttribute('normal',new THREE.BufferAttribute(nr,4,true));g.setAttribute('aBake',new THREE.BufferAttribute(bk,4,true));g.setAttribute('color',new THREE.BufferAttribute(lin(cl),4,true));g.setIndex(new THREE.BufferAttribute(m.l?new Uint32Array(buf,m.i,m.n):new Uint16Array(buf,m.i,m.n),1));g.boundingBox=new THREE.Box3(new THREE.Vector3(x,y,z),new THREE.Vector3(x+sx,y+sy,z+sz));g.boundingSphere=g.boundingBox.getBoundingSphere(new THREE.Sphere);return g};
  // 틴트는 sRGB → 선형
  const T=new Uint8Array(256);for(let i=0;i<256;i++){const c=i/255;T[i]=Math.round((c<=.04045?c/12.92:((c+.055)/1.055)**2.4)*255)}const lin=a=>{for(let i=0;i<a.length;i++)if(i%4!=3)a[i]=T[a[i]];return a};
  const flags=o=>{const m=meta.mats[o.material.name];o.castShadow=!m.glass;o.receiveShadow=true;o.renderOrder=m.glass?2:0;o.matrixAutoUpdate=false};
  for(const m of meta.meshes){const o=new THREE.Mesh(geo(m),mats[names[m.m]]);flags(o);if(m.d<-1){(m.d<-2?this.gang:this.port).add(o);continue}this.root.add(o);const s=o.geometry.boundingSphere;this.groups.push({d:m.d,x:s.center.x,y:s.center.y,z:s.center.z,bx:o.geometry.boundingBox,o:[o]})}
  const PG=this.PG=meta.protoNames.map(n=>meta.protos[n].map(m=>({g:geo(m),m:mats[names[m.m]]}))),M=new THREE.Matrix4,qt=new THREE.Quaternion,P=new THREE.Vector3,S=new THREE.Vector3,Y=new THREE.Vector3(0,1,0);
  for(const q of meta.inst){const f=new Float32Array(buf,q.o,q.n*9),u=new Uint8Array(buf,q.o,q.n*36),bk=new Uint8Array(q.n*4),ti=new Uint8Array(q.n*4),im=new THREE.InstancedBufferAttribute(new Float32Array(q.n*16),16);let c=new THREE.Box3;for(let i=0;i<q.n;i++){const o=i*9;P.set(f[o],f[o+1],f[o+2]);c.expandByPoint(P);M.compose(P,qt.setFromAxisAngle(Y,f[o+3]),S.set(f[o+4],f[o+5],f[o+6]));M.toArray(im.array,i*16);for(let a=0;a<4;a++){bk[i*4+a]=u[i*36+28+a];ti[i*4+a]=u[i*36+32+a]}}lin(ti);const aB=new THREE.InstancedBufferAttribute(bk,4,true),aT=new THREE.InstancedBufferAttribute(ti,4,true),os=[];c.expandByScalar(q.d<0?9:2.5);const sp=c.getBoundingSphere(new THREE.Sphere);
   for(const{g,m}of PG[q.p]){const G=new THREE.BufferGeometry;for(const k in g.attributes)G.setAttribute(k,g.attributes[k]);G.setIndex(g.index);G.setAttribute('iBake',aB);G.setAttribute('iTint',aT);const o=new THREE.InstancedMesh(G,m,1);o.count=q.n;o.instanceMatrix=im;o.boundingSphere=sp;flags(o);os.push(o);(q.d<-1?this.port:this.root).add(o)}
   if(q.d<-1)continue;
   this.groups.push({d:q.d,x:sp.center.x,y:sp.center.y,z:sp.center.z,bx:c,o:os,i:1})}
  this.root.updateMatrixWorld(true);this.last=null}
 // 움직이는 물체 묶음: put(i,행렬,밝기[0~255]×4)
 batch(name,max){const PG=this.PG[typeof name=='number'?name:this.meta.protoNames.indexOf(name)],im=new THREE.InstancedBufferAttribute(new Float32Array(max*16),16),bk=new THREE.InstancedBufferAttribute(new Uint8Array(max*4),4,true),ti=new THREE.InstancedBufferAttribute(new Float32Array(max*3).fill(1),3),os=PG.map(({g,m})=>{const G=new THREE.BufferGeometry;for(const k in g.attributes)G.setAttribute(k,g.attributes[k]);G.setIndex(g.index);G.setAttribute('iBake',bk);G.setAttribute('iTint',ti);const o=new THREE.InstancedMesh(G,m,1);o.instanceMatrix=im;o.count=0;o.frustumCulled=false;const d=this.meta.mats[m.name];o.castShadow=!d.glass;o.receiveShadow=true;o.renderOrder=d.glass?2:0;this.root.parent?this.root.parent.add(o):this.root.add(o);return o});return{os,n:0,begin(){this.n=0},add(M,b,t){M.toArray(im.array,this.n*16);bk.array.set(b,this.n*4);if(t)ti.array.set(t,this.n*3);this.n++},end(){for(const o of os){o.count=this.n;o.visible=this.n>0}if(this.n){im.needsUpdate=bk.needsUpdate=ti.needsUpdate=true}}}}
 // 눈높이 조명 탐침(0~1 부호화 그대로)
 probe(x,z,y,out){if(this.phys.outside(x,y,z)){const p=this.meta.port.probe,i=Math.round((x-p.x0)/p.step),j=Math.round((z-p.z0)/p.step);if(i<0||j<0||i>=p.nx||j>=p.nz){out[0]=out[3]=0;out[1]=1;out[2]=.95;return out}const a=this.ppb??=new Uint8Array(this.buf,p.o,p.nx*p.nz*8),o=((y>9?p.nz:0)+j)*p.nx+i;for(let c=0;c<4;c++)out[c]=a[o*4+c]/255;return out}const p=this.meta.probe,a=this.pb??=new Uint8Array(this.buf,p.o,9*p.nx*p.nz*4),d=this.phys.deckAt(y),u=Math.max(0,Math.min(p.nx-1.001,(x-p.x0)/p.step)),v=Math.max(0,Math.min(p.nz-1.001,(z-p.z0)/p.step)),i=u|0,j=v|0,f=u-i,g=v-j;for(let c=0;c<4;c++){const q=(I,J)=>a[((d*p.nz+J)*p.nx+I)*4+c]/255;out[c]=(q(i,j)*(1-f)+q(i+1,j)*f)*(1-g)+(q(i,j+1)*(1-f)+q(i+1,j+1)*f)*g}return out}
 // 보이는 구역만 그리기
 update(c,force,far=1){const L=this.last;if(!force&&L&&L.distanceToSquared(c)<.35)return;this.last=c.clone();const y=c.y-1.2-this.phys.sheer(c.x),dk=this.phys.deckAt(y),shaft=c.x>-46&&c.x<-20&&Math.abs(c.z)<14&&dk>=5,out=Math.abs(c.z)>this.phys.half(c.x,y)-(this.phys.port&&c.z<0?1.5:-.5)||y>21.5||Math.abs(c.x)>134;let n=0;
  for(const g of this.groups){let v;const dx=Math.max(g.bx.min.x-c.x,0,c.x-g.bx.max.x),dy=Math.max(g.bx.min.y-c.y,0,c.y-g.bx.max.y),dz=Math.max(g.bx.min.z-c.z,0,c.z-g.bx.max.z);
   if(g.d<0)v=g.i?(out?dx<240:dk<4||dx+dy<12):(out||dk<5||c.y<9&&dy<6);else if(out){const d=Math.hypot(dx,dy,dz);v=d<(g.i?22:40)}else{const h=Math.hypot(dx,dz),a=Math.abs(g.d-dk);v=a==0?h<(g.i?34:62)*far:a==1?h<(g.i?13:19):Math.hypot(h,dy)<11;if(shaft&&g.d>=5&&h<24)v=true;if(dk==8&&g.d==8)v=h<48*far}
   if(v!==g.v){g.v=v;for(const o of g.o)o.visible=v}if(v)n++}
  return n}
}
