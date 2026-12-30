'use strict';
(() => {
  // A number only selects a layer. Keep activation separate from preparation.
  const groups=[
    ['Джем · выбранный слой',[
      ['1–9','Выбрать инструмент'],
      ['↑ ↓','Предыдущий или следующий'],
      ['Enter','Включить или выключить'],
      ['− +','Громкость слоя, шаг 5%'],
      ['Shift 1–9','Сразу переключить слой'],
      ['← →','Изменить тембр'],
      ['P','Сменить характер игры'],
      ['D','Сменить направление или остановить'],
      ['[ ]','Укоротить или удлинить оборот']
    ]],
    ['Выступление',[
      ['Пробел','Играть или остановить'],
      ['G','Учиться или перейти в джем'],
      ['R','Включить или убрать ритм'],
      ['L','Калимба, хэндпан, без мелодии'],
      ['T','Настучать темп в режиме «Держать темп»'],
      ['Z X C','Чаша, гонг, колокольчики'],
      ['V','Запустить или замедлить вихрь'],
      ['B','Включить или выключить хаос'],
      ['Shift ↑ ↓','Общая громкость'],
      ['M','Выключить или вернуть общий звук'],
      ['Esc','Закрыть окно или остановить всё']
    ]],
    ['В самоучителе',[
      ['1 2','Слушать, вместе'],
      ['3 4 5','Перекличка, сам, импровизация'],
      ['A S D','Левая, обе руки, правая'],
      ['F','Развернуть или свернуть барабан'],
      ['V','Вид от первого лица или сверху'],
      ['H','Зеркально поменять руки'],
      ['O','Зациклить или сыграть один раз'],
      ['P','Закрепить шаг или продолжить урок'],
      ['− +','Темп на 2 уд/мин медленнее или быстрее'],
      ['← →','Предыдущий или следующий рисунок']
    ]]
  ];
  function sheet(){
    const visible=guide.open?[groups[2],['Общие клавиши',groups[1][1].filter(([key])=>!['Z X C','V','B'].includes(key))]]:groups.slice(0,2);
    const html=visible.map(([name,items])=>'<section><h3>'+name+'</h3>'+
      items.map(([keys,title])=>'<div class="key-row"><span>'+
        keys.split(' ').map(key=>'<kbd>'+key+'</kbd>').join('')+
        '</span><span>'+title+'</span></div>').join('')+'</section>').join('');
    modal('Клавиши','<div id="keys-sheet">'+html+'</div>'+
      '<p class="keys-note">Можно использовать цифровой блок и русскую раскладку. Для плюса подходит и клавиша «=». Нажми <kbd>K</kbd> ещё раз, чтобы закрыть подсказку.</p>');
  }
  $('#shortcuts').onclick=sheet;
  $('#play').setAttribute('aria-keyshortcuts','Space');
  $('#mute').setAttribute('aria-keyshortcuts','m');
  $('#whirl').setAttribute('aria-keyshortcuts','v');
  pads.forEach((pad,i)=>pad.setAttribute('aria-keyshortcuts','zxc'[i]));
  const alias={NumpadAdd:'Equal',NumpadSubtract:'Minus',NumpadEnter:'Enter'};
  const adjustments=new Set(['Minus','Equal','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','BracketLeft','BracketRight']);
  const padKeys=['KeyZ','KeyX','KeyC'];
  const actions=new Set([...adjustments,...padKeys,'Enter','Space','Escape','KeyR','KeyL','KeyM','KeyV','KeyB','KeyP','KeyG','KeyT','KeyK','KeyD']);
  let navigating=false,lastAdjust=-Infinity,tapHintTimer;
  function tap(){
    if(band.get().follow){notify('Для ручного темпа выбери «Держать темп»');return}
    const text=band.tapTempo();
    if(!text)return;
    if(guide.open){notify(text);return}
    const hint=$('#tap-hint');
    hint.textContent=text;
    hint.hidden=false;
    clearTimeout(tapHintTimer);
    tapHintTimer=setTimeout(()=>hint.hidden=true,1400);
    $('#key-status').textContent=text;
  }
  function showKey(code){
    const el=document.querySelector('[data-key="'+code+'"]');
    if(!el)return;
    clearTimeout(el.keyTimer);
    el.classList.add('depressed');
    el.keyTimer=setTimeout(()=>el.classList.remove('depressed'),155);
  }
  function announce(){
    const layer=scene.layers[selected];
    $('#key-status').textContent=(selected+1)+' · '+defs[selected][0]+', '+(layer.on?'включено':'выключено')+
      ', громкость '+layer.level+'%, тембр '+layer.tone+'%';
  }
  function choose(i,immediate=false){
    if(immediate)toggleLayer(i);else select(i);
    navigating=false;
    const track=tracks[i];
    track.main.focus({preventScroll:true});
    const box=track.el.getBoundingClientRect();
    if(box.top<0||box.bottom>$('footer').getBoundingClientRect().top){
      track.el.scrollIntoView({block:'center',behavior:'instant'});
    }
    showKey('Digit'+(i+1));
  }
  function input(id,value){
    const field=$(id);
    field.value=value;
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function adjust(code,shift){
    const layer=scene.layers[selected];
    switch(code){
      case 'Minus':case 'Equal':
        stepLevel(code==='Equal'?5:-5);break;
      case 'ArrowDown':case 'ArrowUp':{
        const down=code==='ArrowDown';
        if(shift){
          master(clamp(volume+(down?-5:5),0,100));
          persist();
          $('#key-status').textContent='Общая громкость '+volume+'%';
          return;
        }
        choose((selected+(down?1:-1)+defs.length)%defs.length);
        break;
      }
      case 'ArrowLeft':case 'ArrowRight':
        input('#tone',layer.tone+(code==='ArrowRight'?5:-5));break;
      case 'BracketLeft':case 'BracketRight':
        if(!layer.dir){notify('Выбери движение клавишей D');return}
        input('#period',layer.seconds+(code==='BracketRight'?1:-1));break;
    }
    announce();
  }
  window.addEventListener('pointerdown',()=>{navigating=false},true);
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Tab'){navigating=true;return}
    const target=e.target;
    if(dialog.open&&e.code==='KeyL'&&$('#rhythm-panel')){
      e.preventDefault();if(!e.repeat)band.cycleMelody();return;
    }
    if(target.closest('#guide')&&e.code==='KeyG'){
      e.preventDefault();if(!e.repeat)guide.toggle();return;
    }
    if(target.isContentEditable||target.matches('textarea,select,input:not([type=range])'))return;
    let code=alias[e.code]||e.code;
    if(e.key==='+'||e.key==='=')code='Equal';
    if(e.key==='-')code='Minus';
    if(dialog.open){
      if(code==='KeyK'&&$('#keys-sheet')){
        e.preventDefault();if(!e.repeat)dialog.close();
      }else if(code==='KeyV'&&$('#whirl-panel')){
        e.preventDefault();if(!e.repeat)triggerWhirl();
      }else if(code==='KeyB'&&$('#chaos-panel')){
        e.preventDefault();if(!e.repeat)toggleChaos();
      }else if(code==='KeyP'&&$('#character-panel')){
        e.preventDefault();if(!e.repeat)cycleStyle();
      }
      return;
    }
    if(guide.open&&(code==='KeyF'&&!e.shiftKey||code==='Escape'&&guide.expanded)){
      e.preventDefault();
      if(!e.repeat)guide.screen(!guide.expanded);
      return;
    }
    // Preserve native button activation after Tab and native range adjustment.
    if(navigating&&target.closest('button')&&(code==='Enter'||code==='Space'))return;
    if(target.matches('input[type=range]')&&code.startsWith('Arrow'))return;
    const num=/^(?:Digit|Numpad)([1-9])$/.exec(code);
    if(guide.open&&(!e.shiftKey||code==='Equal')){
      let action;
      if(num&&+num[1]<=5)action=()=>$$('#lesson-mode button')[+num[1]-1].click();
      const part={KeyA:'L',KeyS:'both',KeyD:'R'}[code];
      if(part)action=()=>guide.setPart(part);
      if(code==='KeyH')action=()=>{guide.hand=guide.hand==='R'?'L':'R';guide.update()};
      if(code==='KeyV')action=()=>$('#view-angle').click();
      if(code==='KeyO')action=()=>$('#repeat').click();
      if(code==='KeyP'&&guide.pace.enabled)action=()=>guide.pace.hold();
      if(code==='Equal'||code==='Minus')action=()=>band.tempo(guide.bpm+(code==='Equal'?2:-2));
      if(code==='ArrowLeft'||code==='ArrowRight')action=()=>{
        const n=djembeLessons.length;
        guide.id=djembeLessons[($('#guide-source').selectedIndex+(code==='ArrowLeft'?n-1:1))%n].id;
        guide.update();
      };
      if(action){
        e.preventDefault();
        if(!e.repeat||((code==='Minus'||code==='Equal')&&performance.now()-lastAdjust>82)){
          action();lastAdjust=performance.now();
        }
        return;
      }
    }
    if(guide.open&&!['Space','Escape','KeyG','KeyK','KeyR','KeyL','KeyT','KeyM'].includes(code)
        &&!(e.shiftKey&&['ArrowUp','ArrowDown'].includes(code)))return;
    if(!num&&!actions.has(code))return;
    e.preventDefault();
    if(e.repeat){
      if(!adjustments.has(code)||performance.now()-lastAdjust<82)return;
    }
    if(num){
      choose(+num[1]-1,e.shiftKey);announce();return;
    }
    showKey(code);
    if(adjustments.has(code)){
      lastAdjust=performance.now();adjust(code,e.shiftKey);return;
    }
    if(code==='Enter'){toggleLayer(selected);announce()}
    else if(code==='Space')togglePlay();
    else if(code==='Escape'){studio.stop();transport();orbit.layout()}
    else if(code==='KeyD'){
      const d=scene.layers[selected].dir;
      place('dir',d===0?1:d===1?-1:0);
      $('#key-status').textContent=$('#motion [aria-pressed=true]').title;
    }
    else if(code==='KeyK')sheet();
    else if(code==='KeyG')guide.toggle();
    else if(code==='KeyV')triggerWhirl();
    else if(code==='KeyB')toggleChaos();
    else if(code==='KeyP')cycleStyle();
    else if(code==='KeyM')$('#mute').click();
    else if(code==='KeyR')$('#beat').click();
    else if(code==='KeyL')band.cycleMelody();
    else if(code==='KeyT')tap();
    else if(padKeys.includes(code))hit(padKeys.indexOf(code));
  });
})();
