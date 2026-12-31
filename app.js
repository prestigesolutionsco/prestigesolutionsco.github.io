(function(){
'use strict';
var URL_='https://benigopjnwlmhibudjgk.supabase.co',KEY='sb_publishable_vhUkZKmzQkcjrj7nxT6EaA_ARNbWvyj',STORE='psc-session';
var AI_NOTE='This is AI. Do not share private info. Google may use and review what you say or type here.';
var $=function(i){return document.getElementById(i)};
function el(t,x,c){var e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e}
function btn(x,fn,c){var b=el('button',x,c||'btn');b.type='button';b.onclick=fn;return b}
function session(){try{return JSON.parse(sessionStorage.getItem(STORE))}catch(e){return null}}
function keep(s){s.expires_at=s.expires_at||Math.floor(Date.now()/1000)+s.expires_in;sessionStorage.setItem(STORE,JSON.stringify(s))}
async function token(){
  var s=session();if(!s)return null;
  if(s.expires_at*1000-Date.now()>60000)return s.access_token;
  var r=await fetch(URL_+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:s.refresh_token})});
  if(!r.ok)return (session()||s).access_token;
  var n=await r.json();if(session())keep(n);return n.access_token}
async function post(path,body,t,method){
  var h={apikey:KEY,'Content-Type':'application/json'};if(t)h.Authorization='Bearer '+t;
  var r=await fetch(URL_+path,{method:method||'POST',headers:h,body:JSON.stringify(body)});
  var j=await r.json().catch(function(){return null});
  if(!r.ok){var e=Error((j&&(j.error_description||j.msg||j.error||(j.code==='P0001'&&j.message)))||'Could not reach the call desk. Check your internet or sign in again.');e.status=r.status;throw e}
  return j}
async function rpc(op,a){var t=await token();if(!t)throw Error('Sign in first.');return post('/rest/v1/rpc/psc',{op:op,a:a||{}},t)}
async function api(body){var t=await token();if(!t)throw Error('Sign in first.');return post('/functions/v1/psc-api',body,t)}

var me=null,paused=sessionStorage.getItem('psc_paused')==='1',live=null,timer=null,running=false,ringer=null,ctx=null,rec=null,shown='',hang=null,title=document.title,pop=$('pop'),lastLog='';
function when(t){return new Date(t).toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}

/* views */
function view(){
  var v=(location.hash||'#home').slice(1);if(!$('v-'+v))v='home';
  if(v==='team'&&!(me&&me.boss))v='portal';
  ['home','about','services','departments','portal','careers','contact','hq','policies','desk','log','team','order','track','orders','wallet','shop'].forEach(function(n){$('v-'+n).hidden=n!==v});
  $('menu').classList.remove('open');$('mb').setAttribute('aria-expanded','false');
  if(v==='careers'||v==='contact')pub();if(v==='order'||v==='portal'||v==='shop')loadBank();if(v==='orders')loadOrders(true);if(me&&['portal','departments','hq','careers'].indexOf(v)>=0)loadHq();
  Array.prototype.forEach.call(document.querySelectorAll('nav a'),function(a){a.classList.toggle('on',a.dataset.v===v)});
  if(v==='team')seats();if(v==='log'||v==='desk')drawLog();document.title=pageTitle();window.scrollTo(0,0)}
function pageTitle(){return location.hash==='#portal'?'Prestige Portal':title}
window.addEventListener('hashchange',view);

/* sign in */
function idOf(seat){return 'PSC-'+(1000+(seat||0))}
$('by').onchange=function(){var id=this.value==='id';$('who-row').hidden=id;$('id-row').hidden=!id;$('who').required=!id;$('idn').required=id;$('le').textContent=''};
var people=[];
async function names(){
  try{people=await post('/rest/v1/rpc/psc_names',{})}catch(e){$('le').textContent=e.message;return}
  var opts=[['','Choose your name']].concat(people.map(function(p){return[p.login,p.name+' (seat '+p.seat+')']}),[['owner','Joshua Samuel (owner)']]);
  $('who').replaceChildren.apply($('who'),opts.map(function(o){var x=el('option',o[1]);x.value=o[0];return x}))}
$('lf').onsubmit=async function(e){
  e.preventDefault();$('le').textContent='Signing in...';
  var who=$('who').value,pw=$('pw').value;
  if($('by').value==='id'){var n=/^\s*(?:PSC[- ]?)?(\d{4})\s*$/i.exec($('idn').value),p=n&&people.filter(function(x){return 1000+x.seat===+n[1]})[0];who=p?p.login:n&&+n[1]===1000?'owner':'';if(!who){$('le').textContent='Wrong ID number or password.';return}}
  var email=who;
  if(who==='owner')email='josh@pmc.example';
  if(new TextEncoder().encode(pw).length<6)pw+='#pmc-short';
  try{keep(await post('/auth/v1/token?grant_type=password',{email:email,password:pw}));await enter();$('pw').value='';$('le').textContent='';location.hash='#portal';view()}
  catch(x){sessionStorage.removeItem(STORE);$('le').textContent=x.status===400?($('by').value==='id'?'Wrong ID number or password.':'Wrong name or password.'):x.message}};
