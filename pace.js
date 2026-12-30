'use strict';

// Each stage owns a whole musical phrase. The audio scheduler can be ahead
// of the listener, so only change the highlighted stage when it is heard.
class LessonPace{
  constructor(owner,enabled){
    this.owner=owner;
    this.enabled=enabled;
    this.reset();
  }
  reset(){
    const {id,slow,target}=this.owner.lesson;
    this.id=id;
    this.start=0;
    this.held=false;
    const steps=Math.ceil((target-slow)/10);
    this.tempos=[target,...Array.from({length:steps+1},(_,i)=>Math.round(slow+(target-slow)*i/steps))];
  }
  get first(){return this.enabled?this.start:-1}
  get startBpm(){return this.tempos[this.first]??this.owner.rhythm.bpm}
  get last(){return this.tempos.length-1}
  rounds(bar){return bar.mode==='listen'||bar.mode==='call'||bar.bars===4?1:2}
  // Only move on at a phrase boundary, including the player's answer.
  // Tempo is rehearsed together first. The later tasks keep the speed
  // reached there, or the one the player chose before entering them.
  next(bar){
    if(!this.enabled||this.held||bar.mode==='free'||bar.round<this.rounds(bar))return null;
    if(bar.stage===0)return {stage:1,mode:'together',countIn:true};
    if(bar.mode==='together'&&bar.stage<this.last)return {stage:bar.stage+1,mode:'together'};
    return {stage:bar.stage,mode:lessonModes[lessonModes.indexOf(bar.mode)+1]};
  }
  label(stage){
    return stage===0?'Пример':stage===1?'Медленно':stage===this.last?'Цель':'Быстрее';
  }
  init(){
    $('#pace-switch').onclick=()=>{
      if(this.enabled){
        this.owner.rhythm.bpm=this.owner.bpm;
        this.disable();
        band.clock.manual();
      }else{
        this.enabled=true;
        this.reset();
        this.owner.mode='together';
        if(studio.active)return this.choose(0);
      }
      this.owner.update();
    };
    $('#pace-hold').onclick=()=>this.hold();
  }
  disable(){
    if(!this.enabled)return;
    this.owner.mode=this.owner.current?.bar.mode??this.owner.mode;
    this.enabled=false;
    this.reset();
  }
  hold(){
    if(!this.enabled)return;
    this.held=!this.held;
    this.owner.update();
  }
  choose(stage){
    // Tempo buttons always give an audible demonstration, even after solo.
    this.replay(stage,'together');
  }
  chooseMode(mode){
    const stage=this.owner.current?.bar.stage??this.first;
    this.replay(!this.enabled?-1:mode==='listen'?0:Math.max(1,stage),mode);
  }
  replay(stage,mode){
    this.held=false;
    this.start=stage;
    this.owner.mode=mode;
    this.owner.save();
    // Start from the first beat even on a second click on the same step.
    // Restarting the lesson clock leaves the mic and audio context alive.
    togglePlay(true);
  }
  paint(bar){
    const list=$('#pace-stages'),hold=$('#pace-hold');
    const mode=this.enabled&&bar?.stage>=0?bar.mode:this.owner.mode;
    const buttons=$$('#lesson-mode button');
    buttons.forEach((el,i)=>{
      const current=el.dataset.lesson===mode;
      el.setAttribute('aria-pressed',current);
      el.classList.toggle('earlier',this.enabled&&i<lessonModes.indexOf(mode));
      if(current&&this.enabled)el.setAttribute('aria-current','step');
      else el.removeAttribute('aria-current');
    });
    $('#lesson-mode').classList.toggle('guided',this.enabled);
    $('#pace-switch').setAttribute('aria-checked',this.enabled);
    list.hidden=hold.hidden=!this.enabled;
    $('#pace-manual').hidden=this.enabled;
    if(!this.enabled)return;
    if(list.dataset.lesson!==this.id){
      list.dataset.lesson=this.id;
      list.replaceChildren(...this.tempos.map((bpm,i)=>{
        const el=document.createElement('button');
        const label=this.label(i);
        el.className='pace-step'+(i===0?' example':i===1?' slow':i===this.last?' target':'');
        el.innerHTML=(i<=1||i===this.last?'<span>'+label+'</span>':'')+'<b>'+bpm+'</b>';
        el.title=(i===0?'Проиграть пример сначала':'Начать вместе')+' · '+bpm+' уд/мин';
        el.setAttribute('aria-label',el.title);
        el.onclick=()=>this.choose(i);
        return el;
      }));
    }
    const active=bar?.lesson.id===this.id&&bar.stage>=0?bar.stage:this.first;
    Array.from(list.children).forEach((el,i)=>{
      el.setAttribute('aria-pressed',active===i);
    });
    hold.setAttribute('aria-pressed',this.held);
    hold.querySelector('span').textContent=this.held?'Продолжить':'Закрепить шаг';
    const title=this.held?'Продолжить по шагам':'Повторять этот этап';
    hold.setAttribute('aria-label',title);
    hold.title=title+' · P';
  }
}
