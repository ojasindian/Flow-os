import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { getFirestore, collection, addDoc, getDocs, query, orderBy, serverTimestamp, enableIndexedDbPersistence, deleteDoc } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const firebaseConfig={apiKey:'AIzaSyBMN_VKO9flgwghpFtBoToEPsdvKJ52hR0',authDomain:'flow-os-e1813.firebaseapp.com',projectId:'flow-os-e1813',storageBucket:'flow-os-e1813.firebasestorage.app',messagingSenderId:'1087373945494',appId:'1:1087373945494:web:a083700fd91bba9dd830b7',measurementId:'G-Q65MMH45CL'};
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);enableIndexedDbPersistence(db).catch(()=>{});
const $=s=>document.querySelector(s);const isNative=()=>Boolean(window.Capacitor?.isNativePlatform?.());let user=null,tab='home',workouts=[],weights=[],selectedHistoryDate=null;
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=d=>new Date(d).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const previousWeightLogs=[
{date:'2026-10-10',kg:62.80},{date:'2026-10-11',kg:60.06},{date:'2026-10-12',kg:61.75},{date:'2026-10-13',kg:60.90},
{date:'2026-10-21',kg:61.30,note:'3:05 PM',weighInType:'afternoon'},
{date:'2026-10-28',kg:60.60,note:'Later in day',weighInType:'later-day'},
{date:'2026-10-29',kg:61.15,note:'Morning',weighInType:'morning'},
{date:'2026-10-30',kg:61.10,note:'Morning',weighInType:'morning'},
{date:'2026-11-21',kg:60.05,note:'After food',weighInType:'after-food'},
{date:'2026-11-25',kg:59.85,note:'Fasting',weighInType:'fasting'},
{date:'2026-11-26',kg:60.15,note:'Fasting',weighInType:'fasting'},
{date:'2026-11-28',kg:60.10,note:'Fasting',weighInType:'fasting'},
{date:'2026-11-29',kg:60.15,note:'Fasting',weighInType:'fasting'},
{date:'2026-11-30',kg:59.80,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-01',kg:60.00,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-02',kg:60.05,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-03',kg:59.90,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-04',kg:59.85,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-05',kg:59.40,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-06',kg:59.20,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-07',kg:59.90,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-08',kg:60.00,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-09',kg:59.90,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-10',kg:59.35,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-11',kg:60.05,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-12',kg:59.45,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-14',kg:59.00,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-16',kg:59.75,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-19',kg:58.85,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-20',kg:58.70,note:'Fasting',weighInType:'fasting'},
{date:'2026-12-21',kg:58.40,note:'Fasting',weighInType:'fasting'}
];

