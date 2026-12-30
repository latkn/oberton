'use strict';
class Orbit {
  constructor(stage, buttons, studio, model, select, changed){
    this.stage=stage;this.buttons=buttons;this.audio=studio;this.model=model;
    this.sky=stage.querySelector('#sky');this.waves=stage.querySelector('#waves');
    this.meter=document.querySelector('#meter').getContext('2d');
    this.samples=new Float32Array(512);
    this.pulses=[];
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
    this.lanes=[1,.72,.56,.87,1,.65,.95,.8,.69];
    this.radii=[];
    const hint=document.querySelector('#hint span');
    buttons.forEach((button,id)=>{
      let drag=null;
      const place=angle=>{
        const l=this.model().layers[id];
        l.angle=wrap(angle);
        this.audio.place(id,l,!!drag);
        this.layout();
      };
      button.onpointerdown=e=>{
        if(e.button!==0)return;
        select(id);
        const layer=this.model().layers[id];
        const link=this.audio.layers[id];
        drag={x:e.clientX,y:e.clientY,moved:false,keepMotion:!!(link?.spin||link?.wander)};
        button.setPointerCapture(e.pointerId);
        if(!drag.keepMotion)place(this.audio.position(id,layer));
      };
      button.onpointermove=e=>{
        if(!drag||!button.hasPointerCapture(e.pointerId))return;
        if(!drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
        drag.moved=true;
        const bounds=stage.getBoundingClientRect();
        const x=e.clientX-bounds.left-this.cx,y=e.clientY-bounds.top-this.cy;
        if(Math.hypot(x,y)<10)return;
        const angle=wrap(Math.atan2(x,-y)/TAU);
        place(angle);
        hint.textContent=button.getAttribute('aria-label')+' · '+Math.round(angle*360)%360+'°';
      };
      button.onlostpointercapture=()=>{
        if(!drag)return;
        const {moved,keepMotion}=drag;drag=null;
        hint.textContent='Перетаскивай звуки по кругу';
        if(moved||!keepMotion)this.audio.place(id,this.model().layers[id]);
        if(moved)changed();
      };
      button.onclick=()=>select(id);
      button.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
        e.preventDefault();
        const l=this.model().layers[id];
        place(this.audio.position(id,l)+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1)/36);
        changed();
      };
    });
    this.observer=new ResizeObserver(()=>this.resize());
    this.observer.observe(stage);
    this.resize();
    this.frame=0;this.next=0;
    this.renderMeter();
    this.animate();
  }
  resize(){
    const w=this.stage.clientWidth,h=this.stage.clientHeight;
    this.w=w;this.h=h;this.cx=w*.5;this.cy=h*.5;
    this.r=Math.max(55,Math.min(w*.5-43,h*.5-51,360));
    for(const canvas of [this.sky,this.waves]){
      const dpr=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      canvas.getContext('2d').setTransform(dpr,0,0,dpr,this.cx*dpr,this.cy*dpr);
    }
    const label=Math.min(this.r+38,h/2-13);
    this.stage.querySelector('.front').style.top=this.cy-label+'px';
    this.stage.querySelector('.rear').style.top=this.cy+label+'px';
    this.background();this.draw(0);this.layout();
  }
  circle(c,r,color,width=1){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
  }
  background(){
    const c=this.sky.getContext('2d'), r=this.r;
    let seed=1057;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    const glow=c.createRadialGradient(0,0,0,0,0,r*1.35);
    for(const [p,col] of [[0,'#e1a96619'],[.32,'#ce76340b'],[.6,'#efa34d10'],[1,'#c3763900']])glow.addColorStop(p,col);
    c.fillStyle=glow;c.fillRect(-this.cx,-this.cy,this.w,this.h);
    for(let i=0;i<1500;i++){
      const x=(random()-.5)*this.w, y=(random()-.5)*this.h;
      c.globalAlpha=.06+random()**5*.42;
      c.fillStyle=random()>.36?'#ffd998':'#d0cbfd';
      const size=.27+random()**3*1.25;
      c.fillRect(x,y,size,size);
    }
    c.globalAlpha=1;
    this.circle(c,r+14,'#dbc59d24',.85);
    for(let i=0;i<180;i++){
      c.rotate(TAU/180);
      const major=i%15===14,medium=i%5===4;
      c.lineWidth=major?1.35:.85;
      c.strokeStyle=major?'#dfc99e99':medium?'#dcc9a854':'#d0ba9537';
      c.beginPath();c.moveTo(0,r+11);c.lineTo(0,r+(major?23:medium?18:15));c.stroke();
    }
    this.circle(c,r,'#e4c59f63');
    [ .295,.54,.75,.88 ].forEach((ratio,i)=>{
      if(i%2)c.setLineDash([2,4]);
      this.circle(c,r*ratio,i===2?'#f7ddac45':'#f7ddac30',.85);
      c.setLineDash([]);
    });
    for(let i=0;i<8;i++){
      c.rotate(TAU/8);
      c.strokeStyle='#e7c19819';c.beginPath();c.moveTo(0,r*.3);c.lineTo(0,r);c.stroke();
      c.fillStyle=i%2?'#dfbe89':'#af9679';
      c.beginPath();c.arc(0,r,i%2?2.45:1.55,0,TAU);c.fill();
    }
    this.circle(c,r*.217,'#f3c38459');
    this.circle(c,r*.236,'#f2cd961f');
    // Fine, irregular grains hang over the moving filaments.
    for(let i=0;i<3600;i++){
      const a=random()*TAU,d=r*(.62+(random()+random()+random()-1.5)*.255+.06*Math.sin(5*a+.5));
      c.globalAlpha=.08+random()**3*.62;
      c.fillStyle=random()>.2?'#f9c483':'#ffedd7';
      const size=random()**4*1.8+.28;
      c.fillRect(Math.sin(a)*d,Math.cos(a)*d,size,size);
    }
    c.globalAlpha=1;
  }
  draw(t){
    const c=this.waves.getContext('2d'),r=this.r;
    c.clearRect(-this.cx,-this.cy,this.w,this.h);
    c.globalCompositeOperation='lighter';
    const energy=this.audio.active?Math.min(.8,(this.level||0)*3):0;
    for(let j=0;j<=32;j++){
      const u=j/32;
      c.beginPath();
      for(let k=0;k<=288;k++){
        const a=TAU*k/288;
        const curl=.075*Math.sin(3*a+u*4+t*.33)+.046*Math.sin(5*a-u*3-t*.21)
          +.043*Math.sin(7*a+u*2+t*.38)+.019*Math.cos(11*a-u*5-t*.47);
        const radius=r*(.45+.32*u+curl*(1+energy*.32)+.022*Math.sin(4*a+1.1*t));
        c.lineTo(Math.cos(a)*radius,Math.sin(a)*radius);
      }
      c.closePath();
      c.strokeStyle=j%8===0?'#b87842':'#a55b2e';c.globalAlpha=.23+.105*Math.cos(4*u);
      c.lineWidth=j%8===0?1:.7;c.stroke();
    }
    c.globalAlpha=1;
    this.pulses=this.pulses.filter(p=>{
      const progress=(performance.now()-p)/1750;
      if(progress>=1)return false;
      c.globalAlpha=(1-progress)**2;
      this.circle(c,r*(.22+.92*Math.sqrt(progress)),'#efc985',1.45);
      return true;
    });
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
    for(const trail of this.traces||[]){
      const {d,angle,sign,color,length}=trail;
      c.strokeStyle=color;
      for(let j=0;j<20;j++){
        c.globalAlpha=.72*(1-j/20)**2;c.lineWidth=3.5-j*.13;
        const from=angle-Math.PI/2-sign*j*length/20;
        c.beginPath();c.arc(0,0,d,from,from-sign*length/20,sign>0);c.stroke();
      }
    }
    c.globalAlpha=1;
  }
  layout(){
    const points=[];
    this.traces=[];
    const active=this.buttons.find((_,i)=>this.model().layers[i].on);
    if(active)active.hidden=false;
    const size=(active?.offsetWidth||40)+6;
    this.buttons.forEach((el,i)=>{
      const l=this.model().layers[i];
      el.hidden=!l.on;
      if(!l.on){this.radii[i]=null;return}
      const angle=TAU*this.audio.position(i,l);
      const unitX=Math.sin(angle),unitY=-Math.cos(angle);
      let d=this.r*this.lanes[i];
      const overlap=rad=>points.some(([x,y])=>Math.hypot(x-rad*unitX,y-rad*unitY)<size);
      if(overlap(d)){
        for(const candidate of [this.r,this.r-size,this.r-size*2,this.r-size*3]){
          if(candidate>this.r*.27&&!overlap(candidate)){d=candidate;break}
        }
      }
      const link=this.audio.layers[i],spin=link?.spin;
      // Let crossing icons slide into neighbouring lanes. Their angle always
      // follows the audio, including during a reversal.
      const last=this.radii[i],now=this.audio.time;
      if(link?.wander&&last&&now>=last.time)d+=(last.radius-d)*Math.exp(-(now-last.time)/.085);
      this.radii[i]={radius:d,time:now};
      const x=unitX*d,y=unitY*d;
      if(spin&&this.audio.time<spin.end){
        const t=this.audio.time-spin.start;
        const amount=Math.max(0,Math.min(1,spin.rise?t/spin.rise:1,(spin.end-this.audio.time)/spin.fall));
        this.traces.push({angle,d,sign:spin.sign,color:el.style.getPropertyValue('--accent'),length:amount*2.7});
      }else if(link?.wander){
        const speed=link.speed+link.wander.sample(this.audio.time).velocity;
        this.traces.push({angle,d,sign:Math.sign(speed),color:el.style.getPropertyValue('--accent'),length:Math.min(1.7,Math.abs(speed)*5.5)});
      }
      points.push([x,y]);
      el.style.left=this.cx+x+'px';el.style.top=this.cy+y+'px';
    });
  }
  renderMeter(){
    const c=this.meter;
    c.clearRect(0,0,184,46);
    this.level=0;
    for(let row=0;row<2;row++){
      let power=0;
      if(this.audio.ctx){
        for(let i=row;i<this.audio.meters.length;i+=2){
          this.audio.meters[i].getFloatTimeDomainData(this.samples);
          for(const sample of this.samples)power+=sample*sample;
        }
      }
      this.level=Math.max(this.level,Math.sqrt(power/512));
      const bars=power>0?Math.max(0,Math.ceil(24+5*Math.log10(power/512))):0;
      for(let i=0;i<23;i++){
        c.fillStyle=i<bars?(i>=19?'#ec9c73':'#debb83'):'#404148';
        c.fillRect(i*8,row*22+5,5,14);
      }
    }
  }
  animate(){
    const tick=now=>{
      if(now>this.next){
        this.next=now+32;
        const moving=this.audio.active;
        if(this.audio.ctx||this.level)this.renderMeter();
        if(moving){
          if(!this.practicing)this.layout();
          this.onFrame?.();
        }
        if(this.practicing){
          this.pulses.length=0;
          requestAnimationFrame(tick);
          return;
        }
        const motion=this.reduced.matches?0:1;
        if(moving||this.pulses.length){
          this.frame+=moving*.042*motion;
          if(motion)this.draw(this.frame);
          else this.pulses.length=0;
          this.wasMoving=moving;
        }else if(this.wasMoving){
          this.wasMoving=false;
          this.draw(this.frame);
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
