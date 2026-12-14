// All sounds are synthesized locally. Start the audio device from a page interaction.
let ctx,master,echo,muted=false;
export function unlock(){
  try{
    if(!ctx){
      ctx=new AudioContext();master=ctx.createGain();master.gain.value=muted?0:.43;
      const limit=ctx.createDynamicsCompressor();master.connect(limit).connect(ctx.destination);
      const delay=ctx.createDelay();delay.delayTime.value=.168;echo=ctx.createGain();echo.gain.value=.19;
      echo.connect(delay).connect(master);
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{}
}
export function toggleSound(){unlock();muted=!muted;if(master)master.gain.setTargetAtTime(muted?0:.43,ctx.currentTime,.035);return !muted}
function bell(freq,when,volume=.18,duration=.86,pan=0){
  const stereo=ctx.createStereoPanner();stereo.pan.value=pan;stereo.connect(master);stereo.connect(echo);
  let remaining=3;
  for(const [ratio,gain,decay] of [[1,1,1],[2.01,.21,.62],[3.98,.07,.28]]){
    const osc=ctx.createOscillator(),amp=ctx.createGain(),t=ctx.currentTime+when,end=t+duration*decay;
    osc.frequency.value=freq*ratio;osc.connect(amp).connect(stereo);amp.gain.setValueAtTime(.0001,t);
    amp.gain.exponentialRampToValueAtTime(volume*gain,t+.014);amp.gain.exponentialRampToValueAtTime(.0001,end);
    osc.start(t);osc.stop(end+.02);osc.onended=()=>{amp.disconnect();osc.disconnect();if(!--remaining)stereo.disconnect()};
  }
}
function paper(t,d,level,hz){
  const b=ctx.createBuffer(1,Math.ceil(d*ctx.sampleRate),ctx.sampleRate),s=b.getChannelData(0);
  for(let i=0;i<s.length;i++)s[i]=(Math.random()*2-1)*(.35+.65*Math.sin(i*.002)**4);
  const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),now=ctx.currentTime+t;
  src.buffer=b;f.type='bandpass';f.frequency.setValueAtTime(hz,now);f.frequency.exponentialRampToValueAtTime(hz*.46,now+d);
  g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(level,now+.024);g.gain.exponentialRampToValueAtTime(.0001,now+d);
  src.connect(f).connect(g).connect(master);src.start(now);src.onended=()=>{src.disconnect();f.disconnect();g.disconnect()};
}
export function sound(cue){
  if(!ctx||muted||ctx.state!=='running')return;
  const notes={
    fall:[1318],land:[1046,1568],grow:[523,659,784,1046],star:[784,1175,1568,2093],
    lamps:[659,988,1318,1568],flip:[880,1175,1480,1760],gather:[1568,1318,988,784,587,523],spread:[392,587,784,988,1318,1568],
    deer:[523,784,659],open:[740,1109],close:[523]
  }[cue];
  if(cue==='open'){paper(0,.19,.80,3900);paper(.12,.27,.58,2700)}
  if(cue==='spread')paper(0,.64,.36,1600);
  if(cue==='deer'){
    [1175,1568,1760,1568,1319,1568].forEach((tone,i)=>{
      const pan=-.75+i*.25,at=.36+i*.29;
      bell(tone,at,.057,.64,pan);
      bell(tone*1.49,at+.065,.024,.47,pan);
    });
  }
  if(!notes)return;
  notes.forEach((f,i)=>bell(f,(cue==='open'?.19:0)+i*(cue==='spread'?.07:.11),
    cue==='fall'||cue==='close'?.09:.16,cue==='star'?1.35:.88,(i/Math.max(1,notes.length-1)-.5)*.65));
}