async function removeImportedPreviousWorkouts(){
 if(!user)return;
 try{
  const snap=await getDocs(collection(db,'users',user.uid,'workouts'));
  const imported=snap.docs.filter(d=>d.data().source==='previous-physique-project-log');
  for(const d of imported)await deleteDoc(d.ref);
  if(imported.length)console.info('Removed imported reconstructed workout records:',imported.length);
 }catch(e){console.warn('Could not remove imported workout records:',e)}
}
async function importPreviousWeights(){
 if(!user)return;
 try{
  const ref=collection(db,'users',user.uid,'weights');
  const snap=await getDocs(ref);
  const oldImported=snap.docs.filter(d=>d.data().source==='previous-chat-log');
  for(const d of oldImported)await deleteDoc(d.ref);
  const keepDates=new Set(snap.docs.filter(d=>d.data().source!=='previous-chat-log').map(d=>d.data().date));
  for(const entry of previousWeightLogs){
   if(keepDates.has(entry.date))continue;
   await addDoc(ref,{...entry,imported:true,source:'previous-chat-log',createdAt:serverTimestamp()});
  }
  if(oldImported.length||previousWeightLogs.length)console.info('Synced exact previous weight log:',previousWeightLogs.length,'dated measurements; 13 Dec intentionally has no entry.');
 }catch(e){console.warn('Historical weight import will retry at next sign-in:',e)}
}
function weightChart(){
 const data=[...weights].filter(w=>w.date&&Number.isFinite(Number(w.kg))).sort((a,b)=>a.date.localeCompare(b.date));
 if(!data.length)return '<p class="empty">Your weight trend will appear after your first saved entry.</p>';
 if(data.length===1)return '<div class="chart-single"><strong>'+safe(data[0].kg)+' kg</strong><span>'+fmt(data[0].date)+'</span><p class="muted">Add another weigh-in to see the trend.</p></div>';
 const vals=data.map(w=>Number(w.kg)),lo=Math.floor((Math.min(...vals)-.35)*10)/10,hi=Math.ceil((Math.max(...vals)+.35)*10)/10;
 const W=640,H=250,L=48,R=16,T=18,B=42,iw=W-L-R,ih=H-T-B;
 const x=i=>L+i*iw/(data.length-1),y=v=>T+(hi-v)/(hi-lo)*ih;
 const pts=data.map((w,i)=>[x(i),y(Number(w.kg))]);
 const line=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
 const area=line+' L '+pts[pts.length-1][0]+' '+(H-B)+' L '+pts[0][0]+' '+(H-B)+' Z';
 const ticks=Array.from({length:5},(_,i)=>lo+(hi-lo)*i/4);
 const yGrid=ticks.map(v=>'<g><line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="rgba(255,255,255,.12)" stroke-dasharray="3 5"/><text x="'+(L-9)+'" y="'+(y(v)+4)+'" text-anchor="end" fill="#AEB5A5" font-size="11">'+v.toFixed(1)+'</text></g>').join('');
 const labels=[0,Math.round((data.length-1)/3),Math.round(2*(data.length-1)/3),data.length-1].filter((v,i,a)=>a.indexOf(v)===i);
 const xLabels=labels.map(i=>'<text x="'+x(i)+'" y="'+(H-12)+'" text-anchor="'+(i===0?'start':i===data.length-1?'end':'middle')+'" fill="#AEB5A5" font-size="10">'+new Date(data[i].date+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'short'})+'</text>').join('');
 const dots=pts.map((p,i)=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(i===pts.length-1?5:3.2)+'" fill="'+(i===pts.length-1?'#DFFF9A':'#B7E64A')+'" stroke="#10150C" stroke-width="2"><title>'+safe(data[i].kg)+' kg · '+fmt(data[i].date)+(data[i].note?' · '+safe(data[i].note):'')+'</title></circle>').join('');
 const first=vals[0],last=vals[vals.length-1],delta=last-first,high=Math.max(...vals),low=Math.min(...vals);
 return '<div class="weight-chart-wrap"><div class="chart-summary"><div><small>Latest</small><strong>'+last.toFixed(2)+' <em>kg</em></strong></div><div><small>Change from first log</small><strong class="'+(delta<0?'down':'up')+'">'+(delta>0?'+':'')+delta.toFixed(2)+' kg</strong></div></div><svg class="weight-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Weight trend from '+fmt(data[0].date)+' to '+fmt(data[data.length-1].date)+'">'+yGrid+'<defs><linearGradient id="weightArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#B7E64A" stop-opacity=".30"/><stop offset="100%" stop-color="#B7E64A" stop-opacity="0"/></linearGradient></defs><path d="'+area+'" fill="url(#weightArea)"/><path d="'+line+'" fill="none" stroke="#B7E64A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+dots+xLabels+'</svg><div class="chart-extremes"><span>Lowest <b>'+low.toFixed(2)+' kg</b></span><span>Highest <b>'+high.toFixed(2)+' kg</b></span><span>'+data.length+' entries</span></div></div>';
}

