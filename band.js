'use strict';
// A bar has 16 subdivisions. Digits are velocities, dots are rests.
const rhythms={
  steady:['Ровный шейкер','Четыре доли, между ними тихий «чик»',{shaker:'9.4.7.4.8.4.7.4.'}],
  simple:['Раз, два, три, четыре','Деревянные щелчки только на цифрах',{clave:'9...6...7...6...'}],
  hats:['Хай-хэт','Сухие восьмые с акцентом на раз',{hat:'9.5.7.5.7.5.7.5.'}],
  walk:['Шаги','Шейкер и обруч на вторую и четвёртую',{shaker:'8.4.6.4.7.4.6.4.',rim:'....7.......7...'}],
  seeds:['Шорох семян','Мягкая россыпь и бубен',{seed:'9.436.3.8.436.3.',tamb:'....5.......5...'}],
  earth:['Пульс земли','Низкий барабан и шейкер',{low:'9.....6.7.......',shaker:'6.4.6.4.6.4.6.4.',rim:'....6.......7...'}],
  spark:['Искры','Хай-хэт, бубен и ковбелл',{hat:'7353635373536353',bell:'8.....5...6.....',tamb:'....6.......6...'}],
  clave:['Клаве','Узор из пяти щелчков на фоне шейкера',{shaker:'6.3.5.3.6.3.5.3.',clave:'9..7..7...8.7...'}],
};
// Four bars, indexed by sixteenth. Each note is [semitones above tonic, strength].
// The first and third bars share a hook. The last leaves space for a live fill.
const melodies={
  kalimba:{name:'Калимба',bars:[
    {0:[12,9],3:[19,5],6:[24,8],8:[22,6],14:[19,4]},
    {0:[12,8],3:[19,5],6:[17,7],10:[15,5],14:[19,4]},
    {0:[12,9],3:[19,5],6:[24,8],8:[22,6],14:[19,4]},
    {0:[17,7],3:[15,5],6:[12,8]}
  ]},
  handpan:{name:'Хэндпан',bars:[
    {0:[0,9],6:[7,6],8:[12,7],14:[19,4]},
    {0:[0,8],6:[7,6],8:[15,7],11:[14,6],14:[12,4]},
    {0:[0,9],6:[7,6],8:[12,7],14:[19,4]},
    {0:[10,8],6:[7,6],8:[0,8]}
  ]}
};
const baseRhythm={enabled:false,bpm:80,pattern:'steady',level:62,melody:'off',melodyLevel:68,form:'steady',follow:false,accent:false};
function normalizeRhythm(v){
  const out={...baseRhythm};
  if(!v)return out;
  if(typeof v.pattern==='string' && Object.hasOwn(rhythms,v.pattern))out.pattern=v.pattern;
  if(typeof v.melody==='string' && Object.hasOwn(melodies,v.melody))out.melody=v.melody;
  if(typeof v.form==='string' && Object.hasOwn(arrangements,v.form))out.form=v.form;
  for(const name of ['enabled','follow','accent'])out[name]=v[name]===true;
  if(Number.isInteger(v.bpm)&&v.bpm>=45&&v.bpm<=175)out.bpm=v.bpm;
  for(const name of ['level','melodyLevel']){
    if(Number.isInteger(v[name])&&v[name]>=0&&v[name]<=100)out[name]=v[name];
  }
  return out;
}

