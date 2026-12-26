// 재질 표. tile: 타일 한 장이 덮는 크기(m). fit: 벽 높이에 텍스처 세로를 맞춤. ext: 항상 보이는 외부 재질.
const m=(tile,rough=.7,o={})=>({tile:Array.isArray(tile)?tile:[tile,tile],rough,metal:0,...o});
const col={brass:'#c9974a',gold:'#dba545',copper:'#b96a3d',xbrass:'#b98a45',steel:'#b9bec2'},it='fabric leather gloss xport wool hair'.split(' ');
export const MATS={
 // 벽 (세로 맞춤 패널)
 oak:m([2.4,2.6],.38,{tex:1,nrm:1,fit:1}), mahog:m([2.4,2.6],.3,{tex:1,nrm:1,fit:1}), walnut:m([2.4,2.6],.32,{tex:1,nrm:1,fit:1}),
 louis:m([2.6,2.6],.4,{tex:1,nrm:1,fit:1}), jacob:m([2.4,2.6],.45,{tex:1,nrm:1,fit:1}), georg:m([2.2,2.6],.45,{tex:1,nrm:1,fit:1}),
 pine:m([1.6,2.6],.5,{tex:1,nrm:1,fit:1}), trellis:m([1.6,2.6],.6,{tex:1,nrm:1,fit:1}), arab:m([1.6,2.6],.25,{tex:1,fit:1}),
 damask:m([2.4,2.6],.7,{tex:1,nrm:1,fit:1}), steelin:m([2,2.6],.45,{tex:1,nrm:1}), pooltile:m([1.2,1.2],.2,{tex:1,nrm:1}),
 iron:m([2,2],.6,{tex:1,nrm:1,metal:.35}), rust:m([3,3],.8,{tex:1,nrm:1,metal:.2}),
 // 바닥
 lino1:m(1.6,.22,{tex:1}), lino2:m(1.2,.3,{tex:1}), linored:m(1.2,.28,{tex:1}), dinetile:m(1.4,.25,{tex:1}), turkfl:m(1.2,.25,{tex:1}),
 carpetr:m(1.4,.95,{tex:1}), carpetb:m(1.4,.95,{tex:1}), carpetg:m(1.4,.95,{tex:1}), axmin:m(2.2,.95,{tex:1}),
 teakin:m([2,2],.55,{tex:'teak',nrm:1}), court:m([2,2],.4,{tex:1}), plate:m(1,.5,{tex:1,nrm:1,metal:.5}), grate:m(.5,.6,{tex:1,metal:.4,alpha:1}),
 // 천장
 ceilw:m(1.6,.6,{tex:1,nrm:1}), ceilorn:m(2.2,.6,{tex:1,nrm:1}), ceilred:m(1.4,.5,{tex:1}),
 // 외부
 teak:m([2,2],.6,{tex:1,nrm:1,ext:1}), hullb:m([6,3],.45,{tex:1,nrm:1,ext:1}), hullw:m([6,3],.45,{tex:1,nrm:1,ext:1}), hullr:m([6,3],.7,{tex:1,nrm:1,ext:1}),
 wsteel:m([3,2.6],.45,{tex:'hullw',nrm:1,ext:1}), funnel:m([4,2],.45,{tex:1,nrm:1,ext:1}), funnelb:m([4,2],.5,{tex:'hullb',nrm:1,ext:1}),
 xpaint:m(1,.5,{ext:1}), xwood:m(1.2,.5,{tex:'wood',ext:1}), xcanvas:m(1,.85,{tex:'canvas',ext:1}), xbrass:m(1,.3,{metal:1,ext:1}), xglass:m(1,.08,{glass:1,ext:1}), xport:m(1,.12,{port:1,ext:1}), xname:m(1,.4,{tex:1,ext:1,alpha:1}), xflag:m(1,.8,{tex:1,ext:1,dbl:1}), xgrate:m(.5,.6,{tex:'grate',alpha:1,ext:1}),
 // 소품
 wood:m(1.2,.4,{tex:1}), paint:m(1,.5), gloss:m(1,.2), fabric:m(.5,.9,{tex:1}), leather:m(.7,.45,{tex:1,nrm:1}), wicker:m(.3,.7,{tex:1,nrm:1}), linen:m(1,.85,{tex:'canvas'}),
 brass:m(1,.28,{metal:1}), gold:m(1,.35,{metal:1}), steel:m(1,.3,{metal:1}), copper:m(1,.3,{metal:1}), cast:m(1.5,.5,{tex:'castm',nrm:0,metal:.15,gain:2.1}),
 boiler:m([2,2],.6,{tex:1,nrm:1,metal:.3}), front:m([1,1],.55,{tex:1,nrm:1}), coal:m(1.2,.8,{tex:1,nrm:1}), marble:m(1.6,.2,{tex:1}),
 skin:m([1,1],.48), cloth:m([1,1],.92,{tex:'canvas',nrm:0}),
 wool:m([1,1],.92,{tex:1}), hair:m([1,1],.55),
 // 항구
 brick:m([2,2],.85,{tex:1,nrm:1}), setts:m([2.4,2.4],.8,{tex:1,nrm:1}), conc:m([4,4],.85,{tex:1}), corr:m([2,2],.6,{tex:1,nrm:1}), slate:m([2,2],.7,{tex:1}), psign:m([1,1],.6,{tex:1}), psteel:m(1,.55), psky:m(1,.15,{glow:3,tex:'winl'}),
 glow:m(1,.5,{glow:1}), fire:m(1,.8,{tex:1,glow:2}), glass:m(1,.06,{glass:1}), stained:m([1,1],.3,{tex:1,glow:3}), dome:m([1,1],.3,{tex:1,glow:3,dbl:1}), winl:m([1,1],.3,{tex:1,glow:3}),
 scroll:m([1,1],.4,{tex:1,alpha:1,metal:.5,dbl:1}), leaf:m(1,.6,{tex:1,alpha:1,dbl:1}), ivy:m([1.6,2.6],.6,{tex:1,alpha:1,fit:1,dbl:1}),
 books:m([1,1],.6,{tex:1}), art:m([1,1],.5,{tex:1}), clock:m([1,1],.4,{tex:1}), map:m([1,1],.7,{tex:1}), signs:m([1,1],.5,{tex:1}), pool:m(1.5,.05,{glass:2}), net:m(.5,.9,{tex:1,alpha:1,dbl:1}), keys:m([1,1],.3,{tex:1}),
};
for(const k in col)MATS[k].col=col[k];for(const k of it)MATS[k].it=1;
