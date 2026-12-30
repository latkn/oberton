'use strict';
const playingStyles={flow:'Поток',breath:'Дыхание',pulse:'Пульс',answer:'Перекличка',trance:'Транс'};
const arrangements={steady:'Без изменений',duet:'Перекличка',circle:'Мистический круг'};
const hasPulse=scene=>scene.layers.some(l=>l.on&&l.style!=='flow'&&l.depth>0);

// Only control signals are sped up or slowed down. The instrument oscillators
// keep their pitch. At the reference tempo (80 BPM), eight bars last 24 s.
class Ensemble {
  constructor(ctx,settings){
    this.ctx=ctx;
    this.tempo=settings.bpm;
    this.form=settings.form;
    this.sources=new Map();
    this.echoes=new Set();
    this.zero=null;
    this.phase=this.bend=this.until=0;
  }
  launch(lead=0,at=this.ctx.currentTime+.065+lead){
    this.lead=lead;
    this.phase=this.bend=this.until=0;
    this.zero=this.since=at;
    for(const [src,seconds] of this.sources)this.join(src,seconds);
  }
  position(time){
    const t=Math.max(this.since,time);
    return this.phase+(t-this.since)*this.tempo/80+this.bend*(Math.min(t,this.until)-this.since);
  }
  tune(src,seconds,at){
    const scale=src.buffer.duration/seconds,speed=this.tempo/80;
    const rate=src.playbackRate;
    rate.cancelScheduledValues(at);
    rate.setValueAtTime(scale*(speed+(at<this.until?this.bend:0)),at);
    if(at<this.until)rate.setValueAtTime(scale*speed,this.until);
  }
  join(src,seconds){
    const at=Math.max(this.ctx.currentTime,this.zero);
    // playbackRate is sampled once per render block. Prime it before start()
    // so the first partial block cannot run through the controls at audio speed.
    src.playbackRate.value=src.buffer.duration/seconds*(this.tempo/80+(at<this.until?this.bend:0));
    this.tune(src,seconds,at);
    src.start(at,(this.position(at)%seconds)*src.buffer.duration/seconds);
  }
  loop(data,seconds){
    const src=this.ctx.createBufferSource();
    src.buffer=data;src.loop=true;
    this.sources.set(src,seconds);
    if(this.zero!==null)this.join(src,seconds);
    return src;
  }
  release(src){
    this.sources.delete(src);
    if(this.zero!==null)src.stop();
    src.disconnect();
  }
  // Match the next scheduled sixteenth. Correct small phase differences from
  // tap/mic updates gradually, without jumping across a syllable.
  align(tempo,next,step){
    const now=Math.max(this.ctx.currentTime,this.zero);
    this.phase=this.position(now);
    const delta=step*15/80-(next-now)*tempo/80-this.phase;
    const error=delta-24*Math.round(delta/24);
    this.since=now;this.tempo=tempo;
    const length=Math.max(.36,Math.abs(error)*80/tempo*2.5);
    this.bend=error/length;this.until=now+length;
    for(const [src,seconds] of this.sources)this.tune(src,seconds,now);
    for(const echo of this.echoes)echo.delayTime.setTargetAtTime(45/tempo,now,.14);
  }
}

// The dynamics of the two ensemble sketches. Points are reference seconds
// and relative gain. Each phrase returns to its starting level at the seam.
const scores={
  duet:{
    6:[[0,0],[5.97,0],[6.07,1],[23.69,1],[24,0]]
  },
  circle:{
    0:[[0,.32],[6,.60],[12,.66],[18,.28],[23.85,.58],[24,.32]],
    6:[[0,.59],[10,.53],[12,.17],[17.71,.16],[18.04,.74],[23.88,.59],[24,.59]],
    7:[[0,0],[5.97,0],[6.07,.39],[12,.34],[17.92,.046],[18.14,.48],[23.65,.39],[24,0]]
  }
};
function expressionCurve(ctx,points){
  const buffer=ctx.createBuffer(1,4800,8000),ch=buffer.getChannelData(0);
  const scale=Math.max(...points.map(p=>p[1]));
  let j=0;
  for(let i=0;i<ch.length;i++){
    const t=i/200;
    if(t>=points[j+1][0])j++;
    const [a,x]=points[j],[b,y]=points[j+1];
    ch[i]=(x+(y-x)*(t-a)/(b-a))/scale;
  }
  return buffer;
}

