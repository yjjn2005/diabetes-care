window.INITIAL_DATA = {
  title: '당뇨 관리 시스템',
  subtitle: '혈당·식단·운동·약물·HbA1c·검사 통합 관리',
  updated: '2026-05-19',

  meta: {
    // 목표 범위 (mg/dL)
    targets: {
      fasting: {min: 70, max: 130, label: '공복 혈당'},
      postMeal1h: {min: 70, max: 200, label: '식후 1시간'},
      postMeal2h: {min: 70, max: 180, label: '식후 2시간'},
      bedtime: {min: 90, max: 150, label: '취침 전'},
      hba1c: {target: 6.5, max: 7.0, label: 'HbA1c (당화혈색소)'}
    },
    glucoseTypes: ['공복', '식후 1시간', '식후 2시간', '취침 전', '운동 후', '저혈당'],
    mealTypes: ['아침', '점심', '저녁', '간식'],
    exerciseTypes: ['걷기', '조깅', '자전거', '수영', '근력운동', '요가', '골프', '배드민턴', '기타'],
    intensities: ['저강도', '중강도', '고강도'],
    medicineTypes: ['경구약', '인슐린', '주사약', '기타'],
    appointmentDepts: ['내분비내과', '안과', '심장내과', '신장내과', '치과', '족부', '검사실', '기타']
  },

  // 혈당 기록 (지난 7일 샘플)
  glucose: [
    {id:1, date:'2026-05-19', time:'07:00', type:'공복', value:128, note:''},
    {id:2, date:'2026-05-19', time:'09:00', type:'식후 2시간', value:172, note:'아침 식후'},
    {id:3, date:'2026-05-18', time:'07:00', type:'공복', value:135, note:''},
    {id:4, date:'2026-05-18', time:'09:30', type:'식후 2시간', value:189, note:''},
    {id:5, date:'2026-05-18', time:'14:00', type:'식후 2시간', value:165, note:'점심 식후'},
    {id:6, date:'2026-05-18', time:'22:30', type:'취침 전', value:142, note:''},
    {id:7, date:'2026-05-17', time:'07:00', type:'공복', value:118, note:''},
    {id:8, date:'2026-05-17', time:'14:00', type:'식후 2시간', value:158, note:''},
    {id:9, date:'2026-05-17', time:'22:30', type:'취침 전', value:128, note:''},
    {id:10, date:'2026-05-16', time:'07:00', type:'공복', value:142, note:''},
    {id:11, date:'2026-05-16', time:'09:00', type:'식후 2시간', value:195, note:'아침 과식'},
    {id:12, date:'2026-05-16', time:'14:00', type:'식후 2시간', value:172, note:''},
    {id:13, date:'2026-05-15', time:'07:00', type:'공복', value:115, note:''},
    {id:14, date:'2026-05-15', time:'14:00', type:'식후 2시간', value:148, note:'점심 가볍게'},
    {id:15, date:'2026-05-15', time:'22:00', type:'취침 전', value:118, note:''},
    {id:16, date:'2026-05-14', time:'07:00', type:'공복', value:122, note:''},
    {id:17, date:'2026-05-14', time:'09:30', type:'식후 2시간', value:175, note:''},
    {id:18, date:'2026-05-13', time:'07:00', type:'공복', value:138, note:''},
    {id:19, date:'2026-05-13', time:'14:00', type:'식후 2시간', value:182, note:''}
  ],

  // 식사 기록
  meals: [
    {id:1, date:'2026-05-19', time:'07:30', meal:'아침', foods:'현미밥 1공기·된장찌개·계란찜·시금치나물', carbs:55, calories:480, note:''},
    {id:2, date:'2026-05-19', time:'12:30', meal:'점심', foods:'잡곡밥·생선구이·야채샐러드', carbs:60, calories:520, note:''},
    {id:3, date:'2026-05-18', time:'07:30', meal:'아침', foods:'토스트 2장·우유·과일', carbs:75, calories:550, note:'탄수화물 과다'},
    {id:4, date:'2026-05-18', time:'12:30', meal:'점심', foods:'비빔밥·미역국', carbs:65, calories:580, note:''},
    {id:5, date:'2026-05-18', time:'19:00', meal:'저녁', foods:'두부조림·현미밥 반공기·야채', carbs:40, calories:420, note:''},
    {id:6, date:'2026-05-17', time:'07:30', meal:'아침', foods:'오트밀·블루베리·아몬드', carbs:45, calories:380, note:'GI 낮음'},
    {id:7, date:'2026-05-17', time:'12:30', meal:'점심', foods:'닭가슴살 샐러드', carbs:30, calories:450, note:''}
  ],

  // 운동 기록
  exercises: [
    {id:1, date:'2026-05-19', time:'08:30', type:'걷기', duration:45, intensity:'중강도', note:'식후 산책'},
    {id:2, date:'2026-05-18', time:'08:00', type:'걷기', duration:60, intensity:'중강도', note:''},
    {id:3, date:'2026-05-18', time:'19:30', type:'요가', duration:30, intensity:'저강도', note:''},
    {id:4, date:'2026-05-17', time:'09:00', type:'자전거', duration:40, intensity:'중강도', note:''},
    {id:5, date:'2026-05-16', time:'08:00', type:'걷기', duration:50, intensity:'중강도', note:''},
    {id:6, date:'2026-05-15', time:'09:30', type:'골프', duration:240, intensity:'중강도', note:'9홀'},
    {id:7, date:'2026-05-14', time:'08:00', type:'걷기', duration:45, intensity:'중강도', note:''},
    {id:8, date:'2026-05-13', time:'08:00', type:'걷기', duration:60, intensity:'중강도', note:''}
  ],

  // 약물 기록 (오늘 복용 체크)
  medications: [
    {id:1, name:'메트포르민', dose:'500mg', timing:'아침 식후', type:'경구약', active:true},
    {id:2, name:'메트포르민', dose:'500mg', timing:'저녁 식후', type:'경구약', active:true},
    {id:3, name:'시타글립틴', dose:'100mg', timing:'아침 식전', type:'경구약', active:true},
    {id:4, name:'아토르바스타틴', dose:'20mg', timing:'취침 전', type:'경구약', active:true},
    {id:5, name:'아스피린', dose:'100mg', timing:'아침', type:'경구약', active:true}
  ],

  // 복용 기록 (날짜별 체크)
  medicationLog: [
    {id:1, date:'2026-05-19', medId:1, taken:true},
    {id:2, date:'2026-05-19', medId:3, taken:true},
    {id:3, date:'2026-05-18', medId:1, taken:true},
    {id:4, date:'2026-05-18', medId:2, taken:true},
    {id:5, date:'2026-05-18', medId:3, taken:true},
    {id:6, date:'2026-05-18', medId:4, taken:true},
    {id:7, date:'2026-05-18', medId:5, taken:true}
  ],

  // 체중·혈압
  vitals: [
    {id:1, date:'2026-05-19', weight:72.5, bpSys:128, bpDia:82, pulse:72, note:''},
    {id:2, date:'2026-05-15', weight:72.8, bpSys:130, bpDia:85, pulse:75, note:''},
    {id:3, date:'2026-05-12', weight:73.0, bpSys:135, bpDia:88, pulse:78, note:''},
    {id:4, date:'2026-05-05', weight:73.2, bpSys:132, bpDia:84, pulse:74, note:''},
    {id:5, date:'2026-04-28', weight:73.5, bpSys:138, bpDia:90, pulse:80, note:'운동 부족'}
  ],

  // HbA1c (당화혈색소) 분기별 측정
  hba1c: [
    {id:1, date:'2026-04-15', value:7.2, note:'개선 필요'},
    {id:2, date:'2026-01-15', value:7.5, note:''},
    {id:3, date:'2025-10-15', value:7.8, note:'약물 조정 시작'},
    {id:4, date:'2025-07-15', value:7.6, note:''},
    {id:5, date:'2025-04-15', value:7.4, note:''}
  ],

  // 예약 일정
  appointments: [
    {id:1, date:'2026-06-15', time:'10:00', dept:'내분비내과', doctor:'김영수 교수', hospital:'서울대병원', note:'HbA1c 검사 동반'},
    {id:2, date:'2026-07-20', time:'14:00', dept:'안과', doctor:'박미정 원장', hospital:'밝은안과', note:'당뇨망막병증 정기검진'},
    {id:3, date:'2026-09-10', time:'09:30', dept:'심장내과', doctor:'이준호 교수', hospital:'세브란스', note:'심전도·콜레스테롤'},
    {id:4, date:'2026-10-25', time:'11:00', dept:'족부', doctor:'정수영 원장', hospital:'당뇨족클리닉', note:'발 검사'}
  ],

  // 응급/주요 연락처
  contacts: [
    {id:1, name:'김영수 교수 (주치의)', role:'내분비내과', phone:'02-2072-2114', note:'서울대병원 외래'},
    {id:2, name:'24시간 당뇨 핫라인', role:'대한당뇨병학회', phone:'1577-1789', note:'저혈당 응급 상담'},
    {id:3, name:'응급실', role:'119', phone:'119', note:'의식 잃은 저혈당'},
    {id:4, name:'배우자', role:'보호자', phone:'010-XXXX-XXXX', note:''}
  ],

  nextGlucoseId: 100,
  nextMealId: 100,
  nextExerciseId: 100,
  nextMedId: 100,
  nextMedLogId: 100,
  nextVitalId: 100,
  nextHba1cId: 100,
  nextApptId: 100,
  nextContactId: 100
};
