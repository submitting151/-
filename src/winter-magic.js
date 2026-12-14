import * as T from 'three';
const TAU=2*Math.PI,sat=t=>Math.min(1,Math.max(0,t)),fract=t=>t-Math.floor(t);
// Bright cores, soft halos and diffraction spikes share one additive draw call.
export function radiance(parent,max=2200){
  const geo=new T.BufferGeometry();
  for(const [key,size] of [['position',3],['tint',3],['diam',1],['flare',1]])
    geo.setAttribute(key,new T.BufferAttribute(new Float32Array(max*size),size).setUsage(T.DynamicDrawUsage));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{pixels:{value:900}},
    vertexShader:'attribute vec3 tint;attribute float diam,flare;varying vec3 col;varying float spikes;uniform float pixels;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(diam*pixels/max(.2,-v.z),1.6,125.);col=tint;spikes=flare;}',
    fragmentShader:'varying vec3 col;varying float spikes;void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float r=length(p);float hot=exp(-22.*r*r);float halo=.28*exp(-4.6*r);float ray=exp(-min(p.x,p.y)*36.)*pow(max(0.,1.-max(p.x,p.y)),1.7);float a=(hot+halo+ray*spikes)*smoothstep(1.,.72,r);gl_FragColor=vec4(col,a);}'.replace('smoothstep(1.,.72,r)','(1.-smoothstep(.72,1.,r))')});
  const pts=new T.Points(geo,mat);pts.frustumCulled=false;parent.add(pts);let n=0;
  return {begin(p){n=0;mat.uniforms.pixels.value=p},dot(x,y,z,size,color,power=1,spikes=0){
    if(n===max||power<.004)return;const a=geo.attributes;a.position.setXYZ(n,x,y,z);
    a.tint.setXYZ(n,color[0]*power,color[1]*power,color[2]*power);a.diam.setX(n,size);a.flare.setX(n,spikes);n++;
  },end(){geo.setDrawRange(0,n);Object.values(geo.attributes).forEach(a=>a.needsUpdate=true)}};
}
export const gold=[2.9,1.55,.47],ivory=[3.2,2.9,1.93],mint=[.64,1.9,1.46],rose=[2.2,.77,.65];
export function treeMagic(field,step,age,time,y,radius){
  const dot=field.dot;
  const ice=[.45,1.5,3.4],violet=[1.47,.56,3.08],palette=[ivory,mint,ice,gold,violet];
  if(step===1){
    const path=q=>[1.4*(1-q)*Math.sin(q*6-1.15),.058+4.46*(1-q**1.36),.65*(1-q)*Math.cos(q*7)];
    // The comet's wake breaks into smaller, slower grains.
    if(age<1.44)for(let i=0;i<520;i++){
      const q=fract(i*.75488),life=age-.65*q;
      if(life<0||life>.81)continue;
      const [x,h,z]=path(q),a=i*2.4,r=(.024+.28*life)*fract(.618*i);
      dot(x+r*Math.cos(a),h+life*.36*Math.sin(i),z+r*Math.sin(a),i%15?.049:.16,
        i%3?gold:ice,(1-life/.81)**2,1.34);
    }
    if(age<.95)for(let i=0;i<75;i++){const q=(age-i*.004)/.65;if(q>1||q<0)continue;dot(...path(q),i?.08+.10*(1-i/75):.52,i?gold:ivory,1-i/75,i===0?1.5:0)}
    const land=age-.65;
    if(land>=0){
      const burst=Math.exp(-land*5.4);
      dot(0,.058,0,1.82,ivory,burst*2.2,2.5);
      // Follow the crests in the lake shader with low sprays of sparkling ice.
      for(let i=0;i<840&&land<3.7;i++){
        const q=land-.197*(i%4)-fract(i*.318)*.086;
        if(q<=0)continue;
        const a=i*2.4+.12*q,r=3.65*Math.log(1+q*1.16)+.095*Math.sin(i*1.15);
        const h=.012+.14*fract(i*.754)*Math.exp(-q*1.65);
        dot(Math.cos(a)*r,h,Math.sin(a)*r,i%13?.046:.147,
          i%7===0?gold:ice,.67*Math.exp(-q*1.24)*(.47+.53*Math.cos(i+q*6)),1.85);
      }
      for(let i=0;i<520;i++){
        const q=fract(i*.618+land*.049),r=.15+q*2.85,a=q*9.7+land*.26+i%3*TAU/3+.12*Math.sin(i*2.1);
        const w=sat(land*2.8-q)*(.43+.42*Math.sin(time*2.3+i))*(1-q)**1.24;
        dot(r*Math.cos(a),.024+.028*fract(i*.428),r*Math.sin(a),i%17?.034:.088,palette[i%5],w,1.54);
      }
      for(let i=0;i<150;i++){const q=land/(.65+fract(i*.618)*.8),a=i*2.4,r=q*(.35+fract(i*.731)*.72);
        if(q<1)dot(Math.cos(a)*r,.06+.45*Math.sin(Math.PI*q)*fract(i*.39),Math.sin(a)*r,.052+fract(i*.37)*.11,i%4?gold:mint,1-q,1)}
      for(let i=0;i<54;i++){const q=fract(land*.40+i*.618),a=i*2.4+land*.82,r=.12+.22*q;
        dot(r*Math.cos(a),.05+q*.64,r*Math.sin(a),i%8?.055:.17,i%3?gold:mint,Math.sin(q*Math.PI)**1.4,1.15)}
      dot(0,.12,0,.52,ivory,.23+.12*Math.exp(-land),1);
    }
  }
  if(step===2){
    const progress=sat((age-.6)/3.5);
    // Three leading lights weave up from the reflected rings. The tails follow
    // earlier heights of the reveal front, so the arcs hug the actual branches.
    for(let arm=0;arm<3;arm++){
      for(let j=0;j<310;j++){
        const u=j/310,q=age-u*.94;
        if(q<=0)continue;
        const f=sat((q-.60)/3.5);
        const h=.08+4.61*(1-Math.cos(f*Math.PI))*.5+.14*Math.sin(f*Math.PI);
        const r=q<.6?2.12:radius(h)+.145+.085*Math.cos(u*9.+arm);
        const a=arm*TAU/3+q*3.9+.28*Math.sin(q*3.);
        const weight=(1-u)**1.55*sat((4.37-age)/.48)*sat((q-.22)*3);
        const shade=[gold,mint,violet][arm];
        dot(Math.cos(a)*r,h,Math.sin(a)*r,j===0?.46:.039+.07*(1-u),j===0?ivory:shade,weight*(j===0?1.7:.59),j===0?2:0);
        if(j%2===0){
          const spread=.035+u*.23;
          dot(Math.cos(a)*(r+spread*Math.sin(j*2.41)),h+spread*Math.cos(j),Math.sin(a)*r,
            j%12?.048:.128,j%4?ivory:shade,weight,1.7);
        }
      }
    }
    for(let i=0;i<850;i++){
      const f=fract(i*.618+time*.25),a=i*2.4+time*.54;
      const h=.034+f*(y+.44),r=radius(h)+.17+.4*fract(i*.752);
      const tw=Math.max(0,Math.cos(time*3+i*1.73))**6;
      dot(r*Math.cos(a),h,r*Math.sin(a),.038+tw*.097,palette[i%5],
        sat(progress*7)*(.17+.67*tw)*Math.sin(Math.PI*f),1.45);
    }
    for(let i=0;i<260;i++){
      const q=fract(time*.57+i*.618),h=Math.max(.04,y-.48+q*1.05),a=i*2.4+time*(.72+q*.9),r=radius(h)+.08+.36*q;
      dot(r*Math.cos(a),h,r*Math.sin(a),i%11?.055:.16,i%4?gold:mint,.75*Math.sin(q*Math.PI)**2,1.5);
    }
  }
  if(step===3){
    const p=sat(age/1.3);
    for(let i=0;i<140;i++){
      const a=i*2.4,zz=2*fract(i*.75488)-1,r=Math.sqrt(1-zz*zz),d=.13+1.1*(1-p)**1.6;
      dot(Math.cos(a)*r*d,4.96+zz*d,Math.sin(a)*r*d,.055+.06*fract(i*.37),i%3?ivory:gold,1-p*.84,1)
    }
    const b=Math.exp(-((age-1.05)**2)/.045);
    dot(0,4.97,0,.72+b*.85,ivory,.42+b*.8,2);
  }
  if(step===4){
    for(let j=0;j<2;j++)for(let i=0;i<230;i++){
      const t=age-i*.0026,q=sat(t/2.15),h=4.83-4.19*q,r=radius(h)+.07,a=q*TAU*2.8+j*Math.PI;
      if(t<0)continue;
      dot(r*Math.cos(a),h,r*Math.sin(a),i===0?.34:.039+.087*(1-i/230),j?mint:gold,
        (1-i/230)*sat((2.8-age)/.55),i===0?1.8:.12);
      if(i%3===0)dot((r+.15*Math.sin(i))*Math.cos(a),h+.09*Math.cos(i*1.4),(r+.12)*Math.sin(a),.064,ivory,(1-i/230)*sat((2.8-age)/.5),1);
    }
  }
  if(step===3||step===4)dot(0,4.97,0,.46,ivory,.29+.09*Math.sin(time*2.7),1.7);
}
