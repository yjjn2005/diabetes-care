/* 당뇨 관리 시스템 */
const STORAGE_KEY = 'diabetes_v1';
const SYNC_KEY = 'diabetes_sync_v1';
const FILE_NAME = '당뇨_관리_데이터.json';
const GIST_FILENAME = 'diabetes_care.json';
const PULL_INTERVAL_MS = 30000;
const PUSH_DEBOUNCE_MS = 2000;

function deepClone(o){return JSON.parse(JSON.stringify(o))}
let DATA = (()=>{
  try{const raw=localStorage.getItem(STORAGE_KEY);if(raw){const p=JSON.parse(raw);if(p&&p.glucose)return p}}catch{}
  return deepClone(window.INITIAL_DATA);
})();

function escape(s){if(s==null)return'';return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function todayStr(){return new Date().toISOString().slice(0,10)}
function avg(arr){if(!arr.length)return 0;return arr.reduce((s,v)=>s+v,0)/arr.length}

function saveData(silent,opts){
  opts=opts||{};
  if(!opts.fromRemote)DATA.updatedAt=new Date().toISOString();
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(DATA));if(!silent)flashSync('saved')}catch{toast('저장 실패','err')}
  if(!opts.fromRemote){const c=getSyncConfig();if(c.enabled&&c.token&&c.gistId)schedulePush()}
}
function flashSync(s){const d=document.getElementById('syncDot'),t=document.getElementById('syncText');if(!d)return;if(s==='dirty'){d.classList.add('dirty');t.textContent='저장 중…'}else if(s==='syncing'){d.classList.add('dirty');t.textContent='동기화 중…'}else if(s==='cloud'){d.classList.remove('dirty');t.textContent='☁ 클라우드 동기화'}else{d.classList.remove('dirty');t.textContent='자동 저장됨'}}

