import * as T from 'three';
import {radiance,gold,ivory,mint,rose} from './winter-magic.js';
const tau=Math.PI*2,ice=[.62,1.35,3.25],lilac=[1.8,.62,2.85];
const hues=[gold,ivory,ice,mint,rose,lilac],clamp=T.MathUtils.clamp;
export const releaseTime=1.24;
export function dissolveTree(parent,parts){
  const count=6400,stars=radiance(parent,count+120),samples=[];
  let seed=28;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const sources=parts.map(o=>o.geometry.attributes.position);
  for(let i=0;i<count;i++){
    // Start on the actual GLB needles, ornaments and star. Give most weight to foliage.
    const attr=sources[Math.floor(rnd()*(i%4?Math.min(7,sources.length):sources.length))];
    const j=Math.floor(rnd()*attr.count),y=attr.getY(j);
    const r=.014+Math.pow(rnd(),.80)*1.04;
    const stream=i%3;
    samples.push({x:attr.getX(j),y,z:attr.getZ(j),
      delay:Math.max(0,(5.32-y)/5.32*releaseTime-.085),
      phase:rnd()*tau,dx:(rnd()+rnd()-1)*.23,dy:(rnd()+rnd()-1)*.154,r,
      a:stream*tau/3-r*4.9+(rnd()-.5)*.26,depth:8+rnd()*3.3,
      size:rnd(),tint:i%4===0?hues[Math.floor(rnd()*6)]:[gold,ice,ivory][stream]});
  }
  const p=new T.Vector3();
  return function release(camera,vf,yaw,age,pixels,clock){
    stars.begin(pixels);
    if(age<0){stars.end();return}
    const co=Math.cos(yaw),si=Math.sin(yaw);
    for(let i=0;i<count;i++){
      const s=samples[i],elapsed=age-s.delay;
      if(elapsed<0)continue;
      const q=clamp(elapsed/(1.13+.43*s.size),0,1),e=q*q*(3-2*q);
      const a=s.a+clock*.095+1.58*(1-e);
      const nx=Math.cos(a)*s.r+s.dx,ny=Math.sin(a)*s.r*.64+s.dy+.17*nx+.024*Math.sin(clock+s.phase);
      const z=s.depth+Math.sin(s.phase+clock*.45)*.45;
      p.set((nx*co+.21*si*(s.depth-9.6))*vf*camera.aspect*z,ny*vf*z,-z+si*nx*1.3).applyMatrix4(camera.matrixWorld);
      if(e<1){
        const lift=Math.sin(Math.PI*q);
        p.x=p.x*e+(s.x*co+s.z*si)*(1-e)+lift*Math.cos(s.phase)*.68;
        p.y=p.y*e+s.y*(1-e)+lift*(.56+.48*Math.sin(s.phase));
        p.z=p.z*e+(s.z*co-s.x*si)*(1-e)+lift*Math.sin(s.phase)*.7;
      }
      const tw=.5+.5*Math.sin(clock*(1.3+s.size)+s.phase*13);
      const flash=Math.min(1,elapsed*13)*Math.exp(-elapsed*3.5);
      const sparkle=s.size>.96?tw**9:0;
      const power=.20+.44*tw+sparkle*1.24+flash*1.32;
      stars.dot(p.x,p.y,p.z,.030+.091*s.size**3+.16*sparkle+.061*flash,s.tint,power,sparkle*2);
    }
    if(age>1){
      const k=clamp((age-1)/1.5,0,1);
      p.set(0,0,-9).applyMatrix4(camera.matrixWorld);
      stars.dot(p.x,p.y,p.z,1.2,ivory,k*.59,3);
      stars.dot(p.x,p.y,p.z,1.6,lilac,k*.15);
    }
    stars.end();
  };
}
