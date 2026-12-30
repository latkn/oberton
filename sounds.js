'use strict';

$('#teacher-sounds').onclick=()=>{
  guide.endDemo();
  const examples=[
    ['B','Бас','Низкий гул плавно затихает.'],
    ['T','Открытый тон','После удара слышен чистый звон.'],
    ['S','Хлопок','Яркий щелчок быстро затихает.']
  ];
  modal('Как звучит джембе',`
    <div id="sound-examples">
      <div class="segmented" role="group" aria-label="Звук образца в уроках">
        <button data-voice="generated">Джембе · ИИ</button>
        <button data-voice="synth">Синтез</button>
      </div>
      <p id="voice-help"></p>
      ${examples.map(([kind,name,tip],i)=>`
        <button class="sound-example" data-note="${kind}" aria-keyshortcuts="${i+1}" style="--hit:${strokeColors[kind]}">
          <i class="mark ${strokeMarks[kind]}"></i>
          <span><b>${beatWords[kind]}</b> · ${name}<small>${tip}</small></span>
          <kbd aria-hidden="true">${i+1}</kbd>
          <i>${icon('play')}</i>
        </button>`).join('')}
      <div class="sound-actions">
        <button class="pill" id="sound-sequence"></button>
        <button class="pill" id="sound-echo" title="После каждого удара будет пауза для твоего ответа"></button>
      </div>
      <div id="sound-turn" role="status" hidden></div>
      <p id="sound-advice"></p>
    </div>`);

  const voices=$$('#sound-examples [data-voice]'),buttons=$$('#sound-examples [data-note]');
  const sequence=$('#sound-sequence'),echo=$('#sound-echo'),turn=$('#sound-turn'),advice=$('#sound-advice');
  let track=null,animation;

  function labels(){
    voices.forEach(btn=>btn.setAttribute('aria-pressed',String((btn.dataset.voice==='generated')===guide.generated)));
    $('#voice-help').textContent=guide.generated
      ?'В уроках звучат три удара, сгенерированные ИИ.'
      :'В уроках звучит синтезатор. Тембр каждого удара немного меняется.';
    const answering=!!track?.answer;
    turn.hidden=!answering;
    if(!answering)turn.textContent='';
    advice.textContent=studio.active
      ?'При прослушивании отдельных ударов урок остановится.'
      :answering?'Слушай, как долго звучит каждый удар. Повтори его в паузе. Микрофон не нужен.':
        'В «Сыграть в ответ» после каждого удара будет пауза. Сравни звон и длину звука. Высота у твоего барабана может отличаться.';
    const cancel='<i>'+icon('stop')+'</i>Остановить';
    sequence.innerHTML=!answering&&track?.hits.length>1?cancel:'<i>'+icon('play')+'</i>Послушать подряд';
    echo.innerHTML=answering?cancel:'<i>'+icon('drum')+'</i>Сыграть в ответ';
  }
  function stop(){
    if(!track)return;
    cancelAnimationFrame(animation);
    const {ctx,out,hits}=track;
    if(ctx.state!=='closed'){
      const end=ctx.currentTime+.02;
      out.gain.setTargetAtTime(0,ctx.currentTime,.004);
      hits.forEach(hit=>hit.source.stop(end));
    }
    setTimeout(()=>out.disconnect(),40);
    track=null;
    buttons.forEach(btn=>btn.classList.remove('sounding'));
    if(sequence.isConnected)labels();
  }
  function listen(notes,answer=false){
    stop();
    if(studio.active)togglePlay();
    const ctx=studio.open(),out=guide.outputNode(.67);
    const start=ctx.currentTime+.04;
    const spacing=answer?3.5:1.25;
    const hits=notes.map((btn,i)=>{
      const time=start+i*spacing;
      const source=playDjembe(ctx,out,time,btn.dataset.note);
      const duration=source.buffer.duration/source.playbackRate.value;
      return {btn,time,source,end:time+(answer?spacing:duration)};
    });
    track={ctx,out,hits,answer};
    studio.idleLater();
    labels();
    const highlight=()=>{
      if(!dialog.open||!sequence.isConnected||studio.ctx!==ctx){stop();return}
      const now=band.clock.heardTime();
      if(now>=hits.at(-1).end){stop();return}
      for(const {btn,time,end} of hits){
        const active=now>=time&&now<end;
        btn.classList.toggle('sounding',active);
        if(answer&&active){
          const mine=now>=time+1.3;
          const label=(mine?'Твой ход':'Слушай')+' · '+beatWords[btn.dataset.note];
          if(turn.textContent!==label){
            turn.classList.toggle('mine',mine);
            turn.textContent=label;
          }
        }
      }
      animation=requestAnimationFrame(highlight);
    };
    highlight();
  }
  voices.forEach(btn=>btn.onclick=()=>{
    stop();
    guide.generated=btn.dataset.voice==='generated';
    guide.save();
    labels();
  });
  buttons.forEach(btn=>btn.onclick=()=>listen([btn]));
  sequence.onclick=()=>!track?.answer&&track?.hits.length>1?stop():listen(buttons);
  echo.onclick=()=>track?.answer?stop():listen(buttons,true);
  const shortcut=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||!['1','2','3'].includes(e.key))return;
    e.preventDefault();
    if(!e.repeat)listen([buttons[Number(e.key)-1]]);
  };
  dialog.addEventListener('keydown',shortcut);
  dialog.addEventListener('close',()=>{
    dialog.removeEventListener('keydown',shortcut);
    stop();
  },{once:true});
  labels();
};