async function enter(){
  me=await rpc('me');$('login').hidden=true;$('inside').hidden=false;
  $('hi').textContent=me.boss?'Owner desk':me.name+' \u00b7 Seat '+me.seat;
  $('boss').hidden=!me.boss;$('team-link').hidden=!me.boss;$('toggle').hidden=false;$('pf').hidden=me.boss;$('clockbox').hidden=me.boss;$('af').hidden=!me.boss;
  $('desk-locked').hidden=true;$('hq-locked').hidden=true;$('hq-in').hidden=false;$('mine').hidden=false;
  Array.prototype.forEach.call(document.querySelectorAll('.boss'),function(x){if(x.id!=='boss')x.hidden=!me.boss});
  $('top-sign').textContent='Prestige Portal';
  $('p-hi').textContent='Welcome, '+(me.boss?'Owner':me.name);$('p-sub').textContent=me.boss?'ID number '+idOf(0)+'. Your team, calls and orders.':'ID number '+idOf(me.seat)+'. Seat '+me.seat+'. Clock in, take calls and work orders from here.';$('orders-link').hidden=false;$('shop-link').hidden=false;$('shop-locked').hidden=true;$('shop-in').hidden=false;$('bank').hidden=me.boss;$('bankboss').hidden=!me.boss;$('orders-locked').hidden=true;
  if(me.boss)await seats();
  label();lastLog='';lastHq='';await loadHq();await loadBank();await loadMine();tick();view()}
function leave(){sessionStorage.removeItem(STORE);if(hang)hang();me=null;clearTimeout(timer);incoming([]);$('login').hidden=false;$('inside').hidden=true;$('team-link').hidden=true;$('top-sign').textContent='Sign in';$('orders-link').hidden=true;$('shop-link').hidden=true;$('shop-locked').hidden=false;$('shop-in').hidden=true;$('bank').hidden=true;$('bankboss').hidden=true;bankData=null;wallet();$('orders-locked').hidden=false;$('orders').replaceChildren();lastOrders='';
  $('desk-locked').hidden=false;$('hq-locked').hidden=false;$('hq-in').hidden=true;$('mine').hidden=true;lastHq='';
  Array.prototype.forEach.call(document.querySelectorAll('.boss'),function(x){x.hidden=true});$('apps').replaceChildren();
  Array.prototype.forEach.call(document.querySelectorAll('[data-dept]'),function(x){x.textContent='Sign in to see who works here.'});$('log').replaceChildren(el('section','Sign in on the call desk to see calls.','card'));lastLog='';names();view()}
$('p-out').onclick=function(){$('out').click()};
$('out').onclick=async function(){try{if(me)await rpc('ring',{desk:'off'})}catch(e){}leave()};
$('pf').onsubmit=async function(e){e.preventDefault();try{await post('/auth/v1/user',{password:$('np').value},await token(),'PUT');$('np').value='';$('ps').textContent='Password changed.'}catch(x){$('ps').textContent=x.message}};
function label(){
  if(!me)return;$('toggle').textContent=paused?'Turn my calls on':'Pause my calls';
  $('state').textContent=me.boss?(paused?'Your calls are paused. You can still send callers to your workers.':'You can get calls too. Send one to yourself or a worker below.'):paused?'Your calls are paused.':'You are available. Keep this page open to get calls.'}
$('toggle').onclick=function(){paused=!paused;sessionStorage.setItem('psc_paused',paused?'1':'');label();shown='';tick()};

/* ringing and calls */
document.addEventListener('pointerdown',function(){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume()}catch(e){}},true);
function beep(){if(!ctx)return;[0,.45].forEach(function(d){var o=ctx.createOscillator(),g=ctx.createGain(),s=ctx.currentTime+d;o.frequency.value=d?660:880;g.gain.setValueAtTime(.25,s);g.gain.exponentialRampToValueAtTime(.001,s+.4);o.connect(g);g.connect(ctx.destination);o.start(s);o.stop(s+.4)})}
function ring(yes){
  if(yes&&!ringer){beep();ringer=setInterval(beep,2000);document.title='\u260E Incoming call'}
  if(!yes&&ringer){clearInterval(ringer);ringer=null;document.title=pageTitle()}}
function quiet(){if(rec){var r=rec;rec=null;r.onresult=r.onend=r.onerror=null;try{r.abort()}catch(e){}}if(window.speechSynthesis)speechSynthesis.cancel()}
function incoming(list){
  if(live)return ring(false);
  var c=list[0];ring(!!c);var k=c?c.id:'';if(k===shown)return;shown=k;
  pop.replaceChildren();pop.classList.remove('live');pop.hidden=!c;if(!c)return;
  pop.append(el('h2',c.caller+' is calling'),el('p',c.reason),
    btn('Accept',function(){take(c)}),
    btn('Decline',async function(){try{await rpc('decline',{id:c.id})}catch(e){}tick()},'btn red'))}