let toastTimer;
function toast(m,k){const e=document.getElementById('toast');e.textContent=m;e.className='toast show '+(k||'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),2400)}

function showView(v){document.querySelectorAll('.view').forEach(e=>e.classList.remove('active'));document.getElementById('view-'+v).classList.add('active');document.querySelectorAll('.nav-tab').forEach(t=>t.classList.toggle('active',t.dataset.view===v));window.scrollTo({top:0,behavior:'smooth'})}
document.querySelectorAll('.nav-tab').forEach(t=>t.addEventListener('click',()=>showView(t.dataset.view)));
document.getElementById('settingsBtn').addEventListener('click',()=>showView('settings'));

// 혈당 상태 판정
function glucoseStatus(value, type){
  const t = DATA.meta.targets;
  if(type==='공복'){if(value<70||value>t.fasting.max+20)return 'bad';if(value<=t.fasting.max)return 'good';return 'warn'}
  if(type==='식후 1시간'){if(value>200)return 'bad';if(value<=180)return 'good';return 'warn'}
  if(type==='식후 2시간'){if(value>t.postMeal2h.max+20)return 'bad';if(value<=t.postMeal2h.max)return 'good';return 'warn'}
  if(type==='취침 전'){if(value>180||value<70)return 'bad';if(value<=t.bedtime.max)return 'good';return 'warn'}
  if(type==='저혈당')return 'bad';
  return 'good';
}
function tagKind(type){
  if(type==='공복')return '공복';
  if(type.startsWith('식후'))return '식후';
  if(type==='취침 전')return '취침';
  if(type==='저혈당')return '저혈당';
  return '운동';
}

// 일자별 정렬
function sortDesc(arr){return arr.slice().sort((a,b)=>{
  const da=(a.date||'')+' '+(a.time||''),db=(b.date||'')+' '+(b.time||'');
  return db.localeCompare(da);
})}

// ---------- 대시보드 KPI ----------
function renderDashKPI(){
  document.getElementById('todayDate').textContent = todayStr();
  document.getElementById('totalGlucose').textContent = DATA.glucose.length;
  document.getElementById('totalExercise').textContent = DATA.exercises.length;

  // 14일 이내 데이터
  const now = new Date(); const cutoff = new Date(now); cutoff.setDate(now.getDate()-14);
  const recent = DATA.glucose.filter(g=>new Date(g.date)>=cutoff);
  const fasting = recent.filter(g=>g.type==='공복').map(g=>g.value);
  const post = recent.filter(g=>g.type.startsWith('식후')).map(g=>g.value);
  const fAvg = Math.round(avg(fasting));
  const pAvg = Math.round(avg(post));
  document.getElementById('kpiFasting').innerHTML = (fAvg||'-')+'<span class="unit">mg/dL</span>';
  document.getElementById('kpiPostMeal').innerHTML = (pAvg||'-')+'<span class="unit">mg/dL</span>';

  // 상태
  const fS = document.getElementById('kpiFastingStatus');
  if(fAvg){
    const s = fAvg<=130?'good':fAvg<=160?'warn':'bad';
    fS.className = 'kpi-status '+s;
    fS.textContent = s==='good'?'목표 달성':s==='warn'?'주의':'개선 필요';
  }
  const pS = document.getElementById('kpiPostMealStatus');
  if(pAvg){
    const s = pAvg<=180?'good':pAvg<=210?'warn':'bad';
    pS.className = 'kpi-status '+s;
    pS.textContent = s==='good'?'목표 달성':s==='warn'?'주의':'개선 필요';
  }

  // HbA1c
  const h = sortDesc(DATA.hba1c)[0];
  if(h){
    document.getElementById('kpiHba1c').innerHTML = h.value+'<span class="unit">%</span>';
    const s = h.value<=6.5?'good':h.value<=7.0?'warn':'bad';
    const hS = document.getElementById('kpiHba1cStatus');
    hS.className = 'kpi-status '+s;
    hS.textContent = s==='good'?'우수':s==='warn'?'목표':'조정 필요';
    document.getElementById('lastHba1c').textContent = h.value+'% ('+h.date.slice(5)+')';
  }

  // 체중 + 혈압
  const v = sortDesc(DATA.vitals)[0];
  if(v){
    document.getElementById('kpiWeight').innerHTML = v.weight+'<span class="unit">kg</span>';
    document.getElementById('kpiBp').textContent = `혈압 ${v.bpSys}/${v.bpDia} mmHg`;
  }

  // 다음 검진
  const today = todayStr();
  const upcoming = DATA.appointments.filter(a=>a.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];
  if(upcoming){
    const days = Math.ceil((new Date(upcoming.date)-new Date(today))/86400000);
    document.getElementById('nextAppt').textContent = upcoming.dept+' '+upcoming.date.slice(5)+' (D-'+days+')';
  } else document.getElementById('nextAppt').textContent = '-';
}

// ---------- 혈당 SVG 차트 ----------
function renderChart(){
  const svg = document.getElementById('glucoseChart');
  const W=800, H=240, padL=40, padR=10, padT=14, padB=24;
  const innerW = W-padL-padR, innerH = H-padT-padB;
  // 최근 14일
  const now = new Date();
  const days = [];
  for(let i=13;i>=0;i--){const d=new Date(now);d.setDate(now.getDate()-i);days.push(d.toISOString().slice(0,10))}
  const minDate = days[0], maxDate = days[days.length-1];
  const data = DATA.glucose.filter(g=>g.date>=minDate && g.date<=maxDate);
  const yMin=50, yMax=260;
  const xScale = d=>padL + (days.indexOf(d)/13)*innerW;
  const yScale = v=>padT + innerH - ((v-yMin)/(yMax-yMin))*innerH;

  let s = '';
  // 목표 범위 70~180
  s += `<rect class="chart-target" x="${padL}" y="${yScale(180)}" width="${innerW}" height="${yScale(70)-yScale(180)}"></rect>`;
  // Y축 라벨/그리드
  [70,130,180,220].forEach(v=>{
    s += `<line class="chart-grid" x1="${padL}" y1="${yScale(v)}" x2="${W-padR}" y2="${yScale(v)}"></line>`;
    s += `<text class="chart-axis" x="${padL-6}" y="${yScale(v)+4}" text-anchor="end">${v}</text>`;
  });
  // X축 (요일별)
  days.forEach((d,i)=>{
    if(i%2===0){
      const x=xScale(d);
      s += `<text class="chart-axis" x="${x}" y="${H-6}" text-anchor="middle">${d.slice(5).replace('-','/')}</text>`;
    }
  });
  // 점들 — 유형별 색상
  const colors = {'공복':'#1d4ed8','식후 1시간':'#b45309','식후 2시간':'#b45309','취침 전':'#0d9488','저혈당':'#b91c1c'};
  data.forEach(g=>{
    if(!days.includes(g.date)) return;
    const cx = xScale(g.date);
    const cy = yScale(Math.max(yMin, Math.min(yMax, g.value)));
    const col = colors[g.type] || '#6b7280';
    s += `<circle class="chart-dot" cx="${cx}" cy="${cy}" r="5" fill="${col}" data-gid="${g.id}"></circle>`;
  });
  svg.innerHTML = s;
  svg.querySelectorAll('[data-gid]').forEach(el=>el.addEventListener('click',()=>openGlucoseModal(parseInt(el.dataset.gid))));
}

// ---------- 혈당 리스트 ----------
function renderGlucoseList(){
  const list = sortDesc(DATA.glucose);
  document.getElementById('glucoseList').innerHTML = list.map(g=>{
    const s = glucoseStatus(g.value, g.type);
    return `<div class="rec-row" data-gid="${g.id}">
      <div class="rec-date"><b>${escape(g.date.slice(5))}</b><span>${escape(g.time||'')}</span></div>
      <div class="rec-type"><span class="tag ${tagKind(g.type)}">${escape(g.type)}</span></div>
      <div class="rec-body">${escape(g.note||'-')}</div>
      <div class="rec-value ${s}">${g.value}<span class="rec-unit">mg/dL</span></div>
    </div>`;
  }).join('') || '<div class="empty">혈당 기록 없음</div>';
  document.querySelectorAll('#glucoseList [data-gid]').forEach(el=>el.addEventListener('click',()=>openGlucoseModal(parseInt(el.dataset.gid))));
}

// ---------- 식사 리스트 ----------
function renderMealList(){
  const list = sortDesc(DATA.meals);
  document.getElementById('mealList').innerHTML = list.map(m=>{
    return `<div class="rec-row" data-mid="${m.id}">
      <div class="rec-date"><b>${escape(m.date.slice(5))}</b><span>${escape(m.time||'')}</span></div>
      <div class="rec-type"><span class="tag 공복">${escape(m.meal)}</span></div>
      <div class="rec-body">${escape(m.foods||'-')}<div class="note">${m.carbs?`탄수 ${m.carbs}g`:''} ${m.calories?`· ${m.calories}kcal`:''} ${m.note?'· '+escape(m.note):''}</div></div>
      <div class="rec-value">${m.carbs||0}<span class="rec-unit">g</span></div>
    </div>`;
  }).join('') || '<div class="empty">식사 기록 없음</div>';
  document.querySelectorAll('#mealList [data-mid]').forEach(el=>el.addEventListener('click',()=>openMealModal(parseInt(el.dataset.mid))));
}

// ---------- 운동 리스트 ----------
function renderExerciseList(){
  const list = sortDesc(DATA.exercises);
  document.getElementById('exerciseList').innerHTML = list.map(e=>{
    return `<div class="rec-row" data-eid="${e.id}">
      <div class="rec-date"><b>${escape(e.date.slice(5))}</b><span>${escape(e.time||'')}</span></div>
      <div class="rec-type"><span class="tag 운동">${escape(e.type)}</span></div>
      <div class="rec-body">${escape(e.type)} · ${escape(e.intensity||'')}<div class="note">${e.note?escape(e.note):''}</div></div>
      <div class="rec-value good">${e.duration||0}<span class="rec-unit">분</span></div>
    </div>`;
  }).join('') || '<div class="empty">운동 기록 없음</div>';
  document.querySelectorAll('#exerciseList [data-eid]').forEach(el=>el.addEventListener('click',()=>openExerciseModal(parseInt(el.dataset.eid))));
}

// ---------- 약물 카드 (대시보드 + 약물 페이지) ----------
function renderMeds(){
  const today = todayStr();
  const taken = new Set(DATA.medicationLog.filter(l=>l.date===today && l.taken).map(l=>l.medId));
  const html = DATA.medications.filter(m=>m.active).map(m=>{
    const isTaken = taken.has(m.id);
    return `<div class="med-card ${isTaken?'taken':''}" data-medid="${m.id}">
      <div class="med-checkbox">${isTaken?'✓':''}</div>
      <div class="med-body">
        <div class="med-name">${escape(m.name)}</div>
        <div class="med-dose">${escape(m.dose)} · ${escape(m.type)}</div>
      </div>
      <div class="med-time">${escape(m.timing)}</div>
    </div>`;
  }).join('') || '<div class="empty">처방 약물 없음</div>';

  ['dashMedGrid','medGrid','todayMedGrid'].forEach(id=>{const el=document.getElementById(id);if(el)el.innerHTML=html});
  document.querySelectorAll('[data-medid]').forEach(el=>el.addEventListener('click',()=>{
    const id=parseInt(el.dataset.medid);
    const today=todayStr();
    const log=DATA.medicationLog.find(l=>l.date===today && l.medId===id);
    if(log){log.taken=!log.taken}
    else DATA.medicationLog.push({id:DATA.nextMedLogId++,date:today,medId:id,taken:true});
    flashSync('dirty');saveData();renderMeds();
  }));
}

// ---------- 추세 분석 ----------
function renderTrend(){
  const now=new Date();
  const periods = [
    {days:7, label:'7일'}, {days:30, label:'30일'}, {days:90, label:'90일'}
  ];
  document.getElementById('trendGrid7').innerHTML = periods.map(p=>{
    const cutoff=new Date(now);cutoff.setDate(now.getDate()-p.days);
    const recent = DATA.glucose.filter(g=>new Date(g.date)>=cutoff);
    const f = recent.filter(g=>g.type==='공복').map(g=>g.value);
    const po = recent.filter(g=>g.type.startsWith('식후')).map(g=>g.value);
    const all = recent.map(g=>g.value);
    const fAvg=Math.round(avg(f)), pAvg=Math.round(avg(po)), allAvg=Math.round(avg(all));
    // HbA1c 추정 (mean glucose to A1c)
    const eA1c = allAvg ? ((allAvg+46.7)/28.7).toFixed(1) : '-';
    return `<div class="trend-card">
      <div class="trend-label">${p.label} 평균</div>
      <div class="trend-value">${fAvg||'-'}<span class="trend-unit">mg/dL</span></div>
      <div class="trend-sub">공복 · ${f.length}회</div>
      <div style="border-top:1px dashed var(--border);margin-top:10px;padding-top:10px">
        <div style="font-size:13px;color:var(--gold-deep);font-weight:700">${pAvg||'-'} <span style="font-size:11px;color:var(--text-muted)">식후</span></div>
        <div style="font-size:13px;color:var(--info);font-weight:700;margin-top:3px">eA1c ≈ ${eA1c}%</div>
      </div>
    </div>`;
  }).join('');

  // HbA1c
  const hList = sortDesc(DATA.hba1c);
  document.getElementById('hba1cList').innerHTML = hList.map(h=>{
    const s = h.value<=6.5?'good':h.value<=7.0?'warn':'bad';
    return `<div class="rec-row" data-hid="${h.id}">
      <div class="rec-date"><b>${escape(h.date.slice(2))}</b></div>
      <div class="rec-type">분기 측정</div>
      <div class="rec-body">${escape(h.note||'-')}</div>
      <div class="rec-value ${s}">${h.value}<span class="rec-unit">%</span></div>
    </div>`;
  }).join('') || '<div class="empty">HbA1c 기록 없음</div>';
  document.querySelectorAll('#hba1cList [data-hid]').forEach(el=>el.addEventListener('click',()=>openHba1cModal(parseInt(el.dataset.hid))));

  // 체중·혈압
  const vList = sortDesc(DATA.vitals);
  document.getElementById('vitalsList').innerHTML = vList.map(v=>{
    return `<div class="rec-row" data-vid="${v.id}">
      <div class="rec-date"><b>${escape(v.date.slice(5))}</b></div>
      <div class="rec-type">체중/혈압</div>
      <div class="rec-body">혈압 ${v.bpSys}/${v.bpDia} mmHg · 맥박 ${v.pulse||'-'} bpm<div class="note">${v.note?escape(v.note):''}</div></div>
      <div class="rec-value">${v.weight}<span class="rec-unit">kg</span></div>
    </div>`;
  }).join('') || '<div class="empty">기록 없음</div>';
  document.querySelectorAll('#vitalsList [data-vid]').forEach(el=>el.addEventListener('click',()=>openVitalModal(parseInt(el.dataset.vid))));
}

// ---------- 예약 ----------
function renderAppt(){
  const today = todayStr();
  const list = DATA.appointments.slice().sort((a,b)=>a.date.localeCompare(b.date));
  document.getElementById('apptGrid').innerHTML = list.map(a=>{
    const days = Math.ceil((new Date(a.date)-new Date(today))/86400000);
    let cls='', dayText='';
    if(days<0){cls='past';dayText=Math.abs(days)+'일 지남'}
    else if(days<=7){cls='urgent';dayText='D-'+days}
    else if(days<=30){cls='soon';dayText='D-'+days}
    else{dayText='D-'+days}
    return `<div class="appt-card ${cls}" data-aid="${a.id}">
      <div class="appt-date">${escape(a.date)} ${escape(a.time||'')}</div>
      <div class="appt-days">${dayText}</div>
      <div class="appt-dept">${escape(a.dept)}</div>
      <div class="appt-doctor">${escape(a.doctor||'')} · ${escape(a.hospital||'')}</div>
      ${a.note?`<div class="appt-note">${escape(a.note)}</div>`:''}
    </div>`;
  }).join('') || '<div class="empty">예약 없음</div>';
  document.querySelectorAll('#apptGrid [data-aid]').forEach(el=>el.addEventListener('click',()=>openApptModal(parseInt(el.dataset.aid))));
}

// ---------- 연락처 ----------
function renderContacts(){
  document.getElementById('contactGrid').innerHTML = DATA.contacts.map(c=>{
    const isEmer = c.phone==='119' || (c.role||'').includes('응급');
    return `<div class="contact-card ${isEmer?'emergency':''}" data-cid="${c.id}">
      <div class="contact-name">${escape(c.name)}</div>
      <div class="contact-role">${escape(c.role||'')}</div>
      <div class="contact-phone">📞 ${escape(c.phone||'')}</div>
      ${c.note?`<div class="contact-note">${escape(c.note)}</div>`:''}
    </div>`;
  }).join('') || '<div class="empty">연락처 없음</div>';
  document.querySelectorAll('#contactGrid [data-cid]').forEach(el=>el.addEventListener('click',()=>openContactModal(parseInt(el.dataset.cid))));
}

// ---------- 편집 모달 ----------
let modalCtx=null;
function openGlucoseModal(id){
  const r=id?DATA.glucose.find(x=>x.id===id):null;
  modalCtx={kind:'glucose',id};
  const html=`
    <div class="kind-picker" id="kindPicker">
      ${DATA.meta.glucoseTypes.map(t=>`<button class="kind-btn ${r?.type===t||(!r&&t==='공복')?'active':''}" data-type="${t}">${t}</button>`).join('')}
    </div>
    <div class="field-row">
      <div class="field"><label>날짜</label><input id="f-date" type="date" value="${r?.date||todayStr()}"></div>
      <div class="field"><label>시간</label><input id="f-time" type="time" value="${r?.time||'07:00'}"></div>
    </div>
    <div class="field"><label>혈당 (mg/dL)</label><input id="f-value" type="number" inputmode="numeric" value="${r?.value||''}" placeholder="예: 120"></div>
    <div class="field"><label>메모</label><textarea id="f-note">${escape(r?.note||'')}</textarea></div>
  `;
  showModal(id?'혈당 기록 수정':'새 혈당 기록', r?escape(r.type+' · '+r.value+'mg/dL'):'혈당 측정값 입력', html, id);
  document.querySelectorAll('#kindPicker .kind-btn').forEach(b=>b.addEventListener('click',()=>{
    document.querySelectorAll('#kindPicker .kind-btn').forEach(x=>x.classList.remove('active'));b.classList.add('active');
  }));
}
function openMealModal(id){
  const r=id?DATA.meals.find(x=>x.id===id):null;
  modalCtx={kind:'meal',id};
  const html=`
    <div class="kind-picker" id="kindPicker">
      ${DATA.meta.mealTypes.map(t=>`<button class="kind-btn ${r?.meal===t||(!r&&t==='아침')?'active':''}" data-type="${t}">${t}</button>`).join('')}
    </div>
    <div class="field-row">
      <div class="field"><label>날짜</label><input id="f-date" type="date" value="${r?.date||todayStr()}"></div>
      <div class="field"><label>시간</label><input id="f-time" type="time" value="${r?.time||'07:30'}"></div>
    </div>
    <div class="field"><label>음식 (구분: ·)</label><textarea id="f-foods">${escape(r?.foods||'')}</textarea></div>
    <div class="field-row">
      <div class="field"><label>탄수화물 (g)</label><input id="f-carbs" type="number" value="${r?.carbs||''}"></div>
      <div class="field"><label>칼로리 (kcal)</label><input id="f-calories" type="number" value="${r?.calories||''}"></div>
    </div>
    <div class="field"><label>메모</label><textarea id="f-note">${escape(r?.note||'')}</textarea></div>
  `;
  showModal(id?'식사 수정':'새 식사 기록', r?escape(r.meal+' · '+(r.foods||'')):'식단 입력', html, id);
  document.querySelectorAll('#kindPicker .kind-btn').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('#kindPicker .kind-btn').forEach(x=>x.classList.remove('active'));b.classList.add('active')}));
}
function openExerciseModal(id){
  const r=id?DATA.exercises.find(x=>x.id===id):null;
  modalCtx={kind:'exercise',id};
  const html=`
    <div class="field-row">
      <div class="field"><label>운동 종류</label><select id="f-type">${DATA.meta.exerciseTypes.map(t=>`<option ${r?.type===t?'selected':''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>강도</label><select id="f-intensity">${DATA.meta.intensities.map(t=>`<option ${r?.intensity===t?'selected':''}>${t}</option>`).join('')}</select></div>
    </div>
    <div class="field-row">
      <div class="field"><label>날짜</label><input id="f-date" type="date" value="${r?.date||todayStr()}"></div>
      <div class="field"><label>시간</label><input id="f-time" type="time" value="${r?.time||'08:00'}"></div>
    </div>
    <div class="field"><label>시간 (분)</label><input id="f-duration" type="number" value="${r?.duration||30}"></div>
    <div class="field"><label>메모</label><textarea id="f-note">${escape(r?.note||'')}</textarea></div>
  `;
  showModal(id?'운동 수정':'새 운동 기록', r?escape(r.type+' '+r.duration+'분'):'운동 기록 입력', html, id);
}
function openHba1cModal(id){
  const r=id?DATA.hba1c.find(x=>x.id===id):null;
  modalCtx={kind:'hba1c',id};
  const html=`
    <div class="field"><label>측정일</label><input id="f-date" type="date" value="${r?.date||todayStr()}"></div>
    <div class="field"><label>HbA1c (%)</label><input id="f-value" type="number" step="0.1" value="${r?.value||''}" placeholder="예: 6.8"></div>
    <div class="field"><label>메모</label><textarea id="f-note">${escape(r?.note||'')}</textarea></div>
  `;
  showModal(id?'HbA1c 수정':'새 HbA1c 기록', r?escape(r.date+' · '+r.value+'%'):'당화혈색소 측정값', html, id);
}
function openVitalModal(id){
  const r=id?DATA.vitals.find(x=>x.id===id):null;
  modalCtx={kind:'vital',id};
  const html=`
    <div class="field"><label>측정일</label><input id="f-date" type="date" value="${r?.date||todayStr()}"></div>
    <div class="field"><label>체중 (kg)</label><input id="f-weight" type="number" step="0.1" value="${r?.weight||''}"></div>
    <div class="field-row">
      <div class="field"><label>수축기 (mmHg)</label><input id="f-bpSys" type="number" value="${r?.bpSys||''}"></div>
      <div class="field"><label>이완기 (mmHg)</label><input id="f-bpDia" type="number" value="${r?.bpDia||''}"></div>
    </div>
    <div class="field"><label>맥박 (bpm)</label><input id="f-pulse" type="number" value="${r?.pulse||''}"></div>
    <div class="field"><label>메모</label><textarea id="f-note">${escape(r?.note||'')}</textarea></div>
  `;
  showModal(id?'체중·혈압 수정':'새 체중·혈압 기록', r?escape(r.date):'체중·혈압 측정', html, id);
}
function openApptModal(id){
  const r=id?DATA.appointments.find(x=>x.id===id):null;
  modalCtx={kind:'appt',id};
  const html=`
    <div class="field-row">
      <div class="field"><label>날짜</label><input id="f-date" type="date" value="${r?.date||''}"></div>
      <div class="field"><label>시간</label><input id="f-time" type="time" value="${r?.time||'10:00'}"></div>
    </div>
    <div class="field"><label>진료과</label><select id="f-dept">${DATA.meta.appointmentDepts.map(t=>`<option ${r?.dept===t?'selected':''}>${t}</option>`).join('')}</select></div>
    <div class="field-row">
      <div class="field"><label>의사</label><input id="f-doctor" value="${escape(r?.doctor||'')}"></div>
      <div class="field"><label>병원</label><input id="f-hospital" value="${escape(r?.hospital||'')}"></div>
    </div>
    <div class="field"><label>메모</label><textarea id="f-note">${escape(r?.note||'')}</textarea></div>
  `;
  showModal(id?'예약 수정':'새 예약', r?escape(r.dept+' '+r.date):'정기 검진 예약', html, id);
}
function openContactModal(id){
  const r=id?DATA.contacts.find(x=>x.id===id):null;
  modalCtx={kind:'contact',id};
  const html=`
    <div class="field"><label>이름</label><input id="f-name" value="${escape(r?.name||'')}"></div>
    <div class="field"><label>역할/구분</label><input id="f-role" value="${escape(r?.role||'')}"></div>
    <div class="field"><label>전화번호</label><input id="f-phone" value="${escape(r?.phone||'')}"></div>
    <div class="field"><label>메모</label><textarea id="f-note">${escape(r?.note||'')}</textarea></div>
  `;
  showModal(id?'연락처 수정':'새 연락처', '응급/의료진 연락처', html, id);
}
function openMedModal(id){
  const r=id?DATA.medications.find(x=>x.id===id):null;
  modalCtx={kind:'med',id};
  const html=`
    <div class="field"><label>약 이름</label><input id="f-name" value="${escape(r?.name||'')}"></div>
    <div class="field-row">
      <div class="field"><label>용량</label><input id="f-dose" value="${escape(r?.dose||'')}"></div>
      <div class="field"><label>종류</label><select id="f-type">${DATA.meta.medicineTypes.map(t=>`<option ${r?.type===t?'selected':''}>${t}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>복용 시간</label><input id="f-timing" value="${escape(r?.timing||'아침 식후')}"></div>
    <div class="field"><label>활성</label><select id="f-active"><option value="true" ${r?.active!==false?'selected':''}>활성</option><option value="false" ${r?.active===false?'selected':''}>비활성</option></select></div>
  `;
  showModal(id?'약물 수정':'새 약물 등록', r?escape(r.name):'처방 약물 등록', html, id);
}

function showModal(title, sub, html, hasId){
  document.getElementById('modalTitle').textContent=title;
  document.getElementById('modalSub').textContent=sub;
  document.getElementById('modalBody').innerHTML=html;
  document.getElementById('modalBg').classList.add('active');
  document.getElementById('btnDelete').style.display=hasId?'inline-flex':'none';
}
function closeModal(){document.getElementById('modalBg').classList.remove('active');modalCtx=null}
document.getElementById('modalClose').addEventListener('click',closeModal);
document.getElementById('modalCancel').addEventListener('click',closeModal);
document.getElementById('modalBg').addEventListener('click',e=>{if(e.target.id==='modalBg')closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});

document.getElementById('modalSave').addEventListener('click',()=>{
  if(!modalCtx)return;
  const str=id=>(document.getElementById(id)?.value||'').trim();
  const num=id=>parseFloat(document.getElementById(id)?.value||0)||0;
  flashSync('dirty');
  const k=modalCtx.kind;
  if(k==='glucose'){
    const type=document.querySelector('#kindPicker .kind-btn.active')?.dataset.type||'공복';
    const rec={date:str('f-date'),time:str('f-time'),type,value:num('f-value'),note:str('f-note')};
    if(modalCtx.id){Object.assign(DATA.glucose.find(x=>x.id===modalCtx.id),rec)}else{rec.id=DATA.nextGlucoseId++;DATA.glucose.push(rec)}
  }else if(k==='meal'){
    const meal=document.querySelector('#kindPicker .kind-btn.active')?.dataset.type||'아침';
    const rec={date:str('f-date'),time:str('f-time'),meal,foods:str('f-foods'),carbs:num('f-carbs'),calories:num('f-calories'),note:str('f-note')};
    if(modalCtx.id){Object.assign(DATA.meals.find(x=>x.id===modalCtx.id),rec)}else{rec.id=DATA.nextMealId++;DATA.meals.push(rec)}
  }else if(k==='exercise'){
    const rec={date:str('f-date'),time:str('f-time'),type:str('f-type'),intensity:str('f-intensity'),duration:num('f-duration'),note:str('f-note')};
    if(modalCtx.id){Object.assign(DATA.exercises.find(x=>x.id===modalCtx.id),rec)}else{rec.id=DATA.nextExerciseId++;DATA.exercises.push(rec)}
  }else if(k==='hba1c'){
    const rec={date:str('f-date'),value:num('f-value'),note:str('f-note')};
    if(modalCtx.id){Object.assign(DATA.hba1c.find(x=>x.id===modalCtx.id),rec)}else{rec.id=DATA.nextHba1cId++;DATA.hba1c.push(rec)}
  }else if(k==='vital'){
    const rec={date:str('f-date'),weight:num('f-weight'),bpSys:num('f-bpSys'),bpDia:num('f-bpDia'),pulse:num('f-pulse'),note:str('f-note')};
    if(modalCtx.id){Object.assign(DATA.vitals.find(x=>x.id===modalCtx.id),rec)}else{rec.id=DATA.nextVitalId++;DATA.vitals.push(rec)}
  }else if(k==='appt'){
    const rec={date:str('f-date'),time:str('f-time'),dept:str('f-dept'),doctor:str('f-doctor'),hospital:str('f-hospital'),note:str('f-note')};
    if(modalCtx.id){Object.assign(DATA.appointments.find(x=>x.id===modalCtx.id),rec)}else{rec.id=DATA.nextApptId++;DATA.appointments.push(rec)}
  }else if(k==='contact'){
    const rec={name:str('f-name'),role:str('f-role'),phone:str('f-phone'),note:str('f-note')};
    if(modalCtx.id){Object.assign(DATA.contacts.find(x=>x.id===modalCtx.id),rec)}else{rec.id=DATA.nextContactId++;DATA.contacts.push(rec)}
  }else if(k==='med'){
    const rec={name:str('f-name'),dose:str('f-dose'),type:str('f-type'),timing:str('f-timing'),active:str('f-active')==='true'};
    if(modalCtx.id){Object.assign(DATA.medications.find(x=>x.id===modalCtx.id),rec)}else{rec.id=DATA.nextMedId++;DATA.medications.push(rec)}
  }
  saveData();rerenderAll();closeModal();toast('저장됨','ok');
});
document.getElementById('btnDelete').addEventListener('click',()=>{
  if(!modalCtx||!modalCtx.id)return;
  if(!confirm('삭제하시겠습니까?'))return;
  const k=modalCtx.kind, id=modalCtx.id;
  flashSync('dirty');
  if(k==='glucose')DATA.glucose=DATA.glucose.filter(x=>x.id!==id);
  else if(k==='meal')DATA.meals=DATA.meals.filter(x=>x.id!==id);
  else if(k==='exercise')DATA.exercises=DATA.exercises.filter(x=>x.id!==id);
  else if(k==='hba1c')DATA.hba1c=DATA.hba1c.filter(x=>x.id!==id);
  else if(k==='vital')DATA.vitals=DATA.vitals.filter(x=>x.id!==id);
  else if(k==='appt')DATA.appointments=DATA.appointments.filter(x=>x.id!==id);
  else if(k==='contact')DATA.contacts=DATA.contacts.filter(x=>x.id!==id);
  else if(k==='med')DATA.medications=DATA.medications.filter(x=>x.id!==id);
  saveData();rerenderAll();closeModal();toast('삭제됨','ok');
});

// FAB → 현재 뷰에 맞는 모달
document.getElementById('fabAdd').addEventListener('click',()=>{
  const active = document.querySelector('.view.active').id;
  if(active==='view-glucose'||active==='view-dash')openGlucoseModal(null);
  else if(active==='view-meal')openMealModal(null);
  else if(active==='view-exercise')openExerciseModal(null);
  else if(active==='view-medication')openMedModal(null);
  else if(active==='view-trend')openHba1cModal(null);
  else if(active==='view-appointment')openApptModal(null);
  else if(active==='view-emergency')openContactModal(null);
  else openGlucoseModal(null);
});

function rerenderAll(){
  renderDashKPI();renderChart();renderGlucoseList();renderMealList();renderExerciseList();renderMeds();renderTrend();renderAppt();renderContacts();
}

// 입력 페이지 (수동/엑셀/스캔)
document.getElementById('imManual')?.addEventListener('click',()=>openGlucoseModal(null));
document.getElementById('imExcel')?.addEventListener('click',()=>document.getElementById('excelFile').click());
document.getElementById('imScan')?.addEventListener('click',()=>document.getElementById('scanFile').click());
document.getElementById('excelFile')?.addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=ev=>{
    try{
      const wb=XLSX.read(new Uint8Array(ev.target.result),{type:'array',cellDates:true});
      const ws=wb.Sheets[wb.SheetNames[0]];
      const rows=XLSX.utils.sheet_to_json(ws,{defval:'',raw:false});
      if(!confirm(`엑셀 ${rows.length}개 행 발견. 혈당 기록으로 가져옵니다. 계속할까요?`))return;
      let added=0;
      rows.forEach(r=>{
        const date=String(r['날짜']||r['date']||'').trim();
        const value=parseInt(String(r['혈당']||r['value']||r['glucose']||'').replace(/[^\d]/g,''))||0;
        if(!date||!value)return;
        const time=String(r['시간']||r['time']||'07:00');
        const type=String(r['유형']||r['type']||'공복');
        DATA.glucose.push({id:DATA.nextGlucoseId++,date,time,type,value,note:String(r['메모']||'')});
        added++;
      });
      flashSync('dirty');saveData();rerenderAll();
      toast(`${added}건 추가됨`,'ok');
    }catch(err){toast('엑셀 읽기 실패: '+err.message,'err')}
  };
  r.readAsArrayBuffer(f);e.target.value='';
});
document.getElementById('scanFile')?.addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=ev=>{
    document.getElementById('scanImg').src=ev.target.result;
    document.getElementById('scanSection').style.display='block';
    document.getElementById('scanSection').scrollIntoView({behavior:'smooth'});
  };
  r.readAsDataURL(f);e.target.value='';
});
document.getElementById('btnScanClose')?.addEventListener('click',()=>{document.getElementById('scanSection').style.display='none'});