class BeatClock {
  constructor(studio,get,getRoot){
    this.studio=studio;this.get=get;this.getRoot=getRoot;
    this.detected=null;
    this.bar=null;
    this.cells=$$('.count > *');
    this.tick=this.tick.bind(this);
  }
  get tempo(){
    if(guide?.open&&guide.pace.enabled)return guide.scheduled?.bpm??guide.pace.startBpm;
    const config=this.get();
    return config.follow&&this.detected?this.detected:config.bpm;
  }
  get duration(){return 15/this.tempo}
  volume(){
    if(this.bus)this.bus.gain.setTargetAtTime(this.get().level*.0145,this.studio.time,.025);
    if(this.lead)this.lead.gain.setTargetAtTime(this.get().melodyLevel*.016,this.studio.time,.025);
  }
  setMelody(){
    // Let the old notes fade without restarting the shaker or losing the beat.
    if(this.lead){
      const {lead,plucks,send}=this;
      lead.gain.setTargetAtTime(0,this.studio.time,.012);
      setTimeout(()=>{plucks.dispose();lead.disconnect();send.disconnect()},95);
      this.lead=this.plucks=this.send=null;
    }
    if(this.bus&&this.get().melody!=='off'){
      this.lead=this.studio.gain(0,this.center);
      this.send=this.studio.gain(.83,this.studio.input);
      this.lead.connect(this.send);
      this.plucks=createPlucks(this.studio.ctx);
    }
    this.volume();
  }
  showBar(bar){
    this.bar=bar;
    const r=this.get(),melody=melodies[r.melody],parts=hasPulse(scene);
    const label=bar===null?'4 такта':'такт '+(bar%4+1)+' из 4';
    const cycle=bar===null?'8 тактов':'такт '+(bar+1)+' из 8';
    const featured=parts&&(!r.enabled||!melody);
    $('#phrase').hidden=!featured&&!melody;
    $('#phrase').textContent=featured?cycle:melody?melody.name+' · '+label:'';
    const count=$('#phrase-length');
    if(count)count.textContent=melody?label:'4 такта';
  }
  start(){
    this.stop();
    if(!this.studio.active)return;
    this.running=true;
    this.setGuide();
    this.queue=[];this.step=0;this.next=this.studio.ensemble.zero;this.last=null;
    guide?.start();
    this.tick();this.timer=setInterval(this.tick,24);
  }
  setGuide(){
    this.stopGuide();
    if(!this.running||!this.get().enabled)return;
    const c=this.studio.ctx;
    this.bus=this.studio.gain(0);
    // Keep the guide in front, dry and independent of the atmospheric effects.
    const center=this.studio.gain(.707);
    this.bus.connect(center);
    center.connect(this.studio.bus,0,0);center.connect(this.studio.bus,0,1);
    this.center=center;this.setMelody();
    this.kit=createPercussion(c);
  }
  stop(){
    this.running=false;
    guide?.stop();
    clearInterval(this.timer);
    this.cells.forEach(cell=>cell.classList.remove('lit'));
    this.showBar(null);
    this.stopGuide();
  }
  stopGuide(){
    if(!this.bus)return;
    const {bus,center,kit}=this;
    bus.gain.setTargetAtTime(0,this.studio.time,.009);
    setTimeout(()=>{kit.dispose();bus.disconnect();center.disconnect()},70);
    this.bus=null;
    this.setMelody();
  }
  schedule(step,time){
    const config=this.get(),pos=step%16,bar=Math.floor(step/16)%4;
    if(pos===0&&config.accent)this.kit.hit('rim',time,.62,this.bus);
    for(const [type,notes] of Object.entries(rhythms[config.pattern][2])){
      const v=+notes[pos];
      if(v>0)this.kit.hit(type,time,v/9,this.bus);
    }
    const note=melodies[config.melody]?.bars[bar][pos];
    if(note){
      const [pitch,strength]=note;
      this.plucks.hit(config.melody,time,strength/9,this.lead,this.getRoot()*2**(pitch/12));
    }
  }
  // The graph runs ahead of the loudspeakers. Use the device's output clock
  // for both visual guides and keep scheduling against currentTime.
  heardTime(){
    const ctx=this.studio.ctx,stamp=ctx.getOutputTimestamp?.();
    const audible=stamp?.performanceTime>0&&stamp.contextTime>0&&ctx.state==='running'
      ?stamp.contextTime+(performance.now()-stamp.performanceTime)/1000
      :ctx.currentTime-(ctx.baseLatency||0)-(ctx.outputLatency||0);
    return Math.max(0,Math.min(ctx.currentTime,audible));
  }
  tick(minAhead=0){
    if(!this.running)return;
    const now=this.studio.time;
    let dt=this.duration;
    // Schedule ahead on the audio clock. Skip expired notes after a suspended tab.
    if(this.next<now-.035){
      const late=Math.ceil((now-this.next)/dt);
      this.step=(this.step+late)%128;this.next+=late*dt;
    }
    const responsive=guide?.open||this.get().follow;
    const ahead=Math.max(minAhead,document.hidden ? 1.35 : guide?.arriving ? .65 : responsive ? .135 : .32);
    while(this.next<now+ahead){
      if(guide?.open){
        if(guide.finishAt!==null)break;
        if(this.step%16===0&&guide.boundary(this.next))break;
        // A new stage changes the interval AFTER its first downbeat.
        dt=this.duration;
      }
      if(this.bus&&!(guide?.open&&guide.scheduled?.countIn))this.schedule(this.step,this.next);
      const lesson=guide?.open&&this.step%2===0?guide.schedule(this.step,this.next,dt):null;
      if(guide?.jam&&this.step%2===0)guide.jamHit(this.step,this.next);
      if(this.step%2===0)this.queue.push([this.next,this.step,lesson]);
      this.last=this.next;this.next+=dt;this.step=(this.step+1)%128;
    }
    const heard=this.heardTime();
    if(guide?.open&&guide.finishAt!==null&&heard>=guide.finishAt){togglePlay();return}
    while(this.queue.length&&this.queue[0][0]<=heard){
      const [,step,event]=this.queue.shift();
      guide?.hear(step,event);
      const index=(step%16)/2,bar=Math.floor(step/16);
      if(bar!==this.bar)this.showBar(bar);
      const visible=this.get().enabled||hasPulse(scene);
      this.cells.forEach((cell,j)=>cell.classList.toggle('lit',visible&&index===j));
    }
  }
  follow(time,estimate){
    if(!this.get().follow||!this.running||time<this.studio.ensemble.zero)return;
    // The tempo follows stable playing, with limited correction for off-beat hits.
    const prev=this.detected;
    const target=prev?prev+.32*(estimate-prev):estimate;
    this.detected=target;
    const step=this.duration, beat=4*step;
    const nextBeat=this.next+((4-this.step%4)%4)*step;
    const delta=nextBeat-time;
    const error=Math.round(delta/beat)*beat-delta;
    const phase=Math.max(-.035,Math.min(.035,error*.31));
    const reset=prev===null?time+beat-((4-this.step%4)%4)*step:null;
    if(reset!==null){
      this.next=reset;
      while(this.next<this.studio.time+.02 || (this.last!==null&&this.next-this.last<step*.48)){
        this.next+=step;this.step=(this.step+1)%128;
      }
    }else{
      this.next=Math.max(this.studio.time+.005,this.next+phase+(step-15/prev));
    }
    this.studio.ensemble.align(this.tempo,this.next,this.step);
  }
  manual(){
    this.detected=null;
    if(!this.running||this.tempo===this.studio.ensemble.tempo)return;
    if(this.last!==null)this.next=Math.max(this.studio.time+.005,this.last+this.duration);
    this.studio.ensemble.align(this.tempo,this.next,this.step);
  }
}

