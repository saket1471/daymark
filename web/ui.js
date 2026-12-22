"use strict";
const $=s=>document.querySelector(s), modal=$('#modal'), demo=window.DEMO;
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const paths={
 plus:'M12 4v16M4 12h16',note:'M3 4h11M3 10h6M3 16h4M10 21l1-5L20 7l3 3-9 9z',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 inbox:'M3 13l3-9h12l3 9v7H3z M3 13h5l2 3h4l2-3h5',
 parallel:'M3 5h13v4H3z M8 15h13v4H8z',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2',
 chart:'M4 3v18h17 M9 16V9m5 7V5m5 11v-4',
 ai:'M10 3l2.3 6.7L19 12l-6.7 2.3L10 21l-2.3-6.7L1 12l6.7-2.3z M19 2v6m-3-3h6 M20 17v4m-2-2h4',
 folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
 scan:'M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6 M4 14a8 8 0 0 0 14 4l3-3m0 6v-6h-6',
 list:'M9 5h12M9 12h12M9 19h12 M2 4l2 2 3-4M2 11l2 2 3-4M2 18l2 2 3-4',
 active:'M21 12a9 9 0 1 1-9-9m4 1 1 .5m2.6 2.6.4 1 M12 8v4l3 1',
 block:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M6 6l12 12',
 due:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-8 3v3m0 2v.1',
 play:'M6 4l13 8-13 8z',stop:'M5 5h14v14H5z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
 flag:'M5 22V4c6-5 8 5 15 0v10c-7 5-9-5-15 0',
 x:'M6 6l12 12M6 18L18 6',menu:'M3 6h18M3 12h18M3 18h18',
 arrow:'M5 12h14m-6-6 6 6-6 6',download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 check:'M4 12l5 5L20 6',switch:'M4 7h16l-4-4M20 17H4l4 4',back:'M14 6l-6 6 6 6',next:'M10 6l6 6-6 6'
};
const icon=(id,color='currentColor')=>`<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
const brand=`<svg viewBox="0 0 36 36"><rect width="36" height="36" fill="#345bdf" rx="10"/><path d="M8 22l7 6L28 13M8 13l7 6L25 8" fill="none" stroke="#fff" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/></svg>Daymark`;
const nav=[['home','Overview'],['inbox','Review inbox'],['parallel','Parallel tasks'],['clock','Focus log'],['chart','Reports'],['ai','Insights'],['folder','Files']];
const states=['To do','In progress','Blocked','Done'],levels=['Critical','High','Medium','Low'];
const tones=['#dfe5ef','#5376ed','#f2ad4b','#24b193'],palette=['#5777e7','#9660d8','#15a488','#e78a46','#db698d','#2b99b0'];
let S,page='home',project='',period='daily',day='',filter='',priority='',q='',sort='',asc=1,renderKey='',loading=0,busy=false,prepared;
const now=()=>Date.now()/1000;
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const date=x=>typeof x==='number'?new Date(x*1000):new Date(x+'T12:00:00');
const fmt=(x,opts={day:'numeric',month:'short'})=>x?date(x).toLocaleDateString('en-GB',opts):'—';
const stamp=x=>date(x).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const full=x=>fmt(x,{day:'numeric',month:'short',year:'numeric'})+' · '+stamp(x);
const dur=secs=>{const t=Math.max(0,Math.floor(secs));return [Math.floor(t/3600),Math.floor(t%3600/60),t%60].map(x=>String(x).padStart(2,'0')).join(':')};
let projectNames=[];
const projects=()=>projectNames;
const dot=c=>`<i class="dot" style="background:${c}"></i>`;
const proj=p=>`<span class="row cut">${dot(palette[projects().indexOf(p)%palette.length])}<span class="cut" title="${esc(p)}">${esc(p)}</span></span>`;
const late=t=>t.status!=='Done'&&t.due&&t.due<S.today;
const badge=t=>`<span class="badge s${states.indexOf(t.status)}"><i class="dot"></i>${esc(t.status)}</span>`;
const flag=t=>`<span class="flag">${icon('flag',['#c92e51','#e47e3d','#daa030','#6a89b4'][levels.indexOf(t.priority)])}${esc(t.priority)}</span>`;
const options=(arr,value)=>arr.map(x=>`<option ${x===value?'selected':''}>${esc(x)}</option>`).join('');
const empty=s=>`<div class="empty">${s}</div>`;
const btn=(op,text,ic='',key='',cl='')=>`<button class="${cl}" data-op="${op}" data-key="${esc(key)}" ${!text?'aria-label="'+esc(op)+'" title="'+esc(op)+'"':''}>${ic?icon(ic):''}${text}</button>`;
const pickPage=(id)=>nav.find(n=>n[0]===id)?.[1]||'';
function mergedDuration(windows){
 const ranges=windows.map(s=>[Math.max(s.start,S.start),Math.min(s.end??now(),S.end)])
    .filter(([a,b])=>a<b).sort((a,b)=>a[0]-b[0]);
 let total=0,until=-Infinity;
 for(const [a,b] of ranges){
   total+=Math.max(0,b-Math.max(a,until));
   until=Math.max(until,b);
 }
 return total;
}
function summary(){
 const sw=S.sessions.filter(s=>s.start>=S.start&&s.switch);
 const seconds=mergedDuration(S.sessions),manual=mergedDuration(S.manual),total=mergedDuration([...S.manual,...S.sessions]);
 return {count:sw.length,cross:sw.filter(s=>s.crossproject).length,seconds,manual,total,
   overlap:Math.max(0,seconds+manual-total)};
}
const updateRows=()=>S.updates.filter(u=>u.ts>=S.start&&u.ts<S.end);
function historyList(list,withTask=false){
 return list.map(u=>`<div class="journal"><div class="spread"><small>${full(u.ts)}</small>${u.progress==null?'':`<span class="badge s1">${u.progress}%</span>`}</div>${withTask?`<h3 class="long">${esc(u.project)} · ${esc(u.title)}</h3>`:''}<p class="long noteText">${esc(u.note)}</p></div>`).join('');
}
function opensUpdate(t){
 const list=S.updates.filter(u=>u.key===t.key);
 popup('Quick update',`<div class="stack">
 <div class="spread">${proj(t.project)}${badge(t)}</div>
 <h2 class="long">${esc(t.title)}</h2>
 <label>Note<textarea id="newNote" rows="3" maxlength="4000" autofocus placeholder="What changed? Any next steps?"></textarea></label>
 ${t.status==='Done'?'<small>Completed · 100%</small>':`<div class="spread wrap"><label>Progress (%)<input id="newProgress" type="number" inputmode="numeric" min="0" max="100" step="1" placeholder="${t.progress==null?'0–100':t.progress+'% now'}"></label>
 <div class="actions">${[25,50,75,100].map(n=>btn('percent',n+'%','',n)).join('')}</div></div>
 <small>Note or percentage is enough. 100% leaves the task status unchanged.</small>`}
 <div id="saveError" role="alert" class="late"></div>
 <div class="spread wrap"><small>Daymark only · Ctrl + Enter to save</small>${btn('postUpdate','Save update','check',t.key,'primary')}</div>
 ${list.length?`<div><h3>Update history · ${list.length}</h3>${historyList(list)}</div>`:''}
 </div>`);
 modal.scrollTop=0;
 $('#newNote').focus();
}
const localMinute=ts=>iso(date(ts))+'T'+[date(ts).getHours(),date(ts).getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
const timeValue=id=>new Date($(id).value).getTime()/1000;
function showLength(){
 const a=timeValue('#fromTime'),b=timeValue('#toTime');
 $('#length').textContent=b>a?dur(b-a):'Check range';
}
function windowPreset(minutes){
 const b=Math.floor(now()/60)*60;
 $('#fromTime').value=localMinute(b-minutes*60);
 $('#toTime').value=localMinute(b);
 showLength();
 $('#timeNote').focus();
}
function opensTime(entry){
 const end=entry?.end??Math.floor(now()/60)*60,start=entry?.start??end-1800;
 popup(entry?'Edit time entry':'Log time',`<div class="stack">
 <div class="spread"><h3><span class="number">1</span> Select a time window</h3><span id="length" class="badge s1">${dur(end-start)}</span></div>
 <div class="presets">${[15,30,45,60].map(n=>btn('preset','Last '+n+'m','',n)).join('')}</div>
 <div class="timeRange"><label>From<input type="datetime-local" id="fromTime" value="${localMinute(start)}"></label><label>To<input type="datetime-local" id="toTime" value="${localMinute(end)}"></label></div>
 <label><h3><span class="number">2</span> Add a note</h3><textarea rows="3" id="timeNote" maxlength="4000" placeholder="Meeting with the release team, agreed on UAT dates">${esc(entry?.note)}</textarea></label>
 <div id="saveError" role="alert" class="late"></div>
 <div class="spread wrap">${entry?btn('removeTime','Delete entry','',entry.id,'danger'):'<small>No project or task required</small>'}${btn('saveTime','3 · Save time','check',entry?.id??'','primary')}</div>
 </div>`);
 modal.scrollTop=0;
}
function timePanel(){
 const stats=summary();
 return `<div class="card pad stack"><div class="spread wrap"><h2>Ad hoc time · ${dur(stats.manual)}</h2>${btn('logTime','Log time','plus')}</div>
 <div>${S.manual.map(m=>`<div class="entry"><div class="grow long"><h3 class="noteText">${esc(m.note)}</h3><div class="sub">${full(m.start)} – ${iso(date(m.start))===iso(date(m.end))?stamp(m.end):full(m.end)}</div></div><strong>${dur(mergedDuration([m]))}</strong>${btn('logTime','Edit','',m.id,'plain link')}</div>`).join('')||empty('Log a meeting, interruption or other work without starting a timer.')}</div>
 <div class="spread wrap"><h3>Combined focus and ad hoc time</h3><strong>${dur(stats.total)}</strong></div>
 <small>Overlaps count once in the combined total. Times are clipped to the selected period.${stats.overlap>=1?' Shared time between focus and ad hoc entries was '+dur(stats.overlap)+'.':''}</small></div>`;
}
async function saveQuick(op,key){
 const data={op};
 if(op==='postUpdate'){
    const field=$('#newProgress');
    data.key=key;
    data.note=$('#newNote').value.trim();
    if(field?.validity?.badInput)throw Error('Enter a whole percentage from 0 to 100.');
    data.progress=field?.value?Number(field.value):null;
    if(data.progress!==null&&(!Number.isInteger(data.progress)||data.progress<0||data.progress>100))throw Error('Enter a whole percentage from 0 to 100.');
    if(!data.note&&data.progress===null)throw Error('Add a note or set a percentage.');
 }else{
    if(key)data.id=Number(key);
    if(op==='removeTime'){
       if(!confirm('Delete this time entry?'))return;
    }else{
       data.start=timeValue('#fromTime');data.end=timeValue('#toTime');data.note=$('#timeNote').value.trim();
       if(!(data.start>0&&data.end>data.start&&data.end<=now()))throw Error('Select a past start and end, with the end after the start.');
       if(!data.note)throw Error('Add a short note before saving.');
       if(S.manual.some(m=>m.id!==data.id&&m.start===data.start&&m.end===data.end&&m.note===data.note))throw Error('This exact entry is already saved.');
    }
 }
 busy=true;
 try{
    await request(data);
    modal.close();
    if(op==='saveTime'&&['chart','clock'].includes(page)&&(data.start>=S.end||data.end<=S.start))day=iso(date(data.start));
    await refresh(true);
    toast(op==='postUpdate'?'Task updated':op==='removeTime'?'Time entry deleted':'Saved '+dur(data.end-data.start)+' in Focus log');
 }finally{busy=false}
}
document.addEventListener('keydown',e=>{
 if(modal.open&&(e.ctrlKey||e.metaKey)&&e.key==='Enter'){
    const save=modal.querySelector('button[data-op="postUpdate"],button[data-op="saveTime"]');
    if(save){e.preventDefault();save.click()}
 }
});

function toast(s){$('#toast').textContent=s;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',4300)}
function popup(title,html){modal.innerHTML=`<div class="spread"><h2 class="long">${esc(title)}</h2>${btn('close','','x','','plain')}</div>${html}`;if(!modal.open)modal.showModal()}
function go(id,p=''){page=id;project=p;q=priority=filter=sort=day='';period=id==='chart'?'weekly':'daily';$('#rail').classList.remove('show');modal.close();window.scrollTo(0,0);refresh(true)}
async function request(data){
 if(demo)return demo.action(data);
 const r=await fetch('/action',{method:'POST',headers:{'Content-Type':'application/json','X-Daymark':$('meta[name=token]').content},body:JSON.stringify(data)});
 const result=await r.json();if(!r.ok)throw Error(result.error||'Restart the dashboard');return result;
}
async function refresh(force=false){
 const ticket=++loading;
 try{
 const next=demo?demo.state(period,day):await (await fetch('/state?period='+period+'&day='+day)).json();
 if(ticket!==loading)return;
 if(!next.tasks)throw Error(next.error||'Unavailable');
 const signature=JSON.stringify({...next,last:null});
 S=next;
 if(force||renderKey!==signature){renderKey=signature;render()}else updateClock();
 }catch(e){$('#alerts').innerHTML='<div class="notice">Cannot reach Daymark. Reopen the launcher and refresh. '+esc(e.message)+'</div>';renderKey='';if($('#health'))$('#health').textContent='Disconnected'}
}
function updateClock(){
 document.querySelectorAll('[data-timer]').forEach(el=>el.textContent=dur(S.focus?now()-S.focus.start:summary().seconds));
 if($('#scanned'))$('#scanned').textContent=S.last?'Last scan '+stamp(S.last):'No scan yet';
}
function render(){
 projectNames=[...new Set([...S.tasks,...S.files].map(t=>t.project))].sort((a,b)=>a.localeCompare(b));
 const projs=projects();
 $('#rail').innerHTML=`<div class="brand">${brand}${btn('menu','','x','','menu plain')}</div>
 <div class="caption">Workspace</div><nav>${nav.map(([id,title])=>btn('nav',title+(id==='inbox'&&S.inbox.length?`<span class="count blue">${S.inbox.length}</span>`:''),id,id,page===id&&!project?'active':'')).join('')}</nav>
 <div class="projects"><div class="caption">Projects</div><nav>${projs.map(p=>btn('project',proj(p)+`<span class="count">${S.tasks.filter(t=>t.project===p&&t.status!=='Done').length}</span>`,'',p,project===p?'active':'')).join('')}</nav></div>
 <div class="foot"><div class="row"><i class="live" style="${S.error?'background:#de885d':''}"></i><span id="health">${demo?'Sample workspace':S.error?'Scan issue':'Watching folder'}</span></div><div class="sub cut" style="margin:7px 0" title="${esc(S.root)}">${esc(S.root)}</div><small>${demo?'Interactive preview':'Scans every '+S.interval+' seconds'}</small></div>`;
 $('#head').innerHTML=`<div class="row grow">${btn('menu','','menu','','menu')}<div class="grow"><h1 class="cut">${esc(project||pickPage(page))}</h1><p>${fmt(S.today,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p></div></div>
 <div class="row topActions">${S.focus&&page!=='home'?btn('stop','<span data-timer></span>','stop'):''}<small class="hide-sm" id="scanned"></small>${btn('logTime','Log time','plus','','logButton')}${btn('scan',demo?'Demo scan':'Scan now','scan','','primary')}</div>`;
 $('#alerts').innerHTML=(demo?'<div class="notice info">Interactive sample · Changes reset on reload. Install the Windows app to scan your folder or use Claude.</div>':'')+(S.error?`<div class="notice">${esc(S.error)}</div>`:'')+(S.warnings.length?`<details class="notice"><summary>${S.warnings.length} scan warnings</summary>${S.warnings.map(esc).join('<br>')}</details>`:'');
 $('#content').innerHTML=({home,parallel,inbox,clock,chart,ai,folder})[page]();updateClock();
}
const metric=(label,value,ic,tone,key)=>`<${key?'button data-op="metric" data-key="'+key+'"':'div'} class="card metric"><div class="ico" style="background:${tone}15;color:${tone}">${icon(ic)}</div><div><strong>${value}</strong><span>${label}</span></div></${key?'button':'div'}>`;
const data=()=>S.tasks.filter(t=>!project||t.project===project);
function home(){
 let tasks=data(),ps=project?[project]:projects(),ns=s=>tasks.filter(t=>t.status===s).length;
 return `<div class="stats">${metric('Total tasks',tasks.length,'list','#7355d3','All')+metric('In progress',ns('In progress'),'active','#3559da','In progress')+metric('Blocked',ns('Blocked'),'block','#c9760d','Blocked')+metric('Overdue',tasks.filter(late).length,'due','#d43f60','Overdue')}</div>
 <div class="mid"><div class="card pad"><div class="spread wrap"><h2>Project progress</h2><div class="legend">${[3,1,2,0].map(i=>`<span>${dot(tones[i])}${states[i]}</span>`).join('')}</div></div>
 <div class="progress">${ps.map(p=>{const rows=tasks.filter(t=>t.project===p),num=i=>rows.filter(t=>t.status===states[i]).length;return `<div class="prow">${btn('project',proj(p),'',p,'plain')}<div class="bar" title="${states.map((s,i)=>num(i)+' '+s).join(' · ')}">${[3,1,2,0].filter(num).map(i=>`<div style="flex:${num(i)};background:${tones[i]}"></div>`).join('')}</div><small>${num(3)} / ${rows.length} ✓</small></div>`}).join('')||empty('No project files found.')}</div></div>
 ${focusCard()}</div>
 ${tasks.length?'':`<div class="card pad stack"><h2>Start with your notes</h2><p>Review likely actions in the inbox, or open Files and extract tasks from a note with Claude. A checkbox under a Tasks heading will appear here automatically.</p><div class="actions">${btn('nav','Review inbox','inbox','inbox','primary')+btn('nav','Browse files','folder','folder')}</div></div>`}
 <div class="card"><div class="spread thead"><h2>Tasks <span class="count" id="num"></span></h2><div class="tools"><div class="search">${icon('search')}<input type="search" id="query" placeholder="Search tasks…" value="${esc(q)}" aria-label="Search tasks"></div><select id="status" aria-label="Status"><option value="">All statuses</option>${options([...states,'Overdue'],filter)}</select><select id="priority" aria-label="Priority"><option value="">All priorities</option>${options(levels,priority)}</select></div></div><div id="rows" class="scroll">${rows()}</div></div>`;
}
function focusCard(){
 const f=S.focus;
 return `<div class="card pad focus"><svg viewBox="0 0 400 210" preserveAspectRatio="none" class="wave">${Array.from({length:25},(_,i)=>`<path d="M 75 ${265-i*2} Q ${260+i*2} ${235-i*7} ${280+i*3} ${102-i*2} T 460 ${30-i*4}" stroke="#8dbaff" stroke-width="1" fill="none" opacity=".21"/>`).join('')}</svg>
 <div class="spread"><h2>${icon('clock')} ${f?'Focusing now':'Focus today'}</h2>${btn('nav','Focus log','arrow','clock','plain')}</div>
 <div><div class="clock" data-timer></div><div class="cut"><small>${f?esc(f.title):S.sessions.length?S.sessions.length+' focus sessions':'No focus sessions yet'}</small></div></div>
 <div class="spread wrap">${btn(f?'stop':'pick',f?'Stop focus':'Start focus',f?'stop':'play','','focusbtn')}<span class="switch">${summary().count} switches today</span></div></div>`;
}
function focusBtn(t){
 const active=S.focus?.key===t.key;
 return t.status==='Done'?'':btn(active?'stop':'focus','',active?'stop':'play',t.key,'plain '+(active?'link':''));
}
function rows(){
 let items=data().filter(t=>(!priority||priority===t.priority)&&(!filter||(filter==='Overdue'?late(t):t.status===filter))&&[t.title,t.id,t.project,t.path].join(' ').toLowerCase().includes(q.toLowerCase()));
 const rank=t=>[1,2,0,3].indexOf(states.indexOf(t.status)),prio=t=>levels.indexOf(t.priority);
 items.sort((a,b)=>sort?asc*(sort==='priority'?prio(a)-prio(b):sort==='updated'?a.updated-b.updated:String(a[sort]||'~').localeCompare(b[sort]||'~')):rank(a)-rank(b)||prio(a)-prio(b)||(a.due||'~').localeCompare(b.due||'~'));
 queueMicrotask(()=>{if($('#num'))$('#num').textContent=items.length});
 if(!items.length)return empty('No tasks match this view.');
 return `<table><thead><tr>${[['title','Task'],['project','Project'],['status','Status'],['priority','Priority'],['due','Due date'],['updated','Updated']].map(([k,label])=>`<th>${btn('sort',label+(sort===k?asc>0?' ↑':' ↓':''),'',k,'plain')}</th>`).join('')}<th>Focus</th></tr></thead><tbody>${items.map(t=>`<tr><td>${btn('detail',esc(t.title),'',t.key,'plain title')}${t.progress!=null&&t.status!=='Done'?` <small>${t.progress}%</small>`:''}<div>${btn('quick','Update','note',t.key,'plain link addNote')}</div></td><td>${proj(t.project)}</td><td>${badge(t)}</td><td>${flag(t)}</td><td class="${late(t)?'late':''}" title="${esc(t.due)}">${t.due===S.today?'Today':fmt(t.due)}</td><td class="mute" title="${full(t.updated)}">${iso(date(t.updated))===S.today?stamp(t.updated):fmt(t.updated)}</td><td>${focusBtn(t)}</td></tr>`).join('')}</tbody></table>`;
}
function taskRow(t){return `<div class="entry"><div class="grow long">${btn('detail',esc(t.title),'',t.key,'plain title')}<div class="sub">${esc(t.project)} · ${esc(t.priority)} · ${t.due?'Due '+fmt(t.due):'No due date'}</div></div>${badge(t)}${btn('quick','Update','note',t.key,'plain link')}${focusBtn(t)}</div>`}
function parallel(){
 const active=S.tasks.filter(t=>t.status==='In progress'),blocked=S.tasks.filter(t=>t.status==='Blocked');
 return `<div class="sub">These tasks are marked in progress at the same time. A single focus timer tracks what you are working on.</div><div class="grid">${projects().map(p=>{const list=active.filter(t=>t.project===p);return list.length?`<div class="card pad"><div class="spread"><h2>${proj(p)}</h2><span class="count">${list.length}</span></div>${list.map(taskRow).join('')}</div>`:''}).join('')||empty('No tasks in progress.')}</div><div class="card pad"><h2>Waiting on a blocker</h2>${blocked.map(taskRow).join('')||empty('No blockers.')}</div>`;
}
function inbox(){
 return `<div class="spread wrap"><div class="grow">${S.inbox.length} suggestions · Review the evidence before adding a task.</div>${S.hidden?btn('reset','Restore dismissed') : ''}${btn('nav','Extract from a note','ai','folder')}</div><div class="grid">${S.inbox.map(t=>`<div class="card pad stack"><div class="spread">${proj(t.project)}<span class="badge">${esc(t.origin)}</span></div><h3 class="long">${esc(t.title)}</h3>${t.target?esc(t.previous+" → "+t.status):""}<div class="quote">${esc(t.quote)}</div><small class="long">${esc(t.path)} · line ${t.line}</small><div class="actions">${btn('review','Review task','check',t.key,'primary')+btn('hide','Dismiss','x',t.key)}</div></div>`).join('')||empty('Inbox clear. Use Files to review unstructured notes.')}</div>`;
}

function range(){
 return `<div class="spread wrap"><div class="segment">${['daily','weekly','monthly'].map(x=>btn('period',x[0].toUpperCase()+x.slice(1),'',x,period===x?'active':'')).join('')}</div><div class="actions">${btn('prev','','back')}<input aria-label="Report date" type="date" id="date" value="${day||S.today}">${btn('next','','next')}${btn('today','Today')}</div></div>`;
}
function edits(){
 const buckets=new Map(),moves=[];
 for(const e of S.events.filter(e=>e.kind.startsWith("File")).reverse()){
   if(!buckets.has(e.ts))buckets.set(e.ts,new Set());
   buckets.get(e.ts).add(e.project);
 }
 let prev;
 for(const [ts,values] of buckets){
   if(values.size!==1){prev=null;continue}
   const project=Array.from(values)[0];
   if(prev&&ts-prev.ts<=1800&&prev.project!==project)moves.unshift({ts,from:prev.project,to:project});
   prev={ts,project};
 }
 return moves;
}
function clock(){
 const stat=summary();
 return `${range()}<div class="card pad stack"><div class="spread wrap"><h2>${S.first} — ${S.lastDay}</h2>${btn('pick',S.focus?'Switch task':'Start focus','play','','primary')}</div>
 <div class="tools">${metric('Focus time',dur(stat.seconds),'clock','#3559da')+metric('Task switches',stat.count,'switch','#7355d3')+metric('Across projects',stat.cross,'folder','#159578')}</div>
 <div>${S.sessions.map(s=>`<div class="entry"><div class="sub">${fmt(s.start)}<br>${stamp(s.start)}</div><div class="grow long"><h3>${esc(s.title)}</h3><small>${esc(s.project)} · ${s.start<S.start?'Continued':s.crossproject?'Project switch':s.switch?'Task switch':'Started'}</small></div><div>${dur(Math.min(s.end??now(),S.end)-Math.max(s.start,S.start))}</div>${!s.end?btn('stop','Stop','stop'):''}</div>`).join('')||empty('No sessions in this period.')}</div>
 <p class="sub">Press play on another task while a timer is running to record a switch. Stopping first ends the session. Elapsed time includes idle time. Sessions crossing midnight are split for reporting.</p></div>
 ${timePanel()}<div class="card pad stack"><h2>Possible project switches · ${edits().length}</h2><small>Estimated from consecutive single-project file changes within 30 minutes. Background saves can cause false positives. These estimates stay separate from your focus totals.</small>
 <div>${edits().map(e=>`<div class="entry"><small>${full(e.ts)}</small>${proj(e.from)}${icon('arrow')}${proj(e.to)}</div>`).join('')||empty('No cross-project edit activity recorded.')}</div></div>`;
}
function report(){
 const events=S.events.filter(e=>!e.kind.startsWith('File')),files=S.events.filter(e=>e.kind.startsWith('File'));
 const stat=summary();
 const groups=['Completed','Added','Updated','Removed'].map(k=>[k,events.filter(e=>e.kind===k)]);
 const lines=['# '+period+' review · '+S.first+' to '+S.lastDay,'','Tracking began '+full(S.since),'Focus '+dur(stat.seconds)+' | Task switches '+stat.count+' | Project switches '+stat.cross,'File changes '+files.length,'Possible project switches from edits (estimate) '+edits().length,''];
 for(const [k,list] of groups)lines.push('## '+k+' ('+list.length+')',...list.map(e=>'- '+full(e.ts)+' · '+e.project+' · '+e.title+' · '+e.detail),'');
 lines.push('## Time summary','Focus '+dur(stat.seconds)+' | Ad hoc '+dur(stat.manual)+' | Combined '+dur(stat.total)+' (overlaps counted once)','',
  '## Ad hoc entries',...S.manual.map(m=>'- '+full(m.start)+' – '+full(m.end)+' · '+dur(mergedDuration([m]))+' · '+m.note.replaceAll('\n','\n  ')),'',
  '## Task updates',...updateRows().map(u=>'- '+full(u.ts)+' · '+u.project+' · '+u.title+(u.progress==null?'':' · '+u.progress+'%')+' · '+u.note.replaceAll('\n','\n  ')),'');
 lines.push('## Focus sessions',...S.sessions.map(s=>'- '+full(s.start)+' · '+s.project+' · '+s.title+' · '+dur(Math.min(s.end??now(),S.end)-Math.max(s.start,S.start))),'','## File history',...files.map(e=>'- '+full(e.ts)+' · '+e.kind+' · '+e.title));
 return {groups,files,stat,lines};
}
function chart(){
 const {groups,files,stat}=report();
 const entry=e=>`<div class="entry"><div class="grow long"><h3>${esc(e.title)}</h3><div class="sub">${esc(e.project)} · ${esc(e.detail||e.kind)}</div></div><small>${full(e.ts)}</small></div>`;
 return `${range()}<div class="card pad stack"><div class="spread wrap"><h2>${S.first} — ${S.lastDay}</h2><div class="actions">${btn('preview','Claude review','ai')+btn('export','Export Markdown','download','','primary')}</div></div>
 <div class="stats">${metric('Completions',groups[0][1].length,'check','#159578')+metric('File changes',files.length,'folder','#3559da')+metric('Focus time',dur(stat.seconds),'clock','#7355d3')+metric('Switches',stat.count,'switch','#b06413')}</div>
 <small>Tracking began ${full(S.since)}. The initial import is a baseline. Counts reflect observed changes, including repeated completions.</small></div>
 ${timePanel()}
 <div class="card pad"><h2>Task updates · ${updateRows().length}</h2>${historyList(updateRows(),true)||empty('No quick updates in this period.')}</div>
 <div class="grid">${groups.map(([name,list])=>`<div class="card pad"><h2>${name} · ${list.length}</h2>${list.map(entry).join('')||empty('No changes recorded.')}</div>`).join('')}</div>
 <details class="card pad"><summary>File activity · ${files.length}</summary>${files.map(entry).join('')}</details>`;
}
function ai(){
 const blocked=S.tasks.filter(t=>t.status==='Blocked'),over=S.tasks.filter(late),active=S.tasks.filter(t=>t.status==='In progress');
 return `<div class="card pad stack"><h2>Local summary</h2><p>${active.length} tasks in progress across ${new Set(active.map(t=>t.project)).size} projects. ${over.length} overdue and ${blocked.length} blocked.</p><div>${[...new Set([...over,...blocked])].map(taskRow).join('')}</div></div>
 <div class="card pad stack"><div class="spread wrap"><h2>${icon('ai')} Claude Code</h2><span class="badge">${S.auto?'Automatic reviews on':'Manual reviews'}</span></div>
 <p>Review progress, blockers and next steps. Use Reports to choose another period. For unstructured notes, select a file in Files.</p>
 <p class="sub">${S.claude?'CLI found. Check the prompt before sending.':'Claude CLI unavailable. Install and sign in to Claude Code, then restart Daymark.'} The CLI uses your configured model provider. Usage charges may apply.</p>
 ${S.aiError?`<div class="notice">${esc(S.aiError)}</div>`:''}<div>${btn('preview','Preview weekly review','ai','','primary')}</div></div>
 ${S.insights.map(r=>`<div class="card pad stack"><h2>${esc(r.period)} review · ${full(r.ts)}</h2><div class="quote">${esc(r.text)}</div></div>`).join('')}`;
}
function folder(){
 return `<div class="card pad stack"><div class="spread wrap"><h2>${S.files.length} files</h2><div class="search">${icon('search')}<input type="search" placeholder="Find a file…" id="filequery" aria-label="Search files"></div></div>
 <p class="sub long">${esc(S.root)} · Each first-level folder is a project. Attachments are tracked by metadata only.</p>
 <details><summary>How to separate tasks and details</summary><p>Use TASKS.md, TODO.md, a name ending in .tasks.md, or a Tasks heading. Add kind: details inside a front matter block to exclude a note from automatic task detection.</p><pre>- [/] Draft plan @id(P-1) @priority(high) @due(2027-02-15)
- [!] Await sign-off
- [ ] Send plan
- [x] Book room</pre></details>
 <div class="sub">Claude watches · ${S.watched.length}. Each selected note is sent on change, up to one note every 5 minutes across this folder.</div>
 ${S.watched.map(path=>`<div class="spread"><span class="long">${esc(path)}</span>${btn('unwatch','Stop watching','x',path)}</div>`).join('')}
 <div id="filelist">${fileRows('')}</div></div>`;
}
function fileRows(value){
 return S.files.filter(f=>f.path.toLowerCase().includes(value.toLowerCase())).map(f=>`<div class="entry"><div class="grow long"><h3>${esc(f.path)}</h3><small>${full(f.mtime)} · ${f.count} tasks</small></div><span class="badge">${f.role}</span>${f.role!=='Attachment'?btn('extract','Extract','ai',f.path):''}</div>`).join('')||empty('No matching files.');
}
function detail(t,review=false){
 const editable=review||t.origin==='Inbox';
 const linked=S.files.filter(f=>f.project===t.project&&t.id&&f.links.includes(t.id));
 popup(review?t.target?'Review status change':'Review suggestion':'Task details',`<div class="stack">
 <div class="spread">${proj(t.project)}${badge(t)}</div>${editable?`<label>Task<input id="titleEdit" value="${esc(t.title)}"></label><div class="actions"><label>Status<select id="statusEdit">${options(states,t.status)}</select></label><label>Priority<select id="priorityEdit">${options(levels,t.priority)}</select></label><label>Due<input type="date" id="dueEdit" value="${esc(t.due)}"></label></div><div class="quote">${esc(t.quote)}</div><small>Saved in Daymark. Claude can suggest status changes when you extract this note again.</small>`:
 `<h2 class="long">${esc(t.title)}</h2><div class="spread">${flag(t)}<span>Due ${esc(t.due||'—')}</span><span>Progress ${t.progress==null?'—':t.progress+'%'}</span></div><p>Update this task in the source using [ ], [/], [!] or [x].</p>`}
 <div class="quote">${esc(t.path)} · line ${t.line}${t.id?' · '+esc(t.id):''}${t.updated?'<br>Last update '+full(t.updated):''}</div>
 ${linked.map(f=>`<div class="sub long">Linked note · ${esc(f.path)}</div>`).join('')}
 ${!review?`<div class="spread"><h3>Task updates</h3>${btn('quick','Quick update','note',t.key,'primary')}</div>${historyList(S.updates.filter(u=>u.key===t.key).slice(0,3))}`:''}
 <div class="actions">${editable?btn(review?'accept':'edit',review?t.target?'Apply update':'Add task':'Save','check',t.key,'primary'):''}${!review&&t.status!=='Done'?btn(S.focus?.key===t.key?'stop':'focus',S.focus?.key===t.key?'Stop focus':'Focus',S.focus?.key===t.key?'stop':'play',t.key):''}${!review&&editable?btn('archive','Archive','',t.key,'danger'):''}</div></div>`);
}
async function handle(op,key){
 if(op==='quick')return opensUpdate(S.tasks.find(t=>t.key===key));
 if(op==='logTime')return opensTime(S.manual.find(m=>String(m.id)===key));
 if(op==='percent'){$('#newProgress').value=key;return}
 if(op==='preset')return windowPreset(Number(key));
 if(['postUpdate','saveTime','removeTime'].includes(op)){
    if(busy)return;
    try{await saveQuick(op,key)}catch(error){if(modal.open)$('#saveError').textContent=error.message;else toast(error.message)}
    return;
 }
 if(op==='menu')return $('#rail').classList.toggle('show');
 if(op==='close')return modal.close();
 if(op==='nav')return go(key);
 if(op==='project')return go('home',key);
 if(op==='metric'){filter=key==='All'?'':key;q=priority='';render();$('#rows').scrollIntoView({behavior:'smooth',block:'nearest'});return}
 if(op==='sort'){asc=sort===key?-asc:1;sort=key;$('#rows').innerHTML=rows();return}
 if(op==='detail'||op==='review')return detail((op==='detail'?S.tasks:S.inbox).find(t=>t.key===key),op==='review');
 if(op==='pick')return popup('Choose a task',S.tasks.filter(t=>t.status!=='Done').map(taskRow).join('')||empty('No open tasks.'));
 if(['period','today','prev','next'].includes(op)){
   if(op==='period')period=key;
   else day=op==='today'?'':iso(date(op==='prev'?S.start-3600:S.end+3600));
   return refresh(true);
 }
 if(op==='export'){
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([report().lines.join('\n')],{type:'text/markdown'}));a.download='Daymark-'+period+'-'+S.first+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return;
 }
 if(busy)return toast('Another request is running.');
 if(op==='preview'||op==='extract'){
   const data={op:'preview',period:page==='ai'?'weekly':period,day,path:op==='extract'?key:''};
   const out=await request(data);
   prepared={...data,op:'analyze',check:out.check};
   return popup('Review before sending',`<div class="stack"><p>${op==='extract'?'The first 16,000 characters and titles and statuses of tasks accepted from this note will be shared. Suggestions require review.':'This sends the task summary and recent changes.'} Only send data approved for your Claude provider. Charges may apply.</p><pre>${esc(out.prompt)}</pre>${S.claude?btn('analyze','Send to Claude','ai','','primary')+(data.path&&!S.watched.includes(data.path)?btn('watch','Watch this note with Claude','scan'):''):'<small>Claude Code is unavailable here. No data sent.</small>'}</div>`);
 }
 let data=op==='analyze'?prepared:{op,key};
 if(['accept','edit'].includes(op))for(const field of ['title','priority','status','due'])data[field]=$('#'+field+'Edit').value;
 if(op==='archive'&&!confirm('Archive this local task? The source note stays unchanged.'))return;
 if(op==='watch'){
    if(!confirm('Automatically send this note and future content at this path (first 16,000 characters), plus titles and statuses of accepted tasks from this note, to the configured Claude provider on changes? Usage may be billed. Stop anytime in Files.'))return;
    data={op,key:prepared.path,check:prepared.check}
 }
 if(op==='analyze'){modal.close();toast('Waiting for Claude…')}
 try{
   busy=true;
   const out=await request(data);
   modal.close();
   if(out.message)toast(out.message);
   if(op==='analyze')return go(data.path?'inbox':'ai');
   await refresh(true);
 }finally{busy=false}
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-op]');
 if(!button){if(!e.target.closest('aside'))$('#rail').classList.remove('show');return}
 handle(button.dataset.op,button.dataset.key).catch(err=>{if(modal.open)modal.close();toast(err.message)});
});
document.addEventListener('input',e=>{
 const id=e.target.id;
 if(id==='fromTime'||id==='toTime')showLength();
 if(id==='query'){q=e.target.value;$('#rows').innerHTML=rows()}
 if(id==='filequery')$('#filelist').innerHTML=fileRows(e.target.value);
});
document.addEventListener('change',e=>{
 const id=e.target.id;
 if(id==='status'||id==='priority'){filter=$('#status').value;priority=$('#priority').value;$('#rows').innerHTML=rows()}
 if(id==='date'){day=e.target.value;refresh(true)}
});
refresh(true);setInterval(()=>{if(S)updateClock()},1000);
setInterval(()=>{if(!demo&&!modal.open&&!busy&&!document.hidden&&!['INPUT','SELECT'].includes(document.activeElement.tagName))refresh()},5000);