// 백업/복원
document.getElementById('btnExport').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(DATA,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=FILE_NAME;
  document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
  toast('다운로드 완료','ok');
});
document.getElementById('btnImport').addEventListener('click',()=>document.getElementById('fileImport').click());
document.getElementById('fileImport').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=ev=>{
    try{const p=JSON.parse(ev.target.result);if(!p.glucose)throw new Error('형식 오류');
      if(!confirm('덮어쓰시겠습니까?'))return;
      DATA=p;saveData(true);rerenderAll();toast('가져오기 완료','ok');
    }catch(err){toast('실패: '+err.message,'err')}
  };r.readAsText(f,'utf-8');e.target.value='';
});
document.getElementById('btnReset').addEventListener('click',()=>{
  if(!confirm('초기 샘플 데이터로 복원합니다. 계속할까요?'))return;
  DATA=deepClone(window.INITIAL_DATA);saveData(true);rerenderAll();toast('초기화 완료','ok');
});

// ============ GitHub Gist ============
function getSyncConfig(){try{return JSON.parse(localStorage.getItem(SYNC_KEY)||'{}')}catch{return{}}}
function setSyncConfig(c){localStorage.setItem(SYNC_KEY,JSON.stringify(c))}
function encodeSyncCode(t,g){return'diabetesSync:'+btoa(unescape(encodeURIComponent(t+':'+g)))}
function decodeSyncCode(c){if(!c)return null;const m=String(c).trim().match(/^(?:diabetesSync|dkbiSync|ledgerSync|realestateSync|wolsanSync|retireSync):(.+)$/);if(!m)return null;try{const r=decodeURIComponent(escape(atob(m[1])));const i=r.indexOf(':');return i<0?null:{token:r.slice(0,i),gistId:r.slice(i+1)}}catch{return null}}
async function ghFetch(u,o,t){o=o||{};o.headers=Object.assign({'Accept':'application/vnd.github+json','Authorization':'token '+t},o.headers||{});const r=await fetch(u,o);if(!r.ok){let m=r.status+' '+r.statusText;try{const j=await r.json();if(j.message)m+=' — '+j.message}catch{};throw new Error(m)}return r.json()}
async function createGist(t,d){return ghFetch('https://api.github.com/gists',{method:'POST',body:JSON.stringify({description:'당뇨 관리 시스템 자동 동기화 (private)',public:false,files:{[GIST_FILENAME]:{content:JSON.stringify(d,null,2)}}})},t)}
async function readGist(t,g){const j=await ghFetch('https://api.github.com/gists/'+encodeURIComponent(g),{},t);const f=j.files&&j.files[GIST_FILENAME];if(!f)throw new Error('파일 없음');let c=f.content;if(f.truncated&&f.raw_url){const r=await fetch(f.raw_url);c=await r.text()}return JSON.parse(c)}
async function updateGist(t,g,d){return ghFetch('https://api.github.com/gists/'+encodeURIComponent(g),{method:'PATCH',body:JSON.stringify({files:{[GIST_FILENAME]:{content:JSON.stringify(d,null,2)}}})},t)}
function setSyncBadge(s){const b=document.getElementById('syncStateBadge');if(!b)return;b.classList.remove('off','on','syncing');if(s==='on'){b.classList.add('on');b.textContent='ON'}else if(s==='syncing'){b.classList.add('syncing');b.textContent='SYNCING'}else{b.classList.add('off');b.textContent='OFF'}}
function setSyncStatusText(s){const e=document.getElementById('syncStatusText');if(e)e.textContent=s}
function setSyncLastTime(d){const e=document.getElementById('syncLastTime');if(!e)return;if(!d){e.textContent='-';return}const di=Date.now()-new Date(d).getTime();if(di<10000)e.textContent='방금 전';else if(di<60000)e.textContent=Math.floor(di/1000)+'초 전';else if(di<3600000)e.textContent=Math.floor(di/60000)+'분 전';else e.textContent=new Date(d).toLocaleString('ko-KR')}
function refreshSyncUI(){const c=getSyncConfig();const s1=document.getElementById('syncStep1'),s2=document.getElementById('syncStep2');if(c.enabled&&c.token&&c.gistId){s1.style.display='none';s2.style.display='block';document.getElementById('syncGistId').textContent=c.gistId.slice(0,8)+'...'+c.gistId.slice(-4);document.getElementById('syncCodeOut').value=encodeSyncCode(c.token,c.gistId);setSyncBadge('on');setSyncLastTime(c.lastSync);flashSync('cloud')}else{s1.style.display='block';s2.style.display='none';setSyncBadge('off')}}
let pushTimer=null,pushInflight=false;
function schedulePush(){setSyncBadge('syncing');setSyncStatusText('업로드 대기 중…');clearTimeout(pushTimer);pushTimer=setTimeout(doPush,PUSH_DEBOUNCE_MS)}
async function doPush(){const c=getSyncConfig();if(!c.enabled||!c.token||!c.gistId)return;if(pushInflight){schedulePush();return}pushInflight=true;try{setSyncBadge('syncing');setSyncStatusText('업로드 중…');flashSync('syncing');await updateGist(c.token,c.gistId,DATA);c.lastSync=new Date().toISOString();setSyncConfig(c);setSyncBadge('on');setSyncStatusText('연결됨');setSyncLastTime(c.lastSync);flashSync('cloud')}catch(e){setSyncBadge('on');setSyncStatusText('실패: '+e.message);toast('업로드 실패: '+e.message,'err')}finally{pushInflight=false}}
let pullTimer=null,pullInflight=false;
async function doPull(silent){const c=getSyncConfig();if(!c.enabled||!c.token||!c.gistId)return;if(pullInflight)return;pullInflight=true;try{if(!silent){setSyncBadge('syncing');setSyncStatusText('확인 중…');flashSync('syncing')}const rem=await readGist(c.token,c.gistId);if(rem&&rem.updatedAt&&rem.updatedAt>(DATA.updatedAt||'')){DATA=rem;saveData(true,{fromRemote:true});rerenderAll();if(!silent)toast('변경사항 받음','ok')}c.lastSync=new Date().toISOString();setSyncConfig(c);setSyncBadge('on');setSyncStatusText('연결됨');setSyncLastTime(c.lastSync);flashSync('cloud')}catch(e){setSyncBadge('on');setSyncStatusText('실패: '+e.message);if(!silent)toast('확인 실패: '+e.message,'err')}finally{pullInflight=false}}
function startPullLoop(){clearInterval(pullTimer);pullTimer=setInterval(()=>doPull(true),PULL_INTERVAL_MS)}
function stopPullLoop(){clearInterval(pullTimer);pullTimer=null}
window.addEventListener('focus',()=>{const c=getSyncConfig();if(c.enabled)doPull(true)});
document.getElementById('btnSyncStart').addEventListener('click',async()=>{
  const t=document.getElementById('ghToken').value.trim();const c=document.getElementById('ghSyncCode').value.trim();
  const btn=document.getElementById('btnSyncStart');btn.disabled=true;btn.textContent='연결 중…';
  try{let token,gistId;
    if(c){const d=decodeSyncCode(c);if(!d)throw new Error('형식 오류');token=d.token;gistId=d.gistId;const rem=await readGist(token,gistId);if(rem&&rem.updatedAt&&rem.updatedAt>(DATA.updatedAt||'')){DATA=rem;saveData(true,{fromRemote:true});rerenderAll()}}
    else if(t){if(!/^gh[ps]_/.test(t)&&!/^github_pat_/.test(t)){if(!confirm('토큰 형식 비일반. 계속?')){btn.disabled=false;btn.textContent='☁️ 동기화 시작';return}}token=t;const g=await createGist(token,DATA);gistId=g.id}
    else throw new Error('토큰 또는 코드 필요');
    setSyncConfig({enabled:true,token,gistId,lastSync:new Date().toISOString()});
    refreshSyncUI();startPullLoop();toast('동기화 시작됨','ok');
    document.getElementById('ghToken').value='';document.getElementById('ghSyncCode').value='';
  }catch(e){toast('실패: '+e.message,'err')}finally{btn.disabled=false;btn.textContent='☁️ 동기화 시작'}
});
document.getElementById('btnSyncStop').addEventListener('click',()=>{if(!confirm('끄시겠습니까?'))return;setSyncConfig({});stopPullLoop();clearTimeout(pushTimer);refreshSyncUI();flashSync('saved');toast('동기화 꺼짐')});
document.getElementById('btnSyncNow').addEventListener('click',async()=>{await doPush();await doPull()});
document.getElementById('btnCopyCode').addEventListener('click',async()=>{const c=document.getElementById('syncCodeOut').value;try{await navigator.clipboard.writeText(c);toast('복사 완료','ok')}catch{document.getElementById('syncCodeOut').select();document.execCommand('copy');toast('복사 완료','ok')}});
(function bootSync(){const c=getSyncConfig();refreshSyncUI();if(c.enabled&&c.token&&c.gistId){doPull(true);startPullLoop()};setInterval(()=>{const x=getSyncConfig();if(x.enabled&&x.lastSync)setSyncLastTime(x.lastSync)},5000)})();

// 초기 부트
rerenderAll();
if(!getSyncConfig().enabled) flashSync('saved');