async function load(){if(!user)return;try{const [w,wt]=await Promise.all([getDocs(query(collection(db,'users',user.uid,'workouts'),orderBy('date','desc'))),getDocs(query(collection(db,'users',user.uid,'weights'),orderBy('date','desc')))]);workouts=w.docs.map(x=>({id:x.id,...x.data()}));weights=wt.docs.map(x=>({id:x.id,...x.data()}));}catch(e){console.error(e);$('#view').insertAdjacentHTML('afterbegin','<p class="muted">Could not load cloud data. Check your connection and Firestore rules.</p>')}render()}
function render(){const navButtons=[...document.querySelectorAll('nav button')];navButtons.forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));$('#nav').style.setProperty('--active-index',Math.max(0,navButtons.findIndex(b=>b.dataset.tab===tab)));$('#authBtn').textContent=user?'Sign out':'Sign in with Google';const v=$('#view');if(tab==='home'){v.innerHTML=`<p class="eyebrow">OVERVIEW</p><h2>Keep your flow.</h2><div class="grid"><div class="metric"><small>Latest weight</small><strong>${weights[0]?.kg??'—'} <small>kg</small></strong></div><div class="metric"><small>Workouts logged</small><strong>${workouts.length}</strong></div></div><div class="card"><h3>Recent sessions</h3>${workouts.slice(0,3).map(w=>`<button class="item recent-item" data-open-history="${safe(w.date)}"><b>${safe(w.title)}</b><div class="muted">${fmt(w.date)}</div></button>`).join('')||'<p class="empty">Your workout history will appear here.</p>'}</div><button class="primary" id="goTrain">Log a workout</button>`;$('#goTrain').onclick=()=>{tab='train';render()};v.querySelectorAll('[data-open-history]').forEach(b=>b.onclick=()=>{selectedHistoryDate=b.dataset.openHistory;tab='history';render()});}
else if(tab==='train'){v.innerHTML=`<p class="eyebrow">TRAINING LOG</p><h2>Log a session</h2><form id="workoutForm"><div class="field"><label>Date</label><input name="date" type="date" required value="${new Date().toISOString().slice(0,10)}"></div><div class="field"><label>Workout title / day</label><input name="title" placeholder="Monday · Push + legs" required></div><div class="field"><label>Exercises, sets and reps</label><textarea name="exercises" placeholder="Decline push-ups — 3 × 10&#10;Reverse nordics — 2 × 8" required></textarea></div><button class="primary">Save workout</button></form>`;$('#workoutForm').onsubmit=saveWorkout;}
else if(tab==='progress'){v.innerHTML=`<p class="eyebrow">BODYWEIGHT</p><h2>Track progress</h2><form id="weightForm"><div class="row"><div class="field"><label>Date</label><input name="date" type="date" required value="${new Date().toISOString().slice(0,10)}"></div><div class="field"><label>Weight (kg)</label><input name="kg" type="number" step="0.01" min="1" max="300" placeholder="58.4" required></div></div><button class="primary">Save weight</button></form><div class="card trend-card"><h3>Weight trend</h3><p class="muted">Your recorded ups and downs over time</p>${weightChart()}</div><div class="card"><h3>Weight history</h3>${[...weights].sort((a,b)=>b.date.localeCompare(a.date)).map(w=>`<div class="item"><b>${safe(w.kg)} kg</b><div class="muted">${fmt(w.date)}${w.note?' · '+safe(w.note):''}${w.imported?' · Previous log':''}</div></div>`).join('')||'<p class="empty">No weight entries yet.</p>'}</div>`;$('#weightForm').onsubmit=saveWeight;}
else if(tab==='history'){const now=new Date(),year=now.getFullYear(),month=now.getMonth(),daysInMonth=new Date(year,month+1,0).getDate();const monthDates=Array.from({length:daysInMonth},(_,i)=>`${year}-${String(month+1).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`);const dates=[...new Set([...monthDates,...workouts.map(w=>w.date)])].sort((a,b)=>b.localeCompare(a));const today=`${year}-${String(month+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;if(!selectedHistoryDate||!dates.includes(selectedHistoryDate))selectedHistoryDate=dates.includes(today)?today:dates[0]||null;const dayWorkouts=workouts.filter(w=>w.date===selectedHistoryDate);v.innerHTML=`<p class="eyebrow">YOUR RECORD</p><h2>Workout history</h2><p class="muted">Choose a date to see its saved session.</p><div class="date-list">${dates.map(d=>`<button class="date-chip ${d===selectedHistoryDate?'selected':''}" data-history-date="${d}"><span>${new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})}</span><strong>${new Date(d+'T12:00:00').getDate()}</strong><small>${new Date(d+'T12:00:00').toLocaleDateString(undefined,{month:'short'})}</small></button>`).join('')||'<p class="empty">No dates logged yet.</p>'}</div><div class="card history-detail"><p class="eyebrow">${selectedHistoryDate?fmt(selectedHistoryDate):'NO SESSION'}</p>${dayWorkouts.map(w=>`<div class="item"><h3>${safe(w.title)}</h3><div class="exercise-detail">${safe(w.exercises).replace(/\n/g,'<br>')}</div></div>`).join('')||'<p class="empty">No workout saved for this date.</p>'}</div>`;v.querySelectorAll('[data-history-date]').forEach(b=>b.onclick=()=>{selectedHistoryDate=b.dataset.historyDate;render()});} 
else{v.innerHTML=`<p class="eyebrow">ACCOUNT</p><h2>Profile</h2><div class="card"><h3>${safe(user?.displayName||'Guest')}</h3><p class="muted">${safe(user?.email||'Not signed in')}</p><p class="muted">Flow OS V1 · Personal training log</p></div>`}}
async function saveWorkout(e){e.preventDefault();if(!user)return alert('Sign in first.');const f=new FormData(e.target),item={date:f.get('date'),title:f.get('title').trim(),exercises:f.get('exercises').trim(),createdAt:serverTimestamp()};try{await addDoc(collection(db,'users',user.uid,'workouts'),item);await load();tab='history';render()}catch(err){alert('Could not save workout: '+err.message)}}
async function saveWeight(e){e.preventDefault();if(!user)return alert('Sign in first.');const f=new FormData(e.target),item={date:f.get('date'),kg:Number(f.get('kg')),createdAt:serverTimestamp()};try{await addDoc(collection(db,'users',user.uid,'weights'),item);await load();tab='progress';render()}catch(err){alert('Could not save weight: '+err.message)}}
$('#authBtn').onclick=async()=>{try{if(user){if(isNative()){const {FirebaseAuthentication}=await import('@capacitor-firebase/authentication');await FirebaseAuthentication.signOut()}await signOut(auth)}else if(isNative()){const {FirebaseAuthentication}=await import('@capacitor-firebase/authentication');const result=await FirebaseAuthentication.signInWithGoogle();const credential=GoogleAuthProvider.credential(result.credential?.idToken);await signInWithCredential(auth,credential)}else await signInWithPopup(auth,new GoogleAuthProvider())}catch(e){alert('Sign-in failed: '+(e.message||e))}};document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render()});onAuthStateChanged(auth,async u=>{user=u;if(u){await removeImportedPreviousWorkouts();await importPreviousWeights();await load()}else{workouts=[];weights=[];render()}});render();
