import {starFir} from './stardust-fir.js';
import {starBirds,restingPlace,delivery} from './star-birds.js';
import {northernFlight} from './northern-flight.js';
import {dissolveTree,releaseTime} from './stellar-release.js';
import {radiance,treeMagic,gold,ivory,rose,mint} from './winter-magic.js';
import {parcelCollection} from './winter-parcels.js';
import * as T from 'three';

const clamp=T.MathUtils.clamp,tau=Math.PI*2;
function glyphCloud(chars,count){
  const atlas=document.createElement('canvas');atlas.width=chars.length*48;atlas.height=48;
  const c=atlas.getContext('2d');c.fillStyle='white';c.font='bold 42px monospace';c.textAlign='center';c.textBaseline='middle';
  [...chars].forEach((ch,i)=>c.fillText(ch,24+i*48,25));
  const geo=new T.BufferGeometry();
  for(const [name,n] of [['position',3],['tint',3],['letter',1],['size',1]])
    geo.setAttribute(name,new T.BufferAttribute(new Float32Array(count*n),n).setUsage(T.DynamicDrawUsage));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{atlas:{value:new T.CanvasTexture(atlas)},pixels:{value:800},cols:{value:chars.length}},
    vertexShader:'attribute vec3 tint;attribute float letter,size;uniform float pixels;varying vec3 color;varying float tile;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(size*pixels/max(.1,-mv.z),1.,40.);color=tint;tile=letter;}',
    fragmentShader:'uniform sampler2D atlas;uniform float cols;varying vec3 color;varying float tile;void main(){float a=texture2D(atlas,vec2((tile+gl_PointCoord.x)/cols,1.-gl_PointCoord.y)).a;if(a<.05)discard;gl_FragColor=vec4(color,a);}'});
  const obj=new T.Points(geo,mat);obj.frustumCulled=false;
  let n=0;
  return {obj,begin(pixelHeight){n=0;mat.uniforms.pixels.value=pixelHeight},put(x,y,z,col,ch,size){
    if(n>=count)return;
    geo.attributes.position.setXYZ(n,x,y,z);geo.attributes.tint.setXYZ(n,...col);
    geo.attributes.letter.setX(n,ch);geo.attributes.size.setX(n,size);n++;
  },end(){geo.setDrawRange(0,n);for(const attr of Object.values(geo.attributes))attr.needsUpdate=true}};
}
export function createEffects(scene,model){
  const fx=new T.Group();scene.add(fx);
  const crown=[],trunk=[],star=[],lights=[],originalGifts=[];
  const plane=new T.Plane(new T.Vector3(0,-1,0),0);
  const bins=Array(72).fill(0);
  model.traverse(o=>{
    if(!o.isMesh)return;
    if(/^(Trunk)/.test(o.name))trunk.push(o);
    if(/^(Top_star|Topstar|Star_mount|Starmount)/i.test(o.name))star.push(o);
    if(/^(Fairy)/.test(o.name))lights.push(o);
    if(/^(Presents|Bows)/.test(o.name))originalGifts.push(o);
    if(/^(Crown|Boughs|Spruce|Garlands|Hangers|Caps|Baubles)/.test(o.name)){
      crown.push(o);o.material=o.material.clone();o.material.clipShadows=true;
      if(/^(Crown|Boughs|Spruce)/.test(o.name)){
        const p=o.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          const k=clamp(Math.floor(p.getY(i)/5.25*bins.length),0,bins.length-1);
          bins[k]=Math.max(bins[k],Math.hypot(p.getX(i),p.getZ(i)));
        }
      }
    }
  });
  for(let k=0;k<bins.length;k++)if(!bins[k])bins[k]=k<10?.21:Math.max(.045,bins[k-1]-.055);
  function radius(y){
    const k=clamp(y/5.25*bins.length,0,bins.length-1),i=Math.floor(k);
    return T.MathUtils.lerp(bins[i],bins[Math.min(i+1,bins.length-1)],k-i)+.085;
  }
  const gifts=parcelCollection();
  const presents=new T.Group();scene.add(presents);gifts.forEach(g=>presents.add(g));
  const outline=new T.Mesh(new T.TorusGeometry(.46,.012,8,64),new T.MeshBasicMaterial({color:0xffdf91}));
  presents.add(outline);outline.visible=false;
  const seedling=new T.Group();fx.add(seedling);
  const shoot=new T.Mesh(new T.CylinderGeometry(.019,.028,.19,10),new T.MeshStandardMaterial({color:0x71965b}));
  shoot.position.y=.085;seedling.add(shoot);
  for(const [i,x,z] of [[0,-.10,.02],[1,.11,-.01],[2,0,.035]]){
    const leaf=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshStandardMaterial({color:[0x67bf89,0x9ed69a,0x418b67][i]}));
    leaf.scale.set(.052,.125,.027);leaf.rotation.z=[.88,-.92,.16][i];leaf.position.set(x,.18+i*.018,z);seedling.add(leaf);
  }
  const surface={impact:-10,grow:-1,contact:1,fade:0};
  const cloud=glyphCloud('#*+.',1400);fx.add(cloud.obj);
  const flock=starBirds(presents),fly=northernFlight(presents);
  const extent=2.86;
  let spreadAge=0,spreadGoal=0,spreadFrom=0,spreadStart=0;
  function spread(on,t){
    spreadFrom=spreadAge;spreadStart=t;spreadGoal=on?extent:0;
  }
  const hero=new T.Group();model.add(hero);
  for(const part of [...crown,...trunk,...star,...lights])hero.add(part);
  const release=dissolveTree(presents,[...crown,...star,...lights,...trunk]);
  const foliage=crown.filter(o=>/^(Crown|Boughs|Spruce)/.test(o.name));
  const fir=starFir(hero,foliage,trunk,crown.filter(o=>!foliage.includes(o)));
  const magic=radiance(fx,4100),sparkFlight=radiance(presents,3400);
  let starClock=0,landedAt=-10;
  const spill=new T.PointLight(0xffcf81,0,4,2);fx.add(spill);
  const lampFront={value:10};
  for(const lamp of lights){
    lamp.material=lamp.material.clone();
    lamp.material.onBeforeCompile=shader=>{
      shader.uniforms.lampFront=lampFront;
      shader.vertexShader='varying vec3 lampPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n lampPos=position;');
      shader.fragmentShader='uniform float lampFront; varying vec3 lampPos;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n float wake=smoothstep(-.08,.06,lampFront-(4.9-lampPos.y+.09*sin(atan(lampPos.z,lampPos.x)*2.))); if(wake<.015)discard; totalEmissiveRadiance*=wake;');
    };
  }
  const setVisible=(set,b)=>set.forEach(o=>o.visible=b);
  let active=false,step=0,start=0,phase=0,bobTime=0,hover=-1;
  const prefs={radius:2.30,speed:.15,seed:1,glitter:1};
  let stageAge=0,yaw=0,yawFrom=0,yawTo=0,turnAge=1,turnFrame=0;
  const base=new T.Vector3(),target=new T.Vector3(),screen=new T.Vector3(),temp=new T.Vector3();
  const layout=gifts.map(()=>({x:0,y:0,z:0}));
  const branches=gifts.map(()=>({x:0,y:0,z:0}));
  function separate(aspect,guide,preview,cells,tree=false){
    // A few relaxation passes in screen units keep nearby boxes selectable.
    const minGap=tree?Math.min(.185,.208*aspect+.024):Math.min(.222,.232*aspect+.016),strength=tree?1:1-Math.sin(yaw)**2;
    const clip=(g,b,left)=>{
      if(!b)return;
      const edge=2*(left?b.right:b.left)/innerHeight-aspect+(left?1:-1)*minGap*.57;
      const below=1-2*b.bottom/innerHeight-minGap*.87;
      if((left?g.x<edge:g.x>edge)&&g.y>below){
        if(Math.abs(g.x-edge)<g.y-below)g.x=edge;else g.y=below;
      }
    };
    for(let k=0;k<6;k++){
      for(let i=0;i<cells.length;i++){
        const g=cells[i];
        for(let j=0;j<i;j++){
          const b=cells[j],x=g.x-b.x,y=g.y-b.y,d=Math.hypot(x,y);
          if(d>=minGap||d<.00001)continue;
          const f=(minGap-d)*.48*strength/d;
          g.x+=x*f;g.y+=y*f;b.x-=x*f;b.y-=y*f;
        }
      }
      for(const g of cells){
        clip(g,guide,true);clip(g,preview,false);
        g.x=clamp(g.x,-.91*aspect,.91*aspect);g.y=clamp(g.y,-.70,.78);
      }
    }
  }
  const guideBox=document.querySelector('#guide'),videoBox=document.querySelector('#preview-box');
  function orbit(time,dt,camera,freeze){
    if(!freeze&&turnAge<1){
      turnAge=Math.min(1,turnAge+Math.max(0,time-turnFrame)/.42);
      yaw=T.MathUtils.lerp(yawFrom,yawTo,1-(1-turnAge)**2);
      hero.rotation.y=fx.rotation.y=yaw;
    }
    turnFrame=time;
    if(!freeze&&hover<0){phase+=dt*prefs.speed;bobTime+=dt}
    const scattered=active&&step>=5;
    const pixels=document.querySelector('main>canvas').height;
    sparkFlight.begin(pixels);
    camera.updateMatrixWorld();const vf=Math.tan(T.MathUtils.degToRad(camera.fov/2)),aspect=camera.aspect;
    const guideBounds=active?guideBox.getBoundingClientRect():null;
    const previewBounds=active&&!videoBox.hidden?videoBox.getBoundingClientRect():null;
    const age=scattered&&spreadAge>0?spreadAge:-1;
    if(!freeze)starClock+=dt;
    release(camera,vf,yaw,age,pixels,starClock);
    fir(starClock,active?plane.constant:6,pixels,prefs.glitter);
    fly(camera,active&&step===6?stageAge:-1,pixels);
    for(const [i,g] of gifts.entries()){
      // Three staggered orbits leave space between neighbouring presents.
      const ring=i<5?0:i<15?1:2,n=[5,10,15][ring],k=i-[0,5,15][ring];
      const a=tau*(k+.28)/n+phase*.28+.36*ring,band=[.294,.57,.884][ring]*(prefs.radius/2.30);
      const nx=Math.cos(a)*band,ny=Math.sin(a)*band*.85+.012+.041*Math.sin(3*a+phase);
      const dz=Math.sin(i*2.4+phase*.56)*1.3;
      const depth=8.6+(Math.cos(yaw)*dz-Math.sin(yaw)*nx*1.32);
      const sx=clamp(nx*Math.cos(yaw)+Math.sin(yaw)*dz*.36,-.91,.91);
      let sy=clamp(ny,-.71,.78);
      if(scattered){
        // Compress the upper orbits smoothly below UI panels, including after a half-turn.
        const px=(1+sx)*innerWidth*.5,pad=Math.min(innerHeight*.108,innerWidth*.106);
        const inset=(b,gap)=>b?(1-T.MathUtils.smoothstep(gap,pad*.62,pad*2.28))*
          Math.max(0,2*(b.bottom+pad)/innerHeight-.18):0;
        const shift=Math.max(inset(guideBounds,px-guideBounds.right),
          inset(previewBounds,previewBounds?.left-px));
        const passage=step===6?T.MathUtils.smoothstep(stageAge,0,1.4):0;
        sy-=Math.max(Math.min(.98,shift),passage*(aspect<.8?.39:.62))*clamp((sy+.71)/1.49,0,1);
      }
      const cell=layout[i];cell.x=sx*aspect;cell.y=sy;cell.z=depth;cell.a=a;
    }
    if(scattered)separate(aspect,guideBounds,previewBounds,layout);
    if(active&&step>=3){
      for(let i=0;i<branches.length;i++){
        restingPlace(i,temp,camera,bobTime,1,vf).applyMatrix4(camera.matrixWorldInverse);
        const b=branches[i];b.z=-temp.z;b.x=temp.x/(vf*b.z);b.y=temp.y/(vf*b.z);
      }
      separate(aspect,guideBounds,previewBounds,branches,true);
    }
    for(const [i,g] of gifts.entries()){
      const landing=active?delivery(i,step,stageAge):0;
      restingPlace(i,base,camera,bobTime,landing,vf);
      if(landing>0){
        const b=branches[i];
        temp.set(b.x*vf*b.z,b.y*vf*b.z,-b.z).applyMatrix4(camera.matrixWorld);
        restingPlace(i,screen,camera,bobTime,1,vf);
        base.addScaledVector(temp.sub(screen),landing);
      }
      const cell=layout[i],a=cell.a;
      screen.set(cell.x*vf*cell.z,cell.y*vf*cell.z,-cell.z);
      target.copy(screen).applyMatrix4(camera.matrixWorld);

      const travel=t=>clamp((t-.19-.025*(i%13))/1.67,0,1);
      function flight(t,out){
        const q=travel(t),e=q*q*(3-2*q),lift=Math.sin(Math.PI*q);
        out.lerpVectors(base,target,e);out.y+=lift*(.9+.28*Math.sin(i));out.x+=.36*lift*Math.cos(a+i);return out;
      }
      flight(age,g.position);
      const q=travel(age),big=clamp(.68*Math.min(1,aspect/.78),.43,.68);
      const size=Math.min(1,aspect/.99);
      const floorScale=(.51+.06*(i%3))*Math.max(.4,size)*Math.min(1,Math.hypot(camera.position.x,camera.position.z)/8.9);
      const home=T.MathUtils.lerp(floorScale,(.43+.037*(i%3))*Math.max(.68,size),landing);
      g.scale.setScalar(home*(1-q)+big*q);
      g.rotation.set(.10*q*Math.sin(a+i),i*1.72+yaw+q*(2.4+i%3)+phase*.26,.12*q*Math.sin(2*a));
      g.visible=true;
      if(landing>0&&landing<1)for(let j=0;j<48;j++){
        const u=(j*.618+starClock*.64)%1,a=j*2.4,r=.21+.16*u;
        sparkFlight.dot(base.x+r*Math.cos(a),base.y+u*.58,base.z+r*Math.sin(a),j%8?.04:.126,
          j%3?gold:mint,(1-u)*Math.sin(Math.PI*landing),1.3);
      }
      if(scattered&&age<2.5){
        for(let j=0;j<34;j++){
          const t=age+(spreadGoal===0?1:-1)*j*.015;if(t<=0||travel(t)>=1)continue;
          flight(t,temp);const drift=j*.0034;
          sparkFlight.dot(temp.x+drift*Math.sin(i+j*2.4),temp.y+drift*Math.cos(j*1.8),temp.z,.04+.08*(1-j/34),[gold,ivory,mint,rose][i%4],1-j/34,j%4?0:1.2);
        }
      }
      if(scattered&&q>.7){
        for(let j=0;j<32;j++){const f=(starClock*.24+i*.318+j*.618)%1,an=i*2.4+j*2.4+f*2.4;
          sparkFlight.dot(g.position.x+Math.cos(an)*(.19+.20*f),g.position.y+f*.52,g.position.z+Math.sin(an)*.22,
            .026+.044*(j%3===0),i%3?gold:mint,.89*Math.sin(f*Math.PI),.95)}
        const tw=Math.max(0,Math.sin(bobTime*2.2+i*1.78))**10;
        sparkFlight.dot(g.position.x+.16,g.position.y+.43*g.scale.y,g.position.z,.24,ivory,tw,1.6)}
    }
    flock(camera,gifts,active?step:-1,stageAge,starClock,pixels,spreadAge);
    sparkFlight.end();outline.visible=!handHover&&hover>=0&&gifts[hover].visible;
    if(outline.visible){outline.position.copy(gifts[hover].position);outline.position.y+=.20;outline.quaternion.copy(camera.quaternion)}
  }
  const ray=new T.Raycaster(),center=new T.Vector3(),projected=new T.Vector3();
  let handHover=false;
  function pick(x,y,camera,w,h,gesture=false,marker){
    let nearest=-1,best=Infinity;
    for(const [i,g] of gifts.entries()){
      if(!g.visible||g.scale.x<.12)continue;
      center.copy(g.position);center.y+=.2*g.scale.y;
      projected.copy(center).project(camera);
      const dist=Math.hypot((projected.x*.5+.5-x)*w,(.5-projected.y*.5-y)*h);
      const hitRadius=Math.max(20,h*.065*g.scale.x)+(gesture?clamp(w*.055,18,27):0);
      const score=dist-(gesture&&i===hover?Math.min(7,w*.012):0);
      if(dist>hitRadius||score>=best)continue;
      const dir=center.clone().sub(camera.position);ray.set(camera.position,dir.clone().normalize());ray.far=dir.length()-.25;
      if(active&&step<5&&crown[0]?.visible&&ray.intersectObjects(crown.filter(o=>o.name.startsWith('Crown')),false).length)continue;
      nearest=i;best=score;
      if(marker){
        marker.x=(projected.x*.5+.5)*w;marker.y=(.5-projected.y*.5)*h;
        marker.size=Math.round(clamp(h*.112*g.scale.x,46,104));
      }
    }
    handHover=gesture;hover=nearest;return nearest;
  }
  function stage(n,t){
    if(n===1)landedAt=t+.65;
    else if(n!==2||step!==1)landedAt=-10;
    if(n!==6||step!==5){
      spreadAge=spreadFrom=n===6?extent:0;
      spreadGoal=n>=5?extent:0;spreadStart=t;
    }
    step=n;start=t;
  }
  function begin(t){
    active=true;fx.visible=true;stage(0,t);setVisible(originalGifts,false);
    for(const o of [...crown,...lights,...star,...trunk]){o.material.clippingPlanes=[plane];o.material.clipShadows=true}
  }
  function exit(){
    active=false;fx.visible=false;hero.visible=true;surface.contact=1;surface.fade=0;surface.impact=-10;surface.grow=-1;hero.rotation.y=fx.rotation.y=0;
    for(const group of [crown,trunk,lights,star])setVisible(group,true);
    setVisible(originalGifts,false);gifts.forEach((g,i)=>{g.visible=true;g.scale.setScalar(i>2?.72:1)});
    hover=-1;yaw=yawFrom=yawTo=0;turnAge=1;lampFront.value=10;setVisible(originalGifts,false);
    for(const o of [...crown,...trunk,...lights,...star])o.material.clippingPlanes=[];
    for(const o of star){o.scale.setScalar(1);o.position.y=0}
  }
  exit();
  function frame(time,pixels){
    if(!active)return;
    const age=stageAge=Math.max(0,time-start);
    const growing=step===2,closing=step===3;
    const f=step<2?0:growing?clamp((age-.6)/3.5,0,1)*.92:closing?.92+.08*clamp(age/.8,0,1):1;
    const y=growing?4.61*(1-Math.cos(Math.PI*f/.92))*.5:closing?4.61+.34*clamp(age/.85,0,1):5.25*f;
    const direction=Math.sign(spreadGoal-spreadFrom);
    spreadAge=spreadFrom+direction*Math.min(Math.abs(spreadGoal-spreadFrom),Math.max(0,time-spreadStart));
    const dissolve=step>=5?clamp(spreadAge/releaseTime,0,1):0;
    hero.visible=dissolve<1;
    plane.constant=step<3?y:5.32*(1-dissolve);
    surface.impact=landedAt<0?-10:time-landedAt;
    surface.fade=dissolve;
    surface.grow=growing?2.06*clamp(1-(age-.65)/1.5,0,1):-1;
    surface.contact=step>=2?(1-dissolve)*(growing?clamp(age,0,1):1):0;
    setVisible(crown,step>=2&&hero.visible);setVisible(trunk,step>=2);
    seedling.visible=step===1&&age>.65||growing&&y<.46;
    seedling.scale.setScalar(prefs.seed*(step===1?clamp((age-.65)*2.8,0,1):Math.max(0,1-y/.46)));
    setVisible(star,step>=3);setVisible(lights,step>=4);lampFront.value=step===4?age/2.15*4.4:10;
    for(const o of star){
      // GLB vertices are in world coordinates. Scale around the star's centre.
      const s=closing?clamp((age-.2)/.65,.001,1):1;
      o.scale.setScalar(s);o.position.y=5*(1-s);
    }
    magic.begin(pixels);treeMagic(magic,step,age,time,y,radius);magic.end();
    spill.position.set(0,step===1?.42:step===2?y+.18:4.95,.34);
    spill.intensity=step>=5?0:step===1?2.1*Math.exp(-4*Math.abs(age-.65))+.36:step===2?1.3:step===3?2.3*Math.exp(-3*Math.abs(age-1.05))+.48:.18;
    cloud.begin(pixels);
    
    if(growing||closing&&age<.85){
      const sweep=growing?Math.min(1,age/.6):1;
      const cy=growing&&age<.6?.085:y+.05;
      const r=growing&&age<.6?2.06:T.MathUtils.lerp(2.06,radius(cy),clamp((age-.6)/.28,0,1));
      const rr=closing?radius(4.61)*(1-clamp(age/.85,0,1)):r;
      for(let band=0;band<4;band++){
        const col=[[2.6,2.45,2.1],[.32,1.36,1.0],[.42,.65,1.05],[.70,.31,.64]][band];
        const n=Math.max(12,Math.round(102*rr/2));
        for(let j=0;j<n*sweep;j++){
          const a=tau*j/n+time*.25;
          for(let row=0;row<(band===0?3:1);row++)
            cloud.put((rr+.033*band)*Math.sin(a),cy+row*.025-.045*band,(rr+.033*band)*Math.cos(a),col,band===0?0:2,.058);
        }
      }
      if(sweep<1){const a=tau*sweep+time*.25;cloud.put(rr*Math.sin(a),cy,rr*Math.cos(a),[5,5,5],1,.16)}
      for(let i=0;i<70;i++){
        const p=(time*.83+i*.618)%1,a=i*2.4,r0=rr+.48*p;
        cloud.put(r0*Math.sin(a),cy+p*.32,r0*Math.cos(a),[1.2*(1-p),.85*(1-p),.46*(1-p)],1+i%3,.05*(1-p));
      }
    }
    cloud.end();
  }
  return {gifts,begin,exit,stage,spread,frame,surface,prefs,orbit,pick,nearSeed(){
    if(!active)return 0;
    if(step===1)return clamp((stageAge-.18)/.6,0,1);
    return step===2?1-clamp((stageAge-.35)/2.65,0,1):0;
  },isAimed:()=>hover>=0,unhover(){hover=-1},twist(v){if(turnAge<1)return false;yawFrom=yaw;yawTo=yaw+Math.sign(v)*Math.PI;turnAge=0;turnFrame=performance.now()/1000;return true},dispose(){
    exit();scene.remove(fx,presents);fx.add(presents);
    for(const o of hero.children)if(o.isPoints){o.geometry.dispose();o.material.dispose()}
    const owned=new Set();
    fx.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&!originalGifts.some(m=>m.material===o.material))owned.add(o.material)});
    for(const m of owned){m.uniforms?.atlas?.value.dispose();m.dispose()}
  }};
}

