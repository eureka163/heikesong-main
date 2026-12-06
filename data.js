/* 偏鄉醫療輔助平台 — 資料層（本地演示模式） */
(function (global) {
  'use strict';

  var KEY = 'ruralcare.db.v1';

  // 深圳 MVP 醫院資料（GCJ-02 座標，遍佈各行政區；皆為虛擬示範資料）
  var hospitals = [
    { id: 'h1', name: '深圳市人民醫院', district: '羅湖區', level: '三甲', address: '深圳市羅湖區東門北路3005號', lat: 22.5431, lng: 114.0579, phone: '0755-25521834', dept: ['心內科', '老年醫學科', '呼吸內科'] },
    { id: 'h2', name: '北京大學深圳醫院', district: '福田區', level: '三甲', address: '深圳市福田區蓮花路1120號', lat: 22.5602, lng: 114.0256, phone: '0755-83923333', dept: ['神經內科', '老年醫學科', '心內科'] },
    { id: 'h3', name: '深圳市第二人民醫院', district: '福田區', level: '三甲', address: '深圳市福田區筍崗西路3002號', lat: 22.5578, lng: 114.0893, phone: '0755-83366333', dept: ['骨科', '神經內科'] },
    { id: 'h4', name: '南山區人民醫院', district: '南山區', level: '三級', address: '深圳市南山區桃園路36號', lat: 22.5305, lng: 113.9300, phone: '0755-26668555', dept: ['內分泌科', '心內科'] },
    { id: 'h5', name: '福田區人民醫院', district: '福田區', level: '三級', address: '深圳市福田區福民路18號', lat: 22.5218, lng: 114.0552, phone: '0755-83822222', dept: ['呼吸內科', '骨科'] },
    { id: 'h6', name: '深圳市第三人民醫院', district: '龍崗區', level: '三甲', address: '深圳市龍崗區布瀾路', lat: 22.6410, lng: 114.0770, phone: '0755-61222333', dept: ['呼吸內科', '感染科'] },
    { id: 'h7', name: '寶安區人民醫院', district: '寶安區', level: '三級', address: '深圳市寶安區新安街道龍井路', lat: 22.5560, lng: 113.8500, phone: '0755-27783111', dept: ['心內科', '骨科', '呼吸內科'] },
    { id: 'h8', name: '龍崗區中心醫院', district: '龍崗區', level: '三甲', address: '深圳市龍崗區龍城街道愛心路', lat: 22.7200, lng: 114.2500, phone: '0755-28930000', dept: ['心內科', '神經內科', '老年醫學科'] },
    { id: 'h9', name: '龍華區人民醫院', district: '龍華區', level: '三級', address: '深圳市龍華區龍華街道和平路', lat: 22.6600, lng: 114.0300, phone: '0755-28010001', dept: ['內分泌科', '呼吸內科', '骨科'] },
    { id: 'h10', name: '坪山區人民醫院', district: '坪山區', level: '三級', address: '深圳市坪山區坪山街道建設路', lat: 22.6900, lng: 114.3400, phone: '0755-84620000', dept: ['骨科', '老年醫學科', '心內科'] },
    { id: 'h11', name: '光明區人民醫院', district: '光明區', level: '三級', address: '深圳市光明區光明街道樂平路', lat: 22.7500, lng: 113.9300, phone: '0755-27160001', dept: ['內分泌科', '老年醫學科', '呼吸內科'] },
    { id: 'h12', name: '鹽田區人民醫院', district: '鹽田區', level: '三級', address: '深圳市鹽田區海山街道梧桐路', lat: 22.5600, lng: 114.2700, phone: '0755-25220000', dept: ['心內科', '骨科', '神經內科'] },
    { id: 'h13', name: '大鵬新區人民醫院', district: '大鵬新區', level: '二級', address: '深圳市大鵬新區葵涌街道金業路', lat: 22.6000, lng: 114.4800, phone: '0755-89710000', dept: ['老年醫學科', '呼吸內科', '骨科'] },
    { id: 'h14', name: '深圳市婦幼保健院', district: '福田區', level: '三甲', address: '深圳市福田區紅荔路2004號', lat: 22.5400, lng: 114.0600, phone: '0755-83280000', dept: ['老年醫學科', '內分泌科', '心內科'] },
    { id: 'h15', name: '深圳大學總醫院', district: '南山區', level: '三甲', address: '深圳市南山區桃園路36號', lat: 22.5330, lng: 113.9330, phone: '0755-26910000', dept: ['神經內科', '心內科', '老年醫學科'] },
    { id: 'h16', name: '蛇口人民醫院', district: '南山區', level: '三級', address: '深圳市南山區蛇口工業七路', lat: 22.4800, lng: 113.9100, phone: '0755-26690000', dept: ['呼吸內科', '骨科', '內分泌科'] },
    { id: 'h17', name: '羅湖區人民醫院', district: '羅湖區', level: '三級', address: '深圳市羅湖區東門中路206號', lat: 22.5560, lng: 114.1180, phone: '0755-25500000', dept: ['心內科', '老年醫學科', '神經內科'] },
    { id: 'h18', name: '深圳市中醫院', district: '福田區', level: '三甲', address: '深圳市福田區福華路2號', lat: 22.5450, lng: 114.0900, phone: '0755-88310000', dept: ['老年醫學科', '骨科', '心內科'] }
  ];

  var doctors = [
    { id: 'd1', hospitalId: 'h1', name: '陳志明', specialty: '心內科', title: '主任醫師', years: 26, rating: 4.9, reviewCount: 218, price: 80, tags: ['高血壓', '心衰竭', '心律不整'], bio: '擅長老年人高血壓與心衰竭的長期管理，強調居家血壓監測與用藥調整。', slots: ['09:00', '10:30', '14:00', '15:30'] },
    { id: 'd2', hospitalId: 'h2', name: '林淑芬', specialty: '神經內科', title: '副主任醫師', years: 18, rating: 4.8, reviewCount: 156, price: 60, tags: ['頭痛', '中風預防', '眩暈'], bio: '專注老年頭痛、眩暈與中風風險評估，提供清楚易理解的衛教。', slots: ['08:30', '11:00', '14:30'] },
    { id: 'd3', hospitalId: 'h3', name: '黃建國', specialty: '骨科', title: '主任醫師', years: 24, rating: 4.7, reviewCount: 189, price: 70, tags: ['跌倒', '骨折', '關節退化'], bio: '老年跌倒傷害與骨質疏鬆防治，重視術後復能與居家防跌改造。', slots: ['09:30', '13:30', '16:00'] },
    { id: 'd4', hospitalId: 'h4', name: '張美玲', specialty: '內分泌科', title: '副主任醫師', years: 16, rating: 4.9, reviewCount: 132, price: 55, tags: ['糖尿病', '血糖控制', '足部照護'], bio: '老年糖尿病整合照護，特別擅長避免低血糖與多重用藥問題。', slots: ['08:00', '10:00', '15:00'] },
    { id: 'd5', hospitalId: 'h5', name: '李文華', specialty: '呼吸內科', title: '主治醫師', years: 12, rating: 4.6, reviewCount: 98, price: 40, tags: ['咳嗽', '氣喘', '慢阻肺'], bio: '慢性咳嗽與呼吸道疾病追蹤，協助居家吸入器使用訓練。', slots: ['09:00', '11:30', '14:00'] },
    { id: 'd6', hospitalId: 'h2', name: '王思婷', specialty: '老年醫學科', title: '主任醫師', years: 29, rating: 4.9, reviewCount: 201, price: 90, tags: ['多重用藥', '衰弱', '失智'], bio: '老年綜合評估、多重用藥整合與衰弱預防，適合慢性病多重就醫的長輩。', slots: ['08:30', '10:00', '13:30', '15:00'] }
  ];

  var reviews = [
    { id: 'r1', doctorId: 'd1', patient: '陳先生', rating: 5, date: '2026-11-28', text: '解釋得很清楚，把我爸的血壓藥調整後頭暈改善很多。', tags: ['解說清楚', '有耐心'] },
    { id: 'r2', doctorId: 'd1', patient: '黃女士', rating: 5, date: '2026-11-15', text: '會提醒在家怎麼量血壓、什麼時候要趕快來急診，很實用。', tags: ['衛教詳細'] },
    { id: 'r3', doctorId: 'd2', patient: '林先生', rating: 5, date: '2026-12-01', text: '阿母眩暈很久，醫生一步一步問症狀，判斷是耳石症，治療後好很多。', tags: ['專業', '細心'] },
    { id: 'r4', doctorId: 'd3', patient: '張女士', rating: 4, date: '2026-11-20', text: '父親跌倒後骨折，手術安排很快，也教了家裡防跌的做法。', tags: ['效率高'] },
    { id: 'r5', doctorId: 'd4', patient: '李先生的女兒', rating: 5, date: '2026-11-30', text: '糖尿病衛教很完整，不再一直加藥，改以飲食和運動為主。', tags: ['不亂開藥', '有耐心'] },
    { id: 'r6', doctorId: 'd5', patient: '周先生', rating: 4, date: '2026-11-10', text: '看診時間有點短，但處方有效，咳嗽兩週就好了。', tags: ['有效'] },
    { id: 'r7', doctorId: 'd6', patient: '吳女士', rating: 5, date: '2026-12-02', text: '一次把阿嬤的五種藥整理好，還打電話追蹤，非常難得。', tags: ['整合用藥', '關心'] },
    { id: 'r8', doctorId: 'd6', patient: '鄭先生', rating: 5, date: '2026-11-18', text: '對失智家屬的照顧者衛教很貼心，也提供社福資源資訊。', tags: ['資源充足', '同理心'] }
  ];

  /* ---- 深圳 MVP：其餘各區的虛擬醫生與評價（用固定種子產生，資料可重現） ---- */
  hospitals.forEach(function (h) { h.virtual = true; });
  doctors.forEach(function (d) { d.virtual = true; });

  var SURNAMES = ['王', '李', '張', '劉', '陳', '楊', '黃', '趙', '周', '吳', '徐', '孫', '胡', '朱', '高', '林', '何', '郭', '馬', '羅', '梁', '宋', '鄭', '謝', '韓', '唐', '馮', '董'];
  var GIVEN = ['建華', '志強', '國平', '秀英', '麗娟', '文斌', '雅婷', '思遠', '慧敏', '啟明', '靜怡', '天佑', '佩珊', '浩然', '若蘭', '嘉豪', '月琴', '振宇', '淑貞', '明哲'];
  var SPECIALTIES = ['心內科', '神經內科', '骨科', '內分泌科', '呼吸內科', '老年醫學科', '消化內科', '腎內科'];
  var SPEC_TAGS = {
    '心內科': ['高血壓', '心衰竭', '心律不整'],
    '神經內科': ['頭痛', '眩暈', '中風預防'],
    '骨科': ['跌倒', '骨折', '關節退化'],
    '內分泌科': ['糖尿病', '血糖控制', '足部照護'],
    '呼吸內科': ['咳嗽', '氣喘', '慢阻肺'],
    '老年醫學科': ['多重用藥', '衰弱', '失智'],
    '消化內科': ['胃痛', '便秘', '食慾不振'],
    '腎內科': ['水腫', '腎功能', '洗腎追蹤']
  };
  var SPEC_BIO = {
    '心內科': '擅長老年高血壓、心衰竭與心律不整的長期追蹤，重視居家血壓記錄。',
    '神經內科': '專注老年頭痛、眩暈與中風風險評估，衛教清楚易懂。',
    '骨科': '處理老年跌倒傷害、骨質疏鬆與關節退化，強調居家防跌。',
    '內分泌科': '糖尿病整合照護，優先避免低血糖與多重用藥交互作用。',
    '呼吸內科': '慢性咳嗽、氣喘與慢阻肺追蹤，協助吸入器使用訓練。',
    '老年醫學科': '老年綜合評估、多重用藥整合與衰弱預防。',
    '消化內科': '老年胃腸不適、便秘與營養狀態評估。',
    '腎內科': '慢性腎病追蹤、水腫與用藥劑量調整。'
  };
  var REVIEW_TEXT = [
    '醫生解釋得很清楚，阿嬤聽得懂，回診時也記得問她的日常狀況。',
    '看診有耐心，會把居家照護的細節寫在紙上給家屬。',
    '調整用藥後症狀改善很多，沒有亂開藥，很放心。',
    '預約過程順利，診間等待時間可接受，護理師也很親切。',
    '針對慢性病給了完整的追蹤計畫，子女遠地也能照顧。'
  ];
  var REVIEW_TAGS = [['解說清楚', '有耐心'], ['用藥謹慎'], ['衛教詳細'], ['效率高'], ['同理心']];
  function seeded(n) { return ((n * 9301 + 49297) % 233280) / 233280; }
  var reviewNo = 100;
  hospitals.slice(6).forEach(function (h, hi) {
    for (var j = 0; j < 5; j++) {
      var n = hi * 5 + j;
      var sp = SPECIALTIES[(hi + j) % SPECIALTIES.length];
      var name = SURNAMES[(n * 3 + 1) % SURNAMES.length] + GIVEN[(n * 7 + 2) % GIVEN.length];
      var rating = Math.round((4.3 + seeded(n + 11) * 0.7) * 10) / 10;
      var doctor = {
        id: 'd' + (7 + n), hospitalId: h.id, name: name, specialty: sp,
        title: ['主任醫師', '副主任醫師', '主治醫師'][j % 3],
        years: 10 + Math.floor(seeded(n + 31) * 22),
        rating: rating, reviewCount: 30 + Math.floor(seeded(n + 51) * 160),
        price: 35 + Math.floor(seeded(n + 71) * 55),
        tags: SPEC_TAGS[sp], bio: SPEC_BIO[sp],
        slots: [['08:30', '10:00', '14:00'], ['09:00', '11:30', '15:00'], ['09:30', '13:30', '16:00']][j % 3],
        virtual: true
      };
      doctors.push(doctor);
      for (var k = 0; k < 3; k++) {
        reviews.push({
          id: 'r' + (reviewNo++), doctorId: doctor.id,
          patient: ['王先生', '李女士', '陳小姐', '黃先生', '林女士'][(n + k) % 5],
          rating: k === 2 ? 4 : 5,
          date: ['2026-11-08', '2026-11-19', '2026-12-01'][k],
          text: REVIEW_TEXT[(n + k) % REVIEW_TEXT.length],
          tags: REVIEW_TAGS[(n + k) % REVIEW_TAGS.length]
        });
      }
    }
  });

  // 真實文獻快照（Europe PMC / PubMed 索引，2026-11 ~ 2026-12）
  var knowledge = [
    {
      id: 'k1', title: 'Management of hypertension in older persons: what do the 2023/2024 ESH, 2024 ESC and 2025 AHA/ACC guidelines tell us?',
      zh: '高齡高血壓的最新指南重點：提醒長輩降血壓不宜過急，需監測站立血壓並避免多重用藥造成的低血壓。',
      source: 'J Hypertens · PubMed', date: '2026-11-17', pmid: '43043764', doi: '10.1097/hjh.0000000000004504',
      topic: '高血壓', url: 'https://pubmed.ncbi.nlm.nih.gov/43043764/'
    },
    {
      id: 'k2', title: 'Falls in Older Adults in Acute Care Settings: Frailty, Sarcopenia, Clinical Decision-Making, and Prevention Strategies.',
      zh: '老年人跌倒與肌少症、衰弱密切相關；建議居家做肌力訓練、改善照明與移除地毯。',
      source: 'J Frailty Sarcopenia Falls · PubMed', date: '2026-12-01', pmid: '43122050', doi: '10.22540/jfsf-11-365',
      topic: '跌倒預防', url: 'https://pubmed.ncbi.nlm.nih.gov/43122050/'
    },
    {
      id: 'k3', title: 'Climate-sensitive fall risk in ageing populations: a public health perspective.',
      zh: '氣溫與濕度變化會影響老年人跌倒風險；潮濕地面與極端天氣外出需特別留意。',
      source: 'Front Public Health · PubMed', date: '2026-11-11', pmid: '43094740', doi: '10.3389/fpubh.2026.1871828',
      topic: '跌倒預防', url: 'https://pubmed.ncbi.nlm.nih.gov/43094740/'
    },
    {
      id: 'k4', title: 'Pathophysiology and Treatment of Type 1 Diabetes in Older Adults.',
      zh: '高齡糖尿病治療須簡化胰島素方案，優先避免低血糖，較不必嚴格追求極低糖化血色素。',
      source: 'Diabetes Care · PubMed', date: '2026-12-01', pmid: '42237872', doi: '10.2337/dci25-0143',
      topic: '糖尿病', url: 'https://pubmed.ncbi.nlm.nih.gov/42237872/'
    },
    {
      id: 'k5', title: 'Functional Capacity and Medication Adherence Associated with Self-Care Practices Among Older Adults with Type 2 Diabetes Mellitus.',
      zh: '功能狀態與用藥遵從度影響糖尿病自我照護；子女可協助建立簡單的服藥與血糖記錄表。',
      source: 'Patient Prefer Adherence · PubMed', date: '2026-11-13', pmid: '43054614', doi: '10.2147/ppa.s628808',
      topic: '糖尿病', url: 'https://pubmed.ncbi.nlm.nih.gov/43054614/'
    },
    {
      id: 'k6', title: 'Trends in Self-Reported Vision Difficulty and Eye Care Utilization Among Adults With Diabetes.',
      zh: '糖尿病患者視力問題仍需定期眼科檢查；視力模糊增加跌倒與用藥錯誤風險。',
      source: 'JAMA Ophthalmol · PubMed', date: '2026-11-25', pmid: '43084389', doi: '10.1001/jamaophthalmol.2026.5345',
      topic: '糖尿病', url: 'https://pubmed.ncbi.nlm.nih.gov/43084389/'
    }
  ];

  var patients = [
    { id: 'p1', name: '林阿伯', age: 76, gender: '男', childName: '林維振', relation: '兒子', chronic: ['高血壓', '糖尿病'], address: '深圳市南山區', lat: 22.5320, lng: 113.9350, avatar: '林' },
    { id: 'p2', name: '陳阿嬤', age: 81, gender: '女', childName: '陳小姐', relation: '女兒', chronic: ['心衰竭', '骨質疏鬆'], address: '深圳市福田區', lat: 22.5205, lng: 114.0510, avatar: '陳' }
  ];

  var consultations = [
    { id: 'c1', patientId: 'p1', symptom: '早上起床頭有點暈，血壓 148/92', severity: 'medium', advice: '先坐下休息、再量一次血壓並記錄；若持續頭暈或血壓超過 180/120，請尽快就醫。', sources: ['k1'], createdAt: '2026-12-03T08:20:00', author: 'AI 助手（離線示範）' },
    { id: 'c2', patientId: 'p2', symptom: '晚上走路時差點跌倒，膝蓋痠痛', severity: 'medium', advice: '先確認沒有撞到頭；建議近期安排骨科評估，並移除家中地毯、加裝浴室扶手。', sources: ['k2'], createdAt: '2026-12-02T19:40:00', author: 'AI 助手（離線示範）' }
  ];

  var appointments = [
    { id: 'a1', patientId: 'p1', doctorId: 'd1', date: '2026-12-08', slot: '10:30', reason: '高血壓追蹤', status: 'confirmed', createdAt: '2026-12-01T10:00:00' }
  ];

  function defaultDB() {
    return {
      hospitals: hospitals,
      doctors: doctors,
      reviews: reviews,
      knowledge: knowledge,
      patients: patients,
      consultations: consultations,
      appointments: appointments,
      settings: { endpoint: '', model: '', apiKey: '', asrEndpoint: '', asrModel: '', lastSync: null, syncTopics: ['高血壓', '跌倒預防', '糖尿病'] },
      meta: { version: 2, demo: true, note: '深圳 MVP 虛擬醫院／醫生／評價' }
    };
  }

  function load() {
    try {
      var raw = global.localStorage.getItem(KEY);
      if (!raw) {
        var db = defaultDB();
        global.localStorage.setItem(KEY, JSON.stringify(db));
        return db;
      }
      var parsed = JSON.parse(raw);
      var base = defaultDB();
      // v1 → v2：換成遍佈深圳的 18 家醫院／60 位醫生，但保留使用者建立的行程與諮詢
      if (!parsed.meta || parsed.meta.version < 2) {
        ['hospitals', 'doctors', 'reviews', 'knowledge'].forEach(function (k) { parsed[k] = base[k]; });
        parsed.meta = base.meta;
      }
      // 補上新版欄位
      Object.keys(base).forEach(function (k) { if (parsed[k] === undefined) parsed[k] = base[k]; });
      return parsed;
    } catch (e) {
      return defaultDB();
    }
  }

  function save(db) {
    try {
      global.localStorage.setItem(KEY, JSON.stringify(db));
      return true;
    } catch (e) {
      return false;
    }
  }

  function reset() {
    global.localStorage.removeItem(KEY);
    return load();
  }

  function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  global.RCData = { load: load, save: save, reset: reset, uid: uid, defaultDB: defaultDB, KEY: KEY };
})(window);