var FALLBACK=['Okay. Can you tell me a little more about how you can help with that?','Got it. When can I expect that?','Alright. Is there anything you need from me?','Thank you. Is there anything else, or are we all set?'];
async function take(c){
  if(live)return;live=c.id;ring(false);pop.classList.add('live');
  try{if(window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(''));await rpc('accept',{id:c.id})}catch(e){live=null;shown='';$('state').textContent=e.message;return tick()}
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition,history=[],replies=[],line='',thinking=false,over=false,n=0;
  var chat=el('div',null,'chat'),status=el('p',null,'note'),input=el('textarea');
  input.rows=2;input.maxLength=600;input.placeholder=SR?'Talk, or type your reply':'Type your reply';input.setAttribute('aria-label','Your reply');
  function bubble(mine,text){history.push({mine:mine,text:text});chat.append(el('p',text,mine?'me':''));chat.scrollTop=chat.scrollHeight}
  function listen(){
    if(!SR||over||live!==c.id||rec)return;
    var r=rec=new SR(),wait=null,start=input.value;r.lang='en-US';r.continuous=true;r.interimResults=true;
    r.onresult=function(e){var t='';for(var k=0;k<e.results.length;k++)t+=e.results[k][0].transcript;input.value=(start+' '+t).trim().slice(0,600);clearTimeout(wait);wait=setTimeout(function(){if(rec===r)reply()},2500)};
    r.onerror=function(){status.textContent='I did not catch that. Tap Talk, or type.'};
    r.onend=function(){clearTimeout(wait);rec=null;mic.textContent='Talk'};
    try{r.start();mic.textContent='Listening...'}catch(e){rec=null}}
  function speak(text){
    line=text;bubble(false,text);
    if(!window.speechSynthesis)return;
    speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.onend=function(){if(line===text)listen()};speechSynthesis.speak(u)}
  function close(){quiet();live=null;hang=null;shown='';pop.hidden=true;pop.classList.remove('live');pop.replaceChildren()}
  async function finish(){
    if(over)return;over=true;quiet();
    try{await rpc('done',{id:c.id,replies:replies});end.textContent='Close';send.hidden=mic.hidden=input.hidden=true;status.textContent='Call ended and saved to the call log.';lastLog='';drawLog()}catch(e){over=false;status.textContent=e.message}}
  async function reply(){
    var t=input.value.trim();if(over||thinking||!t)return;thinking=true;quiet();mic.textContent='Talk';input.value='';bubble(true,t);replies.push({q:line,a:t});
    status.textContent='Caller is answering...';
    var ai=null;try{ai=await api({mode:'call',caller:c.caller,reason:c.reason,history:history})}catch(e){}
    thinking=false;if(over||live!==c.id)return;status.textContent='';
    var bye=/\b(bye|goodbye|all set|have a (good|great|nice|blessed))\b/i.test(t);
    var say=ai&&ai.say?ai.say:bye?'Thank you for your help. Goodbye.':FALLBACK[n++%FALLBACK.length];
    speak(say);if(bye)finish()}
  var mic=btn('Talk',function(){if(rec){quiet();mic.textContent='Talk';return}if(window.speechSynthesis)speechSynthesis.cancel();listen()},'btn outline');
  mic.hidden=!SR;
  var send=btn('Reply',reply);
  var end=btn('Hang up',async function(){if(over)return close();if(!replies.length)replies.push({q:line,a:''});await finish();if(over){close();tick()}},'btn red');
  hang=function(){over=true;close()};
  pop.replaceChildren(el('h2',c.caller),el('p',c.reason,'note'),chat,el('p',AI_NOTE,'note'),input,mic,send,end,status);pop.hidden=false;
  speak(c.opener)}
async function tick(){
  if(running||!me)return;running=true;clearTimeout(timer);
  try{
    var r=await rpc('ring',{call:live||'',desk:paused?'off':'on'});if(!me){running=false;return}
    incoming(r.ringing);
    $('deskline').textContent=r.desk.length?'On the desk now: '+r.desk.join(', '):'No workers are on the desk right now.';
    if(document.activeElement!==$('auto'))$('auto').value=String(r.auto);
    await drawLog();if(++beat%4===0){await loadHq();await loadBank();await loadMine();if(!$('v-orders').hidden)await loadOrders()}
  }catch(e){if(e.status===401||e.status===403){running=false;return leave()}$('state').textContent=e.message}
  running=false;if(me)timer=setTimeout(tick,4000)}
async function drawLog(){
  if(!me)return;var rows=await rpc('log'),sig=JSON.stringify(rows);
  var box=$('log');if(!me||sig===lastLog||box.contains(document.activeElement))return;lastLog=sig;
  var missed=rows.filter(function(c){return (c.status==='missed'||c.status==='declined')&&!c.handled});
  $('mh').textContent=missed.length?'Missed calls ('+missed.length+')':'Missed calls';
  $('missed').replaceChildren.apply($('missed'),missed.length?missed.map(function(c){
    var d=el('div',null,'row');d.append(el('b',c.caller),el('div',c.reason+' \u00b7 '+when(c.created_at)+(me.boss?' \u00b7 for '+c.worker:'')),btn('Clear',async function(){await rpc('save',{id:c.id,handled:true});tick()},'btn outline'));return d}):[el('p','No missed calls.')]);
  box.replaceChildren.apply(box,rows.length?rows.map(function(c){
    var d=el('section',null,'card');
    d.append(el('h2',c.caller),el('p',({ended:'Answered',missed:'Missed',declined:'Declined'})[c.status]+' \u00b7 '+when(c.created_at)+' \u00b7 '+c.worker,'note'),el('p',c.reason));
    (c.replies||[]).forEach(function(x){d.append(el('p',x.q,'note'),el('p',x.a||'(no answer)'))});
    var t=el('textarea');t.rows=2;t.maxLength=2000;t.value=c.notes;t.placeholder='Call notes';t.setAttribute('aria-label','Notes for '+c.caller);
    var s=btn('Save notes',async function(){await rpc('save',{id:c.id,notes:t.value});s.textContent='Saved';s.blur()},'btn outline');d.append(t,s);
    if(me.boss)d.append(btn('Delete',async function(){if(confirm('Delete this call record?')){await rpc('remove',{id:c.id});s.blur();tick()}},'btn red'));
    return d}):[el('section','No calls yet.','card')])}

