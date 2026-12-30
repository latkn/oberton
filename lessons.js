'use strict';

// Eight eighths. Uppercase = first hand, lowercase = other hand.
// The sticking belongs to the phrase, so removing a stroke never moves
// subsequent strokes to a different hand. Short patterns repeat unchanged.
const lessonLevels = ['Первые удары','Независимость рук','Чередование','Традиционные ритмы','Импровизация'];
// slow and target are suggested practice tempos in quarter notes per minute.
const djembeLessons = [
  {
    id: 'walk', name: 'Ровный шаг', level: 1, slow: 54, target: 84,
    tip: 'На «раз» и «три» играй бас, на «два» и «четыре» — открытый тон.',
    bars: ['B-t-B-t-']
  },
  {
    id: 'pairs', name: 'Два по два', level: 1, slow: 56, target: 88,
    tip: 'Одна рука играет два баса, вторая отвечает двумя «так».',
    bars: ['B-B-t-t-']
  },
  {
    id: 'chase', name: 'Вдогонку', level: 1, slow: 52, target: 88,
    tip: 'Бас на «раз» и «три». За одним из басов сразу сыграй «так» на «и».',
    bars: ['Bt--B-t-', 'B-t-Bt--']
  },
  {
    id: 'groups', name: 'Три, три, два', level: 1, slow: 56, target: 96,
    tip: 'Считай восьмые группами по три, три и два. Играй в начале каждой группы.',
    bars: ['B--t--t-', 'B--t--B-']
  },
  {
    id: 'double', name: 'Двойной так', level: 2, slow: 56, target: 94,
    tip: 'Держи четыре доли одной рукой. Другой добавь «так» на «и» после «двух».',
    bars: ['B-TtB-T-', 'B-T-B-Tt', 'B-TtB-T-', 'B-TtB-Tt']
  },
  {
    id: 'pickup', name: 'Перед «раз»', level: 2, slow: 58, target: 98,
    tip: 'Соедини последний «так» с первым «бум» нового круга.',
    bars: ['B-T-B--t', 'B---B-Tt', 'B-T-B--t', 'B-TtB--t']
  },
  {
    id: 'spring', name: 'Пружина', level: 2, slow: 60, target: 104,
    tip: 'Бас на «раз» и «три». Сыграй «так» на «и» после «двух» и после «четырёх».',
    bars: ['B--tB--t', 'B--tB-Tt']
  },
  {
    id: 'swing', name: 'Между долями', level: 2, slow: 54, target: 96,
    tip: 'Пропусти «три» и сыграй «так» на следующее «и».',
    bars: ['B-T--tBt', 'B-T--tB-', 'B-T--tBt', 'B-T--tT-']
  },
  {
    id: 'upbeat', name: 'На каждое «и»', level: 2, slow: 60, target: 100,
    tip: 'Одна рука отмечает каждое «и». Второй добавляй удары на цифры.',
    bars: ['Bt-t-t-t', 'Bt-tBt-t', 'Bt-t-t-t', 'BtBt-t-t']
  },
  {
    id: 'pulse', name: 'Доля и ответ', level: 2, slow: 56, target: 104,
    tip: 'Сохрани «бум, так, бум, так» на цифрах. Ответь на три последних «и».',
    bars: ['B-TtBtTt']
  },
  {
    id: 'city', name: 'Пульс города', level: 2, slow: 52, target: 94,
    tip: 'Ведущей рукой сыграй «так» на «два» и «четыре». Пропусти «три» и вступи второй рукой на «и».',
    bars: ['B-Tt-tT-', 'BtT--tT-', 'B-Tt-tT-', 'BtTt-tTt']
  },
  {
    id: 'balance', name: 'Ровный бас', level: 3, slow: 56, target: 92,
    tip: 'Теперь обе руки играют бас по очереди. Постарайся получить одинаковый звук.',
    bars: ['B-b-B-b-']
  },
  {
    id: 'slap', name: 'Тон и слап', level: 3, slow: 50, target: 82,
    tip: 'Два звонких тона, два коротких слапа. Прислушайся к тому, как меняется звук у края.',
    bars: ['T-t-S-s-']
  },
  {
    id: 'beacon', name: 'Маяк', level: 3, slow: 52, target: 90,
    tip: 'Бас на «раз», слап на «три». Во втором такте перенеси последний «так» с «четыре» на «и».',
    bars: ['B-t-S-t-', 'B-t-S--t']
  },
  {
    id: 'echo', name: 'Эхо', level: 3, slow: 54, target: 96,
    tip: 'Во второй половине такта играй чуть тише, сохраняя темп.',
    bars: ['Bt-TbT-t', 'B-TtB-Tt', 'Bt-TbT-t', 'B--tB--t']
  },
  {
    id: 'mirror', name: 'Зеркало', level: 3, slow: 54, target: 98,
    tip: 'В первом такте вторая половина повторяет первую в обратном порядке.',
    bars: ['Bt-tT-Tb', 'B-TtTt-b', 'Bt-tT-Tb', 'B-T--t-b']
  },
  {
    id: 'stream', name: 'Поток восьмых', level: 3, slow: 54, target: 108,
    tip: 'Чередуй руки на каждой восьмой и выделяй каждый «бум».',
    bars: ['BtTbTtBt', 'BtTbTtTt', 'BtTbTtBt', 'BtBtBtTb']
  },
  {
    id: 'tone-pair', name: 'Два звука одной рукой', level: 3, slow: 50, target: 84,
    tip: 'Сыграй «так» и слап одной рукой. Повтори второй. Пусть громкость останется одинаковой.',
    bars: ['T-S-t-s-']
  },
  {
    id: 'shift', name: 'Сдвиг', level: 3, slow: 56, target: 106,
    tip: 'Оставь ведущую руку и посчитай «три, три, два». Верни вторую и сохрани этот пульс.',
    bars: ['B-tS-tB-', 'B-tS-tTt', 'B-tS-tB-', 'B-tS-sT-']
  },
  {
    id: 'fire-dance', name: 'Танец у огня', level: 3, slow: 58, target: 116,
    tip: 'Два слапа на «два-и». Отдохни на «три» и подхвати ритм тремя ударами подряд.',
    bars: ['B-Ss-tBt', 'B-Ss-tTt']
  },
  {
    // Powers, Kuku for You!, part 3. Practice at half speed, one
    // eight-pulse unit per bar. His left start is mirrored for right leads.
    id: 'kuku', name: 'Куку', level: 4, slow: 56, target: 112,
    tip: 'После двух «так» пропусти «три» и «и». Слап на «четыре».',
    source: 'Учебный вариант партии № 3 по записи Марка Пауэрса. Восемь шестнадцатых растянуты на такт. В оригинале начинает левая.',
    bars: ['B-tT--s-']
  },
  {
    // Shangō Percussion, Djolé Rhythm, Djembe layer 1.
    id: 'djole', name: 'Джоле', level: 4, slow: 50, target: 100,
    tip: 'Два слапа на «два-и», два открытых тона на «четыре-и». Бас остаётся на одной руке.',
    source: 'Первая партия джембе по записи Shangō Percussion. Бас на «раз» и «три». В записи начинает правая.',
    bars: ['B-SsB-Tt']
  },
  {
    id: 'open', name: 'Свой финал', level: 5, slow: 56, target: 96, freeSlots: 2,
    tip: 'Придумай свой ответ на «четыре-и». Можно оставить паузу.',
    bars: ['B-TtB-T-', 'B-TtB-Tt', 'B-TtB-T-', 'B-TtB---']
  },
  {
    id: 'reply', name: 'Короткий ответ', level: 5, slow: 54, target: 100, freeSlots: 2,
    tip: 'После баса на «и» перед «четыре» придумай ответ из одного или двух ударов.',
    bars: ['B-tS-bTt', 'B-tS-bS-', 'B-tS-bTt', 'B-tS-bSs']
  },
  {
    id: 'space', name: 'Своя фраза', level: 5, slow: 54, target: 98, freeSlots: 4,
    tip: 'Сохрани начало и придумай вторую половину такта. Вернись к басу на «раз».',
    bars: ['B-TtB-Ss', 'B-SsB-Tt']
  },
  {
    id: 'own-circle', name: 'Твой круг', level: 5, slow: 56, target: 108, freeSlots: 6,
    tip: 'Начни с «бум-так» на «раз-и». В последнем такте у тебя три доли, чтобы сыграть свой ответ.',
    bars: ['BtT-S-t-', 'BtT-SsBt', 'BtT-S-t-', 'BtTtSsB-']
  }
];