// For atmospheric sounds, shape brightness and intensity together. Pitched
// voices, didgeridoo and jaw harp instead articulate their own formants.
const envelopeSteps={
  pulse:[0,3,6,8,11,14],
  answer:[1,4,9,12,15],
  breath:[4,12]
};
const envelopeWeights=[1,.72,.84,.93,.61,.8];
function envelope(ctx,index,style){
  const buffer=ctx.createBuffer(2,4800,8000);
  const amp=buffer.getChannelData(0),cutoff=buffer.getChannelData(1);
  const breath=style==='breath',trance=style==='trance';
  const pattern=envelopeSteps[style]||envelopeSteps.pulse;
  for(let i=0;i<amp.length;i++){
    const beat=i/75;
    const pos=beat%16;
    let value;
    if(breath)value=.5-.5*Math.cos(Math.PI*beat/4);
    else{
      let j=pattern.length-1;
      while(j>0&&pattern[j]>pos)j--;
      if(pos<pattern[0])j=pattern.length-1;
      const age=(pos-pattern[j]+16)%16;
      const weight=envelopeWeights[j];
      const rise=.12+(index%3)*.035;
      value=weight*(1-Math.exp(-age/rise))*Math.exp(-age/.82)*1.62;
      if(trance)value*=.82+.19*Math.sin(Math.PI*beat/16);
    }
    amp[i]=(breath?.36:.18)+value*(breath?.77:1.04);
    cutoff[i]=520+10400*value;
  }
  return buffer;
}

// A layer can be revoiced without moving its spatial node or restarting
// other parts. Depth blends its original voice with the timed articulation.
function createPart(studio,index,layer,root,factory,output){
  const {ctx,ensemble}=studio,style=layer.style;
  const sources=[],nodes=[],voices=[];
  const keep=node=>{nodes.push(node);return node};
  const gain=(n,out)=>keep(studio.gain(n,out));
  const loop=(buffer,seconds)=>{
    const src=ensemble.loop(buffer,seconds);
    sources.push(src);return src;
  };
  const bus=gain(0,output);
  const dry=gain(0,bus),wet=gain(0,bus);
  const rhythmic=style!=='flow',native=[0,6,7].includes(index);
  let straight,echo,tone=layer.tone/100;
  function plain(){
    if(straight)return;
    straight=factory(ctx,dry,root,tone);voices.push(straight);
  }
  if(!rhythmic)plain();
  if(rhythmic){
    let target=wet;
    const phrase=scores[ensemble.form]?.[index];
    if(phrase){
      target=gain(0,wet);
      loop(expressionCurve(ctx,phrase),24).connect(target.gain);
    }
    if(native){
      voices.push(factory(ctx,target,root,tone,{style,loop}));
    }else{
      const filter=keep(ctx.createBiquadFilter());
      filter.type='lowpass';filter.frequency.value=0;filter.Q.value=-3;
      const gate=gain(0,target);
      const split=keep(ctx.createChannelSplitter(2));
      loop(envelope(ctx,index,style),24).connect(split);
      split.connect(gate.gain,0);split.connect(filter.frequency,1);
      // Take the input before the dry fader, so full depth is audible.
      const input=gain(1,dry);
      input.connect(filter);filter.connect(gate);
      straight=factory(ctx,input,root,tone);voices.push(straight);
    }
    if(index===7&&ensemble.form==='circle'){
      echo=keep(ctx.createDelay(1.1));echo.delayTime.value=45/ensemble.tempo;
      ensemble.echoes.add(echo);
      wet.connect(gain(.17,echo));
      echo.connect(gain(.28,echo));echo.connect(bus);
    }
  }
  const depth=value=>{
    const mix=rhythmic?value/100:0;
    if(mix<1)plain();
    const now=ctx.currentTime;
    dry.gain.setTargetAtTime(native?Math.cos(mix*Math.PI/2):1-mix,now,.024);
    wet.gain.setTargetAtTime(native?Math.sin(mix*Math.PI/2):mix,now,.024);
  };
  depth(layer.depth);
  bus.gain.setTargetAtTime(1,ctx.currentTime,.028);
  return {
    style,ensemble,form:ensemble.form,depth,
    setTone(v){tone=v;voices.forEach(voice=>voice.setTone(v))},
    fade(){bus.gain.setTargetAtTime(0,ctx.currentTime,.034)},
    dispose(){
      voices.forEach(voice=>voice.dispose());
      sources.forEach(src=>ensemble.release(src));
      if(echo)ensemble.echoes.delete(echo);
      nodes.forEach(node=>node.disconnect());
    }
  };
}