/* owner */
var picked=null;
async function seats(){
  if(!me||!me.boss)return;var list=await rpc('seats');
  var full=list.filter(function(s){return s.name});
  $('filled').textContent=full.length+' filled, '+(25-full.length)+' open. Tap a seat to add or change a worker.';
  $('seats').replaceChildren.apply($('seats'),list.map(function(s){
    var b=btn('',function(){open(s)},'seat'+(s.name?'':' open'));b.append(el('b','Seat '+s.seat),el('small','ID '+idOf(s.seat)),el('span',s.name?s.name+(s.online?' \u00b7 on now':''):'Open'));return b}));
  var cur=$('send-who').value;
  $('send-who').replaceChildren.apply($('send-who'),[{seat:0,name:'Joshua Samuel (me)'}].concat(full).map(function(s){var o=el('option',s.name+(s.seat?' (seat '+s.seat+')'+(s.online?' \u00b7 on now':''):''));o.value=s.seat;return o}));
  if(cur!=='')$('send-who').value=cur}
function open(s){
  picked=s;$('seatbox').hidden=false;$('seat-title').textContent='Seat '+s.seat+' ('+idOf(s.seat)+')'+(s.name?': '+s.name:'');
  $('name-row').hidden=$('adult-row').hidden=!!s.name;$('seat-remove').hidden=!s.name;$('seat-save').textContent=s.name?'Set new password':'Add worker';
  $('seat-profile').hidden=!s.name;var t=team.filter(function(x){return x.seat===s.seat})[0];$('sd').value=t?t.dept:'Customer Service';$('sw').value=t?t.schedule:'';$('sn').value='';$('sp').value='';$('ss').textContent='';$('seatbox').scrollIntoView({behavior:'smooth'})}
async function profile(seat){await hq('profile',{seat:seat,dept:$('sd').value,schedule:$('sw').value});lastHq='';await loadHq()}
$('seat-profile').onclick=async function(){if(!picked||!picked.name)return;try{await profile(picked.seat);$('ss').textContent='Department and schedule saved.'}catch(e){$('ss').textContent=e.message}};
async function seatDo(body,done){
  $('ss').textContent='Saving...';
  try{await api(body);await seats();$('sp').value='';$('ss').textContent=done}catch(e){$('ss').textContent=e.message}}
$('sf').onsubmit=async function(e){
  e.preventDefault();if(!picked)return;
  if(picked.name)return seatDo({mode:'reset',seat:picked.seat,password:$('sp').value},'New password saved. Give it to them in private.');
  var name=$('sn').value.trim(),seat=picked.seat;
  await seatDo({mode:'add',seat:seat,name:name,password:$('sp').value,adult:true},name+' added. Give them the password in private.');
  if($('ss').textContent.indexOf(name+' added')===0){picked={seat:seat,name:name};try{await profile(seat)}catch(x){}$('seat-profile').hidden=false;$('name-row').hidden=$('adult-row').hidden=true;$('seat-remove').hidden=false;$('seat-save').textContent='Set new password';$('seat-title').textContent='Seat '+seat+': '+name}};
$('seat-remove').onclick=async function(){if(picked&&confirm('Remove '+picked.name+' from seat '+picked.seat+'?')){await seatDo({mode:'remove',seat:picked.seat},'Removed. The seat is open.');$('seatbox').hidden=true}};
$('seat-close').onclick=function(){$('seatbox').hidden=true};
$('send').onclick=async function(){var mine=$('send-who').value==='0';if(mine&&paused){$('bs').textContent='Turn your calls on first.';return}try{await rpc('send',{seat:+$('send-who').value});$('bs').textContent=mine?'Calling you now.':'Calling now. It rings if they are signed in with calls on.';tick()}catch(e){$('bs').textContent=e.message}};
$('auto').onchange=async function(){try{await rpc('auto',{minutes:+this.value});$('bs').textContent='Saved.';this.blur()}catch(e){$('bs').textContent=e.message}};

var hqData=null,lastHq='',team=[],beat=0;
async function hq(op,a){var t=await token();if(!t)throw Error('Sign in first.');return post('/rest/v1/rpc/psc_hq',{op:op,a:a||{}},t)}
async function pubCall(op,a){return post('/rest/v1/rpc/psc_public',{op:op,a:a||{}})}
async function pub(){
  try{var i=await pubCall('info');
    var ph=el(i.phone?'a':'span',i.phone||'Not added yet.');if(i.phone){var n=i.phone.replace(/\D/g,'');ph.href='tel:+'+(n.length===10?'1':'')+n}$('c-phone').replaceChildren(ph);$('c-email').textContent=i.email||'Not added yet.';$('c-office').textContent=i.office||'Not added yet.';
    if(!$('cf').contains(document.activeElement)){$('e-phone').value=i.phone;$('e-email').value=i.email;$('e-office').value=i.office}
    $('openings').textContent=i.open>0?i.open+' of 25 calling worker positions are open.':'All 25 positions are filled.'}
  catch(e){$('openings').textContent=e.message}}
