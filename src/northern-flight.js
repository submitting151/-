import * as T from 'three';
import {radiance,gold,ivory,rose} from './winter-magic.js';

const chestnut=0x64351e,umber=0x361b18,caramel=0x99532a,bronze=0xca8246;
const red=0xce2836,velvet=0x881d36,fur=0xffe6b7,trim=0xffc263;
const vec=(x,y,z=0)=>new T.Vector3(x,y,z);
function group(parent,x=0,y=0,z=0){
  const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;
}
export function northernFlight(parent){
  const rig=group(parent),dust=radiance(parent,2100),materials=new Map(),marks=[];
  // A burnished rim, velvety shadow and lightly stippled surface on all figures.
  function material(color,lit){
    const key=color+'-'+lit;
    if(materials.has(key))return materials.get(key);
    const m=new T.ShaderMaterial({
      uniforms:{base:{value:new T.Color(color)},light:{value:lit}},
      vertexShader:`varying vec3 N;varying vec3 V;varying vec3 pt;
        void main(){vec4 v=modelViewMatrix*vec4(position,1.);V=-v.xyz;
          N=normalMatrix*normal;pt=position;gl_Position=projectionMatrix*v;}`,
      fragmentShader:`varying vec3 N;varying vec3 V;varying vec3 pt;uniform vec3 base;uniform float light;
        void main(){
          vec3 n=normalize(N);float rim=pow(1.-abs(dot(normalize(V),n)),2.5);
          float grain=fract(sin(dot(floor(pt.xy*255.),vec2(83.17,21.518)))*918.27);
          float shade=.45+.48*max(dot(n,normalize(vec3(-.25,.8,.53))),0.)+.2*grain;
          gl_FragColor=vec4(base*(shade+light)+vec3(.9,.39,.084)*(rim*.63+pow(grain,70.)*.18),1.);
        }`
    });
    materials.set(key,m);return m;
  }
  function mesh(parent,geo,col,lit=0){
    const o=new T.Mesh(geo,material(col,lit));parent.add(o);return o;
  }
  const orb=new T.SphereGeometry(1,16,12);
  function egg(g,c,x,y,z,w,h,d,angle=0,lit=0){
    const o=mesh(g,orb,c,lit);o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.z=angle;return o;
  }
  function outline(g,c,z,coords,depth=.035,bevel=.012){
    const shape=new T.Shape();shape.moveTo(coords[0],coords[1]);
    for(let j=2;j<coords.length;j+=6)shape.bezierCurveTo(...coords.slice(j,j+6));
    shape.closePath();
    const o=mesh(g,new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:9}),c);
    o.position.z=z;return o;
  }
  function tube(g,c,coords,r,lit=.45){
    const path=new T.CatmullRomCurve3(coords.map(p=>vec(...p)));
    return mesh(g,new T.TubeGeometry(path,Math.max(8,coords.length*5),r,6,false),c,lit);
  }
  function mark(g,x,y,z,r){marks.push([g,vec(x,y,z),r])}
  function deer(n){
    const g=group(rig),legs=[];
    const coat=[chestnut,0x522613,0x713817][n];
    for(const side of [-1,1]){
      for(const front of [false,true]){
        const hip=group(g,front?.33:-.37,.026,side*.101);
        const c=side<0?umber:coat;
        const knee=group(hip,front?.065:.204,-.342);
        egg(hip,c,front?.028:.097,-.14,0,front?.081:.126,.235,.074,front?.19:.51);
        egg(knee,c,front?.014:-.093,-.12,0,.042,.188,.04,front?.1:-.65);
        const paw=group(knee,front?.022:-.197,-.244);
        egg(paw,c,.02,-.087,0,.034,.124,.033,.2);
        egg(paw,0x2b1413,.055,-.19,0,.064,.039,.041,-.25);
        legs.push({hip,knee,paw,front,side});
      }
    }
    egg(g,coat,-.05,.06,0,.56,.218,.166,.023);
    egg(g,coat,.315,.096,0,.245,.273,.18,-.15);
    egg(g,coat,-.409,.093,0,.21,.217,.168);
    egg(g,caramel,-.63,.224,0,.14,.063,.069,-.5);
    const neck=group(g,.314,.168);
    egg(neck,coat,.142,.219,0,.156,.39,.141,-.55);
    egg(neck,bronze,.258,.136,.055,.082,.25,.117,-.34);
    egg(neck,coat,.355,.506,0,.213,.152,.157,-.26);
    egg(neck,coat,.535,.441,0,.181,.102,.118,-.11);
    egg(neck,n===2?0xf52926:0x25100d,.699,.442,.003,.062,.055,.07,0,n===2?1.6:0);
    if(n===2)mark(neck,.707,.45,.08,.34);
    for(const s of [-1,1]){
      egg(neck,coat,.157,.62,s*.102,.143,.057,.044,-.51);
      egg(neck,0x1c0b09,.421,.53,s*.146,.027,.032,.014);
      egg(neck,fur,.431,.544,s*.16,.009,.009,.008,0,.55);
      const h=group(neck,.304,.61,s*.093);
      h.rotation.y=s*.39;h.rotation.z=s*.085;
      tube(h,bronze,[[0,0],[.007,.151],[-.19,.232],[-.37,.39],[-.438,.603]],.024);
      tube(h,trim,[[-.035,.18],[.127,.29],[.138,.411]],.015);
      tube(h,bronze,[[-.19,.232],[-.166,.399],[-.192,.506]],.017);
      tube(h,bronze,[[-.354,.38],[-.56,.442],[-.644,.553]],.016);
      tube(h,trim,[[-.398,.455],[-.30,.583],[-.312,.665]],.012);
      mark(h,-.314,.657,.021,.12);
    }
    tube(neck,red,[[-.035,.329,.102],[.138,.265,.176],[.316,.153,.106]],.046,.14);
    egg(neck,trim,.288,.126,.163,.052,.056,.052,0,.87);
    mark(neck,.295,.136,.215,.17);
    tube(g,trim,[[-.31,.241,.079],[.0,.174,.159],[.281,.226,.152]],.013);
    return {g,neck,legs};
  }
  function sleigh(){
    const g=group(rig);
    // Upturned runners, rolled prow and quilted seat.
    for(const z of [-.185,.18]){
      tube(g,trim,[[-1.03,-.48,z],[-.81,-.53,z],[.576,-.53,z],[.937,-.485,z],[1.11,-.28,z],[1.032,-.207,z],[.971,-.27,z]],.028,.85);
      for(const x of [-.59,.39])tube(g,trim,[[x,-.535,z],[x+.12,-.376,z],[x+.09,-.22,z]],.03);
    }
    egg(g,velvet,-.57,.266,-.071,.429,.447,.278,.39);
    egg(g,red,-.737,.65,0,.182,.103,.125,-.21);
    const santa=group(g,-.039,.261,.031);
    egg(santa,red,0,.093,0,.332,.39,.235,.19);
    egg(santa,fur,-.082,.464,0,.277,.251,.217);
    egg(santa,0xffab76,.009,.485,.08,.206,.175,.195);
    outline(santa,red,.034,[-.32,.626, -.406,.79,-.548,.78,-.722,.68, -.502,1.119,-.182,1.005,.149,.655, .045,.633,-.15,.693,-.32,.626],.101,.025);
    egg(santa,fur,-.713,.686,.17,.086,.087,.079);
    egg(santa,fur,-.069,.665,.164,.27,.067,.121,-.086);
    egg(santa,0x3a1418,.112,.518,.245,.021,.026,.015);
    egg(santa,0xff7855,.206,.454,.218,.071,.057,.061);
    outline(santa,fur,.223,[-.195,.498, -.05,.344,.049,.447,.176,.387, .2,.23,.153,.099,.312,.093, .056,-.006,-.284,.137,-.195,.498],.057,.021);
    egg(santa,red,.129,.112,.237,.293,.109,.091,.287);
    egg(santa,fur,.355,.188,.246,.048,.126,.097,.285);
    egg(santa,velvet,.455,.224,.25,.116,.084,.076,.18);
    outline(g,velvet,.247,[-.96,.52,-.728,.556,-.608,.26,-.33,.185,.25,.035,.649,.314,.896,.351,.708,.2,.869,-.109,.482,-.27,.195,-.348,-.661,-.295,-.715,-.228,-.847,-.109,-.72,.351,-.96,.52],.087,.03);
    tube(g,trim,[[-.972,.522,.369],[-.795,.485,.369],[-.43,.217,.369],[.038,.149,.369],[.573,.26,.369],[.887,.352,.369]],.027,1);
    tube(g,trim,[[-.79,-.139,.371],[-.67,-.243,.371],[.34,-.268,.371],[.74,-.068,.371]],.018);
    for(let i=-2;i<=2;i++){
      const x=i*.24;
      egg(g,trim,x,-.036,.372,.033,.043,.031,0,1.18);mark(g,x,-.04,.419,.145);
    }
    return g;
  }
  const team=[deer(0),deer(1),deer(2)],sled=sleigh();
  const p=new T.Vector3();
  return function fly(camera,age,pixels){
    dust.begin(pixels);
    rig.visible=age>=0;
    if(age<0){dust.end();return}
    const vf=Math.tan(camera.fov*Math.PI/360),aspect=camera.aspect;
    const phase=(age%13.6)/13.6,span=Math.min(.19,.18*aspect),d=6.75+.42*Math.cos(phase*6.283);
    const x=(phase*2-1)*(aspect+span*4.75),y=(aspect<.85?.62:.52)+.071*Math.sin(phase*6.283-.96);
    rig.position.set(x*d*vf,y*d*vf,-d).applyMatrix4(camera.matrixWorld);
    rig.quaternion.copy(camera.quaternion);rig.rotateZ(.07*Math.sin(phase*6.283+.8));
    rig.scale.setScalar(span*d*vf);
    sled.position.set(-2.925,-.18+.074*Math.sin(age*2.7),0);
    sled.rotation.z=.039*Math.sin(age*2.8);
    for(const [j,{g,neck,legs}] of team.entries()){
      const s=age*6+j*1.9;
      g.position.set(-.876+2.015*j,.049*j+.109*Math.cos(s),.026*j);
      g.rotation.z=.076*Math.sin(s);neck.rotation.z=.062*Math.sin(s+.3);
      for(const {hip,knee,paw,front,side} of legs){
        const u=s+side*.75+(front?0:2.7);
        hip.rotation.z=(front?.59:-.98)+.48*Math.sin(u);
        knee.rotation.z=(front?-.55:.27)+.46*Math.sin(u+.85);
        paw.rotation.z=-.41+.32*Math.cos(u);
      }
    }
    rig.updateMatrixWorld(true);
    for(const [o,v,r] of marks){
      p.copy(v).applyMatrix4(o.matrixWorld);
      dust.dot(p.x,p.y,p.z,r*rig.scale.x,gold,.79,1.53);
    }
    // Reins use the live harness positions as endpoints.
    let previous=vec(-2.48,sled.position.y+.47,.31);
    for(const {g} of team){
      const point=vec(.47,.4,.22).applyMatrix4(g.matrix);
      for(let j=0;j<85;j++){
        const f=j/85;p.lerpVectors(previous,point,f);p.y-=.177*Math.sin(Math.PI*f);
        p.applyMatrix4(rig.matrixWorld);dust.dot(p.x,p.y,p.z,.061*rig.scale.x,gold,.98,j%10?0:1);
      }
      previous=point;
    }
    for(let j=0;j<1000;j++){
      const q=(age*.46+j*.61803)%1,a=j*2.4;
      const h=.055+q*.66;
      p.set(-3.65-q*5.65,-.62+.31*Math.sin(q*8)+h*Math.sin(a)*Math.cos(a*3.25),h*Math.cos(a)).applyMatrix4(rig.matrixWorld);
      dust.dot(p.x,p.y,p.z,rig.scale.x*(j%22?.087:.285),j%9?gold:ivory,(1-q)**1.6,1.12);
    }
    dust.end();
  };
}
