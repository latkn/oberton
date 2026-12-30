'use strict';
let guide;
const lessonModes=['listen','together','call','solo','free'];
const lessonKey='oberton-lesson-1';
const handNames={R:'Правая',L:'Левая'};
const beatWords={B:'Бум',T:'Так',S:'Слап','?':'Сам','-':'Пауза'};
const strokeMarks={B:'bass',T:'edge',S:'slap'};
const strokeColors={B:'#ffc383',T:'#8de6ca',S:'#d5b1ff'};
const counts=['«раз»','«и» после «раз»','«два»','«и» после «двух»','«три»','«и» после «трёх»','«четыре»','последнее «и»'];

// Decode before isolating a hand. All consumers use the same eight slots,
// including rests left by the muted hand and any free ending.
function practicePart(pattern,first,part,free=0){
  const other=first==='R'?'L':'R';
  const hands=Array(8).fill('');
  const line=Array.from(pattern,(mark,i)=>{
    if(i>=8-free)return '?';
    if(mark==='-')return '-';
    const sound=mark.toUpperCase();
    const hand=sound===mark?first:other;
    if(part!=='both'&&hand!==part)return '-';
    hands[i]=hand;
    return sound;
  }).join('');
  return {line,hands,first,part};
}

class RhythmGuide{
  constructor(){
    let config={};
    try{config=JSON.parse(localStorage.getItem(lessonKey))||{}}catch{}
    this.open=config.open!==false;
    this.rhythm=normalizeRhythm(config.rhythm||{pattern:'seeds',enabled:true,level:30,bpm:74});
    this.rhythm.follow=false;
    this.id=djembeLessons.find(x=>x.id===config.id)?.id||'walk';
    this.mode=lessonModes.includes(config.mode)?config.mode:'together';
    this.pace=new LessonPace(this,config.guided!==false);
    this.generated=config.generated!==false;
    this.bars=[1,2,4].includes(config.bars)&&config.guided!==undefined?config.bars:this.lesson.bars.length;
    this.hand=config.hand==='L'?'L':'R';
    this.showHands=config.showHands!==false;
    this.playerView=config.playerView!==false;
    this.part=['L','R'].includes(config.part)?config.part:'both';
    this.repeat=config.repeat!==false;
    this.level=Number.isInteger(config.level)&&config.level>=0&&config.level<=100?config.level:82;
    this.coach=new DjembeCoach();
    this.hints=config.hints===true;
    this.finishAt=null;
    this.tick=this.tick.bind(this);
  }
  save(){
    const {open,rhythm,id,mode,bars,hand,part,repeat,level,showHands,playerView}=this;
    const hints=this.jam?.previousHints??this.hints;
    try{localStorage.setItem(lessonKey,JSON.stringify({open,rhythm,id,mode,bars,hand,part,repeat,level,hints,showHands,playerView,generated:this.generated,guided:this.pace.enabled}))}catch{}
  }
  init(){
    this.pace.init();
    this.skin();
    this.hands=new DrumHands($('#placement'));
    this.camera();
    $('#view-angle').onclick=()=>{
      this.playerView=!this.playerView;
      this.camera();this.save();
    };
    const picker=$('#guide-source');
    lessonLevels.forEach((name,level)=>{
      const group=document.createElement('optgroup');group.label='Уровень '+(level+1)+' · '+name;
      djembeLessons.forEach((l,i)=>{if(l.level===level+1)group.append(new Option((i+1)+'. '+l.name,l.id))});
      picker.append(group);
    });
    picker.onchange=()=>{this.id=picker.value;this.update();picker.blur()};
    $('#bars').onchange=e=>{this.bars=+e.target.value;this.update();e.target.blur()};
    $('#first-hand').onchange=e=>{this.hand=e.target.value;this.update();e.target.blur()};
    $$('#hand-filter button').forEach(el=>el.onclick=()=>this.setPart(el.dataset.part));
    $('#technique').onclick=()=>this.technique();
    $('#repeat').onclick=()=>{this.repeat=!this.repeat;this.update()};
    $$('#lesson-mode button').forEach((el,i)=>{
      el.title='Начать шаг «'+el.textContent+'» · '+(i+1);
      el.setAttribute('aria-keyshortcuts',i+1);
      const key=document.createElement('kbd');
      key.textContent=i+1;key.setAttribute('aria-hidden','true');el.prepend(key);
      el.onclick=()=>this.pace.chooseMode(el.dataset.lesson);
    });
    $('#lesson-bpm').oninput=e=>band.tempo(+e.target.value);
    $('#lesson-slower').onclick=()=>band.tempo(this.bpm-2);
    $('#lesson-faster').onclick=()=>band.tempo(this.bpm+2);
    $('#lesson-beat').onclick=()=>band.enable(!this.rhythm.enabled);
    $('#lesson-backing').onclick=()=>band.rhythmPanel();
    $('#teacher-level').oninput=e=>{
      this.level=+e.target.value;
      if(this.output)this.output.gain.setTargetAtTime(this.gain,studio.time,.015);
      range(e.target,this.level);this.save();
    };
    $$('[data-preview]').forEach(el=>el.onclick=()=>this.preview(el.dataset.preview,null,true));
    $('#practice').onclick=()=>this.switchTo(true);
    $('#jam').onclick=()=>this.switchTo(false);
    $('#guide-start').onclick=togglePlay;
    $('#focus-play').onclick=togglePlay;
    $('#drum-screen').onclick=()=>this.screen(!this.expanded);
    document.addEventListener('fullscreenchange',()=>{
      // The browser can take Esc without passing a key event to the page.
      if(!document.fullscreenElement&&this.expanded)this.screen(false);
    });
    $('#graduate').onclick=()=>{
      if(!studio.active||!this.current||this.current.bar.countIn||this.finishAt!==null){this.switchTo(false,true);return}
      this.graduating=!this.graduating;
      this.sync();
    };
    $('#jam-voice').onclick=()=>{
      if(!this.jam)return;
      this.jam.enabled=!this.jam.enabled;
      if(this.output)this.output.gain.setTargetAtTime(this.jamGain,studio.time,.012);
      this.paintJamVoice();
    };
    $('#jam-hints').onclick=()=>{this.hints=!this.hints;this.view();this.save()};
    this.view();
  }
  get gain(){return this.level*.013}
  get lesson(){return djembeLessons.find(x=>x.id===this.id)}
  get bpm(){return this.pace.enabled?this.current?.bar.bpm??this.pace.startBpm:this.rhythm.bpm}
  get playRhythm(){return {...this.rhythm,bpm:this.pace.startBpm,preview:this.pace.first===0}}
  get playScene(){return this.jam?{...scene,rhythm:{...this.jam.rhythm,form:scene.rhythm.form}}:scene}
  get sequence(){return [this.id,this.mode,this.bars,this.pace.enabled].join('/')}
  get signature(){return [this.sequence,this.hand,this.part].join('/')}
  setPart(part){
    if(this.part===part)return;
    this.part=part;
    this.update();
  }
  update(){
    this.graduating=false;
    if(this.pace.id!==this.id){
      this.pace.reset();
      if(this.pace.enabled){
        this.bars=this.lesson.bars.length;
        this.mode='together';
        if(studio.active&&this.open)return this.pace.choose(0);
      }
    }
    if(this.repeat||this.pace.held||this.scheduled?.sequence!==this.sequence)this.finishAt=null;
    this.sync();this.save();
  }
  toggle(){this.switchTo(!this.open)}
  bufferLayout(){
    // Resizing the canvases or entering native fullscreen can block the UI
    // for several frames. Queue a little extra audio just for that transition.
    if(this.open&&studio.active&&!this.graduating)band.clock.tick(.5);
  }
  camera(){
    this.bufferLayout();
    const eye=this.playerView;
    const button=$('#view-angle');
    $('#skin').classList.toggle('show-hands',this.showHands);
    $('#guide-stage').classList.toggle('player-view',eye);
    button.querySelector('i').innerHTML=icon(eye?'eye':'overhead');
    button.querySelector('span').textContent=eye?'От первого лица':'Сверху';
    const label=eye?'Посмотреть сверху':'Смотреть от первого лица';
    button.title=label+' · V';
    button.setAttribute('aria-label',label);
    this.hands.camera(eye,this.showHands);
    if(eye&&!this.showHands){
      const e=this.current;
      this.hands.player.mark(e?.bar.line[e.i],e?.bar.hands[e.i]);
    }
  }
  async screen(on){
    if(!this.open||this.expanded===on)return;
    this.bufferLayout();
    this.expanded=on;
    // Keep the same drum, lesson clock and audio nodes in both layouts.
    document.body.classList.toggle('drum-view',on);
    const button=$('#drum-screen');
    const label=on?'Выйти из полноэкранного режима':'Барабан на весь экран';
    button.setAttribute('aria-label',label);
    button.title=label+(on?' · Esc или F':' · F');
    button.querySelector('i').innerHTML=icon(on?'shrink':'expand');
    button.querySelector('span').textContent=on?'Свернуть':'На весь экран';
    button.querySelector('kbd').textContent=on?'Esc':'F';
    (on?$('.lesson-focus'):button).focus({preventScroll:true});
    const root=document.documentElement;
    try{
      if(on&&document.fullscreenEnabled&&!document.fullscreenElement){
        await root.requestFullscreen();
      }
      if(!this.expanded&&document.fullscreenElement===root)await document.exitFullscreen();
    }catch{
      // Embedded browsers can block native fullscreen. The layout still
      // fills the available viewport, with the same button to return.
    }
  }
  view(){
    $('main').classList.toggle('practice',this.open);
    document.body.classList.toggle('learning',this.open);
    orbit.practicing=this.open;
    $('#guide').hidden=!this.open;
    $('#practice').setAttribute('aria-pressed',this.open);
    $('#jam').setAttribute('aria-pressed',!this.open);
    $('#jam-hints').setAttribute('aria-pressed',this.hints);
    this.paintJamVoice();
    $('#jam-strip').hidden=this.open||!this.hints;
    if(this.open)$('#jam-strip').replaceChildren();
    else{
      this.jamBar=-1;
      if(this.hints)this.jamStep(studio.active?this.lastStep||0:0);
      orbit.resize();
    }
    band.paint();
  }
  switchTo(open,carry=false){
    if(open===this.open)return;
    if(this.expanded)this.screen(false);
    const live=studio.active,atBoundary=carry&&live&&this.graduating;
    this.stop(atBoundary?band.clock.next:studio.time);
    band.answer.reset();
    studio.clearResponse();
    if(open){
      this.clearJam();
      studio.setChaos(0);
      studio.layers.forEach((_,i)=>studio.remove(i));
    }else if(carry){
      // Snapshot the complete score, independent of rehearsal filters,
      // open endings and the tempo at which the student was practising.
      const lesson=this.lesson;
      this.jam={
        rhythm:{...this.rhythm,bpm:lesson.target,follow:false,form:scene.rhythm.form},
        score:lesson.bars.map(pattern=>({...practicePart(pattern,this.hand,'both'),lesson})),
        enabled:this.level>0,previousHints:this.hints
      };
      this.hints=true;
    }
    this.open=open;
    this.lastStep=0;
    if(atBoundary){
      // Start on the next downbeat of the existing clock. Build expensive
      // synths one at a time after the backing has been scheduled.
      const {clock}=band;
      clock.step=0;clock.queue=[];clock.detected=null;
      this.output=this.outputNode(this.jamGain);
      studio.ensemble=new Ensemble(studio.ctx,this.jam.rhythm);
      studio.ensemble.launch(0,clock.next);
      band.clock.setGuide();
      this.entrance(studio.ensemble);
    }else if(live)studio.start(this.playScene,open?this.playRhythm:null);
    else if(carry)togglePlay();
    this.view();this.save();transport();
    window.scrollTo(0,0);
  }
  get jamGain(){return this.jam?.enabled?(this.gain||.8)*.76:0}
  clearJam(){
    if(!this.jam)return;
    this.hints=this.jam.previousHints;
    this.jam=null;
    this.jamBar=-1;
    this.paintJamVoice();
  }
  paintJamVoice(){
    const button=$('#jam-voice');
    button.hidden=!this.jam||this.open;
    if(button.hidden)return;
    const {enabled}=this.jam;
    button.setAttribute('aria-pressed',enabled);
    button.querySelector('span').textContent=this.lesson.name;
    button.querySelector('i:last-child').innerHTML=icon(enabled?'volume':'muted');
    button.title=(enabled?'Выключить':'Включить')+' джембе «'+this.lesson.name+'»';
    button.setAttribute('aria-label',button.title);
  }
  jamHit(step,time){
    if(!this.jam?.enabled||!this.output)return;
    const bar=this.jam.score[Math.floor(step/16)%this.jam.score.length],i=step%16/2;
    if(bar.hands[i])playDjembe(studio.ctx,this.output,time,bar.line[i],strokeLevel(bar,i));
  }
  entrance(ensemble){
    const queue=scene.layers.map((l,i)=>l.on?i:-1).filter(i=>i>=0);
    this.arriving=ensemble;
    const join=()=>{
      if(this.arriving!==ensemble||studio.ensemble!==ensemble)return;
      const i=queue.shift(),layer=scene.layers[i];
      if(layer?.on&&!studio.layers[i])studio.apply(i,layer,scene.key);
      if(queue.length)this.entryTimer=setTimeout(join,30000/ensemble.tempo);
      else this.arriving=null;
    };
    this.entryTimer=setTimeout(join,Math.max(28,(ensemble.zero-studio.time)*1000-35));
  }
  outputNode(amount){
    const node=studio.gain(amount);
    node.connect(studio.bus,0,0);
    node.connect(studio.bus,0,1);
    return node;
  }
  preview(kind,hand,slow=false){
    if(!Object.hasOwn(strokeMarks,kind))return;
    this.endDemo();
    if(this.open&&this.showHands&&!studio.active){
      const bar=this.visible||this.makeBar();
      const side=hand||bar.hands[bar.line.indexOf(kind)]||(this.part==='both'?this.hand:this.part);
      if(slow&&!orbit.reduced.matches)return this.demonstrate(kind,side);
      this.hands.show(kind,side);
    }
    const ctx=studio.open(),out=this.outputNode(.67);
    playDjembe(ctx,out,ctx.currentTime+.008,kind,.95).addEventListener('ended',()=>out.disconnect());
    studio.idleLater();
  }
  // A single, slower stroke uses the same gesture and audio clock as a lesson.
  // Leave the score cells available for immediate sound and still positions.
  demonstrate(kind,side){
    const ctx=studio.open(),out=this.outputNode(.67);
    const time=ctx.currentTime+1.2;
    const event={bar:{line:kind,hands:[side]},i:0,dt:.18,time:0};
    const from=this.hands.poses;
    const duration=playDjembe(ctx,out,time,kind,.95).buffer.duration;
    studio.idleLater();
    const demo=this.demo={out};
    $('#guide-start').hidden=true;
    $('#guide-cue').hidden=false;
    const animate=()=>{
      const t=band.clock.heardTime()-time;
      if(t>=Math.max(.68,duration+.02)){this.endDemo();return}
      const word=t<0?'Замах':t<.18?beatWords[kind]:'Отскок';
      if(word!==demo.word){
        demo.word=word;
        const contact=t>=0&&t<.18;
        this.cue(contact?kind:null,contact?side:null,'');
        $('#guide-cue small').textContent=handNames[side];
        $('#guide-cue strong').textContent=word;
      }
      this.hands.single(t*.6,event,from);
      demo.frame=requestAnimationFrame(animate);
    };
    animate();
  }
  endDemo(){
    if(!this.demo)return;
    cancelAnimationFrame(this.demo.frame);
    this.demo.out.disconnect();
    this.demo=null;
    this.hands.clear();
    this.cue(null,null,'');
    $('#guide-start').hidden=studio.active;
    $('#guide-cue').hidden=!studio.active;
  }
  technique(){
    this.endDemo();
    modal('Техника ударов','<div id="stroke-help">'+
      '<div id="comparison"></div>'+
      '<button class="pill" id="try-pair">Разучить «Два звука одной рукой»</button>'+
      '<div class="stroke-demo"><button class="pill" data-kind="B" aria-label="Послушать бас"><i class="mark bass"></i>Бум</button>'+
      '<div><strong>Бас</strong><p>Коснись середины барабана ладонью и сразу подними её, чтобы звук свободно затих.</p></div></div>'+
      '<label class="checkline"><input id="show-hands" type="checkbox">Показывать руки на барабане</label>'+
      '<h3>Как разучить «'+this.lesson.name+'»</h3><p>'+this.lesson.tip+' '+(this.lesson.source||'')+'</p>'+
      '<p>Нажми «Бум», «Так» или «Слап» над дорожкой до старта для медленного показа. Нажми на клетку в дорожке, чтобы рассмотреть касание.</p>'+
      '<p>Под дорожкой выбери «Левая», «Правая» или «Обе руки». «Ведущая» меняет руки местами. Держи плечи свободно. Если больно, остановись.</p></div>');
    mountComparison($('#comparison'));
    $('#try-pair').onclick=()=>{
      dialog.close();
      this.id='tone-pair';this.part='both';this.mode='together';this.update();
    };
    const toggle=$('#show-hands');
    toggle.checked=this.showHands;
    toggle.onchange=()=>{
      this.showHands=toggle.checked;
      this.camera();
      this.hands.clear();
      this.sync();this.save();
    };
    $('#stroke-help [data-kind="B"]').onclick=()=>{
      const ctx=studio.open(),out=this.outputNode(.67);
      const note=playDjembe(ctx,out,ctx.currentTime+.008,'B');
      note.addEventListener('ended',()=>out.disconnect());
      studio.idleLater();
    };
  }
  skin(){
    const knots=Array.from({length:32},(_,i)=>
      '<g transform="rotate('+i*11.25+')"><path d="M-13 -138L0 -152L13 -138" fill="none" stroke="#997452" stroke-width="2"/>'+
      '<circle cy="-142" r="2" fill="#edc388"/></g>').join('');
    $('#skin-art').innerHTML='<defs>'+
      '<radialGradient id="leather"><stop stop-color="#4a3628"/><stop offset=".7" stop-color="#312720"/><stop offset=".95" stop-color="#4a3424"/><stop offset="1" stop-color="#201b19"/></radialGradient>'+
      '<radialGradient id="skin-light"><stop stop-color="#f6af5b" stop-opacity=".36"/><stop offset="1" stop-color="#f6af5b" stop-opacity="0"/></radialGradient></defs>'+
      '<circle r="154" fill="#17161a" stroke="#68503c"/>'+knots+
      '<circle r="136" fill="url(#leather)" stroke="#d4aa77" stroke-width="2"/>'+
      '<circle r="129" stroke="#ecb87c88" fill="none" stroke-dasharray="2 5"/>'+
      '<circle r="110" stroke="#83d6bd55" fill="none" stroke-width="16"/>'+
      '<circle r="82" stroke="#fdd09855" fill="#f3bf7b0b"/>'+
      '<circle id="skin-bass" r="100" fill="url(#skin-light)" color="#f7bd78"/>'+
      '<circle id="skin-edge" r="110" fill="none" stroke="#80ebcb" stroke-width="16"/>'+
      '<circle id="skin-slap" r="116" fill="none" stroke="#d5b1ff" stroke-width="19" stroke-dasharray="15 7"/>';
  }
  // Lesson events ride the same sixteenth clock as the accompaniment.
  // Snapshot a whole bar when scheduling it, then draw that exact snapshot
  // when the output device reaches it, even if a control changed meanwhile.
  start(){
    this.endDemo();
    this.lastStep=0;
    this.count=null;
    if(!this.open){
      if(this.jam)this.output=this.outputNode(this.jamGain);
      return;
    }
    this.output=this.outputNode(this.gain);
    const lead=studio.ensemble.lead;
    this.countOut=this.outputNode(.43);
    this.clicks=createPercussion(studio.ctx);
    // Building the percussion buffers can take longer than the initial
    // look-ahead. Anchor the downbeat after they are ready, including on
    // a cold start when the example begins without a count-in.
    if(studio.ensemble.zero-lead<studio.time+.10){
      studio.ensemble.launch(lead,studio.time+.10+lead);
      band.clock.next=studio.started=studio.ensemble.zero;
    }
    if(lead){
      for(let i=0;i<4;i++){
        this.clicks.hit('clave',studio.ensemble.zero-lead*(4-i)/4,i?.54:.84,this.countOut);
      }
    }
    this.tick();
  }
  stop(at=studio.time){
    this.endDemo();
    cancelAnimationFrame(this.animation);
    this.hands?.clear();
    clearTimeout(this.entryTimer);
    this.arriving=null;
    this.coach.reset();
    for(const node of [this.output,this.countOut]){
      if(!node)continue;
      node.gain.setTargetAtTime(0,at,.008);
      setTimeout(()=>node.disconnect(),Math.max(0,at-studio.time)*1000+65);
    }
    this.clicks?.dispose();
    this.output=this.countOut=this.clicks=null;
    if(this.pace.held&&this.current?.bar.lesson.id===this.id&&this.current.bar.stage>=0){
      this.pace.start=this.current.bar.stage;
      this.mode=this.current.bar.mode;
    }
    this.scheduled=this.current=null;
    this.finishAt=null;
    this.graduating=false;
    this.visible=null;
    this.count=null;
    this.jamBar=-1;
  }
  makeBar(n=0,stage=this.pace.first,countIn=false,mode=stage===0?'listen':this.mode){
    const lesson=this.lesson;
    const bar=n%this.bars,cycle=Math.floor(n/this.bars);
    const call=mode==='call',reply=call&&cycle%2===1;
    const teacher=!countIn&&!reply&&['together','listen','call'].includes(mode);
    const free=bar!==this.bars-1?0:mode==='free'?4:
      (!teacher||mode==='together')?lesson.freeSlots||0:0;
    const strokes=countIn?{line:'--------',hands:Array(8).fill(''),first:this.hand,part:this.part}:
      practicePart(lesson.bars[bar%lesson.bars.length],this.hand,this.part,free);
    const entry=practicePart(lesson.bars[0],this.hand,this.part);
    const start=entry.hands.findIndex(Boolean);
    const bpm=this.pace.tempos[stage]??this.rhythm.bpm;
    const phase=countIn?'Приготовься':stage===0?'Слушай пример':call?(reply?'Твоя очередь':'Слушай джембе'):{
      together:stage<0?'Играем вместе':stage===1?'Играем медленно':stage===this.pace.last?'В полном темпе':'Играем быстрее',
      listen:'Слушай джембе',solo:'Играешь сам',free:'Импровизируй'
    }[mode];
    return {n,bar,teacher,...strokes,phase,mode,stage,bpm,countIn,bars:this.bars,signature:this.signature,
      lesson,sequence:this.sequence,entryHand:entry.hands[start],entryCount:counts[start],
      round:Math.floor(cycle/(call?2:1))+1};
  }
  // Keep this forecast pure. The hands also consult it before the downbeat.
  nextBar(){
    const prev=this.scheduled,pace=this.pace;
    if(!prev||prev.lesson.id!==this.id||pace.enabled!==(prev.stage>=0))return this.makeBar();
    const stage=prev.stage;
    if(prev.countIn||prev.sequence!==this.sequence)return this.makeBar(0,stage,false,prev.mode);
    const n=prev.n+1;
    if(n%(prev.bars*(prev.mode==='call'?2:1))===0){
      const next=pace.next(prev);
      if(next)return this.makeBar(0,next.stage,next.countIn,next.mode);
      if(!this.repeat&&!pace.held&&(!pace.enabled||prev.mode==='free'))return null;
    }
    return this.makeBar(n,stage,false,prev.mode);
  }
  boundary(time){
    if(this.graduating){
      this.switchTo(false,true);
      return false;
    }
    const bar=this.nextBar();
    if(!bar){this.finishAt=time;return true}
    if(this.scheduled&&(this.scheduled.signature!==bar.signature||this.scheduled.stage!==bar.stage||this.scheduled.mode!==bar.mode))this.coach.reset();
    if(studio.ensemble.tempo!==bar.bpm)studio.ensemble.align(bar.bpm,time,band.clock.step);
    this.scheduled=bar;
    return false;
  }
  schedule(step,time,dt){
    if(!this.scheduled)this.scheduled=this.makeBar();
    const bar=this.scheduled,i=step%16/2,kind=bar.line[i];
    if(bar.countIn){
      if(i%2===0)this.clicks.hit('clave',time,i?.54:.84,this.countOut);
    }else if(bar.hands[i]){
      if(bar.teacher){
        const level=strokeLevel(bar,i);
        playDjembe(studio.ctx,this.output,time,kind,level);
      }else if(band.state==='live'){
        const latency=Math.max(0,studio.time-band.clock.heardTime());
        this.coach.expect(time+Math.min(.25,latency),kind,2*dt);
      }
    }
    return {bar,i,time,dt};
  }
  hear(step,event){
    this.lastStep=step;
    if(!this.open){
      if(this.hints)this.jamStep(step);
      return;
    }
    if(event)this.displayStep(event);
  }
  displayStep(event){
    if(this.current?.time>=event.time)return;
    this.current=event;
    this.hands.remember(event);
    this.draw(event.bar,event.i);
  }
  sheet(el,bar,compact=false){
    const cells=Array.from(bar.line,(kind,i)=>{
      const hand=bar.hands[i],name=handNames[hand]||'';
      const count=i%2?'и':String(1+i/2);
      const note=hand&&!compact?document.createElement('button'):document.createElement('div');
      note.className='stroke stroke-'+(hand?kind:kind==='?'?'free':'rest');
      if(hand&&!compact)note.onclick=()=>this.preview(kind,hand);
      note.setAttribute('aria-label',[count,beatWords[kind],name].filter(Boolean).join(', '));
      note.innerHTML='<span class="division">'+count+'</span>'+
        (hand?'<span class="syllable"><i class="mark '+strokeMarks[kind]+'"></i>'+beatWords[kind]+'</span>'+
          '<span class="which"><span>'+name+'</span><b>'+name[0]+'</b></span>':
          '<span class="syllable">'+(kind==='?'?'?':'—')+'</span><span class="which">'+(kind==='?'?'Сам':'')+'</span>');
      return note;
    });
    el.replaceChildren(...cells);
    return cells;
  }
  jamStep(step){
    const n=Math.floor(step/16)%(this.jam?.score.length??this.bars);
    if(this.jamBar!==n){
      this.jamBar=n;
      this.mini=this.sheet($('#jam-strip'),this.jam?.score[n]??this.makeBar(n,-1),true);
    }
    this.mini.forEach((el,i)=>el.classList.toggle('now',studio.active&&step%16===2*i));
  }
  sync(){
    this.endDemo();
    if(!this.open){
      if(!studio.active&&this.hints)this.jamStep(0);
      return;
    }
    $('#guide-source').value=this.id;
    $('#lesson-level').textContent=this.lesson.level+' / '+lessonLevels.length+' · '+lessonLevels[this.lesson.level-1];
    $('#bars').value=this.bars;
    $('#first-hand').value=this.hand;
    $$('#hand-filter button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.part===this.part));
    $('#repeat').setAttribute('aria-checked',this.repeat);
    $('#repeat span').textContent=this.repeat?'По кругу':'Один раз';
    $('#repeat').title=(this.pace.enabled?'Повторять импровизацию в конце урока':'Повторять весь рисунок')+' · O';
    $('#lesson-beat').setAttribute('aria-checked',this.rhythm.enabled);
    $('#lesson-backing span span').textContent=this.rhythm.enabled?rhythms[this.rhythm.pattern][0]:'Выключен';
    range($('#teacher-level'),this.level);
    $('#guide-start').hidden=studio.active;
    $('#guide-cue').hidden=!studio.active;
    $('#graduate').innerHTML=(this.graduating?'Отмена':'Перейти в джем <span>'+this.lesson.target+'</span>')+'<i>'+icon(this.graduating?'close':'forward')+'</i>';
    $('#graduate').title=this.graduating?'Отменить переход':'Весь рисунок «'+this.lesson.name+'» · '+this.lesson.target+' уд/мин';
    if(!this.current)this.draw(this.scheduled||this.makeBar(),-1);
    else {this.paintTempo(this.current.bar);this.hint(this.current.bar)}
  }
  paintTempo(bar){
    const bpm=this.bpm;
    this.pace.paint(bar);
    range($('#lesson-bpm'),bpm,$('#lesson-speed'),' уд/мин');
    $('#focus-speed').textContent=bpm+' уд/мин'+(this.pace.held?' ↻':'');
    $('#lesson-slower').disabled=bpm<=45;
    $('#lesson-faster').disabled=bpm>=175;
    if($('#rhythm-panel'))range($('#bpm-range'),bpm,$('#bpm-number'),' уд/мин');
    const steps=bar.stage>=1&&bar.mode!=='free'&&!this.pace.held&&this.pace.enabled;
    const next=this.pace.next(bar);
    const upcoming=bar.mode==='call'&&bar.teacher?'Твой ответ':next?.mode===bar.mode?this.pace.tempos[next.stage]+' уд/мин':
      next?({together:'Вместе',call:'Перекличка',solo:'Сам',free:'Импровизация'})[next.mode]:'';
    $('#guide-round').textContent=bar.countIn?'Отсчёт':upcoming?'Дальше · '+upcoming:bar.stage===0?'Пример':
      'Круг '+bar.round+(steps&&bar.round<=this.pace.rounds(bar)?' из '+this.pace.rounds(bar):'');
  }
  hint(bar){
    const pending=bar.signature!==this.signature;
    const mic=band.state==='live';
    let tip;
    if(this.graduating)tip='Со следующего такта весь рисунок прозвучит в джеме на '+this.lesson.target+' уд/мин.';
    else if(pending)tip='Изменения со следующего такта';
    else if(bar.countIn)tip=bar.mode==='call'||bar.mode==='listen'?'После четырёх щелчков послушай рисунок.':
      'Считай четыре доли.'+(bar.entryHand?' Начни '+(bar.entryHand==='R'?'правой':'левой')+' на '+bar.entryCount+'.':'');
    else if(bar.stage===0)tip=this.pace.held?'Слушай по кругу. Нажми P, чтобы перейти к медленной игре.':
      'Сначала послушай рисунок. После четырёх щелчков начнём с '+this.pace.tempos[1]+' уд/мин.';
    else if(band.state==='quiet'||band.state==='asking')tip=band.status;
    else if(!bar.teacher&&mic&&this.coach.read(studio.time))tip=this.coach.read(studio.time);
    else if(bar.mode==='call'&&bar.teacher&&bar.bar===bar.bars-1&&this.current?.i>=5&&bar.entryHand)
      tip='Приготовь '+(bar.entryHand==='R'?'правую':'левую')+' руку. Вступай на '+bar.entryCount+'.';
    else if(bar.line.includes('?'))tip=bar.mode==='free'?'Придумай свои удары на месте знаков вопроса.':bar.lesson.tip;
    else if(bar.part!=='both'){
      const start=bar.hands.findIndex(Boolean);
      tip=start<0?'В этом такте рука отдыхает. Продолжай считать.':
        (bar.mode==='listen'||(bar.mode==='call'&&bar.teacher)?'Слушай. ':'')+
        'Только '+(bar.part==='R'?'правая':'левая')+'. Первый удар на '+counts[start]+'.';
    }
    else if(bar.mode==='call')tip=bar.teacher?'Слушай весь рисунок. Следующий круг за тобой.':
      this.pace.enabled&&!this.pace.held?'Ответь тем же рисунком. На следующем шаге продолжай без подсказки звуком.':
      this.repeat?'Повтори рисунок. Дальше снова прозвучит пример.':'Повтори рисунок до конца.';
    else if(bar.mode==='listen')tip='Послушай рисунок, затем выбери «Вместе».';
    else if(this.pace.held)tip='Шаг закреплён. Когда будешь готов, нажми «Продолжить» или P.';
    else if(bar.mode==='free')tip='Придумай свои удары на месте знаков вопроса в конце рисунка.';
    else if(bar.mode==='solo')tip=mic?'Играй по меткам. Микрофон слушает твои удары.':'Играй по меткам. Для проверки темпа можно включить микрофон.';
    else if(bar.lesson.freeSlots)tip='Запомни начало. В последнем такте придумай свой финал.';
    else if(bar.bar&&bar.lesson.level===2)tip='Ведущая рука играет на цифры, вторая — на «и».';
    else tip=bar.lesson.tip;
    if($('#lesson-hint').textContent!==tip)$('#lesson-hint').textContent=tip;
  }
  draw(bar,i){
    if(this.visible!==bar){
      if(this.visible?.line!==bar.line||this.visible?.signature!==bar.signature||
          bar.hands.some((hand,i)=>hand!==this.visible.hands[i])){
        this.cells=this.sheet($('#guide-track'),bar.countIn?this.makeBar(0,bar.stage,false,bar.mode):bar);
      }
      this.visible=bar;
      $('#guide-bar').textContent='Такт '+(bar.bar+1)+' из '+bar.bars;
      this.paintTempo(bar);
      $('#guide').classList.toggle('answering',!bar.teacher&&!bar.countIn);
      if($('#phase').textContent!==bar.phase)$('#phase').textContent=bar.phase;
      this.hint(bar);
    }
    this.cells.forEach((el,j)=>el.classList.toggle('now',!bar.countIn&&i===j));
    if(bar.countIn)this.cue(null,null,String(4-Math.floor(i/2)));
    else this.cue(bar.line[i],bar.hands[i],i<0&&studio.active&&this.count?String(this.count):'');
    if(i<0){
      $('#guide-progress').style.setProperty('--pos',0);
      if(!studio.active&&this.showHands){
        const first=bar.hands.findIndex(Boolean);
        this.hands.show(bar.line[first],bar.hands[first]);
      }
    }
  }
  cue(kind,hand,count){
    if(this.playerView&&!this.showHands)this.hands.player.mark(kind,hand);
    const color=strokeColors[kind]||'#f6eadb';
    $('#guide-stage').style.setProperty('--stroke',color);
    $('#skin-bass').style.opacity=kind==='B'?1:0;
    $('#skin-edge').style.opacity=kind==='T'?.9:0;
    $('#skin-slap').style.opacity=kind==='S'?.95:0;
    // Let the animation frame choose the rest or wind-up label in one go.
    this.preparing=null;
    if(kind==='-')return;
    $('#guide-cue small').textContent=count?'Отсчёт':handNames[hand]||'';
    $('#guide-cue strong').textContent=count||beatWords[kind]||'';
  }
  upcoming(now){
    const clock=band.clock;
    const next={};
    // Audio events take priority. A frame can run between the sound reaching
    // the speakers and the clock's next pass through its display queue.
    for(const [,,event] of clock.queue){
      if(!event)continue;
      // The display can reach an audible beat before the scheduler's
      // next tick. Advance the label and the contact on the same frame.
      if(event.time<=now){this.displayStep(event);continue}
      const side=event.bar.hands[event.i];
      if(side&&!next[side])next[side]=event;
    }
    if(this.finishAt!==null)return next;
    // Look a full beat ahead visually without scheduling audio any earlier.
    // The next hand may be beyond a rest, another hand or the bar line.
    let dt=clock.duration;
    let time=clock.next+(clock.step%2)*dt;
    let i=Math.ceil(clock.step/2)%8,bar=this.scheduled;
    for(let n=0;n<3&&time<=now+4*dt&&!(next.L&&next.R);n++){
      if(i===0)bar=this.graduating?null:this.nextBar();
      if(!bar)break;
      if(i===0&&bar.stage>=0&&this.pace.enabled)dt=15/bar.bpm;
      const side=bar.hands[i];
      if(side&&time>now&&!next[side])next[side]={bar,i,time,dt};
      i=(i+1)%8;
      time+=2*dt;
    }
    return next;
  }
  tick(){
    if(!this.open||!studio.active)return;
    const now=band.clock.heardTime();
    const next=this.showHands?this.upcoming(now):{};
    const ev=this.current;
    if(this.showHands)this.hands.frame(now,next,orbit.reduced.matches);
    // Only the empty eighth immediately before a stroke can carry this cue.
    // Keep the score, drum lights and audio silent for the entire rest.
    if(ev&&!ev.bar.countIn&&ev.bar.line[ev.i]==='-'){
      const i=(ev.i+1)%8;
      const side=next.L?.i===i?'L':next.R?.i===i?'R':'';
      if(side!==this.preparing){
        this.preparing=side;
        $('#guide-cue small').textContent=handNames[side]||'';
        $('#guide-cue strong').textContent=side?'Замах':beatWords['-'];
      }
    }
    if(!ev){
      const {zero,lead}=studio.ensemble;
      const count=lead?clamp(Math.ceil((zero-now)*4/lead),1,4):null;
      if(this.count!==count){
        this.count=count;
        this.cue(null,null,String(count));
      }
    }else{
      const progress=clamp((now-ev.time)/(ev.dt*2),0,1);
      $('#guide-progress').style.setProperty('--pos',(ev.i+(orbit.reduced.matches?0:progress))/8);
      this.count=null;
      this.hint(ev.bar);
    }
    this.animation=requestAnimationFrame(this.tick);
  }
}
