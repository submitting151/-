import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const tau=Math.PI*2;
export const PARCEL_COUNT=30;
// Printed paper, ribbon and a bent strip bow. Geometry is shared across the fleet.
export function parcelCollection(){
  const gifts=[],box=new RoundedBoxGeometry(1,1,1,2,.045),round=new T.CylinderGeometry(.5,.5,1,32);
  const paperColors=['#246c6a','#993f50','#68788e','#305747','#c08059','#8c687e','#476689','#b69a71','#416e68'];
  const ribbons=['#f0c684','#ecded2','#cc9396'].map(color=>new T.MeshStandardMaterial({color,metalness:.43,roughness:.36}));
  const papers=paperColors.map((color,k)=>{
    const sheet=document.createElement('canvas');sheet.width=sheet.height=128;const c=sheet.getContext('2d');
    c.fillStyle=color;c.fillRect(0,0,128,128);c.strokeStyle='#f4dfb88c';c.fillStyle='#f4dfb8ad';c.lineWidth=1.3;
    for(let i=-1;i<5;i++)for(let j=-1;j<5;j++){const x=i*36+(j%2)*17,y=j*34;
      if(k%3===0){c.save();c.translate(x,y);for(let n=0;n<6;n++){c.rotate(tau/6);c.beginPath();c.moveTo(0,0);c.lineTo(0,8);c.moveTo(0,5);c.lineTo(3,3);c.stroke()}c.restore()}
      else if(k%3===1){c.beginPath();c.moveTo(x,y-5);c.lineTo(x+2,y);c.lineTo(x,y+5);c.lineTo(x-2,y);c.fill()}
      else{c.beginPath();c.moveTo(x-10,y+8);c.lineTo(x+7,y-9);c.stroke()}
    }
    const tex=new T.CanvasTexture(sheet);tex.colorSpace=T.SRGBColorSpace;
    return new T.MeshStandardMaterial({map:tex,roughness:.64,metalness:.06});
  });
  const bow=new T.TorusGeometry(1,.19,7,28);
  for(let i=gifts.length;i<PARCEL_COUNT;i++){
    const g=new T.Group(),paint=papers[i%papers.length],ribbon=ribbons[i%3];
    const circular=i%4===0,w=.48+.08*(i%3),h=.36+.09*(i%4),d=circular?w:.41+(i%3)*.06;
    function part(geo,mat,x,y,z,sx,sy,sz,tilt=0){
      const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=tilt;g.add(o);
    }
    part(circular?round:box,paint,0,h/2,0,w,h,d);
    part(circular?round:box,paint,0,h-.012,0,w*1.055,.09,d*1.055);
    if(circular)part(round,ribbon,0,h*.67,0,w*1.009,.06,d*1.009);
    else{part(box,ribbon,0,h/2,0,w*.14,h+.075,d*1.063);part(box,ribbon,0,h/2+.005,0,w*1.064,h+.075,d*.14)}
    for(const side of [-1,1])part(bow,ribbon,side*w*.15,h+.11,0,.105,.055,.055,side*.55);
    gifts.push(g);
  }
  return gifts;
}
export function pilePoint(i,out){
  const a=i*2.39996,r=.33+.238*Math.sqrt(i);
  return out.set(Math.cos(a)*r,i%6===0?.17:.04,Math.sin(a)*r);
}
