import * as T from 'three';

// A continuous panoramic treeline with seeded, branching firs. The channels
// encode depth layers so the same ridges can be reflected on the ice.
function horizon(random){
  const c=document.createElement('canvas'),w=c.width=8192,h=c.height=512,ctx=c.getContext('2d');
  ctx.fillStyle='black';ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='lighter';
  for(let layer=0;layer<3;layer++){
    const yAt=x=>{
      const a=x/w*Math.PI*2;
      return [282,384,445][layer]+[54,21,10][layer]*(Math.sin(11*a+layer)+.55*Math.cos(17*a)+.32*Math.sin(35*a+layer)+.19*Math.sin(81*a)+.09*Math.sin(158*a)+.044*Math.cos(371*a));
    };
    ctx.fillStyle=['#f00','#0f0','#00f'][layer];
    ctx.beginPath();ctx.moveTo(0,h);
    let rough=0;
    for(let x=0;x<=w;x++){
      rough=.93*rough+(random()-.5)*(layer===0?11:4);
      ctx.lineTo(x,yAt(x)+rough);
    }
    ctx.lineTo(w,h);ctx.closePath();ctx.fill();
    if(!layer)continue;
    for(let x=0;x<w;x+=1+random()*layer*6){
      const y=yAt(x)+12,size=(.45+.8*random())*(layer===1?53:95)*(.84+.25*Math.sin(x*.023));
      const width=size*(.078+.105*random());
      ctx.beginPath();ctx.moveTo(x,y-size);
      for(const sign of [1,-1]){
        ctx.moveTo(x,y-size);
        for(let k=1;k<=21;k++){
          const f=k/21,u=x+sign*width*f**.68*(.6+.67*random()),v=y-size+f*size;
          ctx.lineTo(u,v-size*.035*random());ctx.lineTo(u+sign*1.4,v+2);
          ctx.lineTo(x+(u-x)*(.22+random()*.47),v);
        }
        ctx.lineTo(x,y+1);ctx.closePath();
      }
      ctx.fill();
    }
  }
  const tex=new T.CanvasTexture(c);tex.wrapS=T.RepeatWrapping;
  return tex;
}
const skyShader=`
uniform sampler2D ridges,grain;
uniform float t,impact,grow,glow,contact,fade;
varying vec3 vRay;
float noise(vec2 p){return texture2D(grain,p/256.,0.).r;}
float mist(vec2 p){
  return .53*noise(p)+.265*noise(p*2.12)+.14*noise(p*4.21)+.065*noise(p*8.28);
}
// A folded ribbon mapped to longitude. The narrow green hem fades up into violet.
vec3 veil(float a,float h,float offset,float k){
  float drift=t*.074+offset;
  float u=a+.038*sin(7.*a+drift)+.018*cos(a*13.-drift*.8);
  float b=offset*4.+u*11.+.37*sin(19.*u+drift);
  float r=.222+.084*sin(u*5.+drift*.6)+.047*sin(b+drift)+.022*cos(u*24.-drift)+k;
  float folds=sin(37.*u+drift)*.008+cos(u*58.-drift)*.004;
  float delta=h-r-folds;
  float s=a+delta*(.23*sin(a*4.+offset)+.11)+.008*sin(29.*a+drift)+t*.008;
  vec2 q=vec2(cos(s),sin(s));
  float detail=noise(q*84.+offset)*.44+noise(q*223.)*.34+noise(q*577.)*.22;
  float rays=pow(.19+detail,2.6);
  float intensity=.12+.88*pow(.5+.5*cos(u*8.+drift),2.);
  float d=max(0.,delta);
  float base=smoothstep(-.037,.013,delta)*exp(-d*11.);
  float silk=exp(-abs(delta)*18.);
  float upper=smoothstep(-.035,.135,delta)*exp(-d*4.6);
  vec3 green=mix(vec3(.002,.76,.36),vec3(.015,.32,.66),.5+.5*sin(7.*u+offset+drift));
  vec3 high=mix(vec3(.12,.05,.48),vec3(.53,.052,.34),.5+.5*cos(8.*s-drift));
  return intensity*(green*(base*(.23+rays*1.45)+silk*.15)+upper*high*(.18+1.18*rays));
}
void main(){
  vec3 ray=normalize(vRay);
  float a=atan(ray.x,-ray.z), h=abs(ray.y);
  bool ice=ray.y<0.;
  vec2 p=cameraPosition.xz+ray.xz*(cameraPosition.y+.014)/max(.001,-ray.y);
  float r=length(p),waves=0.,sheen=0.,ripple=0.;
  if(ice){
    vec2 uv=p*2.1;
    float n=mist(uv+vec2(0.,t*.16))-.5;
    float fine=noise(uv*13.)-.5;
    float f=impact;
    for(int i=0;i<4;i++){
      float q=f-float(i)*.197;
      float d=r-3.65*log(1.+max(0.,q)*1.16);
      float e=step(0.,q)*exp(-max(0.,q)*1.04)*smoothstep(0.,.08,q);
      float z=d+n*.061;
      waves+=exp(-abs(z)*15.)*e;
      ripple+=exp(-abs(z)*3.7)*sin(z*27.)*e;
    }
    h=abs(h+.058*ripple+.032*n+.009*fine);
    a+=.033*n+.005*fine;
    sheen=n+.36*fine;
  }
  vec2 dir=vec2(cos(a),sin(a));
  float vapour=mist(dir*5.+vec2(h*7.,h*2.+t*.025));
  vec3 sky=mix(vec3(.002,.005,.027),vec3(.032,.086,.165),exp(-h*6.));
  sky+=vec3(.12,.12,.28)*exp(-h*9.)*(.6+vapour);
  sky+=vec3(.026,.037,.105)*smoothstep(.41,.8,vapour);
  sky+=glow*(veil(a,h,0.,0.)+veil(a,h,2.7,.119)*.71+veil(a,h,5.2,-.075)*.36);
  float moon=length(ray*vec3(1.,ice?-1.:1.,1.)-normalize(vec3(.36,.382,-1.)));
  sky+=vec3(1.,.79,.55)*(.18*exp(-moon*19.)+.65*exp(-moon*83.)+1.35*(1.-smoothstep(.022,.023,moon)));
  vec3 forest=texture2D(ridges,vec2(a/6.283185+.5,h/.25)).rgb;
  float fog=exp(-h*19.);
  vec3 mountains=vec3(.018,.046,.104)+vec3(.088,.15,.175)*(vapour*.55+fog);
  sky=mix(sky,mountains,forest.r);
  sky=mix(sky,vec3(.005,.022,.047)+vec3(.045,.09,.14)*fog,forest.g);
  sky=mix(sky,vec3(.002,.008,.021)+vec3(.015,.028,.063)*fog,forest.b);
  sky+=vec3(.024,.056,.095)*exp(-h*57.);
  vec3 shore=sky;
  if(ice){
    sky=sky*(.49+sheen*.33)+vec3(.004,.012,.031)*(1.+sheen);
    sky+=vec3(.032,.061,.103)*exp(-r*.36)*(1.+sheen*1.8);
    sky+=contact*(vec3(.16,.069,.015)*exp(-abs(r-1.63)*2.8)+vec3(.05,.028,.011)*exp(-r*1.2))*(1.+sheen);
    sky*=1.-.72*contact*exp(-r*r*.7);
    sky+=vec3(.11,.6,1.)*max(0.,ripple)*.38+vec3(.75,1.4,1.65)*waves;
    sky+=vec3(.23,.10,.43)*exp(-abs(r-grow)*5.)*step(.01,grow);
    sky+=vec3(1.5,.74,.22)*exp(-r*2.)*exp(-abs(impact)*2.6);
  }
  if(ice)sky=mix(shore,sky,smoothstep(0.,.011,-ray.y));
  sky*=1.-.53*fade;
  gl_FragColor=vec4(sky,1.);
}`;

