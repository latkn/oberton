'use strict';

class JamAnswer {
  constructor(){this.reset()}

  reset(){
    clearTimeout(this.timer);
    this.finish?.();
    this.link=null;
    this.last=-Infinity;
    this.hits=this.gap=this.force=0;
  }

  hit(time,strength){
    const link=studio.layers[7],layer=scene.layers[7];
    if(!studio.active||!link||!layer.on||!layer.level||band.state!=='live')return this.reset();
    if(time<studio.ensemble.zero)return;
    const beat=60/band.clock.tempo,delta=time-this.last;
    clearTimeout(this.timer);
    this.hush?.();
    if(this.link&&(link!==this.link||delta>Math.max(1.35,beat*1.8)))this.reset();
    if(this.hits)this.gap=Math.max(delta,this.gap*.7);
    this.link=link;
    this.last=time;
    this.force=Math.max(strength,this.force*.72);
    if(++this.hits<3)return;

    // Leave room for another stroke, then enter on an eighth-note boundary.
    const eighth=beat/2;
    const rest=Math.ceil(Math.max(.36,1.22*this.gap)/eighth)*eighth;
    const at=time+Math.min(1.7,rest),force=this.force;
    this.timer=setTimeout(()=>{
      this.reset();
      if(!studio.active||studio.layers[7]!==link||scene.layers[7]!==layer||
         !layer.on||!layer.level||band.state!=='live'||studio.ctx.state!=='running'||
         studio.time>at+.16)return;
      this.reply(link,layer,Math.max(at,studio.time+.01),force);
    },Math.max(0,(at-studio.time-.045)*1000));
  }

  reply(link,layer,start,force){
    const ctx=studio.ctx,beat=60/band.clock.tempo,end=start+beat;
    const gate=studio.gain(.63+.55*force,link.out);
    gate.gain.setTargetAtTime(0,end-.05,.009);
    let source;
    // Borrow two consecutive plucks of the existing reed. Only the gesture
    // runs at double time, so the tuning and the layer's orbit stay intact.
    const voice=createJawHarp(ctx,gate,tonic(scene.key),layer.tone/100,{
      style:'pulse',
      loop(buffer,seconds){
        source=ctx.createBufferSource();
        source.buffer=buffer;
        const scale=buffer.duration/seconds;
        source.playbackRate.value=scale*1.5/beat;
        source.start(start,1.5*scale);
        source.stop(end);
        return source;
      }
    });
    this.hush=()=>{
      const now=ctx.currentTime;
      if(now<=start)return this.finish();
      gate.gain.cancelScheduledValues(now);
      gate.gain.setTargetAtTime(0,now,.005);
      source.stop(Math.min(end,now+.03));
      this.hush=null;
    };
    source.onended=this.finish=()=>{
      source.onended=null;
      source.stop();source.disconnect();
      voice.dispose();gate.disconnect();
      this.hush=this.finish=null;
    };
  }
}
