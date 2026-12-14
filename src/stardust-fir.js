import * as T from 'three';

// Branches are curved streams of individually pulsing grains. The tier heights
// and radial falloff match the Blender model, so the original ornaments still fit.
export function starFir(hero,foliage,trunk,decor){
  for(const o of [...foliage,...trunk,...decor]){
    const mat=o.material;
    const core=o.name.startsWith('Crown'),stem=o.name.startsWith('Trunk');
    mat.transparent=true;mat.depthWrite=false;o.castShadow=false;o.receiveShadow=false;
    mat.opacity=core?.46:stem?.15:foliage.includes(o)?0:o.name.startsWith('Baubles')?.66:.43;
    o.renderOrder=core?-4:stem?-3:-2;
    if(!mat.opacity)o.layers.disable(0);
  }
  const pos=[],props=[];
  let seed=9357;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const tau=Math.PI*2;
  for(let k=0;k<8;k++){
    const f=k/8,R=1.88*(1-f)**.94,H=.72+3.91*f,span=Math.min(4.63-H,.72+.8*(1-f));
    const n=Math.round(16-7*f);
    for(let j=0;j<n;j++){
      const a=tau*(j/n+k*.039),l=R*(.94+.1*rand());
      for(let i=0;i<490*(1-.65*f);i++){
        const u=.055+.975*Math.sqrt(rand()),w=rand()*2-1;
        const r=l*u,ang=a+w*Math.sin(u*2.68)*Math.PI/n+.105*u*u;
        const grit=rand()<.08?.18:.038;
        const y=H+span*(.073+1.03*(1-u)**2)+.08*Math.sin(u*4+w*2.6)+grit*(rand()+rand()-1);
        pos.push(r*Math.cos(ang)+grit*(rand()-.5),y,r*Math.sin(ang)+grit*(rand()-.5));
        props.push(rand()*tau,rand(),u,rand());
      }
    }
  }
  for(let i=0;i<5500;i++){
    const h=rand(),y=.63+h*4.02,a=h*24+rand()*.23;
    const r=1.86*(1-h)**.86+.036+.19*(rand()+rand()-1);
    pos.push(r*Math.cos(a),y+rand()*.066,r*Math.sin(a));
    props.push(rand()*tau,rand(),1,1.1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('info',new T.Float32BufferAttribute(props,4));
  const u={clock:{value:0},top:{value:6},pixels:{value:800},strength:{value:1}};
  const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 info;uniform float clock,top,pixels,strength;varying vec3 hue;varying float shine;
      void main(){
        vec3 p=position;float ph=info.x+clock*(.6+info.y*1.6);
        p+=.014*vec3(sin(ph),cos(ph),cos(ph*.78));
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        float front=1.-smoothstep(top-.015,top+.08,p.y);
        float tw=.5+.5*sin(ph*1.5+p.y);
        float core=pow(info.y,16.);
        shine=pow(tw,11.)*core;
        vec3 tint=mix(vec3(.022,.36,.33),vec3(.047,1.08,.59),info.z);
        if(info.w>.93)tint=vec3(.56,1.22,1.48);
        if(info.w>1.||info.w<.014)tint=vec3(1.52,.87,.22);
        float rim=smoothstep(.68,1.,info.z);
        hue=front*strength*(tint*(.10+.26*tw+.08*rim)+shine*vec3(1.26,.92,.4));
        gl_PointSize=clamp(pixels*(.016+.022*info.y+.028*core+.128*shine)/max(.5,-v.z),1.35,54.);
      }`,
    fragmentShader:`
      varying vec3 hue;varying float shine;
      void main(){
        vec2 p=abs(gl_PointCoord-.5)*2.;float r=dot(p,p);
        float star=exp(-min(p.x,p.y)*32.)*max(0.,1.-r)*shine;
        gl_FragColor=vec4(hue,exp(-r*10.)+.092*exp(-r*3.)+star);
      }`
  });
  const points=new T.Points(g,mat);points.renderOrder=0;hero.add(points);
  return (clock,top,pixels,strength)=>{
    u.clock.value=clock;u.top.value=top;u.pixels.value=pixels;u.strength.value=strength;
    for(const o of foliage)if(o.name.startsWith('Crown'))o.material.opacity=.46*strength;
  };
}