function fill(id,items,empty){$(id).replaceChildren.apply($(id),items.length?items:[el('p',empty)])}
function row(title,sub,extra){var d=el('div',null,'row');d.append(el('b',title));if(sub)d.append(el('div',sub));if(extra)d.append(extra);return d}
function del(id){return me.boss?btn('Delete',async function(){if(confirm('Delete this?')){await hq('delete',{id:id});lastHq='';loadHq()}},'btn outline'):null}
function day(d){return new Date(d+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}
async function loadHq(){
  if(!me)return;var d;try{d=await hq('load')}catch(e){return}
  var sig=JSON.stringify(d);if(!me||sig===lastHq)return;lastHq=sig;hqData=d;team=d.team;
  $('clock').textContent=d.on?'Clock out':'Clock in';$('clockstate').textContent=d.on?'You are on the clock.':'You are clocked out.';
  fill('directory',team.map(function(p){return row(p.name,'Seat '+p.seat+' \u00b7 '+p.dept)}),'No workers added yet.');
  Array.prototype.forEach.call(document.querySelectorAll('[data-dept]'),function(x){var n=team.filter(function(p){return p.dept===x.dataset.dept}).map(function(p){return p.name});x.textContent=n.length?'Staff: '+n.join(', '):'No one assigned yet.'});
  var mine=me.boss?team:team.filter(function(p){return p.seat===me.seat});
  fill('sched',mine.map(function(p){return row(p.name,p.schedule||'Not set yet.')}),'No schedules yet.');
  function of(k){return d.posts.filter(function(p){return p.kind===k})}
  fill('assign',of('assignment').map(function(p){
    var box=el('label',null,'check'),c=el('input');c.type='checkbox';c.checked=p.done;c.onchange=async function(){await hq('done',{id:p.id,done:c.checked});lastHq='';loadHq()};box.append(c,document.createTextNode(p.done?'Done':'Mark done'));
    var r=row(p.title,[me.boss?p.worker||'(removed worker)':'',p.due?'Due '+day(p.due):''].filter(Boolean).join(' \u00b7 '),box);var x=del(p.id);if(x)r.append(x);return r}),'No assignments right now.');
  fill('attend',d.shifts.map(function(s){return row(s.worker,when(s.clock_in)+' to '+(s.clock_out?when(s.clock_out):'now'))}),'No attendance yet.');
  ['announcement','meeting','recognition','training'].forEach(function(k){fill('p-'+k,of(k).map(function(p){var r=row(p.title,[p.due?day(p.due):'',p.body].filter(Boolean).join(' \u00b7 '));var x=del(p.id);if(x)r.append(x);return r}),k==='training'?'':'Nothing posted yet.')});
  if(me.boss){
    fill('apps',[el('h3','Applications received')].concat(of('application').map(function(p){var r=row(p.title,p.body+' \u00b7 '+when(p.created_at));r.style.whiteSpace='pre-line';r.append(del(p.id));return r})),'');
    var cur=$('a-seat').value;$('a-seat').replaceChildren.apply($('a-seat'),team.map(function(p){var o=el('option',p.name);o.value=p.seat;return o}));if(cur)$('a-seat').value=cur}}
function send(form,fn,ok){form.onsubmit=async function(e){e.preventDefault();var n=form.querySelector('[role=status]');try{await fn();if(ok)ok();if(n)n.textContent='Saved.';lastHq='';loadHq()}catch(x){if(n)n.textContent=x.message}}}
send($('af'),function(){return hq('post',{kind:'assignment',seat:$('a-seat').value,title:$('a-title').value,due:$('a-due').value})},function(){$('a-title').value=''});
Array.prototype.forEach.call(document.querySelectorAll('form.post'),function(f){send(f,function(){var d=f.querySelector('.pd');return hq('post',{kind:f.dataset.k,title:f.querySelector('.pt').value,body:f.querySelector('.pb').value,due:d?d.value:''})},function(){f.reset()})});
send($('cf'),function(){return hq('contact',{phone:$('e-phone').value,email:$('e-email').value,office:$('e-office').value})},pub);
$('apply').onsubmit=async function(e){e.preventDefault();$('ap-status').textContent='Sending...';try{var answers=Array.prototype.map.call($('apply').querySelectorAll('[data-q]'),function(x){return [x.dataset.q,x.tagName==='FIELDSET'?Array.prototype.filter.call(x.querySelectorAll('input'),function(c){return c.checked}).map(function(c){return c.value}).join(', '):x.value.trim()]});
    await pubCall('apply',{name:$('ap-name').value,contact:$('ap-contact').value,answers:answers,adult:true});$('apply').reset();$('ap-status').textContent='Application sent.'}catch(x){$('ap-status').textContent=x.message}};
$('clock').onclick=async function(){try{await hq('clock');lastHq='';await loadHq();await loadBank()}catch(e){$('clockstate').textContent=e.message}};
$('mb').onclick=function(){this.setAttribute('aria-expanded',$('menu').classList.toggle('open'))};
var STATUSES=['Order received','Being packed','Shipped','Out for delivery','Delivered','Delayed','Canceled'],lastOrders='';
async function orderPublic(op,a){return post('/rest/v1/rpc/psc_order_public',{op:op,a:a},me&&!me.boss?await token():null)}
async function orderStaff(op,a){var t=await token();if(!t)throw Error('Sign in first.');return post('/rest/v1/rpc/psc_orders',{op:op,a:a||{}},t)}
function steps(list){return list.slice().reverse().map(function(u){return row(u.status,[when(u.at),u.message,u.by?'by '+u.by:''].filter(Boolean).join(' \u00b7 '))})}
$('of').onsubmit=async function(e){e.preventDefault();var b=this.querySelector('button');b.disabled=true;$('o-status').textContent='Placing your order...';
  try{var size=$('o-size').value,cost={Small:10,Medium:20,Large:40}[size],pick=$('o-card').value,m=cardMoney(),i=+pick-1;
    if(pick!=='work'&&m[i]<cost)throw Error('Not enough money on that card.');
    var r=await orderPublic('place',{name:$('o-name').value,item:$('o-item').value,note:$('o-note').value,size:size,card:pick});
    if(pick==='work')await loadBank();else{m[i]-=r.price;localStorage.setItem('psc_cards',JSON.stringify(m))}wallet();
    $('o-code').textContent=r.tracking;$('o-done').hidden=false;$('of').reset();$('o-status').textContent='Paid '+paid(r)+'. Order placed.'}catch(x){$('o-status').textContent=x.message}b.disabled=false};
var STAGES=['Ordered','Shipped','Out for delivery','Delivered'],STAGE_OF={'Order received':0,'Being packed':0,'Shipped':1,'Out for delivery':2,'Delivered':3},tracked='';
function chi(t){return new Date(t).toLocaleDateString('en-CA',{timeZone:'America/Chicago'})}
function longDay(d){var today=chi(Date.now()),next=chi(Date.now()+864e5);return d===today?'today':d===next?'tomorrow':new Date(d+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}
function stageDate(o,i){var h=o.history.filter(function(u){return STAGE_OF[u.status]===i})[0];return h?new Date(h.at).toLocaleDateString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric'}):''}
function tracking(o){
  var now=STAGE_OF[o.status];
  if(now===undefined){now=0;o.history.forEach(function(u){if(STAGE_OF[u.status]!==undefined)now=STAGE_OF[u.status]})}
  var done=o.history.filter(function(u){return u.status==='Delivered'}).pop(),off=o.status==='Canceled';
  var head=off?'Order canceled':o.status==='Delivered'?'Delivered '+(done?longDay(chi(done.at)):''):o.status==='Delayed'?(o.eta?'Delayed, now arriving '+longDay(o.eta):'Delayed'):o.eta?'Arriving '+longDay(o.eta):'Arriving soon';
  var box=el('div',null,'trk'),bar=el('ol',null,'bar'+(off?' off':'')+(o.status==='Delayed'?' late':''));
  STAGES.forEach(function(n,i){var li=el('li',null,off?'':i<=now?'done'+(i<now?' past':''):'');if(!off&&i===now)li.setAttribute('aria-current','step');li.append(el('i',!off&&i<=now?'\u2713':''),el('b',n),el('small',off?'':i<=now?stageDate(o,i):''));bar.append(li)});
  var last=o.history[o.history.length-1];
  box.append(el('h2',head,'arrive'),el('p',off?'This order will not be delivered.':(last&&last.message)||o.status,'sub'),bar);
  if(o.location&&!off){var p=el('div',null,'trkbox');p.append(el('small','Package location'),el('b',o.location));box.append(p)}
  var info=el('div',null,'trkbox');info.append(el('small','Item'),el('b',o.item),el('small','Order number'),el('b',o.tracking||tracked),el('small','Paid'),el('b',paid(o)),el('small','Carrier'),el('b','Prestige Solutions delivery'));box.append(info);
  var line=el('div',null,'trkbox'),prev='';line.append(el('h3','Tracking history'));
  o.history.slice().reverse().forEach(function(u){
    var d=new Date(u.at).toLocaleDateString('en-US',{timeZone:'America/Chicago',weekday:'long',month:'long',day:'numeric'});if(d!==prev){line.append(el('h4',d));prev=d}
    var r=el('div',null,'ev'),t=el('div');t.append(el('b',u.status),el('span',u.message||''));r.append(el('time',new Date(u.at).toLocaleTimeString('en-US',{timeZone:'America/Chicago',hour:'numeric',minute:'2-digit'})),t);line.append(r)});
  box.append(line);return box}
async function track(quiet){
  var code=quiet?tracked:$('t-code').value.trim().toUpperCase();
  if(!quiet){tracked='';$('t-status').textContent='Looking...';$('t-result').replaceChildren()}
  try{var o=await orderPublic('track',{tracking:code});if(!quiet&&code!==$('t-code').value.trim().toUpperCase())return;tracked=code;$('t-status').textContent='';$('t-result').replaceChildren(tracking(o))}
  catch(x){if(!quiet)$('t-status').textContent=x.message}}
setInterval(function(){if(tracked&&!$('v-track').hidden&&!document.hidden)track(true)},20000);
$('tf').onsubmit=function(e){e.preventDefault();track()};
$('o-go').onclick=function(){$('t-code').value=$('o-code').textContent;location.hash='#track';track()};
function field(label,node){var l=el('label',label);l.append(node);return l}
async function loadOrders(force){
  if(!me)return;var list;try{list=await orderStaff('list')}catch(e){return}
  var box=$('orders'),sig=JSON.stringify(list)+team.length;if(!me||(!force&&sig===lastOrders)||box.contains(document.activeElement))return;
  if(!force&&Array.prototype.some.call(box.querySelectorAll('[data-dirty]'),Boolean))return;lastOrders=sig;
  var cards=function(part){return part.map(function(o){
    var d=el('section',null,'card'),f=el('form'),st=el('select'),it=el('input'),lo=el('input'),eta=el('input'),msg=el('input'),note=el('p',null,'note');
    STATUSES.forEach(function(s){var x=el('option',s);x.value=s;st.append(x)});st.value=o.status;it.value=o.item;it.maxLength=200;it.required=true;lo.value=o.location;eta.type='date';eta.value=o.eta||'';lo.maxLength=100;msg.maxLength=300;msg.placeholder='Example: Your package left our hub';
    var save=el('button','Save update','btn');f.append(field('Status',st),field('Item',it),field('Package location',lo),field('Delivery day',eta),field('Update for the customer',msg),save,note);
    f.oninput=function(){f.dataset.dirty='1'};
    f.onsubmit=async function(e){e.preventDefault();try{await orderStaff('update',{tracking:o.tracking,status:st.value,item:it.value,location:lo.value,eta:eta.value,message:msg.value});delete f.dataset.dirty;document.activeElement.blur();await loadOrders(true)}catch(x){note.textContent=x.message}};
    d.append(el('h2',o.tracking),el('p',o.name+' \u00b7 ordered '+when(o.created_at)+' \u00b7 paid '+paid(o)));if(o.note)d.append(el('p','Note: '+o.note,'note'));
    d.insertBefore(el('p',o.worker?'Assigned to '+o.worker:'Not assigned yet','note'),d.children[1]);
    if(me.boss){var as=el('select'),none=el('option','Choose a worker');none.value='';as.append(none);team.forEach(function(p){var x=el('option',p.name);x.value=p.seat;as.append(x)});as.value=o.seat||'';
      as.onchange=async function(){if(!as.value)return;try{await orderStaff('assign',{tracking:o.tracking,seat:+as.value});as.blur();await loadOrders(true);await loadMine()}catch(x){note.textContent=x.message}};d.append(field('Assigned worker',as))}
    d.append(f);steps(o.history).forEach(function(r){d.append(r)});
    if(me.boss)d.append(btn('Delete order',async function(){if(confirm('Delete '+o.tracking+'?')){await orderStaff('delete',{tracking:o.tracking});await loadOrders(true)}},'btn red'));
    return d})};
  var mine=me.boss?[]:list.filter(function(o){return o.seat===me.seat}),rest=me.boss?list:list.filter(function(o){return o.seat!==me.seat});
  var out=[];
  if(!me.boss)out=[el('h2','My orders ('+mine.filter(isOpen).length+' open)','ordhead')].concat(mine.length?cards(mine):[el('section','No orders assigned to you yet.','card')],rest.length?[el('h2','Other orders','ordhead')]:[]);
  box.replaceChildren.apply(box,out.concat(me.boss&&!rest.length?[el('section','No orders yet.','card')]:cards(rest)))}
function isOpen(o){return o.status!=='Delivered'&&o.status!=='Canceled'}
async function loadMine(){
  if(!me)return;var list,ai;try{list=await orderStaff('list');ai=await orderStaff('aistate')}catch(e){return}if(!me)return;
  var open=list.filter(isOpen);
  $('ai-state').textContent=ai.on?'AI customers are placing orders (one every 2 to 6 minutes while someone is signed in, up to 10 open per worker).':'AI customer orders are off.';
  $('ai-toggle').hidden=!me.boss;$('ai-toggle').textContent=ai.on?'Turn AI orders off':'Turn AI orders on';$('ai-toggle').onclick=async function(){try{await orderStaff('ai',{on:!ai.on});await loadMine()}catch(e){$('ai-state').textContent=e.message}};
  $('my-title').textContent=me.boss?'Orders by worker':'My orders';
  var rows=me.boss?team.map(function(p){return row(p.name,open.filter(function(o){return o.seat===p.seat}).length+' open')}):open.filter(function(o){return o.seat===me.seat}).map(function(o){return row(o.item,o.status+' \u00b7 '+o.tracking+(o.eta?' \u00b7 due '+day(o.eta):''))});
  fill('my-orders',rows,me.boss?'No workers yet.':'No open orders assigned to you.')}

var bankData=null;
var CARDS=['Dove Card','Emerald Card','Rise Card','Achieve Card','Prestige Card'];
function cardMoney(){var v;try{v=JSON.parse(localStorage.getItem('psc_cards'))}catch(e){}return Array.isArray(v)&&v.length===5?v:[25000,25000,25000,25000,25000]}
function dollars(n){return '$'+Number(n).toLocaleString('en-US')}
function wallet(){
  var m=cardMoney(),sel=$('o-card'),keep=sel.value,worker=me&&!me.boss&&bankData;
  var opts=CARDS.map(function(n,i){return [String(i+1),n+' ('+dollars(m[i])+')']});if(worker)opts.push(['work','Work money ('+bankData.balance+')']);
  sel.replaceChildren.apply(sel,opts.map(function(o){var x=el('option',o[1]);x.value=o[0];return x}));if(keep)sel.value=keep;if(!sel.value)sel.value='1';
  $('cards').replaceChildren.apply($('cards'),CARDS.map(function(n,i){var c=el('div',null,'pcard');c.append(el('b','PSC '+n),el('span',dollars(m[i])),el('small','PRACTICE MONEY \u00b7 CARD '+(i+1)+' OF 5'));return c}))}
function paid(o){return o.paid_by==='Work money'?o.price+' work money':CARDS.indexOf(o.paid_by)>=0?dollars(o.price)+' with '+o.paid_by:o.price+''}
async function bank(op,a){var t=await token();if(!t)throw Error('Sign in first.');return post('/rest/v1/rpc/psc_bank',{op:op,a:a||{}},t)}
async function loadBank(){
  if(!me){wallet();return}var d;try{d=await bank('me')}catch(e){return}if(!me)return;bankData=d;wallet();
  var on=d.break_until&&new Date(d.break_until)>new Date();
  $('m-balance').textContent='Balance: '+d.balance+(on?' \u00b7 On break until '+new Date(d.break_until).toLocaleTimeString('en-US',{timeZone:'America/Chicago',hour:'numeric',minute:'2-digit'}):'');
  $('breaks').hidden=!!on;$('endbreak').hidden=!on;
  if(!me.boss&&!paused)$('state').textContent=on?'You are on a break. No calls until it ends.':'You are available. Keep this page open to get calls.';
  fill('m-history',d.history.map(function(x){return row((x.amount>0?'+':'')+x.amount,x.reason+' \u00b7 '+when(x.created_at))}),'No work money yet.');
  drawShop(d,on);
  if(d.team){fill('m-team',d.team.map(function(p){return row(p.name,p.balance+' work money'+(p.on_break?' \u00b7 on break':''))}),'No workers yet.');
    if(document.activeElement!==$('m-seat')){var cur=$('m-seat').value;$('m-seat').replaceChildren.apply($('m-seat'),d.team.map(function(p){var o=el('option',p.name);o.value=p.seat;return o}));if(cur)$('m-seat').value=cur}}}
var SHOP=[['5 minute break',20,'\u2615',5],['15 minute break',50,'\ud83d\udecb\ufe0f',15],['30 minute break',90,'\ud83c\udfa7',30],['Lunch break (1 hour)',120,'\ud83c\udf54',60],['Help the boss for a day',200,'\ud83e\udd1d'],['Day off',300,'\ud83c\udf34']];
function drawShop(d,on){
  $('shop-balance').textContent=me.boss?'Workers buy these with the work money they earn.':'Your work money: '+d.balance+(on?' \u00b7 On break until '+new Date(d.break_until).toLocaleTimeString('en-US',{timeZone:'America/Chicago',hour:'numeric',minute:'2-digit'}):'');
  $('shop-end').hidden=!on||me.boss;
  $('shop-items').replaceChildren.apply($('shop-items'),SHOP.map(function(it){
    var c=el('div',null,'item');c.append(el('i',it[2]),el('b',it[0]),el('span',it[1]+' work money'));
    if(!me.boss){var short=d.balance<it[1],busy=on&&it[3],b=btn(busy?'On break':short?'Need '+(it[1]-d.balance)+' more':'Buy',async function(){b.disabled=true;try{if(it[3])await bank('break',{minutes:it[3]});else await bank('buy',{item:it[0]});$('shop-status').textContent=it[3]?'Enjoy your break.':'You got: '+it[0]+'. The boss can see it.'}catch(e){$('shop-status').textContent=e.message}b.blur();await loadBank()});b.disabled=busy||short;c.append(b)}
    return c}));
  var owned=d.owned||{};
  $('shop-mine-title').textContent=me.boss?'Latest purchases':'My stuff';
  fill('shop-mine',me.boss?(d.shopped||[]).map(function(x){return row(x.name,x.item+' \u00b7 '+when(x.at))}):Object.keys(owned).map(function(k){return row(k,'x'+owned[k])}),me.boss?'Nothing bought yet.':'You have not bought anything yet.')}
Array.prototype.forEach.call(document.querySelectorAll('[data-break]'),function(b){b.onclick=async function(){try{await bank('break',{minutes:+b.dataset.break});$('m-status').textContent='Enjoy your break.'}catch(e){$('m-status').textContent=e.message}loadBank()}});
$('shop-end').onclick=function(){$('endbreak').click();$('shop-status').textContent='Welcome back.'};
$('endbreak').onclick=async function(){try{await bank('endbreak');$('m-status').textContent='Welcome back.'}catch(e){$('m-status').textContent=e.message}loadBank()};
$('mf').onsubmit=async function(e){e.preventDefault();try{await bank('adjust',{seat:+$('m-seat').value,amount:parseInt($('m-amount').value,10),reason:$('m-reason').value});$('m-amount').value='';$('m-reason').value='';$('mf-status').textContent='Updated.'}catch(x){$('mf-status').textContent=x.message}loadBank()};
wallet();
var h=+new Date().toLocaleString('en-US',{hour:'numeric',hour12:false});$('greet').textContent=h<12?'Good morning':h<17?'Good afternoon':'Good evening';
window.addEventListener('beforeunload',function(e){if(live){e.preventDefault();e.returnValue=''}});
document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()});
view();
if(session())enter().catch(leave);else names();
})();