// The three strokes excite different modes of the same shell and skin.
const djembeStroke = (() => {
  const rate = 32000;
  const ms = rate / 1000;
  const bank = { B: [], T: [], S: [] };
  const sine = Float32Array.from({ length: 16384 }, (_, i) => Math.sin(i * Math.PI / 8192));
  const pole = duration => Math.exp(-1 / (ms * duration));

  function render(ctx, kind, variant) {
    const bass = kind === 'B';
    const slap = kind === 'S';
    const buffer = ctx.createBuffer(1, (slap ? 236 : bass ? 428 : 357) * ms, rate);
    const data = buffer.getChannelData(0);
    const touch = 0.91 + 0.09 * variant;

    // Skin tension relaxes over the first few milliseconds of a strike.
    function ring(hz, amplitude, decay, attack, bend, offset = 0) {
      const step = hz * 16384 / rate;
      const fall = pole(decay), rise = pole(attack), relax = pole(8);
      const n = Math.min(data.length, Math.ceil(6 * decay * ms));
      let phase = offset, extra = step * bend * touch, onset = 1;
      for (let i = 0; i < n; i++) {
        data[i] += amplitude * (1 - onset) * sine[phase & 16383];
        phase += step + extra;
        extra *= relax;
        onset *= rise;
        amplitude *= fall;
      }
    }

    if (slap) {
      // The palm damps the open tone. The fingertips excite shorter, higher
      // membrane resonances in several closely spaced, rounded contacts.
      ring(331, .14, 15, 1.7, .08);
      ring(528, .31, 24, 1.35, .074, 7200);
      ring(694, .49, 27, .95, .088, 930);
      ring(761, .8, 31, 1.1, .061, 11300);
      ring(825, .38, 21, .87, .048, 5820);
      ring(925, .54, 25, .72, .07, 4280);
      ring(1257, .43, 18, .8, .051, 6200);
      ring(1643, .31, 14, .93, .052, 10300);
      ring(1843, .4, 17, .68, .033);
      ring(2338, .24, 11, .81, .026, 3210);
      ring(3047, .12, 6, .77, .029, 9100);
      const fall = pole(12.7), rise = pole(1.13);
      let high = 0, mid = 0, low = 0, force = touch, onset = 1;
      for (let i = 0; i < ms * 70; i++) {
        high += .44 * (Math.random() * 2 - 1 - high);
        mid += .46 * (high - mid);
        low += .16 * (mid - low);
        const contact = (4.18 * (mid - low) + .98 * (high - mid)) * force * (1 - onset);
        data[i] += contact;
        data[i + 39 + 3 * variant] += .59 * contact;
        data[i + 101 - 4 * variant] += .37 * contact;
        force *= fall;
        onset *= rise;
      }
    } else {
      ring(78, bass ? 1.24 : .105, 72, 2.5, .15);
      ring(156, bass ? .44 : .092, 43, 1.2, .19, 1700);
      ring(229, bass ? .25 : .13, 30, 1.8, .13, 8100);
      ring(331, bass ? .34 : 1, bass ? 25 : 61, 1.1, .073);
      ring(344, bass ? .095 : .26, 34, 1.7, .042, 4900);
      ring(528, bass ? .12 : .52, 33, .85, .061, 7200);
      ring(694, bass ? .14 : .39, 27, .7, .063, 930);
      ring(761, bass ? .091 : .27, 24, .45, .039, 11300);
      ring(925, bass ? .063 : .24, 19, .45, .072, 4280);
      ring(1257, bass ? .047 : .19, 13, .52, .044, 6200);
      ring(1843, bass ? .026 : .145, 9, .36, .033);

      // Low, broad palm sound followed by the shorter contact of the fingers.
      let low = 0, mid = 0, high = 0;
      const fall = pole(bass ? 10 : 8), rise = pole(bass ? .75 : .36);
      let force = touch, onset = 1;
      for (let i = 0; i < ms * 65; i++) {
        const n = Math.random() * 2 - 1;
        high += .63 * (n - high);
        mid += .21 * (high - mid);
        low += .061 * (mid - low);
        const contact = 2.6 * (mid - low) + (bass ? .48 : 1.16) * (high - mid);
        data[i] += contact * force * (1 - onset);
        data[i + 57 + 6 * variant] += contact * force * (bass ? .25 : .48) * (1 - onset);
        force *= fall;
        onset *= rise;
      }
    }

    const windowSize = ms * 80;
    let energy = 0;
    for (let i = 0; i < windowSize; i++) energy += data[i] * data[i];
    const scale = (slap ? .109 : bass ? .139 : .123) / Math.sqrt(energy / windowSize);
    for (let i = 0; i < data.length; i++) {
      const x = data[i] * scale;
      const tail = Math.min(1, (data.length - 1 - i) / (ms * 18));
      data[i] = tail * (Math.abs(x) < .41 ? x : Math.sign(x) * (.41 + .11 * Math.tanh((Math.abs(x) - .41) / .11)));
    }
    return buffer;
  }

  return (ctx, kind, variant) => bank[kind][variant] ??= render(ctx, kind, variant);
})();

function playDjembe(ctx, out, time, kind, velocity = 1) {
  if ((kind !== 'B' && kind !== 'T' && kind !== 'S') || !(velocity > 0)) return;
  const strength = Math.min(velocity, 1);
  const source = ctx.createBufferSource();
  const level = ctx.createGain();
  if (guide?.generated !== false) {
    // Keep pitch and timbre stable while the player compares their own strokes.
    source.buffer = exampleHit(ctx, kind);
    level.gain.value = strength;
  } else {
    const variant = Math.min(2, Math.floor(strength + Math.random() * 2));
    source.buffer = djembeStroke(ctx, kind, variant);
    source.playbackRate.value = .977 + .016 * strength + Math.random() * .014;
    level.gain.value = strength * (.984 + Math.random() * .032);
  }
  source.connect(level).connect(out);
  source.onended = () => {
    source.disconnect();
    level.disconnect();
  };
  source.start(time);
  return source;
}
