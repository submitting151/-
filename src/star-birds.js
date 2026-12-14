import * as T from 'three';
import {radiance,ivory,gold,mint} from './winter-magic.js';
const ice=[.65,1.57,3.05],peach=[2.48,.79,.44];
const sat=x=>Math.min(1,Math.max(0,x)),ease=x=>sat(x)**2*(3-2*sat(x));
const tau=Math.PI*2;
const up=new T.Vector3(0,1,0);
const trip=2.32,carry=1.27;
function pickup(index){
  return 1.46+(index%6)*.095+Math.floor(index/6)*trip;
}
function departure(index){
  return pickup(index<12?index:index-12);
}
export function delivery(i,stage,age){
  if(stage<3)return 0;
  const scene=i<12?3:4;
  return stage>scene?1:stage<scene?0:ease((age-departure(i))/carry);
}
const dock=new T.Vector3();
export function restingPlace(i,v,camera,clock,q,vf){
  const sign=i%2?-1:1,k=Math.floor(i/2);
  const d=Math.hypot(camera.position.x,camera.position.z);
  // Stagger three rows in perspective along both banks; keep the seed landing clear.
  const slot=(k*7)%15,row=slot%3,col=Math.floor(slot/3);
  const depth=d*([1.37,1.02,.819][row]+.058*Math.sin(7*i));
  const x=.145+.156*col+.044*row+.021*Math.sin(i*7)+(row===2&&col===0?.072:0);
  v.set(sign*x*vf*camera.aspect*depth,.014,d-depth);
  const band=Math.floor(k/3),lane=k%3;
  const h=.95+.764*band+.17*lane+.134*Math.sin(1.4*i)+.064*Math.sin(clock*1.2+i);
  const edge=1.97*(1-(h-.73)/4.16);
  const width=Math.max(.51,edge)+lane*(.28+Math.min(1.68,camera.aspect)*.51)+.17+.09*Math.sin(i);
  const z=lane===0?.79:.35+.52*Math.sin(i*2.71);
  dock.set(sign*Math.min(width+.094*Math.sin(clock*.75+i),.88*vf*camera.aspect*(d-z)),h,z);
  v.lerp(dock,q);
  const lift=Math.sin(Math.PI*q);
  v.y+=lift*(.43+.16*Math.sin(i));
  v.x+=.26*lift*sign*Math.cos(i*1.7);
  return v.applyAxisAngle(up,Math.atan2(camera.position.x,camera.position.z));
}
export function starBirds(parent){
  const field=radiance(parent,9600),p=new T.Vector3(),v=new T.Vector3(),next=new T.Vector3();
  const right=new T.Vector3();
  const hues=[gold,ice,mint,peach,gold,ice];
  return function flock(camera,gifts,stage,age,t,pixels,spread){
    const vf=Math.tan(camera.fov*Math.PI/360);
    field.begin(pixels);
    if(stage>=3)for(let i=0;i<6;i++)for(let pair=0;pair<2;pair++){
      const free=ease(spread/1.89);
      const first=stage===3?0:12,last=stage===3?6:24;
      const start=stage===3?ease(age/.24):1;
      if(start===0)continue;
      let index=stage>4?24+i:first+i;
      if(stage<=4)while(index<last+i&&age>=departure(index+6))index+=6;
      const side=index%2?-1:1;
      const flight=age-departure(index);
      const returning=stage<=4&&index<last+i?ease((flight-carry)/(trip-carry)):0;
      const launch=free||((stage<=4&&(flight<carry||returning>0))?1:0);
      const a=t*(.248+i*.018+pair*.039)+i*tau/6+pair*1.32,depth=8.36+1.23*Math.sin(a+.8);
      const drift=.54*Math.sin(1.5*a+i)+.109*Math.cos(4*a)-(stage===6?.12*ease(age/1.4):0);
      p.set(vf*camera.aspect*depth*Math.sin(a)*(i%3===0?.88:1.24),depth*vf*drift,-depth).applyMatrix4(camera.matrixWorld);
      function perch(idx,out){
        const gift=gifts[idx];
        out.copy(gift.position);out.y+=gift.scale.y*(.57+.09*(idx%4))+.115+pair*.043;
      }
      perch(index,v);
      if(stage===3&&flight<0){
        const f=ease((age-pair*.095)/(departure(i)-pair*.095));
        next.set(side*vf*camera.aspect*depth*1.31,depth*vf*(.23+.49*Math.cos(i*2.2)+pair*.14),-depth).applyMatrix4(camera.matrixWorld);
        v.lerp(next,1-f);v.y+=.8*Math.sin(f*Math.PI);
      }
      if(stage===4&&index===12+i&&flight<0){
        const f=ease(age/departure(index));
        perch(6+i,next);v.lerp(next,1-f);
        v.y+=Math.sin(Math.PI*f)*.72;
      }
      if(returning>0){
        perch(index+6,next);v.lerp(next,returning);
        v.y+=.39*Math.sin(Math.PI*returning);
      }
      right.setFromMatrixColumn(camera.matrixWorld,0);
      const apart=(pair?1:-1)*(.22+.11*launch+.036*Math.sin(t*1.92+i));
      v.addScaledVector(right,apart);
      if(free>0)v.lerp(p,free);
      const bob=.5+.5*Math.cos(t*2.9+i),wing=t*(6.1+i*.27+pair*.46)+i+pair*1.7;
      const beat=.12+Math.sin(wing)*.92;
      const scale=(.65+.065*(i%3)+.115*launch+.09*free)*Math.min(1,Math.sqrt(camera.aspect+.14))*ease(start*3);
      const dir=T.MathUtils.lerp(side*(returning>0?1:-1),Math.tanh(10*Math.cos(a)),free);
      const co=Math.cos(Math.atan2(camera.position.x,camera.position.z)),si=Math.sin(Math.atan2(camera.position.x,camera.position.z));
      const flap=launch+(1-launch)*(.24+.65*Math.pow(bob,5));
      const tint=pair?hues[(i+2)%6]:hues[i];
      // Gold threads connect both feet to the bow only while the pair carries a parcel.
      if(flight>=0&&flight<=carry&&stage<=4){
        const box=gifts[index],line=next.copy(box.position);
        line.y+=box.scale.y*(.51+.09*(index%4));
        for(let k=0;k<18;k++){
          const f=k/18;
          field.dot(line.x+(v.x-line.x)*f,line.y+(v.y-line.y-.045)*f-.034*Math.sin(Math.PI*f),
            line.z+(v.z-line.z)*f,.023,ivory,.61*Math.sin(Math.PI*flight/carry),.1);
        }
      }
      function dot(x,y,z,size,col,w=1,flare=0){
        const xx=(x*dir+z*.34)*scale,zz=(z*dir-x*.34)*scale;
        field.dot(v.x+xx*co+zz*si,v.y+(y+.018*bob)*scale,v.z+zz*co-xx*si,size*scale,col,w,flare);
      }
      // The two wings fold against the back and fan into seven separate primaries.
      for(const side of [-1,1])for(let feather=0;feather<7;feather++){
        const f=feather/6;
        for(let j=0;j<=21;j++){
          const u=j/21,L=u*(.39-.16*f),angle=beat+.52-.62*f-.35*u*u*Math.cos(wing);
          const fold=-.26*u,x=(1-flap)*fold+flap*((.09-.27*f)*u-.105*u*u);
          const y=.038+.08*u*(1-flap)+flap*(L*Math.sin(angle)+.09*Math.sin(u*Math.PI));
          const z=side*(.036+.046*u+flap*L*Math.cos(angle));
          dot(x,y,z,.026+.023*(1-u),j===21?ivory:tint,.28+.24*u,j===21?1.5:0);
        }
      }
      for(let j=0;j<120;j++){
        const u=j/120,a=j*2.4,r=.071*Math.sin(Math.PI*u);
        dot(.255*u-.14,.04*u+r*Math.sin(a),r*Math.cos(a),.048,j%4?tint:ivory,.43);
      }
      for(let j=0;j<30;j++)dot(.122+.046*Math.sin(j*2.4),.087+.049*Math.cos(j*2.4),.024*Math.sin(j),.053,ivory,.47);
      for(let j=0;j<14;j++){
        const f=j/13;
        dot(.15+.092*f,.084-.015*f,0,.033,gold,.68);
        for(const k of [-1,1])dot(-.097-.22*f,-.004+f*(k*.053-.032),k*.06*f,.039,tint,.9-f*.5);
      }
      dot(.12,.092,0,.105,ivory,.85,1.4);
      for(let j=0;j<64;j++){
        const f=(j*.618+t*.76)%1;
        dot(-.12-f*(.26+launch*.61),-.12*f+.068*Math.sin(2.4*j+f*3),.1*Math.cos(j),j%9?.039:.10,tint,(1-f)**2,.95);
      }
    }
    field.end();
  };
}
