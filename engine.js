'use strict';
// This engine runs on Web Audio's clock. Orbital automation stays in the graph,
// so the browser can throttle the UI without stopping the music.
const TAU = Math.PI * 2;
const wrap = a => (a % 1 + 1) % 1;
const tonic = key => 110 * 2 ** (key / 12);
const channels = { phones:[0,1], stereo:[0,1], quad:[0,1,2,3], surround:[0,1,4,5] };
function createShruti(ctx, output, root, tone) {
  const sources=[];
  const shape=ctx.createBiquadFilter();
  shape.type='lowpass';shape.Q.value=-2;
  const bellows=ctx.createGain();
  bellows.gain.value=.8;
  bellows.connect(shape);shape.connect(output);
  const sine=new Float32Array(26);
  for(let n=1;n<sine.length;n++) sine[n]=Math.exp(-n*.084)*(n%2?1:.56)/n**.79;
  const reed=ctx.createPeriodicWave(new Float32Array(sine.length),sine);
  function osc(hz,level,dest,wave){
    const src=ctx.createOscillator(),gain=ctx.createGain();
    if(wave)src.setPeriodicWave(wave);
    src.frequency.value=hz;gain.gain.value=level;
    src.connect(gain);gain.connect(dest);src.start();sources.push(src);
    return src;
  }
  osc(.126,.123,bellows.gain);osc(.307,.045,bellows.gain);
  [[1,.28],[1.002,.155],[1.5,.18],[2.001,.125],[2.997,.059]].forEach(([ratio,amount],i)=>{
    const source=osc(root*ratio,amount,bellows,reed);
    osc(.157+i*.043,1.9,source.detune);
  });
  const setTone=v=>shape.frequency.setTargetAtTime(460*9**v,ctx.currentTime,.075);
  shape.frequency.value=460*9**tone;
  return {setTone,dispose(){sources.forEach(n=>n.stop());shape.disconnect()}};
}

