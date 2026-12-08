(() => {
  const $ = (id) => document.getElementById(id);
  const samples = (window.AIMPOSTER_SAMPLES || []).map((x, i) => ({...x, id:i}));
  const shuffle = (arr) => { const a=[...arr]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
  const tokenRe = /[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu;
  const functionWords = new Set('и а но или что это как так если то же ли бы для при по из на в с к от до над под о об не ни у за без между когда где'.split(' '));
  const templatePhrases = ['в современном мире','играет важную роль','играет ключевую роль','представляет собой','следует отметить','важно подчеркнуть','широкий спектр','открывает новые возможности','неотъемлемой частью','таким образом','подводя итог','в заключение','стоит отметить','данный подход','на сегодняшний день','является важным фактором'];
  const intensifiers = ['уникальный','важнейший','фундаментальный','потрясающий','удивительный','безграничный','инновационный','динамичный','невероятный','значительный'];
  const count = (re,s) => [...s.matchAll(re)].length;
  const wordsOf = s => (s.toLocaleLowerCase('ru').match(tokenRe)||[]);
  const sentencesOf = s => s.split(/(?<=[.!?…])\s+/u).map(x=>x.trim()).filter(x=>count(tokenRe,x)>=2);
  const mean = a => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0;
  const cv = a => {if(a.length<2||mean(a)<=0)return 0;const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)))/m;};
  const clamp = x => Math.max(0,Math.min(1,x));
  function analyze(text){
    const normalized=text.trim(); if(!normalized)return null;
    const words=wordsOf(normalized), sentences=sentencesOf(normalized), paragraphs=normalized.split(/\n\s*\n/u).map(x=>x.trim()).filter(Boolean);
    const enough=words.length>=80&&sentences.length>=4;
    const reliability=words.length>=250&&sentences.length>=8?'Достаточно материала для разбора':words.length>=80&&sentences.length>=4?'Материала для первичного разбора достаточно':'Мало материала — оценка предварительная';
    const lower=normalized.toLocaleLowerCase('ru'), wc=words.length;
    const lengths=sentences.map(x=>count(tokenRe,x)); const meanLength=mean(lengths); const variation=cv(lengths);
    const uniformity=lengths.length>=4?clamp(1-variation/.75):.5;
    let phraseHits=0; for(const p of templatePhrases) phraseHits+=count(new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gu'),lower);
    const templateDensity=clamp(phraseHits*100/wc/1.8);
    const freq=new Map(); words.forEach(w=>freq.set(w,(freq.get(w)||0)+1));
    const repeatedWords=[...freq.values()].reduce((a,n)=>a+Math.max(n-2,0),0);
    const bigrams=words.slice(0,-1).map((w,i)=>w+' '+words[i+1]); const repeatedBigrams=bigrams.length-new Set(bigrams).size;
    const repetition=clamp((repeatedWords+repeatedBigrams*1.5)/(wc*.12));
    let intensifierCount=0; for(const p of intensifiers) intensifierCount+=count(new RegExp('(?<![\\p{L}])'+p+'[\\p{L}]*','giu'),lower);
    const intensifierDensity=clamp(intensifierCount*100/wc/2.5);
    const functionRate=words.filter(w=>functionWords.has(w)).length/wc;
    const functionProfile=functionRate<.12||functionRate>.42?.65:.35;
    const punctuationCount=count(/[,;:!?—–…]/gu,normalized), punctuationPerSentence=punctuationCount/Math.max(1,sentences.length);
    const punctuationProfile=sentences.length<4?.5:punctuationPerSentence<.15?.55:punctuationPerSentence>2.5?.45:.3;
    const numericDetails=count(/\b\d+(?:[.,:/-]\d+)*\b/gu,normalized);
    const quotedDetails=count(/[«"“][^»"”]{3,}[»"”]/gu,normalized);
    const namedEntitiesHint=count(/\b[А-ЯЁ][а-яё]{2,}\b/gu,normalized);
    const detailRate=(numericDetails+quotedDetails+namedEntitiesHint*.25)*100/wc;
    const concreteDetail=clamp(1-detailRate/5);
    const paragraphLengths=paragraphs.map(x=>count(tokenRe,x)); const paragraphVariation=paragraphLengths.length>=2?cv(paragraphLengths):0;
    const unique=new Set(words).size, uniqueRatio=unique/wc;
    const features=[
      ['Шаблонные обороты',templateDensity,`Найдено ${phraseHits} знакомых вводных оборотов. Например, фразы вроде «следует отметить» часто встречаются в шаблонных текстах. Но люди тоже так пишут.`],
      ['Повторяемость слов и сочетаний',repetition,`Повторно использовано слов сверх обычного первого и второго упоминания: ${repeatedWords}; повторов соседних сочетаний: ${repeatedBigrams}. Частые повторы могут делать текст однообразным.`],
      ['Однообразие длины предложений',uniformity,lengths.length>=2?`Предложений: ${lengths.length}; в среднем ${meanLength.toFixed(1)} слов. ${uniformity>=.6?'Предложения похожи по длине.':'Длина предложений заметно меняется.'} Это наблюдение о стиле, а не доказательство авторства.`:'Недостаточно предложений для сравнения.'],
      ['Разнообразие словаря',clamp(1-uniqueRatio),`Уникальных слов: ${unique} из ${words.length}. ${uniqueRatio<.45?'Слова часто повторяются, словарь выглядит менее разнообразным.':'В тексте достаточно разных слов.'} На результат влияет тема и длина текста.`],
      ['Распределение служебных слов',functionProfile,`Слова-связки и предлоги составляют ${(functionRate*100).toFixed(1)}% текста. Их необычно малая или большая доля может влиять на оценку, но этот признак слабый и зависит от жанра.`],
      ['Использование пунктуации',punctuationProfile,`В среднем ${punctuationPerSentence.toFixed(2)} заметных знаков препинания на предложение. Это помогает описать манеру письма, но само по себе ничего не говорит об авторе.`],
      ['Конкретные детали',concreteDetail,`Чисел: ${numericDetails}, фрагментов в кавычках: ${quotedDetails}. Конкретные примеры и детали делают текст предметнее; имена с заглавной буквы учитываются приблизительно.`],
      ['Обобщённые усилители',intensifierDensity,`Найдено ${intensifierCount} слов из списка оценочных усилителей (например, «уникальный» или «невероятный»). Их избыток может создавать обобщённый, рекламный тон.`],
      ['Различия между абзацами',clamp(1-paragraphVariation/1.5),`Абзацев: ${paragraphs.length}; различие их длины: ${paragraphVariation.toFixed(2)}. ${paragraphs.length<2?'Для сравнения нужно хотя бы два абзаца.':paragraphVariation<.35?'Абзацы примерно одинаковы по объёму.':'Абзацы заметно отличаются по объёму.'}`]
    ];
    const weights=[1.5,1.35,1.15,1.0,.25,.2,.9,.65,.45]; const total=weights.reduce((a,b)=>a+b,0);
    const score=features.reduce((a,f,i)=>a+f[1]*weights[i],0)/total;
    const direction=score>=.62?'Больше признаков, характерных для шаблонного письма':score<=.38?'Больше признаков разнообразного, естественного письма':'Сочетаются признаки обоих типов письма';
    const verdict=!enough?'Предварительная оценка: '+direction:direction;
    const caveat=!enough?'Текста пока мало для устойчивого вывода. Ниже показаны предварительные наблюдения — добавь хотя бы 80 слов и 4 предложения для более содержательного разбора.':'Это учебный индекс стилистических признаков, а не вероятность и не доказательство авторства. Один признак не решает результат: оценивай общую картину и конкретные пояснения.';
    return {score,enough,reliability,verdict,caveat,features};
  }
  function updateWordCount(){ $('wordCount').textContent=wordsOf($('textInput').value).length+' слов'; }
  $('textInput').addEventListener('input',updateWordCount);
  $('exampleBtn').addEventListener('click',()=>{$('textInput').value=samples.find(x=>x.isAi).text;$('textInput').dispatchEvent(new Event('input'));});

  // Import readable page text through Jina Reader. This is best-effort: some sites block proxies or require login.
  $('loadUrlBtn').addEventListener('click', async () => {
    const field=$('urlInput'), status=$('urlStatus'), button=$('loadUrlBtn');
    let target;
    try { target=new URL(field.value.trim()); if(!['http:','https:'].includes(target.protocol)) throw new Error('protocol'); }
    catch { status.textContent='Введи правильную ссылку, начинающуюся с http:// или https://.'; field.focus(); return; }
    button.disabled=true; button.textContent='Загружаю…'; status.textContent='Пытаюсь получить текст страницы. Это может занять несколько секунд.';
    try {
      const readerUrl='https://r.jina.ai/'+target.href;
      const response=await fetch(readerUrl,{headers:{'Accept':'text/plain'}});
      if(!response.ok) throw new Error('Не удалось получить страницу (код ответа '+response.status+').');
      let content=(await response.text()).trim();
      content=content.replace(/^Title:.*\n/m,'').replace(/^URL Source:.*\n/m,'').replace(/^Markdown Content:\s*/m,'').trim();
      content=content.replace(/^#+\s.*$/gm,'').replace(/!?\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/^\s*[-*_]{3,}\s*$/gm,'').replace(/\n{3,}/g,'\n\n').trim();
      if(wordsOf(content).length<20) throw new Error('На странице не удалось найти достаточно обычного текста.');
      $('textInput').value=content; updateWordCount();
      status.textContent='Текст загружен. Проверь его в поле выше и нажми «Проанализировать текст».';
      $('textInput').focus();
    } catch(error) {
      status.textContent='Не получилось прочитать страницу автоматически. Сайт может ограничивать загрузку или требовать входа. Скопируй текст статьи вручную и вставь в большое поле. ('+error.message+')';
    } finally { button.disabled=false; button.textContent='Загрузить текст'; }
  });
  $('analyzeBtn').addEventListener('click',()=>{
    const r=analyze($('textInput').value); if(!r){$('textInput').focus();return;}
    $('emptyState').hidden=true;$('analysisResult').hidden=false;
    $('reliability').textContent=r.reliability;$('scoreValue').textContent=Math.round(r.score*100);$('verdict').textContent=r.verdict;$('caveat').textContent=r.caveat;
    $('scoreRing').style.background=`conic-gradient(var(--purple) ${r.score*360}deg,rgba(255,255,255,.09) 0deg)`;
    $('signals').innerHTML=r.features.map(([name,value,detail])=>`<div class="signal"><div class="signal-top"><b>${name}</b><span>${Math.round(value*100)} / 100</span></div><div class="signal-track"><i style="width:${value*100}%"></i></div><p>${detail}</p></div>`).join('');
  });

  // Trainer: every sample once per run, shuffled.
  let trainerOrder=[], trainerIndex=0, trainerAnswered=false;
  function renderTrainer(){const s=trainerOrder[trainerIndex];trainerAnswered=false;$('trainerText').textContent=s.text;$('trainerFeature').textContent=s.feature.toLocaleUpperCase('ru');$('trainerCounter').textContent=`ПРИМЕР ${String(trainerIndex+1).padStart(2,'0')}`;$('trainerProgress').textContent=`${trainerIndex} / ${trainerOrder.length}`;$('trainerProgressBar').style.width=`${trainerIndex/trainerOrder.length*100}%`;$('trainerFeedback').hidden=true;$('nextTrainer').disabled=true;$('nextTrainer').textContent=trainerIndex===trainerOrder.length-1?'Завершить →':'Следующий пример →';$('humanBtn').disabled=false;$('aiBtn').disabled=false;}
  function initTrainer(){trainerOrder=shuffle(samples);trainerIndex=0;renderTrainer();}
  function answerTrainer(isAi){if(trainerAnswered)return;trainerAnswered=true;const s=trainerOrder[trainerIndex],correct=isAi===s.isAi;$('humanBtn').disabled=true;$('aiBtn').disabled=true;$('trainerProgress').textContent=`${trainerIndex+1} / ${trainerOrder.length}`;$('trainerProgressBar').style.width=`${(trainerIndex+1)/trainerOrder.length*100}%`;$('trainerFeedback').hidden=false;$('trainerFeedback').className='feedback '+(correct?'good':'');$('trainerFeedback').innerHTML=`<b>${correct?'Верно!':'Не совсем.'} ${s.isAi?'стиль с признаками машинного письма':'стиль с признаками человеческого письма'}</b>${s.explanation}`;$('nextTrainer').disabled=false;}
  $('humanBtn').addEventListener('click',()=>answerTrainer(false));$('aiBtn').addEventListener('click',()=>answerTrainer(true));$('restartTrainer').addEventListener('click',initTrainer);$('nextTrainer').addEventListener('click',()=>{if(trainerIndex<trainerOrder.length-1){trainerIndex++;renderTrainer();}else{initTrainer();$('trainerFeedback').hidden=false;$('trainerFeedback').className='feedback good';$('trainerFeedback').textContent='Отлично! Ты прошёл все 50 примеров. Набор перемешан для нового круга.';}});initTrainer();

  // Test: 20 random unique examples per attempt.
  let testOrder=[],testIndex=0,testAnswers=[];
  function startTest(){testOrder=shuffle(samples).slice(0,20);testIndex=0;testAnswers=[];$('testStart').hidden=true;$('testResults').hidden=true;$('testQuestion').hidden=false;renderTest();}
  function renderTest(){const s=testOrder[testIndex];$('testNumber').textContent=`ВОПРОС ${testIndex+1} / 20`;$('testProgressText').textContent=`${testIndex} отвечено`;$('testProgressBar').style.width=`${testIndex/20*100}%`;$('testText').textContent=s.text;$('testFeedback').hidden=true;$('nextTest').disabled=true;$('nextTest').textContent=testIndex===19?'Показать результат →':'Дальше →';$('testHuman').disabled=false;$('testAi').disabled=false;}
  function answerTest(isAi){if(testAnswers[testIndex]!==undefined)return;const s=testOrder[testIndex],correct=isAi===s.isAi;testAnswers[testIndex]={guess:isAi,correct};$('testHuman').disabled=true;$('testAi').disabled=true;$('testProgressText').textContent=`${testIndex+1} отвечено`;$('testProgressBar').style.width=`${(testIndex+1)/20*100}%`;$('testFeedback').hidden=false;$('testFeedback').className='feedback '+(correct?'good':'');$('testFeedback').innerHTML=`<b>${correct?'Верно!':'Ответ не совпал.'} ${s.isAi?'стиль с признаками машинного письма':'стиль с признаками человеческого письма'}</b>${s.explanation}`;$('nextTest').disabled=false;}
  function finishTest(){const score=testAnswers.filter(x=>x.correct).length;$('testQuestion').hidden=true;$('testResults').hidden=false;$('testScore').textContent=`${score} / 20`;$('testScoreTitle').textContent=score>=16?'Отличный результат!':score>=11?'Хорошая работа!':'Есть куда расти';$('testScoreText').textContent=`Правильных ответов: ${score}. Ошибок: ${20-score}. Ниже — разбор каждого примера.`;$('testReview').innerHTML=testOrder.map((s,i)=>{const a=testAnswers[i];return `<div class="review-item"><strong>${i+1}. ${a.correct?'✓ Верно':'✕ Ошибка'} — ${s.isAi?'машинный по стилю':'человеческий по стилю'} стиль</strong><br>${s.explanation}</div>`;}).join('');}
  $('startTest').addEventListener('click',startTest);$('testHuman').addEventListener('click',()=>answerTest(false));$('testAi').addEventListener('click',()=>answerTest(true));$('nextTest').addEventListener('click',()=>{if(testIndex<19){testIndex++;renderTest();}else finishTest();});$('retakeTest').addEventListener('click',()=>{$('testResults').hidden=true;$('testStart').hidden=false;});

  $('menuToggle').addEventListener('click',()=>$('nav').classList.toggle('open'));document.querySelectorAll('#nav a').forEach(a=>a.addEventListener('click',()=>$('nav').classList.remove('open')));
  // APK скачивается напрямую по относительному адресу из ссылки в index.html.
})();