export function polarNight(scene,cfg){
  let seed=4126;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const data=Uint8Array.from({length:256*256},()=>random()*256);
  const grain=new T.DataTexture(data,256,256,T.RedFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=grain.minFilter=T.LinearFilter;grain.needsUpdate=true;
  const uniforms={grain:{value:grain},ridges:{value:horizon(random)},t:{value:0},glow:{value:1},impact:{value:-10},grow:{value:-1},contact:{value:1},fade:{value:0}};
  const dome=new T.Mesh(new T.SphereGeometry(92,64,40),new T.ShaderMaterial({
    uniforms,depthWrite:false,side:T.BackSide,
    vertexShader:'varying vec3 vRay;void main(){vRay=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}',
    fragmentShader:skyShader
  }));
  dome.frustumCulled=false;dome.renderOrder=-999;scene.add(dome);
  function particles(n,place,vertexShader,fragmentShader,additive){
    const geo=new T.BufferGeometry(),positions=[],meta=[];
    for(let i=0;i<n;i++){positions.push(...place());meta.push(random(),random(),random())}
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('info',new T.Float32BufferAttribute(meta,3));
    const obj=new T.Points(geo,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending}));
    obj.frustumCulled=false;obj.renderOrder=additive?-5:6;scene.add(obj);
  }
  particles(6900,()=>{
    const a=random()*Math.PI*2,h=.066+random()*.91,r=65*Math.sqrt(1-h*h);
    return [r*Math.cos(a),65*h,r*Math.sin(a)];
  },`
    uniform float t,pixels;attribute vec3 info;varying float light;
    void main(){
      gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      gl_PointSize=clamp(pixels*(.0016+.006*pow(info.x,8.)),1.3,12.);
      light=(.24+1.7*pow(info.x,5.))*(.72+.28*sin(t*1.7+info.y*60.))*smoothstep(6.,13.,position.y);
    }`,`varying float light;void main(){
      vec2 p=gl_PointCoord-.5;gl_FragColor=vec4(.86,.92,1.25,light*exp(-18.*dot(p,p)));
    }`,true);
  Object.assign(uniforms,{pixels:{value:900},fall:{value:0},snowSize:{value:1}});
  particles(cfg.flakes,()=>[random()*30-15,random()*12,random()*30-15],`
    attribute vec3 info;uniform float t,fall,pixels,snowSize;
    varying float alpha,soft,spin,cut;
    void main(){
      vec3 p=position;
      p.y=mod(p.y-fall*(.32+.55*info.y),12.);
      p.x=mod(p.x+15.+.125*fall+.34*sin(t*.68+info.z*62.)+.065*sin(2.*t+info.x*20.),30.)-15.;
      p.z+=.27*cos(t*.53+info.y*36.);
      vec4 v=viewMatrix*vec4(p,1.);
      float d=-v.z;
      gl_Position=projectionMatrix*v;
      float size=(.052+.128*info.x*info.x)*snowSize;
      soft=1.-smoothstep(1.4,4.5,d);
      gl_PointSize=clamp(size*pixels/max(.78,d),1.7,74.);
      alpha=(.47+.46*info.z)*smoothstep(.45,2.9,d)*(1.-smoothstep(11.,25.,d))*smoothstep(0.,.27,p.y);
      spin=info.z*32.+t*(info.y-.5)*2.;
      cut=step(.62,info.x)*(1.-soft);
    }`,`varying float alpha,soft,spin,cut;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;float r=length(p);
      float a=atan(p.y,p.x)+spin;
      float flake=pow(abs(cos(3.*a)),9.)*(1.-smoothstep(.33,.86,r));
      float core=(1.-smoothstep(.15,.6,r))*.78;
      float airy=mix(core,exp(-3.9*r*r)*.64,soft);
      float f=mix(airy,.48*core+flake*.79,cut)+.19*exp(-3.6*r*r);
      gl_FragColor=vec4(.84,.93,1.12,alpha*f);
    }`,false);
  return (dt,pixels,boost,surface,settings)=>{
    uniforms.t.value+=dt;uniforms.fall.value+=dt*(boost?3:1);uniforms.pixels.value=pixels;
    uniforms.impact.value=surface?.impact??-10;uniforms.grow.value=surface?.grow??-1;
    uniforms.contact.value=surface?.contact??1;uniforms.fade.value=surface?.fade??0;
    uniforms.glow.value=settings?.aurora??1;uniforms.snowSize.value=settings?.snow??1;
  };
}