class Studio {
  constructor(){
    this.ctx=null;
    this.mode='phones';
    this.active=false;
    this.layers=[];
    this.volume=.42;
    this.mix=.4;
    this.onFallback=()=>{};
    this.motionRate=1;
    this.chaos=0;
  }
  get time(){return this.ctx?.currentTime||0}
  get max(){return this.ctx?.destination.maxChannelCount||2}
  open(){
    clearTimeout(this.idle);
    if(!this.ctx || this.ctx.state==='closed'){
      this.ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
      if(this.max<channels[this.mode].at(-1)+1){
        this.mode='phones';this.onFallback();
      }
      this.build();
    }
    if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});
    return this.ctx;
  }
  gain(amount,target){
    const gain=this.ctx.createGain();
    gain.gain.value=amount;
    if(target)gain.connect(target);
    return gain;
  }
  build(){
    const c=this.ctx, layout=channels[this.mode], n=layout.at(-1)+1;
    this.cosine=c.createPeriodicWave(new Float32Array([0,1]),new Float32Array(2),{disableNormalization:true});
    this.response=this.mode==='phones'?null:layout.length===2?
      x=>Math.sqrt(Math.max(0,(1+x)/2)):x=>Math.max(0,x);
    if(this.response)this.gainCurve=Float32Array.from({length:4097},(_,i)=>this.response(i/2048-1));
    c.destination.channelCount=n;
    c.destination.channelInterpretation='discrete';
    this.merger=c.createChannelMerger(n);
    this.merger.connect(c.destination);
    this.master=this.gain(this.volume);
    this.master.channelCountMode='explicit';
    this.master.channelCount=layout.length;
    this.master.channelInterpretation='discrete';
    const split=c.createChannelSplitter(layout.length);
    this.master.connect(split);
    this.bus=c.createChannelMerger(layout.length);
    this.bus.connect(this.master);
    this.meters=[];
    const curve=Float32Array.from({length:4097},(_,i)=>.9*Math.tanh((i/2048-1)*1.3));
    layout.forEach((out,i)=>{
      const guard=c.createWaveShaper();guard.curve=curve;
      const meter=c.createAnalyser();
      meter.fftSize=512;
      split.connect(guard,i);guard.connect(meter);meter.connect(this.merger,0,out);
      this.meters.push(meter);
    });
    this.room=c.createConvolver();
    const length=Math.floor(c.sampleRate*4.85);
    const ir=c.createBuffer(2,length,c.sampleRate);
    for(let i=0;i<2;i++){
      const data=ir.getChannelData(i);
      let filter=0;
      for(let j=Math.floor(c.sampleRate*.034);j<length;j++){
        filter=filter*.73+.27*(2*Math.random()-1);
        data[j]=filter*Math.exp(-6.9*j/length);
      }
    }
    this.room.buffer=ir;
    this.return=this.gain(this.mix*.97);
    this.room.connect(this.return);
    const echoes=c.createChannelSplitter(2);
    this.return.connect(echoes);
    layout.forEach((_,i)=>echoes.connect(this.bus,i%2,i));
    this.input=this.gain(1,this.room);
    this.input.channelCount=1;
    this.input.channelCountMode='explicit';
  }
  setVolume(level){
    this.volume=level;
    if(this.ctx)this.master.gain.setTargetAtTime(level,this.time,.018);
  }
  setSpace(level){
    this.mix=level;
    if(this.ctx)this.return.gain.setTargetAtTime(level*.97,this.time,.09);
  }
  // Each parameter has a centre in turns. Quad order is
  // front left, front right, rear left, rear right. Headphones use a true HRTF.
  spatial(input){
    const c=this.ctx, matrix=[], nodes=[];
    input.connect(this.input);
    if(this.mode==='phones'){
      const pan=c.createPanner();pan.panningModel='HRTF';pan.rolloffFactor=0;
      const split=c.createChannelSplitter(2);
      input.connect(pan);pan.connect(split);
      split.connect(this.bus,0,0);split.connect(this.bus,1,1);
      nodes.push(pan,split);
      matrix.push([pan.positionX,.25],[pan.positionZ,.5]);
    }else{
      const positions=channels[this.mode].length===2?[-.25,.25]:[-.125,.125,-.375,.375];
      positions.forEach((center,i)=>{
        const gate=this.gain(0);
        input.connect(gate);gate.connect(this.bus,0,i);nodes.push(gate);
        matrix.push([gate.gain,center]);
      });
    }
    return {matrix,nodes};
  }
  position(i,layer){
    const link=this.layers[i];
    if(!link)return layer.angle;
    const now=this.time;
    return wrap(link.origin+(now-link.since)*link.speed+this.spinTurns(link,now)+(link.wander?.sample(now).turns||0));
  }
  setChaos(amount){
    if(amount===this.chaos)return;
    this.chaos=amount;
    clearInterval(this.wanderTimer);
    if(amount)this.wanderTimer=setInterval(()=>{
      for(const link of this.layers)link?.wander?.extend(this.time);
    },30000);
    for(const link of this.layers){
      if(link&&!link.held)this.steer(link);
    }
  }
  steer(link){
    if(!this.chaos&&!link.wander)return;
    if(!link.orbit)this.move(link,link.origin,0,true);
    const now=this.time;
    const {turns,velocity}=link.wander?.sample(now)||{turns:0,velocity:0};
    link.origin=wrap(link.origin+turns);
    link.wander?.dispose();
    const drift=new Wander(this.ctx,link.orbit.rate.offset,now,velocity,this.chaos);
    link.wander=drift;
    if(!this.chaos)drift.source.onended=()=>{
      if(link.wander!==drift)return;
      link.origin=wrap(link.origin+drift.sample(this.time).turns);
      link.wander=null;
      drift.source.disconnect();
      if(!link.speed&&!link.spin)this.move(link,link.origin,0);
    };
  }
  // Integrate the same three linear speed segments scheduled in Web Audio.
  spinTurns(link,time){
    const s=link.spin;
    if(!s)return 0;
    const elapsed=Math.max(0,time-s.start);
    const up=Math.min(s.rise,elapsed);
    const flat=Math.max(0,Math.min(s.hold,elapsed-s.rise));
    const down=Math.max(0,Math.min(s.fall,elapsed-s.rise-s.hold));
    return s.sign*s.extra*((s.rise?up*up/(2*s.rise):0)+flat+down*(1-down/(2*s.fall)));
  }
  endSpin(link){
    if(!link.spin)return;
    const {source}=link.spin;
    source.onended=null;
    source.disconnect();
    source.stop();
    link.spin=null;
  }
  spinLayer(i,settings,brake=false){
    const link=this.layers[i];
    if(!link)return;
    const now=this.time;
    let {rise,hold,fall,peak}=settings;
    let extra=Math.max(0,peak-Math.abs(link.speed));
    if(brake){
      const old=link.spin;
      if(!old||old.brake||now>=old.end)return;
      const t=Math.max(0,now-old.start);
      extra=old.extra*Math.max(0,Math.min(1,t/old.rise,(old.end-now)/old.fall));
      rise=hold=0;
      fall=Math.min(.65,old.end-now);
    }
    if(link.spin){
      link.origin=wrap(link.origin+this.spinTurns(link,now));
      this.endSpin(link);
    }
    if(!link.orbit)this.move(link,link.origin,0,true);
    // This independent signal adds to signed angular velocity. Drum tempo automation can
    // keep changing the normal speed without cancelling the live gesture.
    const source=this.ctx.createConstantSource();
    const end=now+rise+hold+fall;
    const spin={source,extra,rise,hold,fall,brake,start:now,end,sign:link.speed<0?-1:1};
    link.spin=spin;
    source.offset.setValueAtTime(rise?0:spin.sign*extra,now);
    if(rise)source.offset.linearRampToValueAtTime(spin.sign*extra,now+rise);
    if(hold)source.offset.setValueAtTime(spin.sign*extra,now+rise+hold);
    source.offset.linearRampToValueAtTime(0,end);
    source.connect(link.orbit.rate.offset);
    source.onended=()=>{
      if(link.spin!==spin)return;
      link.origin=wrap(link.origin+this.spinTurns(link,end));
      link.spin=null;
      source.disconnect();
      if(!link.speed&&!link.wander)this.move(link,link.origin,0);
    };
    source.start(now);source.stop(end+.004);
  }
  move(link,angle,speed,force=false){
    const now=this.time;
    this.endSpin(link);
    link.wander?.dispose();link.wander=null;
    link.origin=angle;link.since=now;link.speed=speed;
    const moving=!!link.orbit;
    link.orbit?.dispose();link.orbit=null;
    const {matrix}=link;
    if(!speed&&!force){
      matrix.forEach(([param,center])=>{
        const x=Math.cos(TAU*(angle-center)),value=this.response?this.response(x):x;
        if(moving)param.setValueAtTime(value,now);
        else param.setTargetAtTime(value,now,.012);
      });
      return;
    }
    // Two phase-locked oscillators integrate signed turns/second, allowing
    // reversals without stopping the audio source or resetting its position.
    const c=this.ctx,rate=c.createConstantSource(),sin=c.createOscillator(),cos=c.createOscillator();
    const nodes=[rate,sin,cos];
    rate.offset.value=speed;
    cos.setPeriodicWave(this.cosine);
    for(const osc of [sin,cos]){
      osc.frequency.value=0;
      rate.connect(osc.frequency);
    }
    matrix.forEach(([param,center])=>{
      param.cancelScheduledValues(0);param.value=0;
      const phase=TAU*(angle-center);
      let out=param;
      if(this.response){
        out=c.createWaveShaper();out.curve=this.gainCurve;out.connect(param);
        nodes.push(out);
      }
      const x=this.gain(Math.cos(phase),out),y=this.gain(-Math.sin(phase),out);
      nodes.push(x,y);
      cos.connect(x);sin.connect(y);
    });
    rate.start(now);sin.start(now);cos.start(now);
    link.orbit={rate,dispose(){
      rate.stop();sin.stop();cos.stop();
      nodes.forEach(node=>node.disconnect());
    }};
  }
  place(i,layer,held=false){
    const link=this.layers[i];
    if(!link)return;
    link.held=held;
    const wander=this.chaos&&!held;
    this.move(link,layer.angle,held?0:layer.dir*this.motionRate/layer.seconds,!!wander);
    if(wander)this.steer(link);
  }
  // Change orbital speed without resetting the source to its initial angle.
  setMotionRate(rate){
    if(!this.ctx){this.motionRate=rate;return}
    for(const link of this.layers){
      if(!link?.orbit)continue;
      const now=this.time;
      link.origin=wrap(link.origin+(now-link.since)*link.speed);
      link.since=now;
      link.speed=link.speed*rate/this.motionRate;
      link.orbit.rate.offset.setValueAtTime(link.speed,now);
    }
    this.motionRate=rate;
  }
  respond(strength,depth,bpm){
    if(!this.active)return;
    const now=this.time;
    const speed=bpm?Math.min(2.4,Math.max(.66,bpm/80)):1;
    if(bpm)this.setMotionRate(1+(speed-1)*depth);
    const intensity=strength*depth;
    const release=Math.min(.48,30/(bpm||85));
    for(const link of this.layers){
      if(!link)continue;
      const g=link.pulse.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(1+intensity*1.1,now,.018);
      g.setTargetAtTime(1,now+.062,release*.66);
      const tone=link.shimmer.frequency;
      tone.cancelScheduledValues(now);
      tone.setTargetAtTime(730+intensity*7900,now,.016);
      tone.setTargetAtTime(1400,now+.08,release*.9);
    }
  }
  clearResponse(){
    this.setMotionRate(1);
    for(const link of this.layers){
      if(!link)continue;
      for(const [param,value] of [[link.pulse.gain,1],[link.shimmer.frequency,18000]]){
        param.cancelScheduledValues(this.time);
        param.setTargetAtTime(value,this.time,.16);
      }
    }
  }
  remove(i){
    const link=this.layers[i];
    if(!link)return;
    this.endSpin(link);
    link.wander?.dispose();link.wander=null;
    this.layers[i]=null;
    link.out.gain.cancelScheduledValues(this.time);
    link.out.gain.setTargetAtTime(0,this.time,.067);
    setTimeout(()=>{
      link.synth.dispose();link.pulse.disconnect();link.shimmer.disconnect();
      link.out.disconnect();link.nodes.forEach(node=>node.disconnect());
      link.orbit?.dispose();
    },500);
  }
  apply(i,layer,key){
    if(!this.active)return;
    let link=this.layers[i];
    if(!layer.on){this.remove(i);return}
    if(link && link.key!==key && i!==5){
      this.remove(i);link=null;
    }
    if(!link){
      const out=this.gain(0);
      const shimmer=this.ctx.createBiquadFilter();shimmer.type='lowpass';
      shimmer.frequency.value=18000;shimmer.Q.value=-3;shimmer.connect(out);
      const pulse=this.gain(1,shimmer);
      this.layers[i]=link={out,pulse,shimmer,key,...this.spatial(out)};
      this.place(i,layer);
    }
    const old=link.synth;
    if(!old||old.style!==layer.style||(layer.style!=='flow'&&(old.ensemble!==this.ensemble||old.form!==this.ensemble.form))){
      const factory=[createVoices,createTanpura,createShruti,createFlute,createWind,createFire,createDidgeridoo,createJawHarp,createChimes][i];
      link.synth=createPart(this,i,layer,tonic(key),factory,link.pulse);
      if(old){old.fade();setTimeout(()=>old.dispose(),250)}
    }else{
      link.synth.setTone(layer.tone/100);
      link.synth.depth(layer.depth);
    }
    link.level=layer.level/100*[1.22,1.14,1.16,.9,.98,.85,1.07,.97,.86][i];
    this.fadeIn(link);
  }
  fadeIn(link){
    const now=this.time;
    link.out.gain.cancelScheduledValues(now);
    link.out.gain.setTargetAtTime(link.level,Math.max(now,this.ensemble.zero||0),.045);
  }
  start(scene,lesson=null){
    this.open();this.active=true;this.started=this.time;
    this.ensemble=new Ensemble(this.ctx,lesson||scene.rhythm);
    this.setSpace(scene.space/100);
    if(!lesson)scene.layers.forEach((l,i)=>this.apply(i,l,scene.key));
    this.ensemble.launch(lesson&&!lesson.preview?240/lesson.bpm:0);
    if(lesson)this.started=this.ensemble.zero;
    this.onStart?.();
  }
  stop(){
    this.chaos=0;clearInterval(this.wanderTimer);
    this.onStop?.();
    this.active=false;
    const c=this.ctx;
    if(!c)return;
    this.layers.forEach((_,i)=>this.remove(i));
    this.ensemble=null;
    this.master.gain.setTargetAtTime(0,this.time,.043);
    this.ctx=null;
    clearTimeout(this.idle);
    setTimeout(()=>c.close().catch(()=>{}),330);
  }
  idleLater(){
    clearTimeout(this.idle);
    if(!this.active)this.idle=setTimeout(()=>{if(!this.active)this.stop()},20000);
  }
  changeOutput(mode){
    this.open();
    if(channels[mode].at(-1)+1>this.max)throw Error('Для этого режима нужно больше каналов');
    this.stop();this.mode=mode;this.open();this.idleLater();
  }
  test(i){
    const c=this.open(), t=c.currentTime;
    const tone=c.createOscillator(),env=this.gain(0);
    tone.frequency.value=330;
    tone.connect(env);env.connect(this.bus,0,i);
    env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(.32,t+.04);
    env.gain.exponentialRampToValueAtTime(.0001,t+1.6);
    tone.start(t);tone.stop(t+1.65);tone.onended=()=>env.disconnect();this.idleLater();
  }
  strike(key,id){
    const c=this.open();
    const out=this.gain(1.13),spatial=this.spatial(out);
    const angle=[-.09,.02,.16][id]+(Math.random()-.5)*.09;
    this.move(spatial,angle,0);
    playStrike(c,out,tonic(key),id);
    setTimeout(()=>{out.disconnect();spatial.nodes.forEach(n=>n.disconnect())},15000);
    this.idleLater();
  }
}