class Band {
  constructor(studio,get,prefs,getRoot){
    this.studio=studio;this.get=get;this.prefs=prefs;
    this.clock=new BeatClock(studio,get,getRoot);
    this.answer=new JamAnswer();
    this.epoch=0;this.state='off';this.device='';this.devices=[];
    this.err='';this.status='';this.tapTimes=[];
    this.studio.onStart=()=>this.reload();
    this.studio.onStop=()=>{this.disconnect();this.clock.stop()};
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&this.clock.running)this.clock.tick();
    });
    $('#listen').onclick=()=>this.toggleMic();
    $('#mic-options').onclick=$('#response').onclick=()=>this.micPanel();
    $('#beat').onclick=()=>this.enable(!get().enabled);
    $('#slower').onclick=()=>this.tempo(this.clock.tempo-2);
    $('#faster').onclick=()=>this.tempo(this.clock.tempo+2);
    $('#beat-options').onclick=$('#bpm').onclick=$('#pattern').onclick=()=>this.rhythmPanel();
    this.paint();this.display();
  }
  reload(){
    this.answer.reset();
    this.clock.detected=null;this.clock.start();this.paint();
  }
  changed(){
    if(guide?.open)guide.save();else if(!guide?.jam)changed();
  }
  enable(on){
    const r=this.get();
    r.enabled=on;
    if(on&&!this.studio.active)togglePlay();
    else if(on&&!guide.open&&!guide.jam&&!this.studio.ensemble.sources.size&&!this.clock.detected&&this.studio.time>=this.studio.ensemble.zero){
      // When nothing else is keeping time the guide starts on «one».
      this.studio.ensemble.launch();this.clock.start();
    }
    else this.clock.setGuide();
    this.paint();this.changed();
  }
  melody(name){
    const r=this.get();
    if(r.melody!==name){
      r.melody=name;
      this.clock.setMelody();
      this.paint();this.changed();
    }
    if(name!=='off'&&(!r.enabled||!this.studio.active))this.enable(true);
  }
  cycleMelody(){
    const names=['off',...Object.keys(melodies)];
    const name=names[(names.indexOf(this.get().melody)+1)%names.length];
    this.melody(name);
    const message=melodies[name]?.name||'Без мелодии';
    $('#key-status').textContent=message;
    notify(message);
  }
  tempo(n){
    if(guide?.open)guide.pace.disable();
    const r=this.get();
    r.bpm=clamp(Math.round(n),45,175);
    r.follow=false;this.clock.manual();
    this.paint();this.changed();
  }
  tapTempo(){
    if(this.get().follow)return null;
    const now=performance.now(),times=this.tapTimes;
    if(now-times.at(-1)>1600)times.length=0;
    if(now-times.at(-1)<220)return null;
    times.push(now);if(times.length>6)times.shift();
    if(times.length<2)return 'Ещё раз…';
    this.tempo(60000*(times.length-1)/(now-times[0]));
    return 'Темп · '+this.get().bpm+' уд/мин';
  }
  paint(){
    const r=this.get(),bpm=Math.round(this.clock.tempo);
    const label=r.enabled?'Выключить ритм':'Включить ритм';
    $('#beat').setAttribute('aria-checked',r.enabled);
    $('#beat').setAttribute('aria-label',label);
    $('#beat').title=label+' · R';
    $('#pattern-name').textContent=!r.enabled&&hasPulse(scene)?'Без перкуссии':rhythms[r.pattern][0];
    this.clock.showBar(this.clock.bar);
    $('#bpm').textContent=bpm;
    $('#bpm').title=bpm+' уд/мин · Настучать темп клавишей T';
    $('#bpm').classList.toggle('tracking',r.follow&&!!this.clock.detected);
    $('#slower').disabled=bpm<=45;$('#faster').disabled=bpm>=175;
    guide?.sync();
    if(!$('#rhythm-panel'))return;
    $('#play-rhythm').setAttribute('aria-checked',r.enabled);
    $('#play-rhythm').textContent=r.enabled?'Аккомпанемент включён':'Добавить перкуссию';
    $('#rhythm-select').value=r.pattern;
    $('#accent').checked=r.accent;
    $('#pattern-note').textContent=rhythms[r.pattern][1];
    for(const button of $$('#melodies button'))button.setAttribute('aria-pressed',r.melody===button.dataset.melody);
    range($('#beat-volume'),r.level,$('#beat-level'));
    range($('#melody-volume'),r.melodyLevel,$('#melody-level'));
    $('#melody-volume').disabled=r.melody==='off';
    range($('#bpm-range'),bpm,$('#bpm-number'),' уд/мин');
    $('#bpm-range').disabled=r.follow;
    $('#tap').disabled=r.follow;
    $('#constant').setAttribute('aria-pressed',!r.follow);
    $('#adaptive').setAttribute('aria-pressed',r.follow);
    $('#adaptive').parentNode.hidden=guide.open;
    $('#timing-note').textContent=guide.open?(guide.pace.enabled?'Темп меняется по шагам. Если передвинуть ползунок, темп станет ручным.':'Темп задаёшь ты. В джеме можно играть в своём темпе с микрофоном.'):r.follow?
      (this.state==='live'?'Сыграй четыре или больше ровных удара. В паузе инструменты удержат последний темп.':'Включи микрофон, чтобы ритм следовал за джембе. До этого действует заданный темп.'):
      'Ритм остаётся ровным, даже если ты пропустишь удар.';
  }
  rhythmPanel(){
    modal('Аккомпанемент','<div id="rhythm-panel">'+
      '<button class="action full" id="play-rhythm" role="switch"></button>'+
      '<div class="field"><label for="rhythm-select">Перкуссия</label><select id="rhythm-select"></select></div>'+
      '<p id="pattern-note"></p>'+
      '<label class="bar-accent"><input id="accent" type="checkbox">Отмечать «раз» ударом по обручу</label>'+
      '<div class="field"><span id="melody-title">Мелодия по кругу</span><kbd class="deck-key">L</kbd><small id="phrase-length"></small></div>'+
      '<div class="segmented" id="melodies" role="group" aria-labelledby="melody-title" aria-keyshortcuts="l"><button data-melody="off">Без мелодии</button></div>'+
      '<div class="rhythm-mix"><div><div class="field"><label for="beat-volume">Перкуссия</label><output id="beat-level"></output></div>'+
      '<input type="range" min="0" max="100" id="beat-volume" aria-label="Громкость перкуссии"></div>'+
      '<div><div class="field"><label for="melody-volume">Мелодия</label><output id="melody-level"></output></div>'+
      '<input type="range" min="0" max="100" id="melody-volume" aria-label="Громкость мелодии"></div></div>'+
      '<div class="field"><label for="bpm-range">Темп</label><output id="bpm-number"></output></div>'+
      '<input type="range" id="bpm-range" min="45" max="175">'+
      '<button class="action full" id="tap">Настучать темп</button>'+
      '<div class="segmented duo"><button id="constant">Держать темп</button><button id="adaptive">За мной</button></div>'+
      '<p id="timing-note"></p><div class="actions"><button id="go-mic" class="quiet">Микрофон</button><button class="action primary done">Готово</button></div></div>');
    for(const [key,[name]] of Object.entries(rhythms))$('#rhythm-select').add(new Option(name,key));
    for(const [key,{name}] of Object.entries(melodies)){
      const button=document.createElement('button');
      button.dataset.melody=key;button.textContent=name;
      $('#melodies').append(button);
    }
    for(const button of $$('#melodies button'))button.onclick=()=>this.melody(button.dataset.melody);
    $('#play-rhythm').onclick=()=>this.enable(!this.get().enabled);
    $('#accent').onchange=e=>{this.get().accent=e.target.checked;this.changed()};
    for(const [selector,key] of [['#beat-volume','level'],['#melody-volume','melodyLevel']]){
      $(selector).oninput=e=>{
        this.get()[key]=+e.target.value;
        this.clock.volume();this.paint();this.changed();
      };
    }
    $('#rhythm-select').onchange=e=>{
      this.get().pattern=e.target.value;
      if(!this.get().enabled||!this.studio.active)this.enable(true);
      else {this.paint();this.changed()}
    };
    $('#bpm-range').oninput=e=>this.tempo(+e.target.value);
    $('#constant').onclick=()=>this.tempo(this.clock.tempo);
    $('#adaptive').onclick=()=>{
      this.get().follow=true;this.paint();this.changed();
    };
    $('#go-mic').onclick=()=>this.micPanel();
    $('.done').onclick=()=>dialog.close();
    this.tapTimes=[];
    $('#tap').onclick=e=>{
      const message=this.tapTempo();
      if(message)e.target.textContent=message;
    };
    this.paint();
  }
  display(){
    const on=this.state!=='off';
    const name={off:'Микрофон',asking:'Отмена',quiet:'Настройка',live:'Слушаю'}[this.state];
    const label=on?'Отключить микрофон':'Включить микрофон';
    $('#listen span').textContent=name;
    $('#listen').setAttribute('aria-pressed',on);
    $('#listen').setAttribute('aria-label',label);
    $('#listen').title=label;
    $('#hint').hidden=on;
    $('#response').hidden=!on;
    $('#feedback').textContent=this.status;
    if(!$('#mic-panel'))return;
    $('#mic-status').textContent=this.err||this.status||'Микрофон выключен';
    $('#mic-status').classList.toggle('error',!!this.err);
    $('#mic-action').textContent=this.state==='asking'?'Отменить запрос':label;
    $('#mic-action').setAttribute('aria-pressed',on);
    $('#calibrate').disabled=this.state!=='live';
    $('#device').disabled=this.state==='asking';
    $('#device').hidden=!this.devices.length;
  }
  level(value){
    this.levelNow=value;
    document.documentElement.style.setProperty('--level',Math.round(value*100)+'%');
  }
  disconnect(){
    this.answer.reset();guide?.coach.reset();
    this.epoch++;
    if(this.state==='asking'&&!this.studio.active&&this.studio.ctx)this.studio.idleLater();
    clearTimeout(this.silence);
    this.listener?.dispose();this.listener=null;
    this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;
    this.studio.clearResponse();this.clock.manual();
    this.state='off';this.status='';this.level(0);
    this.display();this.paint();
  }
  quiet(){
    this.answer.reset();guide?.coach.reset();
    clearTimeout(this.silence);
    this.state='quiet';this.status='Пара секунд тишины…';
    this.studio.clearResponse();this.clock.manual();
    this.display();this.paint();
  }
  onHit({time,strength,bpm,confidence}){
    if(this.state!=='live'||this.studio.time-time>.3)return;
    if(guide.open){
      guide.coach.hit(time);
      this.status='Удар '+Math.round(strength*100)+'%';
      this.display();
      return;
    }
    if(this.prefs.answer)this.answer.hit(time,strength);
    const score=bpm&&confidence>=.45?bpm:null;
    if(score)this.clock.follow(time,score);
    const depth=this.prefs.depth/100;
    if(depth>0)this.studio.respond(strength,depth,score);
    orbit.pulses.push(performance.now());
    this.status=(score?score+' уд/мин':'Ищу темп')+' · Удар '+Math.round(strength*100)+'%';
    this.display();this.paint();
    clearTimeout(this.silence);
    this.silence=setTimeout(()=>{
      this.studio.clearResponse();
      this.status='Слушаю джембе';this.display();
    },2600);
  }
  toggleMic(){
    if(this.state==='off')this.listen();
    else this.disconnect();
  }
  async listen(){
    this.err='';this.disconnect();
    const epoch=this.epoch;
    this.state='asking';this.status='Жду доступа к микрофону';
    this.display();
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('unsupported');
      this.studio.open();
      const constraints={channelCount:1,autoGainControl:false,noiseSuppression:false,echoCancellation:true};
      if(this.device)constraints.deviceId={exact:this.device};
      const stream=await navigator.mediaDevices.getUserMedia({audio:constraints,video:false});
      if(epoch!==this.epoch){stream.getTracks().forEach(t=>t.stop());return}
      this.stream=stream;
      if(!this.studio.active)togglePlay();
      if(!this.studio.active||epoch!==this.epoch)return;
      const track=stream.getAudioTracks()[0];
      track.onended=()=>{
        if(this.epoch!==epoch)return;
        this.disconnect();this.err='Микрофон отключён. Проверь устройство и попробуй снова.';
        this.micPanel();
      };
      this.quiet();
      this.listener=createListener(this.studio.ctx,stream,{
        sensitivity:this.prefs.sensitivity,
        onLevel:value=>this.level(value),
        onHit:data=>this.onHit(data),
        onReady:()=>{
          this.state='live';this.status='Слушаю джембе';this.display();this.paint();
        }
      });
      const devices=await navigator.mediaDevices.enumerateDevices().catch(()=>[]);
      if(this.epoch!==epoch)return;
      this.devices=devices.filter(d=>d.kind==='audioinput'&&d.deviceId);
      this.device=track.getSettings().deviceId||'';
      this.listDevices();this.display();
    }catch(error){
      if(epoch!==this.epoch)return;
      this.disconnect();
      this.err=({
        NotAllowedError:'Доступ закрыт. Разреши микрофон в настройках браузера и Windows. Встроенный просмотр может блокировать доступ — открой файл в Chrome или Edge.',
        NotFoundError:'Микрофон не найден. Проверь подключение и настройки входа Windows.',
        NotReadableError:'Микрофон занят или недоступен. Проверь его в настройках звука.',
        OverconstrainedError:'Выбранный микрофон недоступен. Попробуй снова с устройством по умолчанию.'
      })[error.name]||'Микрофон недоступен в этом окне. Открой файл «Обертон.html» в Chrome или Edge.';
      this.device='';this.studio.idleLater();this.micPanel();
    }
  }
  listDevices(){
    const input=$('#device');if(!input)return;
    input.replaceChildren(new Option('Микрофон по умолчанию',''));
    this.devices.forEach((d,i)=>input.add(new Option(d.label||'Микрофон '+(i+1),d.deviceId)));
    input.value=this.device;
  }
  micPanel(){
    modal('Микрофон','<div id="mic-panel">'+
      (guide.open?'<p>На своей очереди или в режиме «Сам» играй по меткам. Подсказки «Чуть раньше» и «Чуть позже» помогают держать пульс. Микрофон слышит время удара, а руку выбираешь ты. Для точности лучше надеть наушники.</p>':
      '<p>По удару звук становится ярче и громче. Для управления темпом выбери «За мной» в аккомпанементе.</p>')+
      '<button id="mic-action" class="action full"></button>'+
      '<select aria-label="Выбрать микрофон" id="device"></select>'+
      '<div class="meter-in"><b></b></div><div id="mic-status"></div>'+
      '<div class="field"><label for="sensitivity">Чувствительность</label><output id="sensing"></output></div>'+
      '<input type="range" id="sensitivity" min="0" max="100">'+
      '<div id="jam-response"><div class="field"><label for="depth">Сила отклика</label><output id="power"></output></div>'+
      '<input type="range" id="depth" min="0" max="100">'+
      '<label class="bar-accent"><input id="reply" type="checkbox">Ответ варгана в паузах</label>'+
      '<p>Включи слой «Варган» (8). Сыграй хотя бы три удара и сделай паузу для ответа.</p></div>'+
      '<button id="calibrate" class="action full">Заново измерить шум комнаты</button>'+
      '<p>Дай программе пару секунд послушать комнату без джембе. Если она реагирует на колонки, убавь чувствительность или надень наушники.</p>'+
      '<p>Обработка на этом устройстве, без записи. «Стоп» отключает микрофон.</p>'+
      '<div class="actions"><button class="quiet" id="go-rhythm">Настроить ритм</button><button class="action primary done">Готово</button></div></div>');
    $('#mic-action').onclick=()=>this.toggleMic();
    $('#jam-response').hidden=guide.open;
    $('#reply').checked=this.prefs.answer;
    $('#reply').onchange=e=>{this.prefs.answer=e.target.checked;this.answer.reset();persist()};
    $('#device').onchange=e=>{
      this.device=e.target.value;
      if(this.stream)this.listen();
    };
    this.listDevices();
    for(const [key,out] of [['sensitivity','sensing'],['depth','power']]){
      const input=$('#'+key);
      range(input,this.prefs[key],$('#'+out));
      input.oninput=()=>{
        const value=this.prefs[key]=+input.value;
        range(input,value,$('#'+out));
        if(key==='sensitivity')this.listener?.setSensitivity(value);
        else if(!value)this.studio.clearResponse();
      };
      input.onchange=persist;
    }
    $('#go-rhythm').onclick=()=>this.rhythmPanel();
    $('#calibrate').onclick=()=>{this.quiet();this.listener?.calibrate()};
    $('.done').onclick=()=>dialog.close();
    this.display();
  }
}
