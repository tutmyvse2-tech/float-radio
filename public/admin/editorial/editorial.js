'use strict';
const $=id=>document.getElementById(id);
const labels={queued:'В очереди',running:'Запрос выполняется / требуется проверка',draft:'Черновик',need_facts:'Недостаточно фактов',error:'Ошибка — без повтора',approved:'Утверждён — не опубликован'};
let busy=false,state=null;
const errors={access_denied:'Сессия закончилась. Войдите в кабинет заново.',editorial_disabled:'Генерация выключена: нужна отдельная настройка сервера.',invalid_input:'Проверьте поля, дату и ссылки HTTPS. До 5 источников; вход суммарно до 5500 байт.',editorial_storage_unavailable:'Очередь недоступна. Проверьте миграцию D1. Генерация не повторяется.',budget_gap_busy_or_stopped:'Запуск отклонён: бюджет, пауза, занятый слот или остановка после 429.',not_queued:'Эта задача уже запускалась или изменилась. Повторного запроса не будет.',provider_rate_limit:'Провайдер вернул 429. Вся очередь остановлена до ручной проверки квоты.',provider_incomplete:'Провайдер не завершил ответ. Если сохранён finishReason, он указан ниже; нехватка токенов — лишь одна из возможных причин. Повтора нет.',provider_format:'Ответ не соответствует схеме. Повтора нет.',provider_error_or_timeout:'Ошибка или таймаут провайдера: точная причина для этой записи не сохранена. Попытка учтена, повтора нет.',provider_timeout:'Сработал серверный таймаут запроса. Его предел указан в диагностике. Попытка учтена, повтора нет.',provider_http_error:'Провайдер вернул HTTP-ошибку. Код указан в диагностике. Повтора нет.',provider_network_error:'Сетевая ошибка или обрыв чтения ответа. Серверный таймаут не подтверждён. Повтора нет.'};
function notice(s){$('message').textContent=s;}
async function api(body){const response=await fetch('/api/admin/editorial',{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});let data;try{data=await response.json()}catch{throw Error('Сервер вернул неизвестный ответ. Не повторяйте запуск до обновления состояния.')}if(response.status===403){state=null;$('jobs').replaceChildren();throw Error(errors.access_denied)}if(!response.ok)throw Error(errors[data.error]||'Не удалось выполнить действие. Обновите состояние; автоповтора нет.');return data;}
function node(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
function button(text,action){const el=node('button',text);el.type='button';el.disabled=busy;el.onclick=action;return el;}
function render(){
 const root=$('jobs');root.replaceChildren();if(!state)return;
 const b=state.budget;
 $('budget').textContent=`${state.enabled?'Генерация разрешена сервером':'Генерация ВЫКЛЮЧЕНА / остановлена'} · ${state.model} · использовано ${b.used}/${b.limit} за 24 часа · осталось ${b.remaining}. Предел одной генерации: ${Number.isSafeInteger(state.maxOutputTokens)?state.maxOutputTokens:'не подтверждён'} токенов (рассуждения + ответ). Рассуждения: ${state.thinking==='provider_default'?'по умолчанию модели, без понижения':'настройка не подтверждена'}. Диагностика: ${[1,2].includes(state.diagnosticsVersion)?'v'+state.diagnosticsVersion:'не подтверждена'}. Ожидание провайдера: ${Number.isSafeInteger(state.providerTimeoutMs)?state.providerTimeoutMs/1000+' с':'не подтверждено'}. Дата фактов: ${state.editorialTimeZone==='Europe/Minsk'?'Europe/Minsk':'часовой пояс не подтверждён'}. ${b.running?' Есть незавершённый запрос: новые запуски заблокированы.':''}${state.stoppedAfter429?' Очередь остановлена после 429.':''}${b.nextAllowedAt>Date.now()?' Не раньше: '+new Date(b.nextAllowedAt).toLocaleString('ru-RU'):''}`;
 for(const job of state.items){
  const card=node('article',undefined,'job');card.dataset.jobId=job.id;
  card.append(node('h3',job.input.subject),node('p',labels[job.status]||job.status,'tag'),node('p',job.id+' · '+new Date(job.created).toLocaleString('ru-RU'),'small'));
  const details=node('details'),summary=node('summary','Факты и источники');details.append(summary,node('p',job.input.facts),node('p',job.input.sources.join('\n'),'output'),node('p','Проверено: '+job.input.checkedOn,'small'));card.append(details);
  if(job.result){card.append(node('p',job.result.reason));for(const lang of ['ru','en']){const content=job.result[lang];card.append(node('h4',lang.toUpperCase()),node('div',[content.title,content.description,content.text].join('\n\n'),'output'));}}
  if(job.error)card.append(node('p',errors[job.error]||'Ошибка запроса. Повтора нет.'));
  if(job.usage)card.append(node('p','Usage от API: '+JSON.stringify(job.usage),'small'));
  if(job.diagnostics){
   const d=job.diagnostics,seconds=Number.isFinite(d.durationMs)?(d.durationMs/1000).toFixed(2)+' с':'неизвестно';
   if(d.source==='legacy_timestamps')card.append(node('p','Запись без сетевой диагностики: время попытки по базе — '+seconds+'. Это интервал от резервирования до сохранения, а не точный сетевой замер. HTTP-статус и причина завершения тогда не сохранялись; по одному времени таймаут не доказать.','small'));
   else card.append(node('p','Диагностика запроса: '+seconds+' · HTTP '+(Number.isInteger(d.httpStatus)?d.httpStatus:'статус не получен')+' · finishReason: '+(d.finishReason||'не получен')+' · предел ожидания: '+(Number.isFinite(d.timeoutMs)?d.timeoutMs/1000+' с':'неизвестно')+' · статус API: '+(d.providerStatus||'не получен')+' · код API: '+(Number.isInteger(d.providerErrorCode)?d.providerErrorCode:'не получен')+' · Retry-After: '+(Number.isInteger(d.retryAfterSeconds)?d.retryAfterSeconds+' с (только рекомендация, повтора нет)':'не получен')+' · этап: '+d.phase+' · тип: '+d.kind,'small'));
  }

  const actions=node('div',undefined,'actions');
  if(job.status==='queued'){
   const run=button('Запустить 1 запрос',()=>{if(!confirm('Отправить эти факты и ссылки в Google API? Это спишет одну из 15 попыток. Автоповторов нет.'))return;operate(async()=>{await api({action:'run',id:job.id,confirm:true});notice('Ответ сохранён. Проверьте текст по источникам.');});});
   run.disabled=busy||!state.enabled||b.running||b.remaining===0||b.nextAllowedAt>Date.now();actions.append(run);
  }
  if(job.error)actions.append(button('Скачать диагностику JSON',()=>{
   const blob=new Blob([JSON.stringify({id:job.id,status:job.status,error:job.error,usage:job.usage,diagnostics:job.diagnostics||null},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=job.id+'-diagnostics.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }));
  if(job.status==='draft')actions.append(button('Утвердить без публикации',()=>operate(async()=>{await api({action:'approve',id:job.id});notice('Утверждено. На публичном сайте ничего не изменилось.');})));
  if(job.result)actions.append(button('Скачать черновик JSON',()=>{
   const blob=new Blob([JSON.stringify({id:job.id,status:job.status,input:job.input,result:job.result,usage:job.usage,published:false},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=job.id+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }));
  card.append(actions);root.append(card);
 }
 if(!state.items.length)root.append(node('p','Очередь пуста. Начните с уже проверенных фактов; не перегенерируйте готовые материалы без необходимости.'));
}
async function reload(){try{state=await api();render()}catch(e){state=null;$('budget').textContent='Состояние не подтверждено. Запуски недоступны.';$('jobs').replaceChildren();throw e}}
async function operate(action){if(busy)return;busy=true;$('create').disabled=true;$('refresh').disabled=true;render();notice('Выполняем… Не закрывайте страницу.');try{await action()}catch(e){notice(e.message)}finally{try{await reload()}catch(e){notice(e.message)}busy=false;$('create').disabled=false;$('refresh').disabled=false;render();}}
$('task-form').addEventListener('submit',event=>{event.preventDefault();updateDateLimit();if(!$('task-form').reportValidity())return;operate(async()=>{const input={kind:$('kind').value,subject:$('subject').value,facts:$('facts').value,sources:$('sources').value.split(/\n/).map(s=>s.trim()).filter(Boolean),checkedOn:$('checked-on').value};const response=await api({action:'create',input});notice(response.deduplicated?'Такая задача уже есть. Повтор не создан.':'Задача сохранена. Запрос к ИИ НЕ выполнялся.');});});
$('refresh').onclick=()=>operate(async()=>{notice('Обновлено без обращения к модели.');});
const EDITORIAL_TIME_ZONE='Europe/Minsk';
function editorialDate(now=Date.now()){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:EDITORIAL_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now));
 const part=type=>parts.find(p=>p.type===type).value;return `${part('year')}-${part('month')}-${part('day')}`;
}
function updateDateLimit(){
 const input=$('checked-on');input.max=editorialDate();
 let hint=$('checked-on-zone');if(!hint){hint=node('p',undefined,'small');hint.id='checked-on-zone';input.after(hint)}
 hint.textContent='Дата ручной проверки фактов — Europe/Minsk. Сегодня: '+input.max+'. Будущая дата недопустима.';
}
window.addEventListener('focus',updateDateLimit);
window.addEventListener('pageshow',updateDateLimit);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateDateLimit()});
// Update BEFORE native form validation, including a page left open over midnight.
$('task-form').addEventListener('pointerdown',updateDateLimit,true);
$('task-form').addEventListener('keydown',updateDateLimit,true);
$('checked-on').addEventListener('focus',updateDateLimit);
$('checked-on').addEventListener('input',updateDateLimit);
updateDateLimit();
// No polling and no automatic generation/retry, even after network errors.
reload().catch(e=>notice(e.message));
