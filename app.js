const $=id=>document.getElementById(id), DB_NAME='moi-ilizarov-db', DB_STORE='app-state', KEY='main';
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const parseISO=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
const fmt=d=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'}).format(d);
const shortDate=d=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'}).format(d);
const kindInfo={hospitalization:{label:'Госпитализация',color:'#9b51d2',symbol:'H'},operation:{label:'Операция',color:'#bd5b58',symbol:'✚'},dressing:{label:'Перевязка',color:'#4c83b9',symbol:'▦'},turn:{label:'Крутка',color:'#287451',symbol:'↻'}};
const defaults=()=>({wake:'08:00',first:'12:00',bed:'00:00',dailyTarget:1,totalGoal:30,dailyPlans:{},completed:{},dayStatuses:{},turnLogs:[],interval:2,horizon:14,month:iso(new Date()).slice(0,7),selected:iso(new Date()),hexapod:{stage:0,session:0,done:{}},events:[{id:'e1',date:'2026-10-16',title:'Госпитализация',detail:'Поступление в стационар',kind:'hospitalization'},{id:'e2',date:'2026-10-17',title:'День операции',detail:'Операция, установка аппарата Илизарова',kind:'operation'},{id:'e3',date:'2026-10-18',title:'Первая перевязка',detail:'Первая перевязка после операции',kind:'dressing'},{id:'e4',date:'2026-10-20',title:'Выписка · вторая перевязка',detail:'Выписка из стационара',kind:'dressing'},{id:'e5',date:'2026-10-23',title:'Первая крутка · третья перевязка',detail:'Начало коррекции; третья перевязка',kind:'turn'}]});
let state=defaults(),db=null;
function openDB(){return new Promise(resolve=>{if(!('indexedDB'in window)){resolve(null);return}const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(DB_STORE))req.result.createObjectStore(DB_STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null)})}
function dbRead(){return new Promise(resolve=>{if(!db){resolve(null);return}const r=db.transaction(DB_STORE,'readonly').objectStore(DB_STORE).get(KEY);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>resolve(null)})}
function save(){try{localStorage.setItem('moi-ilizarov-pwa-v2',JSON.stringify(state))}catch{}if(db){try{db.transaction(DB_STORE,'readwrite').objectStore(DB_STORE).put(state,KEY)}catch{}}}
function escapeHTML(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function expectedDayKey(){return iso(new Date())}
function dayKey(){return state.activeDay||expectedDayKey()}
function refreshDayPrompt(){const expected=expectedDayKey(),active=state.activeDay||expected, prompt=$('newDayPrompt');if(prompt)prompt.classList.toggle('hidden',active===expected);if($('todayHeading'))$('todayHeading').textContent=`Крутки · ${fmt(parseISO(active))}`;}
function beginNewDay(){const expected=expectedDayKey(),current=dayKey();if(current===expected){refreshDayPrompt();return}state.activeDay=expected;state.selected=expected;if(!state.dailyPlans[expected])state.dailyPlans[expected]={wake:state.wake,first:state.first,bed:state.bed,dailyTarget:Number(state.dailyTarget)||1};save();renderAll();}function mins(t){if(!/^\d\d:\d\d$/.test(t||''))return null;const [h,m]=t.split(':').map(Number);return h<24&&m<60?h*60+m:null}function clock(m){m=(m%1440+1440)%1440;return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`}
function turnTimes(date=dayKey()){const p=state.dailyPlans?.[date];const first=p?.first||state.first,bed=p?.bed||state.bed;const a=mins(first),b=mins(bed);if(a===null||b===null)return null;const bedtime=b<=a?b+1440:b;const end=bedtime-60;if(end<=a)return null;return [0,1,2,3].map(i=>clock(Math.round(a+(end-a)*i/3)))}
function planFor(date){return state.dailyPlans?.[date]||{dailyTarget:Number(state.dailyTarget)||1,first:state.first,bed:state.bed,wake:state.wake}}
function totalProgress(){let total=0;for(const [date,slots] of Object.entries(state.completed||{})){const p=planFor(date);total+=(Math.max(.1,Number(p.dailyTarget)||1)*Math.min(4,slots.length))/4}return Math.round(total*10)/10}
function doneArray(date=dayKey()){return state.completed[date]||[]}
function renderTurns(){
 const today=dayKey(),done=doneArray(),target=Math.max(.1,Number(planFor(today).dailyTarget)||Number(state.dailyTarget)||1),progress=Math.min(100,done.length/4*100),amount=Math.round(done.length/4*target*10)/10,total=totalProgress(),goal=Math.max(.1,Number(state.totalGoal)||30),overall=Math.min(100,total/goal*100);
 $('headerDate').textContent=fmt(parseISO(today))+' · твой путь';refreshDayPrompt();
 $('wake').value=state.wake;$('first').value=state.first;$('bed').value=state.bed;$('dailyTarget').value=state.dailyTarget;
 $('totalValue').textContent=Number.isInteger(total)?total.toFixed(0):total.toFixed(1);$('totalGoalLabel').textContent=goal;$('totalPercent').textContent=`${Math.round(overall)}%`; 
 $('progressValue').textContent=Number.isInteger(amount)?amount.toFixed(0):amount.toFixed(1);
 $('progressText').textContent=done.length===4?'Все четыре отметки на сегодня сделаны':done.length?`Осталось ${4-done.length} ${plural(4-done.length,'крутка','крутки','круток')}`:'Сегодня можно начать с первой отметки';
 $('progressFill').style.width=overall+'%';$('doneCount').textContent=`${done.length} из 4`;
 const celebration=$('celebration');celebration.classList.toggle('hidden',done.length!==4);celebration.textContent=done.length===4?`Сегодняшний план завершён. По твоему плану за день: ${amount} мм. Можно спокойно отдыхать.`:'';$('finishScreen').classList.add('hidden');$('finishScreen').dataset.shown='';
 $('finishCopy').textContent=`Сегодняшний план завершён. По твоему плану это ${amount} мм. Завтра начнётся новый день, а сегодняшний останется в истории. Отдыхай, ты сделала свой шаг.`;document.querySelector('.progress-card')?.classList.toggle('complete',done.length===4);
 const times=turnTimes(),grid=$('ringGrid');grid.innerHTML='';
 for(let i=0;i<4;i++){const isDone=done.includes(i),time=times?.[i]||'—',item=document.createElement('div');item.className='turn'+(isDone?' done':'');item.innerHTML=`<button aria-label="Крутка ${i+1}, ${isDone?'выполнена':'отметить выполненной'}"><span class="turn-icon">${isDone?'✓':String(i+1).padStart(2,'0')}</span><span><span class="turn-num">Крутка ${i+1}</span><span class="turn-name" style="display:block">${isDone?'Отмечена':'Отметить выполнение'}</span></span></button><div class="turn-time">${time}</div><span class="status ${isDone?'done':''}">${isDone?'Готово':'По плану'}</span>`;
 item.querySelector('button').onclick=()=>{let arr=doneArray();const wasDone=arr.length===4;if(!state.dailyPlans[today])state.dailyPlans[today]={wake:state.wake,first:state.first,bed:state.bed,dailyTarget:Number(state.dailyTarget)||1};state.completed[today]=arr.includes(i)?arr.filter(n=>n!==i):[...arr,i].sort((a,b)=>a-b);const logs=state.turnLogs.filter(l=>!(l.date===today&&l.slot===i));if(!arr.includes(i))logs.push({id:`${today}-${i}`,date:today,slot:i,time:new Date().toISOString()});state.turnLogs=logs;save();renderTurns();renderTurnHistory();if(!wasDone&&state.completed[today].length===4){$('finishScreen').classList.remove('hidden');$('finishScreen').dataset.shown='true';}};
 grid.append(item)}
 const t=times;$('intervalNote').textContent=t?`Время круток: ${t.join(' · ')}. Последняя запланирована за час до отбоя.`:'Проверь время первой крутки и отбоя.';
}
function plural(n,a,b,c){const n10=n%10,n100=n%100;return n100>=11&&n100<=14?c:n10===1?a:n10>=2&&n10<=4?b:c}
let editingHistoryDate=null,historyDraft=[];
function renderTurnHistory(){
 const host=$('turnHistory');host.innerHTML='';
 const dates=[...new Set([...Object.keys(state.completed||{}).filter(d=>Array.isArray(state.completed[d])&&state.completed[d].length),...Object.keys(state.dayStatuses||{}).filter(d=>state.dayStatuses[d]==='pause'),...(state.turnLogs||[]).map(l=>l.date).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d||''))])].sort((a,b)=>b.localeCompare(a));
 const recent=dates.slice(0,2);if(!recent.includes(expectedDayKey()))recent.unshift(expectedDayKey());
 if(!recent.length){host.innerHTML='<div class="empty">Пока нет сохранённых дней.</div>'} else recent.slice(0,3).forEach(date=>{const slots=state.completed[date]||[],count=slots.length,isPause=state.dayStatuses?.[date]==='pause',el=document.createElement('div');el.className='history-item';el.innerHTML=`<div class="history-marker">${isPause?'Ⅱ':count===4?'✓':count}</div><div class="history-main"><div class="history-date">${fmt(parseISO(date))}${date===expectedDayKey()?' · сегодня':''}</div><div class="history-title">${isPause?'Пауза':`${count} из 4 круток`}</div></div>`;host.append(el)});
 $('historySummary').textContent=`Сохранено дней: ${dates.length}${dates.length?' · последние записи выше':''}`;
}
function historyLoadDate(){const date=$('historyDate').value||expectedDayKey(),slots=state.completed[date]||[],status=state.dayStatuses?.[date]||'normal';document.querySelectorAll('[data-manager-slot]').forEach(ch=>ch.checked=slots.includes(Number(ch.dataset.managerSlot)));const radio=document.querySelector(`input[name="historyStatus"][value="${status}"]`);if(radio)radio.checked=true;}
function renderHistoryManager(){const list=$('historyManagerList');if(!list)return;const dates=[...new Set([...Object.keys(state.completed||{}).filter(d=>Array.isArray(state.completed[d])&&state.completed[d].length),...Object.keys(state.dayStatuses||{}).filter(d=>state.dayStatuses[d]==='pause')])].sort((a,b)=>b.localeCompare(a));list.innerHTML=dates.length?dates.map(date=>{const slots=state.completed[date]||[],pause=state.dayStatuses?.[date]==='pause';return `<div class="history-manager-row"><div class="main"><div class="date">${fmt(parseISO(date))}</div><strong>${pause?'Пауза':`${slots.length} из 4 круток`}</strong></div><button class="secondary" data-edit-date="${date}">Изменить</button></div>`}).join(''):'<div class="empty">Нет сохранённых дней. Выбери дату выше, чтобы добавить запись.</div>';list.querySelectorAll('[data-edit-date]').forEach(btn=>btn.onclick=()=>{$('historyDate').value=btn.dataset.editDate;historyLoadDate();$('historyDate').scrollIntoView({block:'nearest',behavior:'smooth'})});}
function openHistoryManager(){state.dayStatuses=state.dayStatuses||{};$('historyDate').value=expectedDayKey();historyLoadDate();renderHistoryManager();$('historyDialog').showModal();}
function saveHistoryManager(){const date=$('historyDate').value;if(!date)return;state.dayStatuses=state.dayStatuses||{};const pause=document.querySelector('input[name="historyStatus"]:checked')?.value==='pause',slots=[...document.querySelectorAll('[data-manager-slot]:checked')].map(ch=>Number(ch.dataset.managerSlot)).sort((a,b)=>a-b);if(pause){state.dayStatuses[date]='pause';delete state.completed[date]}else{delete state.dayStatuses[date];if(slots.length)state.completed[date]=slots;else delete state.completed[date]}state.turnLogs=(state.turnLogs||[]).filter(l=>l.date!==date);if(!pause)slots.forEach(slot=>state.turnLogs.push({id:`${date}-${slot}`,date,slot,time:null,edited:true}));if(!state.dailyPlans[date])state.dailyPlans[date]={...planFor(date)};save();renderAll();renderHistoryManager();historyLoadDate();}


function lastDressing(){const ev=(state.events||[]).filter(e=>e.kind==='dressing'||/перевяз/i.test(`${e.title||''} ${e.detail||''}`)).filter(e=>/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')).sort((a,b)=>a.date.localeCompare(b.date));return ev.length?parseISO(ev[ev.length-1].date):null}
function forecastDates(){const last=lastDressing();if(!last)return[];const result=[],today=parseISO(iso(new Date())),step=Math.max(1,Number(state.interval)||2);for(let i=1;i<=Math.ceil(Number(state.horizon)/step)+2;i++){const d=new Date(last);d.setDate(d.getDate()+i*step);if(d>=today&&d<=new Date(today.getTime()+Number(state.horizon)*86400000))result.push(iso(d))}return result}
function monthDate(){const [y,m]=state.month.split('-').map(Number);return new Date(y,m-1,1,12)}
function renderCalendar(){const month=monthDate(),y=month.getFullYear(),m=month.getMonth(),title=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(month);$('monthTitle').textContent=title.charAt(0).toLocaleUpperCase('ru-RU')+title.slice(1);const grid=$('calendar');grid.innerHTML='';['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(d=>{const e=document.createElement('div');e.className='weekday';e.textContent=d;grid.append(e)});const offset=(new Date(y,m,1).getDay()+6)%7;for(let i=0;i<offset;i++)grid.append(document.createElement('div'));const count=new Date(y,m+1,0).getDate(),forecast=forecastDates();for(let day=1;day<=count;day++){const key=iso(new Date(y,m,day,12)),ev=state.events.filter(e=>e.date===key),isForecast=forecast.includes(key),btn=document.createElement('button');btn.className='day'+(state.selected===key?' selected':'')+(key===dayKey()?' today':'')+(isForecast?' forecast':'');const dots=[...new Set(ev.map(e=>e.kind))].slice(0,3).map(k=>`<i class="dot" style="background:${kindInfo[k].color}"></i>`).join('');btn.innerHTML=`${day}${ev.some(e=>e.done)?'<span class="day-done">✓</span>':''}<span class="dots">${dots}${isForecast?'<i class="dot" style="background:#fff;border:1px solid #287451"></i>':''}</span>`;btn.onclick=()=>{state.selected=key;save();renderCalendar()};grid.append(btn)}const selected=state.events.filter(e=>e.date===state.selected),forecastSelected=forecast.includes(state.selected),dressingEvent=selected.find(e=>e.kind==='dressing'||/перевяз/i.test(`${e.title||''} ${e.detail||''}`)),dressingDone=!!dressingEvent?.done;$('selectedDayNote').innerHTML=`<strong>${fmt(parseISO(state.selected))}</strong><div class="month-event">${selected.length?selected.map(e=>`${kindInfo[e.kind]?.symbol||'•'} ${escapeHTML(e.title)}${e.done?' · сделано по плану':''}`).join('<br>'):'Нет записанных событий.'}${forecastSelected?'<br>◌ Прогнозная дата перевязки':''}</div><button class="primary" id="markDressing" style="margin-top:10px">${dressingDone?'Снять отметку о перевязке':'✓ Сделано по плану'}</button>`;const mark=$('markDressing');if(mark)mark.onclick=()=>{let ev=state.events.find(e=>e.date===state.selected&&(e.kind==='dressing'||/перевяз/i.test(`${e.title||''} ${e.detail||''}`)));if(ev){ev.done=!ev.done;if(ev.done){ev.title=ev.title||'Перевязка';ev.detail='Отмечено выполненной по плану'}else ev.detail=(ev.detail||'').replace('Отмечено выполненной по плану','').trim()}else state.events.push({id:crypto.randomUUID?.()||String(Date.now()),date:state.selected,title:'Перевязка',detail:'Отмечено выполненной по плану',kind:'dressing',done:true});save();renderAll()}}
function renderEvents(){const list=$('eventList');list.innerHTML='';[...state.events].sort((a,b)=>b.date.localeCompare(a.date)).forEach(e=>{const row=document.createElement('div');row.className='history-item';row.innerHTML=`<div class="history-marker" style="background:${kindInfo[e.kind].color}18;color:${kindInfo[e.kind].color}">${kindInfo[e.kind].symbol}</div><div class="history-main"><div class="history-date">${fmt(parseISO(e.date))}</div><div class="history-title">${escapeHTML(e.title||kindInfo[e.kind].label)}</div><div class="history-detail">${escapeHTML(e.detail||kindInfo[e.kind].label)}${e.done?' · сделано по плану':''}</div></div><div class="history-actions"><button class="icon-btn" aria-label="Действия с событием" title="Действия">···</button><div class="menu hidden"><button data-action="edit">Редактировать</button><button class="danger" data-action="delete">Удалить событие</button></div></div>`;const toggle=row.querySelector('.icon-btn'),menu=row.querySelector('.menu');toggle.onclick=()=>{document.querySelectorAll('.menu').forEach(m=>{if(m!==menu)m.classList.add('hidden')});menu.classList.toggle('hidden')};menu.querySelector('[data-action="edit"]').onclick=()=>{menu.classList.add('hidden');openEvent(e)};menu.querySelector('[data-action="delete"]').onclick=()=>{menu.classList.add('hidden');if(confirm(`Удалить событие «${e.title}»?`)){state.events=state.events.filter(x=>x.id!==e.id);save();renderAll()}};list.append(row)});if(!state.events.length)list.innerHTML='<div class="empty">История событий пока пуста.</div>';$('nextDate').textContent=forecastDates()[0]?`Следующая предполагаемая дата: ${fmt(parseISO(forecastDates()[0]))}`:'Добавь запись о перевязке, чтобы увидеть прогноз.'}
function renderAll(){renderTurns();renderTurnHistory();renderCalendar();renderEvents();renderHexapod();renderHexFullTable()}
function switchTab(which){for(const key of ['turns','dressings','hexapod','table']){$(key+'Panel').classList.toggle('hidden',which!==key);const tab=$('tab'+key.charAt(0).toUpperCase()+key.slice(1));if(tab)tab.classList.toggle('active',which===key)}if($('moreMenu'))$('moreMenu').open=false;window.scrollTo({top:0,behavior:'smooth'})}
function openEvent(e){$('dialogTitle').textContent=e?'Редактировать событие':'Новое событие';$('editId').value=e?.id||'';$('eventDate').value=e?.date||state.selected;$('eventKind').value=e?.kind||'dressing';$('eventTitle').value=e?.title||'';$('eventDetail').value=e?.detail||'';$('eventDialog').showModal()}
$('openHistory')?.addEventListener('click',openHistoryManager);$('historyClose')?.addEventListener('click',()=>$('historyDialog').close());$('historyLoad')?.addEventListener('click',historyLoadDate);$('historyDate')?.addEventListener('change',historyLoadDate);$('historySave')?.addEventListener('click',saveHistoryManager);$('historyExport')?.addEventListener('click',exportJSON);$('beginDay')?.addEventListener('click',beginNewDay);$('finishClose').onclick=()=>$('finishScreen').classList.add('hidden');$('tabTurns').onclick=()=>switchTab('turns');$('tabDressings').onclick=()=>switchTab('dressings');$('tabHexapod').onclick=()=>switchTab('hexapod');$('tabTable').onclick=()=>switchTab('table');function saveTodayPlan(){state.dailyPlans=state.dailyPlans||{};state.dailyPlans[dayKey()]={wake:state.wake,first:state.first,bed:state.bed,dailyTarget:Number(state.dailyTarget)||1};}
$('wake').onchange=e=>{state.wake=e.target.value;saveTodayPlan();save();renderTurns()};
$('first').onchange=e=>{state.first=e.target.value;saveTodayPlan();save();renderTurns()};
$('bed').onchange=e=>{state.bed=e.target.value;saveTodayPlan();save();renderTurns()};
$('dailyTarget').onchange=e=>{state.dailyTarget=Math.max(.1,Math.min(10,Number(e.target.value)||1));saveTodayPlan();save();renderTurns();renderTurnHistory()};
$('totalGoal').onchange=e=>{state.totalGoal=Math.max(.1,Number(e.target.value)||30);save();renderTurns()};$('resetTurns').onclick=()=>{if(confirm('Снять все отметки за сегодня?')){delete state.completed[dayKey()];state.turnLogs=state.turnLogs.filter(l=>l.date!==dayKey());save();renderTurns();renderTurnHistory()}};$('interval').onchange=e=>{state.interval=Number(e.target.value);save();renderCalendar();renderEvents()};$('horizon').onchange=e=>{state.horizon=Number(e.target.value);save();renderCalendar();renderEvents()};$('prevMonth').onclick=()=>{const d=monthDate();d.setMonth(d.getMonth()-1);state.month=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;save();renderCalendar()};$('nextMonth').onclick=()=>{const d=monthDate();d.setMonth(d.getMonth()+1);state.month=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;save();renderCalendar()};$('addEvent').onclick=()=>openEvent();$('cancelEvent').onclick=()=>$('eventDialog').close();$('eventForm').onsubmit=e=>{e.preventDefault();const id=$('editId').value||crypto.randomUUID?.()||String(Date.now()),obj={id,date:$('eventDate').value,kind:$('eventKind').value,title:$('eventTitle').value.trim()||kindInfo[$('eventKind').value].label,detail:$('eventDetail').value.trim()};const idx=state.events.findIndex(x=>x.id===id);if(idx>=0)state.events[idx]=obj;else state.events.push(obj);state.events.sort((a,b)=>a.date.localeCompare(b.date));state.selected=obj.date;save();$('eventDialog').close();renderAll()};
// Hexapod protocol data transcribed from the user's spreadsheet. Values are displayed as supplied.
const HEX_STAGES=[
 {
  "start": [
   "182,00",
   "196,00",
   "135,00",
   "173,00",
   "136,00",
   "171,00"
  ],
  "end": [
   "181,00",
   "197,50",
   "134,25",
   "175,25",
   "136,00",
   "174,25"
  ],
  "sessions": [
   [
    "-1",
    "+1",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+2",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "+0",
    "+3",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+2",
    "-1",
    "+2",
    "+0",
    "+4"
   ]
  ]
 },
 {
  "start": [
   "181,00",
   "197,50",
   "134,25",
   "175,25",
   "136,00",
   "174,25"
  ],
  "end": [
   "180,00",
   "198,75",
   "133,50",
   "177,50",
   "136,25",
   "177,25"
  ],
  "sessions": [
   [
    "-1",
    "+1",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "-1",
    "+2",
    "+1",
    "+3"
   ],
   [
    "-1",
    "+2",
    "+0",
    "+3",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "-1",
    "+2",
    "+0",
    "+3"
   ]
  ]
 },
 {
  "start": [
   "180,00",
   "198,75",
   "133,50",
   "177,50",
   "136,25",
   "177,25"
  ],
  "end": [
   "179,00",
   "200,25",
   "132,75",
   "179,75",
   "136,25",
   "180,50"
  ],
  "sessions": [
   [
    "-1",
    "+2",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+2",
    "-1",
    "+3",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "+0",
    "+2",
    "+0",
    "+4"
   ]
  ]
 },
 {
  "start": [
   "179,00",
   "200,25",
   "132,75",
   "179,75",
   "136,25",
   "180,50"
  ],
  "end": [
   "178,25",
   "201,75",
   "132,00",
   "182,00",
   "136,50",
   "183,50"
  ],
  "sessions": [
   [
    "+0",
    "+1",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+2",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "-1",
    "+3",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+2",
    "+0",
    "+2",
    "+1",
    "+3"
   ]
  ]
 },
 {
  "start": [
   "178,25",
   "201,75",
   "132,00",
   "182,00",
   "136,50",
   "183,50"
  ],
  "end": [
   "177,25",
   "203,00",
   "131,00",
   "184,25",
   "136,50",
   "186,75"
  ],
  "sessions": [
   [
    "-1",
    "+1",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+2",
    "-1",
    "+3",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "-1",
    "+2",
    "+0",
    "+4"
   ]
  ]
 },
 {
  "start": [
   "177,25",
   "203,00",
   "131,00",
   "184,25",
   "136,50",
   "186,75"
  ],
  "end": [
   "176,25",
   "204,50",
   "130,25",
   "186,50",
   "136,50",
   "189,75"
  ],
  "sessions": [
   [
    "-1",
    "+2",
    "+0",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "-1",
    "+3",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+2",
    "-1",
    "+2",
    "+0",
    "+3"
   ]
  ]
 },
 {
  "start": [
   "176,25",
   "204,50",
   "130,25",
   "186,50",
   "136,50",
   "189,75"
  ],
  "end": [
   "175,25",
   "205,75",
   "129,50",
   "188,75",
   "136,75",
   "193,00"
  ],
  "sessions": [
   [
    "-1",
    "+1",
    "+0",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+2",
    "-1",
    "+2",
    "+1",
    "+3"
   ],
   [
    "-1",
    "+1",
    "-1",
    "+2",
    "+0",
    "+3"
   ],
   [
    "-1",
    "+1",
    "-1",
    "+3",
    "+0",
    "+4"
   ]
  ]
 },
 {
  "start": [
   "175,25",
   "205,75",
   "129,50",
   "188,75",
   "136,75",
   "193,00"
  ],
  "end": [
   "176,00",
   "206,50",
   "131,25",
   "189,75",
   "138,50",
   "194,75"
  ],
  "sessions": [
   [
    "+1",
    "+1",
    "+2",
    "+1",
    "+2",
    "+2"
   ],
   [
    "+1",
    "0",
    "+1",
    "+1",
    "+2",
    "+2"
   ],
   [
    "+1",
    "+1",
    "+2",
    "+1",
    "+2",
    "+2"
   ],
   [
    "0",
    "+1",
    "+2",
    "+1",
    "+1",
    "+1"
   ]
  ],
  "sessionLabels": [
   "Day 7 · 8AM + 12AM",
   "Day 7 · 4PM + 8PM",
   "Day 8 · 8AM + 12AM",
   "Day 8 · 4PM + 8PM"
  ],
  "sourceDays": [
   7,
   8
  ]
 },
 {
  "start": [
   "176,00",
   "206,50",
   "131,25",
   "189,75",
   "138,50",
   "194,75"
  ],
  "end": [
   "177,00",
   "207,00",
   "133,00",
   "190,50",
   "140,50",
   "196,75"
  ],
  "sessions": [
   [
    "+1",
    "0",
    "+2",
    "0",
    "+2",
    "+2"
   ],
   [
    "+1",
    "+1",
    "+1",
    "+1",
    "+2",
    "+2"
   ],
   [
    "+1",
    "+1",
    "+2",
    "+1",
    "+2",
    "+2"
   ],
   [
    "+1",
    "0",
    "+2",
    "+1",
    "+2",
    "+2"
   ]
  ],
  "sessionLabels": [
   "Day 9 · 8AM + 12AM",
   "Day 9 · 4PM + 8PM",
   "Day 10 · 8AM + 12AM",
   "Day 10 · 4PM + 8PM"
  ],
  "sourceDays": [
   9,
   10
  ]
 },
 {
  "start": [
   "177,00",
   "207,00",
   "133,00",
   "190,50",
   "140,50",
   "196,75"
  ],
  "end": [
   "177,75",
   "207,75",
   "134,75",
   "191,50",
   "142,25",
   "198,50"
  ],
  "sessions": [
   [
    "+1",
    "+1",
    "+1",
    "+1",
    "+2",
    "+2"
   ],
   [
    "0",
    "+1",
    "+2",
    "+1",
    "+1",
    "+2"
   ],
   [
    "+1",
    "0",
    "+2",
    "+1",
    "+2",
    "+1"
   ],
   [
    "+1",
    "+1",
    "+2",
    "+1",
    "+2",
    "+2"
   ]
  ],
  "sessionLabels": [
   "Day 11 · 8AM + 12AM",
   "Day 11 · 4PM + 8PM",
   "Day 12 · 8AM + 12AM",
   "Day 12 · 4PM + 8PM"
  ],
  "sourceDays": [
   11,
   12
  ]
 }
];
// Новая схема: Day 7–9 объединяют соседние пары сеансов внутри двух исходных дней.: Day 7–9 объединяют соседние пары сеансов внутри двух исходных дней.: Day 7–9 объединяют соседние пары сеансов внутри двух исходных дней. с Day 7, два соседних назначения объединены в один сеанс.
// Суммируем значения по каждой стропе, исходные назначения сохраняем для таблицы.
const HEX_TABLE_ROWS=[];
HEX_STAGES.forEach((st,i)=>{HEX_TABLE_ROWS.push({label:`Day ${i}`,values:st.start,start:true});st.sessions.forEach((v,j)=>HEX_TABLE_ROWS.push({label:st.sessionLabels?.[j]||['8AM','12AM','4PM','8PM'][j],values:v}));});
HEX_TABLE_ROWS.push({label:'Day 13 · итог',values:HEX_STAGES[HEX_STAGES.length-1].end,final:true});
function migrateHexapodGrouping(h){
 if(h.groupingVersion===3)return h;
 const old=h.done&&typeof h.done==='object'?h.done:{};
 const next={};
 // Day 0–6 unchanged.
 for(let stage=0;stage<7;stage++)for(let session=0;session<4;session++){
  const a=Array.isArray(old[`${stage}-${session}`])?old[`${stage}-${session}`]:[];
  if(a.length)next[`${stage}-${session}`]=a.slice();
 }
 // Migrate the original four-session days: a merged session is complete
 // only when both source sessions were marked for the same strut.
 for(let pair=0;pair<3;pair++){
  const sourceStage=7+pair*2,newStage=7+pair;
  for(let mergedSession=0;mergedSession<4;mergedSession++){
   const sourceDay=mergedSession<2?sourceStage:sourceStage+1;
   const first=(mergedSession%2)*2;
   const a=Array.isArray(old[`${sourceDay}-${first}`])?old[`${sourceDay}-${first}`]:[];
   const b=Array.isArray(old[`${sourceDay}-${first+1}`])?old[`${sourceDay}-${first+1}`]:[];
   const marked=a.filter(i=>b.includes(i));
   if(marked.length)next[`${newStage}-${mergedSession}`]=marked;
  }
 }
 const oldStage=Math.max(0,Number(h.stage)||0),oldSession=Math.max(0,Number(h.session)||0);h.done=next;h.groupingVersion=3;if(oldStage<7){h.stage=oldStage;h.session=Math.min(oldSession,3)}else{h.stage=Math.min(9,7+Math.floor((oldStage-7)/2));h.session=Math.min(3,((oldStage-7)%2)*2+Math.floor(Math.min(oldSession,3)/2))}return h;
}
function hexState(){state.hexapod=state.hexapod&&typeof state.hexapod==='object'?state.hexapod:{stage:0,session:0,done:{}};state.hexapod=migrateHexapodGrouping(state.hexapod);state.hexapod.stage=Math.max(0,Math.min(HEX_STAGES.length-1,Number(state.hexapod.stage)||0));state.hexapod.session=Math.max(0,Math.min(3,Number(state.hexapod.session)||0));state.hexapod.done=state.hexapod.done&&typeof state.hexapod.done==='object'?state.hexapod.done:{};state.hexapod.chartStrut=Math.max(0,Math.min(5,Number(state.hexapod.chartStrut)||0));return state.hexapod}
function hexDone(stage,session){const h=hexState();const v=h.done[`${stage}-${session}`];return Array.isArray(v)?v:[]}
function hexSessionComplete(stage,session){return hexDone(stage,session).length===6}
function hexStageComplete(stage){return HEX_STAGES[stage].sessions.every((_,i)=>hexSessionComplete(stage,i))}
function hexMaxUnlocked(){for(let i=0;i<HEX_STAGES.length;i++)if(!hexStageComplete(i))return i;return HEX_STAGES.length-1}
function hexMaxSessionUnlocked(stage){for(let i=0;i<HEX_STAGES[stage].sessions.length;i++)if(!hexSessionComplete(stage,i))return i;return HEX_STAGES[stage].sessions.length-1}
function hexNumber(v){return Number(String(v).replace(',','.').replace('+',''))||0}
function hexTargetMm(strut){const initial=hexNumber(HEX_STAGES[0].start[strut]),final=hexNumber(HEX_STAGES[HEX_STAGES.length-1].end[strut]);return Math.round((final-initial)*100)/100}
function hexActualMm(strut){let turns=0;HEX_STAGES.forEach((st,si)=>st.sessions.forEach((values,ci)=>{if(hexDone(si,ci).includes(strut))turns+=hexNumber(values[strut])}));return Math.round(turns*25)/100}
function renderHexChart(){const host=$('hexChart');if(!host)return;const W=640,rowH=43,top=18,H=top+6*rowH+25,axis=306,half=220,targets=Array.from({length:6},(_,i)=>hexTargetMm(i)),maxAbs=Math.max(1,...targets.map(Math.abs)),scale=half/maxAbs;let svg=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Накопленное изменение шести строп"><line x1="${axis}" y1="8" x2="${axis}" y2="${H-18}" stroke="#718072" stroke-width="1.6"/><text x="${axis-half}" y="11" text-anchor="middle" fill="#66756b" font-size="10">−${maxAbs.toFixed(1).replace('.',',')} мм</text><text x="${axis}" y="11" text-anchor="middle" fill="#66756b" font-size="10">0</text><text x="${axis+half}" y="11" text-anchor="middle" fill="#66756b" font-size="10">+${maxAbs.toFixed(1).replace('.',',')} мм</text>`;for(let i=0;i<6;i++){const y=top+i*rowH+12,target=targets[i],actual=hexActualMm(i),end=axis+target*scale,now=axis+Math.max(Math.min(actual,target),Math.min(0,target))*scale;const left=Math.min(axis,end),width=Math.abs(end-axis),greenLeft=Math.min(axis,now),greenWidth=Math.abs(now-axis);svg+=`<text x="8" y="${y+4}" fill="#26392e" font-size="12" font-weight="700">Str ${i+1}</text><rect x="${left}" y="${y-7}" width="${Math.max(width,2)}" height="15" rx="7" fill="#D9DED9"/><rect x="${greenLeft}" y="${y-7}" width="${Math.max(greenWidth,actual!==0?2:0)}" height="15" rx="7" fill="#238451"/><text x="630" y="${y+4}" text-anchor="end" fill="#176b43" font-size="12" font-weight="750">${actual>0?'+':''}${actual.toFixed(2).replace('.',',')} мм</text>`}svg+='</svg>';host.innerHTML=svg;const doneStages=HEX_STAGES.filter((_,i)=>hexStageComplete(i)).length;$('hexChartSummary').textContent=`Выполнено ${doneStages} из ${HEX_STAGES.length} этапов · зелёный — выполнено, серый — осталось по плану`}

function renderHexapod(){if(!$('hexapodPanel'))return;const h=hexState();const maxUnlocked=hexMaxUnlocked();if(h.stage>maxUnlocked){h.stage=maxUnlocked;h.session=0;save()}let stage=h.stage,session=h.session;const st=HEX_STAGES[stage],doneCount=st.sessions.filter((_,i)=>hexSessionComplete(stage,i)).length,stageDone=hexStageComplete(stage);const activeStage=stage;
 $('hexStageLabel').textContent=`День ${activeStage} из ${HEX_STAGES.length}`;$('hexStageCaption').textContent=activeStage===HEX_STAGES.length-1?'После этого дня — итог Day 13':`День ${activeStage} из ${HEX_STAGES.length}`;$('hexStageFill').style.width=`${Math.round((HEX_STAGES.filter((_,i)=>hexStageComplete(i)).length )/HEX_STAGES.length*100)}%`;$('hexNextStage').textContent=activeStage===HEX_STAGES.length-1?'К итоговым значениям →':'Следующий →';
 $('hexPrevStage').disabled=activeStage===0;$('hexNextStage').disabled=activeStage===HEX_STAGES.length-1?!hexStageComplete(activeStage):!hexStageComplete(activeStage);$('hexPrevStage').style.opacity=activeStage===0?'.35':'1';$('hexNextStage').style.opacity=$('hexNextStage').disabled?'.38':'1';const stageSteps=$('hexStageSteps');stageSteps.innerHTML='';for(let si=0;si<HEX_STAGES.length;si++){const complete=hexStageComplete(si),locked=si>maxUnlocked,b=document.createElement('button');b.type='button';b.textContent=complete?'✓':locked?'·':String(si);b.disabled=locked;b.className=(complete?'done ':'')+(si===activeStage?'active ':'')+(locked?'locked':'');b.setAttribute('aria-label',`День ${si}${complete?', завершён':locked?', пока заблокирован':''}`);b.onclick=()=>{if(si>hexMaxUnlocked())return;h.stage=si;h.session=0;h.feedback='';save();renderHexapod()};stageSteps.append(b)}
 $('hexSessionSummary').textContent=`${doneCount} из ${st.sessions.length} сеансов выполнено`;$('hexStageCheck').classList.toggle('hidden',!stageDone);const status=document.querySelector('.hex-status');if(status){status.textContent=stageDone?'✓ Завершён':'В процессе';status.classList.toggle('stage-done',stageDone)}
 const bars=$('hexSessionBars'),nav=$('hexSessionNav');bars.innerHTML='';nav.innerHTML='';bars.style.gridTemplateColumns=`repeat(${st.sessions.length},minmax(0,1fr))`;nav.style.gridTemplateColumns=`repeat(${st.sessions.length},minmax(0,1fr))`;
 const maxSession=hexMaxSessionUnlocked(stage);if(session>maxSession){h.session=maxSession;session=maxSession;save()}for(let i=0;i<st.sessions.length;i++){const complete=hexSessionComplete(stage,i),locked=i>maxSession,bar=document.createElement('div');bar.className='hex-session-bar'+(complete?' done':i===session?' active':'');bars.append(bar);const b=document.createElement('button');b.type='button';b.textContent=complete?'✓':locked?'·':String(i+1);b.disabled=locked;b.className=(complete?'done ':'')+(i===session?'active ':'')+(locked?'locked':'');b.setAttribute('aria-label',`Сеанс ${i+1}${complete?', выполнен':locked?', пока заблокирован':''}`);b.onclick=()=>{if(i>hexMaxSessionUnlocked(stage))return;h.session=i;h.feedback='';save();renderHexapod()};nav.append(b)}
 $('hexSessionTitle').textContent=`${st.sessionLabels?.[session]||`Сеанс ${session+1}`} · ${session+1} из ${st.sessions.length}`;
 const feedback=$('hexFeedback');feedback.classList.toggle('hidden',!h.feedback);feedback.textContent=h.feedback||'';
 const host=$('hexStruts'),marked=hexDone(stage,session);host.innerHTML='';st.sessions[session].forEach((value,i)=>{const row=document.createElement('div');row.className='hex-strut';const name=document.createElement('span');name.className='hex-strut-name';name.textContent=`Str ${i+1}`;const btn=document.createElement('button');btn.type='button';btn.className='hex-value'+(marked.includes(i)?' done':'');btn.textContent=value.replace('-', '−');btn.setAttribute('aria-pressed',marked.includes(i)?'true':'false');btn.setAttribute('aria-label',`Str ${i+1}: ${value}, ${marked.includes(i)?'выполнено':'отметить выполнение'}`);btn.onclick=()=>{const key=`${stage}-${session}`,arr=hexDone(stage,session),wasComplete=arr.length===6,removing=arr.includes(i);if(removing){const laterKeys=[];for(let si=stage;si<HEX_STAGES.length;si++)for(let ci=0;ci<HEX_STAGES[si].sessions.length;ci++)if(si>stage||ci>session){const k=`${si}-${ci}`;if(hexDone(si,ci).length)laterKeys.push(k)}if(laterKeys.length&&!confirm('После изменения этого сеанса отметки во всех последующих сеансах и днях будут сняты, чтобы порядок выполнения оставался корректным. Продолжить?'))return;laterKeys.forEach(k=>delete h.done[k])}const next=removing?arr.filter(x=>x!==i):[...arr,i].sort((a,b)=>a-b);h.done[key]=next;if(next.length===6&&!wasComplete){h.feedback=session<st.sessions.length-1?'✓ Сеанс завершён. Переходим к следующему.':stage<HEX_STAGES.length-1?'✓ Все сеансы выполнены. День завершён.':'✓ Все дни выполнены. Ниже итоговые значения Day 13.'}else if(next.length<6)h.feedback='';save();renderHexapod();if(next.length===6&&!wasComplete&&(session<st.sessions.length-1||stage<HEX_STAGES.length-1)){setTimeout(()=>{if(!hexSessionComplete(stage,session))return;const current=hexState();if(current.stage!==stage||current.session!==session)return;if(session<HEX_STAGES[stage].sessions.length-1)current.session=session+1;else{current.stage=Math.min(HEX_STAGES.length-1,stage+1);current.session=0}current.feedback='';save();renderHexapod()},850)}};row.append(name,btn);host.append(row)});
 const measurements=$('hexStageMeasurements');measurements.innerHTML='<div class="hex-measurement-row"><span>Str</span><span>Начало</span><span>Итог</span></div>'+st.start.map((v,i)=>`<div class="hex-measurement-row"><span>Str ${i+1}</span><span>${v}</span><span>${st.end[i]}</span></div>`).join('');renderHexChart();
}
function renderHexFullTable(){const t=$('hexFullTable');if(!t)return;t.innerHTML='<thead><tr><th>День / сеанс</th>'+Array.from({length:6},(_,i)=>`<th>Str ${i+1}</th>`).join('')+'</tr></thead><tbody>'+HEX_TABLE_ROWS.map(r=>`<tr class="${r.final?'final-row':r.start?'stage-start':''}"><td>${r.label}</td>${r.values.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')+'</tbody>'}
$('hexPrevStage').onclick=()=>{const h=hexState();h.stage=Math.max(0,h.stage-1);h.session=0;h.feedback='';save();renderHexapod()};
$('hexNextStage').onclick=()=>{const h=hexState();if(!hexStageComplete(h.stage))return;if(h.stage<HEX_STAGES.length-1){h.stage++;h.session=0;h.feedback='';save();renderHexapod()}else switchTab('table')};
$('openHexTable').onclick=()=>switchTab('table');

function exportJSON(){const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),app:'Мой Илизаров',state},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`moi-ilizarov-backup-${dayKey()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}$('exportData').onclick=exportJSON;$('exportAll')?.addEventListener('click',exportJSON);$('exportBackup').onclick=exportJSON;
$('importBackup').onclick=()=>$('backupFile').click();
$('backupFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;exportJSON();try{const parsed=JSON.parse(await file.text()),incoming=parsed?.state||parsed;if(!incoming||typeof incoming!=='object'||(!('completed'in incoming)&&!('events'in incoming)&&!('dailyPlans'in incoming)))throw new Error('Файл не похож на резервную копию «Мой Илизаров».');if(!confirm('Текущие данные стандартной дистракции и перевязок будут заменены данными из файла. Сначала будет скачана резервная копия текущего состояния. Данные гексапода сохранятся. Продолжить?'))return;const currentHex=state.hexapod;state={...defaults(),...incoming,hexapod:incoming.hexapod||currentHex||defaults().hexapod};state.completed=state.completed&&typeof state.completed==='object'?state.completed:{};state.dailyPlans=state.dailyPlans&&typeof state.dailyPlans==='object'?state.dailyPlans:{};state.events=Array.isArray(state.events)?state.events:defaults().events;state.turnLogs=Array.isArray(state.turnLogs)?state.turnLogs:[];state.dayStatuses=state.dayStatuses&&typeof state.dayStatuses==='object'?state.dayStatuses:{};state.activeDay=expectedDayKey();state.month=expectedDayKey().slice(0,7);state.selected=expectedDayKey();save();$('interval').value=state.interval;$('horizon').value=state.horizon;if($('remindersEnabled'))$('remindersEnabled').checked=!!state.remindersEnabled;updateReminderStatus();renderAll();alert('Данные загружены. История круток, события и настройки восстановлены.');}catch(err){alert(err.message||'Не удалось прочитать файл резервной копии.')}finally{e.target.value=''}});

// Reminder support: browser notifications can be checked while this app is open.
let notifiedSlots=new Set();
function updateReminderStatus(){const el=$('reminderStatus');if(!el)return;const enabled=!!state.remindersEnabled;el.textContent=!('Notification'in window)?'Этот браузер не поддерживает уведомления.':Notification.permission==='denied'?'Уведомления запрещены в настройках браузера.':enabled?'Напоминания включены. Для надёжности держи приложение открытым; iPhone не гарантирует фоновые уведомления без push-сервера.':'Включи, чтобы получать уведомления о времени круток, пока приложение открыто.';}
async function setReminders(enabled){if(enabled&&'Notification'in window&&Notification.permission==='default'){try{await Notification.requestPermission()}catch{}}state.remindersEnabled=enabled&&('Notification'in window)&&Notification.permission==='granted';save();if($('remindersEnabled'))$('remindersEnabled').checked=state.remindersEnabled;updateReminderStatus();}
if($('remindersEnabled'))$('remindersEnabled').onchange=e=>setReminders(e.target.checked);
function checkDueReminders(){if(!state.remindersEnabled||!('Notification'in window)||Notification.permission!=='granted')return;const date=dayKey(),times=turnTimes(date),done=state.completed[date]||[],now=new Date();if(!times)return;times.forEach((t,i)=>{const key=date+'-'+i;if(done.includes(i)||notifiedSlots.has(key))return;const n=mins(t);if(n===null)return;const nowM=now.getHours()*60+now.getMinutes();if(nowM>=n&&nowM<n+3){try{new Notification('Время крутки',{body:`Крутка ${i+1} по твоему плану · ${t}`,icon:'./icon-180.png'});notifiedSlots.add(key)}catch{}}});}
setInterval(checkDueReminders,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDueReminders()});

(async()=>{db=await openDB();let dbStored=await dbRead(),localStored=null;try{localStored=JSON.parse(localStorage.getItem('moi-ilizarov-pwa-v2')||localStorage.getItem('moi-ilizarov-pwa-v1')||'null')}catch{localStored=null}const sources=[dbStored,localStored].filter(Boolean);if(sources.length){const base=sources.reduce((a,b)=>({...a,...b}),{});const completed={},dailyPlans={},eventMap=new Map(),logMap=new Map();for(const src of sources){for(const [d,slots] of Object.entries(src.completed||{})){const prev=completed[d]||[];completed[d]=[...new Set([...prev,...(Array.isArray(slots)?slots:[])])].sort((a,b)=>a-b)}Object.assign(dailyPlans,src.dailyPlans||{});for(const e of src.events||[])if(e?.id)eventMap.set(e.id,e);for(const l of src.turnLogs||[])if(l?.id)logMap.set(l.id,l)}const dayStatuses={};for(const src of sources)Object.assign(dayStatuses,src.dayStatuses||{});state={...defaults(),...base,dayStatuses,completed,dailyPlans,totalGoal:base.totalGoal||30,interval:Math.max(1,Number(base.interval)||2),events:[...eventMap.values()].length?[...eventMap.values()]:defaults().events,turnLogs:[...logMap.values()]};if(!state.turnLogs.length&&state.completed){state.turnLogs=Object.entries(state.completed).flatMap(([date,slots])=>slots.map(slot=>({id:`${date}-${slot}`,date,slot,time:null})))} }else state=defaults();
const expected=expectedDayKey(),previousDateObj=parseISO(expected);previousDateObj.setDate(previousDateObj.getDate()-1);const previous=iso(previousDateObj);
// One-time repair for the known off-by-one save: keep a completed current-date record as yesterday only when yesterday is empty.
if(!state.dateRepairVersion){const todaySlots=Array.isArray(state.completed?.[expected])?state.completed[expected]:[],yesterdaySlots=Array.isArray(state.completed?.[previous])?state.completed[previous]:[];if(todaySlots.length===4&&yesterdaySlots.length===0){state.completed[previous]=[...todaySlots];delete state.completed[expected];if(state.dailyPlans?.[expected]){if(!state.dailyPlans[previous])state.dailyPlans[previous]={...state.dailyPlans[expected]};delete state.dailyPlans[expected]}state.turnLogs=(state.turnLogs||[]).map(l=>l.date===expected?{...l,date:previous,id:`${previous}-${l.slot}`}:l)}state.dateRepairVersion=1}
// Repair the known start-date history once more, including data split across old localStorage and IndexedDB copies.
if((Number(state.dateRepairVersion)||0)<3){
 const startDate='2026-10-23',middleDate='2026-10-24',currentDate='2026-10-25';
 if(expected===currentDate){
  const startSlots=Array.isArray(state.completed?.[startDate])?state.completed[startDate]:[];
  const middleSlots=Array.isArray(state.completed?.[middleDate])?state.completed[middleDate]:[];
  const currentSlots=Array.isArray(state.completed?.[currentDate])?state.completed[currentDate]:[];
  const loggedCurrent=[...new Set((state.turnLogs||[]).filter(l=>l.date===currentDate&&Number.isInteger(l.slot)).map(l=>l.slot))].sort((a,b)=>a-b);
  if(startSlots.length===0&&middleSlots.length===4){
   // The user confirmed that 23 Oct was the real start day and was completed; restore that history entry.
   state.completed[startDate]=currentSlots.length===4?[...currentSlots]:(loggedCurrent.length===4?[...loggedCurrent]:[0,1,2,3]);
   if(!state.dailyPlans[startDate])state.dailyPlans[startDate]={...(state.dailyPlans[middleDate]||state.dailyPlans[currentDate]||{wake:state.wake,first:state.first,bed:state.bed,dailyTarget:Number(state.dailyTarget)||1})};
   delete state.completed[currentDate];
   state.turnLogs=(state.turnLogs||[]).filter(l=>l.date!==currentDate).concat(state.completed[startDate].map(slot=>({id:`${startDate}-${slot}`,date:startDate,slot,time:null,edited:true})));
  } else if(startSlots.length===4&&currentSlots.length){delete state.completed[currentDate];state.turnLogs=(state.turnLogs||[]).filter(l=>l.date!==currentDate)}
 }
 state.dateRepairVersion=3;
}
// The daily checklist always opens on the device's current local date; historical entries remain attached to their saved dates.
state.activeDay=expected;state.month=expected.slice(0,7);state.selected=expected;if(!state.dailyPlans[expected])state.dailyPlans[expected]={wake:state.wake,first:state.first,bed:state.bed,dailyTarget:Number(state.dailyTarget)||1};
save();$('interval').value=state.interval;$('horizon').value=state.horizon;if($('remindersEnabled'))$('remindersEnabled').checked=!!state.remindersEnabled;updateReminderStatus();renderAll()})();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
