/*
 * 偏鄉老人方言語音輸入模組
 * - 大按鈕、大字、可重說、必須確認後才送出
 * - 瀏覽器語音辨識 + 方言詞表本機歸一（離線可用）
 * - 不支援語音辨識時降級為「點選方言說法」，演示不中斷
 * 用法：RuralVoice.open({ onConfirm: function (text) { ... } })
 */
(function (global) {
  'use strict';

  /*
   * 詞表设计原则（扩充版）：
   * 1. 归一目标词必须是後端规则认得的标准词，否则归一了也触发不了逻辑：
   *    红旗 = 胸痛/胸悶/呼吸困難/說不出話/中風/劇烈頭痛/吐血/昏迷
   *    科室 = 頭痛/頭暈/眩暈/血壓/心悸/手麻/咳嗽/氣喘/血糖/關節/跌倒/記憶
   * 2. 每种方言尽量简繁双写 key（浏览器 zh-CN 出简体、zh-HK/zh-TW 出繁体）。
   * 3. normalize 内部按 key 长度降序替换，长说法不会被短词拆坏。
   * 4. 维度覆盖：部位 / 表现 / 程度时间 / 常见口语 / 急症说法。
   */
  var DIALECTS = [
    {
      id: 'mandarin', name: '普通話', locale: 'zh-CN',
      terms: {
        '脑壳痛': '頭痛', '脑壳晕': '頭暈', '头昏': '頭暈', '剧烈头痛': '劇烈頭痛', '痛得厉害': '劇烈頭痛',
        '肚皮痛': '肚子痛', '拉肚子': '腹瀉', '屙肚子': '腹瀉', '拉稀': '腹瀉',
        '心口痛': '胸痛', '心口闷': '胸悶', '胸口闷': '胸悶', '胸口痛': '胸痛',
        '喘不过气': '呼吸困難', '喘不上气': '呼吸困難', '透不过气': '呼吸困難', '气喘': '氣喘',
        '说不出话': '說不出話', '讲不出话': '說不出話', '手麻': '手麻', '手发麻': '手麻',
        '想吐': '噁心', '恶心': '噁心', '吐了': '嘔吐', '发烧': '發燒', '发高烧': '高燒',
        '摔了一跤': '跌倒', '跌了一跤': '跌倒', '摔倒': '跌倒', '膝盖': '膝蓋', '腰酸': '腰痠', '关节': '關節',
        '血压': '血壓', '血糖': '血糖', '口渴': '口渴', '尿多': '尿多', '记性': '記憶', '忘事': '記憶',
        '吃药': '吃藥', '没力气': '無力', '心慌': '心悸', '水肿': '水腫', '昏迷': '昏迷', '吐血': '吐血',
        '遭不住': '難受', '难受': '難受', '恼火': '難受', '好久': '多久', '越来越': '加重'
      },
      samples: [
        { say: '我頭有點痛，已經兩天了', standard: '頭痛兩天' },
        { say: '肚子痛，還拉肚子', standard: '肚子痛，腹瀉' },
        { say: '血壓有點高，頭暈', standard: '血壓高，頭暈' },
        { say: '心口悶，喘不過氣', standard: '胸悶，呼吸困難' },
        { say: '手發麻，說不出話', standard: '手麻，說不出話' }
      ]
    },
    {
      id: 'sichuan', name: '四川話', locale: 'zh-CN',
      terms: {
        '脑壳痛': '頭痛', '腦殼痛': '頭痛', '脑壳疼': '頭痛', '脑壳晕': '頭暈', '腦殼暈': '頭暈', '脑壳昏': '頭暈',
        '肚皮痛': '肚子痛', '肚子痛': '肚子痛', '屙肚子': '腹瀉', '拉肚子': '腹瀉', '屙稀': '腹瀉', '屙肚': '腹瀉',
        '心口痛': '胸痛', '心口闷': '胸悶', '心头闷': '胸悶', '胸口痛': '胸痛', '胸口闷': '胸悶',
        '喘不过气': '呼吸困難', '喘不起气': '呼吸困難', '出气恼火': '呼吸困難', '出气艱難': '呼吸困難',
        '说不出话': '說不出話', '话都说不出来': '說不出話', '讲不出话': '說不出話',
        '遭不住': '難受', '恼火': '難受', '痛得凶': '劇烈頭痛', '痛得很': '劇烈頭痛',
        '好久': '多久', '好一阵': '很久', '啥子': '什麼', '咋个': '怎麼', '啷个': '怎麼',
        '跌了一跤': '跌倒', '绊了一跤': '跌倒', '摔了一跤': '跌倒', '摔倒': '跌倒',
        '发烧': '發燒', '发高烧': '高燒', '咳': '咳嗽', '咳嗽': '咳嗽', '有痰': '痰',
        '血压': '血壓', '血糖': '血糖', '心慌': '心悸', '手杆麻': '手麻', '手麻': '手麻',
        '脚杆软': '無力', '没得力气': '無力', '记性': '記憶', '忘事': '記憶',
        '想吐': '噁心', '吐了': '嘔吐', '膝盖': '膝蓋', '腰杆痛': '腰痠', '关节': '關節',
        '吃药': '吃藥', '水肿': '水腫', '吐血': '吐血', '昏过去了': '昏迷'
      },
      samples: [
        { say: '腦殼痛，遭不住', standard: '頭痛，難受' },
        { say: '肚皮痛，還在屙肚子', standard: '肚子痛，腹瀉' },
        { say: '心口痛，喘不過氣', standard: '胸痛，呼吸困難' },
        { say: '血壓高，頭殼暈', standard: '血壓高，頭暈' },
        { say: '手杆麻，話都說不出來', standard: '手麻，說不出話' }
      ]
    },
    {
      id: 'cantonese', name: '粵語', locale: 'zh-HK',
      terms: {
        '头赤': '頭痛', '頭赤': '頭痛', '头痛': '頭痛', '头晕': '頭暈', '頭暈': '頭暈', '头昏': '頭暈',
        '肚痛': '肚子痛', '肚屙': '腹瀉', '屙肚': '腹瀉', '拉肚': '腹瀉',
        '心口痛': '胸痛', '胸口痛': '胸痛', '心口闷': '胸悶', '胸口闷': '胸悶',
        '喘唔到气': '呼吸困難', '喘唔到氣': '呼吸困難', '呼吸唔到': '呼吸困難', '气喘': '氣喘', '氣喘': '氣喘',
        '讲唔出话': '說不出話', '講唔出話': '說不出話',
        '好辛苦': '難受', '好痛': '劇烈頭痛', '几耐': '多久', '幾耐': '多久', '点解': '怎麼', '點解': '怎麼',
        '咳': '咳嗽', '发烧': '發燒', '發燒': '發燒', '高烧': '高燒', '呕': '嘔吐', '嘔': '嘔吐', '恶心': '噁心',
        '血压': '血壓', '血糖': '血糖', '手麻': '手麻', '跌亲': '跌倒', '跌倒': '跌倒', '记性': '記憶',
        '尿多': '尿多', '口渴': '口渴', '吃药': '吃藥', '水肿': '水腫', '吐血': '吐血', '昏迷': '昏迷',
        '腰酸': '腰痠', '关节': '關節'
      },
      samples: [
        { say: '頭赤，好辛苦', standard: '頭痛，難受' },
        { say: '肚痛，仲肚屙', standard: '肚子痛，腹瀉' },
        { say: '心口痛，喘唔到氣', standard: '胸痛，呼吸困難' },
        { say: '血壓高，頭暈', standard: '血壓高，頭暈' },
        { say: '講唔出話，手麻', standard: '說不出話，手麻' }
      ]
    },
    {
      id: 'minnan', name: '閩南語', locale: 'zh-TW',
      terms: {
        '头壳痛': '頭痛', '頭殼痛': '頭痛', '头痛': '頭痛', '頭痛': '頭痛', '头壳晕': '頭暈', '頭殼暈': '頭暈', '头昏': '頭暈',
        '腹肚痛': '肚子痛', '腹肚泄': '腹瀉', '拉肚子': '腹瀉', '肚子痛': '肚子痛',
        '心口痛': '胸痛', '胸口痛': '胸痛', '心口闷': '胸悶',
        '喘袂过气': '呼吸困難', '喘袂過氣': '呼吸困難', '气喘': '氣喘',
        '讲袂出话': '說不出話', '講袂出話': '說不出話', '说不出话': '說不出話',
        '真艰苦': '難受', '真艱苦': '難受', '按怎': '怎麼',
        '咳': '咳嗽', '发烧': '發燒', '嘔': '嘔吐', '想吐': '噁心',
        '血压': '血壓', '血糖': '血糖', '手麻': '手麻', '跌倒': '跌倒', '记性': '記憶',
        '吃药': '吃藥', '水肿': '水腫', '吐血': '吐血', '昏迷': '昏迷', '腰酸': '腰痠'
      },
      samples: [
        { say: '頭殼痛，真艱苦', standard: '頭痛，難受' },
        { say: '腹肚痛，腹肚泄', standard: '肚子痛，腹瀉' },
        { say: '心口痛，喘袂過氣', standard: '胸痛，呼吸困難' },
        { say: '血壓高，頭殼暈', standard: '血壓高，頭暈' },
        { say: '講袂出話，手麻', standard: '說不出話，手麻' }
      ]
    },
    {
      id: 'hakka', name: '客家話', locale: 'zh-CN',
      terms: {
        '头壳痛': '頭痛', '頭殼痛': '頭痛', '头那痛': '頭痛', '頭那痛': '頭痛', '头昏': '頭暈', '頭暈': '頭暈',
        '肚腹痛': '肚子痛', '肚子痛': '肚子痛', '屙肚': '腹瀉', '拉肚子': '腹瀉', '屙稀': '腹瀉',
        '心口痛': '胸痛', '胸口痛': '胸痛', '心口闷': '胸悶',
        '喘唔过气': '呼吸困難', '喘唔過氣': '呼吸困難', '讲唔出话': '說不出話', '講唔出話': '說不出話',
        '好艰苦': '難受', '好艱苦': '難受', '痛到极': '劇烈頭痛', '痛到極': '劇烈頭痛',
        '几久': '多久', '幾久': '多久', '么个': '什麼', '麼个': '什麼', '样般': '怎麼', '樣般': '怎麼',
        '跌跤': '跌倒', '摔倒': '跌倒', '发烧': '發燒', '咳': '咳嗽', '有痰': '痰',
        '血压': '血壓', '血糖': '血糖', '手麻': '手麻', '记性': '記憶', '没力气': '無力',
        '吃药': '吃藥', '吐血': '吐血', '昏迷': '昏迷'
      },
      samples: [
        { say: '頭那痛，好艱苦', standard: '頭痛，難受' },
        { say: '肚腹痛，還屙肚', standard: '肚子痛，腹瀉' },
        { say: '心口痛，喘唔過氣', standard: '胸痛，呼吸困難' },
        { say: '血壓高，頭殼痛', standard: '血壓高，頭痛' },
        { say: '講唔出話，手麻', standard: '說不出話，手麻' }
      ]
    },
    {
      id: 'wu', name: '吳語', locale: 'zh-CN',
      terms: {
        '头痛': '頭痛', '頭痛': '頭痛', '头昏': '頭暈', '頭暈': '頭暈',
        '肚皮痛': '肚子痛', '肚子痛': '肚子痛', '拉肚子': '腹瀉', '腹泻': '腹瀉',
        '心口痛': '胸痛', '胸口痛': '胸痛', '胸口闷': '胸悶', '心口闷': '胸悶',
        '喘勿过气': '呼吸困難', '喘勿過氣': '呼吸困難', '气急': '氣喘', '氣急': '氣喘',
        '讲勿出话': '說不出話', '講勿出話': '說不出話',
        '难熬': '難受', '難熬': '難受', '痛得厉害': '劇烈頭痛', '痛得厲害': '劇烈頭痛',
        '多少辰光': '多久', '哪能': '怎麼',
        '掼跤': '跌倒', '跌倒': '跌倒', '发烧': '發燒', '咳': '咳嗽', '有痰': '痰',
        '血压': '血壓', '血糖': '血糖', '手麻': '手麻', '记性': '記憶', '吃力': '無力',
        '吃药': '吃藥', '吐血': '吐血', '昏迷': '昏迷', '腰酸': '腰痠', '关节': '關節'
      },
      samples: [
        { say: '頭昏，血壓高', standard: '頭暈，血壓高' },
        { say: '肚皮痛，拉肚子', standard: '肚子痛，腹瀉' },
        { say: '心口闷，喘勿过气', standard: '胸悶，呼吸困難' },
        { say: '手麻，讲勿出话', standard: '手麻，說不出話' },
        { say: '头痛得厉害', standard: '劇烈頭痛' }
      ]
    },
    {
      id: 'xiang', name: '湘語', locale: 'zh-CN',
      terms: {
        '脑壳痛': '頭痛', '腦殼痛': '頭痛', '头昏': '頭暈', '頭暈': '頭暈',
        '肚子痛': '肚子痛', '屙肚子': '腹瀉', '拉肚子': '腹瀉',
        '心口痛': '胸痛', '胸口痛': '胸痛', '胸口闷': '胸悶',
        '喘不过气': '呼吸困難', '喘唔过气': '呼吸困難', '讲不出话': '說不出話', '講不出話': '說不出話',
        '好难受': '難受', '好難受': '難受', '遭不住': '難受', '痛得要命': '劇烈頭痛',
        '好久': '多久', '么子': '什麼', '麼子': '什麼',
        '跌倒': '跌倒', '摔一跤': '跌倒', '发烧': '發燒', '咳': '咳嗽', '有痰': '痰',
        '血压': '血壓', '血糖': '血糖', '手麻': '手麻', '记性': '記憶', '没力气': '無力',
        '吃药': '吃藥', '吐血': '吐血', '昏迷': '昏迷', '腰酸': '腰痠'
      },
      samples: [
        { say: '脑壳痛，好难受', standard: '頭痛，難受' },
        { say: '肚子痛，屙肚子', standard: '肚子痛，腹瀉' },
        { say: '心口痛，喘不过气', standard: '胸痛，呼吸困難' },
        { say: '血压高，头昏', standard: '血壓高，頭暈' },
        { say: '手麻，讲不出话', standard: '手麻，說不出話' }
      ]
    }
  ];

  var SpeechRecognition = global.SpeechRecognition || global.webkitSpeechRecognition;
  var current = null;
  var recognition = null;
  var mediaRecorder = null;
  var audioChunks = [];
  var recording = false;

  /* 讀取語音辨識設定：優先手填 ASR 端點/模型，否則從文本 API 端點自動推斷。
     金鑰與文本 API 共用（siliconflow / openai 相容平台同一把 sk- key）。 */
  function asrConfig() {
    var cfg = null;
    try {
      var raw = global.localStorage.getItem('ruralcare.db.v1');
      if (raw) cfg = (JSON.parse(raw) || {}).settings || null;
    } catch (e) {}
    if (!cfg) return null;
    var key = cfg.apiKey || '';
    var ep = (cfg.asrEndpoint || '').trim();
    var model = (cfg.asrModel || '').trim();
    var textEp = (cfg.endpoint || '').trim();
    if (!ep && textEp) {
      var lower = textEp.toLowerCase();
      if (lower.indexOf('siliconflow') >= 0) {
        ep = 'https://api.siliconflow.cn/v1/audio/transcriptions';
        if (!model) model = 'FunAudioLLM/SenseVoiceSmall';
      } else if (lower.indexOf('openai.com') >= 0) {
        ep = 'https://api.openai.com/v1/audio/transcriptions';
        if (!model) model = 'whisper-1';
      }
    }
    if (!key || !ep) return null;
    return { key: key, endpoint: ep, model: model };
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function dialect(id) {
    return DIALECTS.filter(function (d) { return d.id === id; })[0] || DIALECTS[0];
  }
  /* 跨方言通用组合词：比单条方言词长，必须先替换，避免被拆成「头劇烈頭痛」这类残留。 */
  var COMMON_TERMS = {
    '头痛得厉害': '劇烈頭痛', '頭痛得厲害': '劇烈頭痛', '头痛得好凶': '劇烈頭痛', '頭痛得好凶': '劇烈頭痛',
    '痛得受不了': '劇烈頭痛', '痛得要死': '劇烈頭痛', '痛死了': '劇烈頭痛',
    '胸痛得厉害': '胸痛', '心口痛得厉害': '胸痛', '喘不过气来': '呼吸困難', '喘不上气来': '呼吸困難',
    '吐个不停': '嘔吐', '拉个不停': '腹瀉', '说不出话来': '說不出話', '講不出話來': '說不出話'
  };
  function applyTerms(out, terms) {
    Object.keys(terms).sort(function (a, b) { return b.length - a.length; }).forEach(function (k) {
      out = out.split(k).join(terms[k]);
    });
    return out;
  }
  function normalize(text, dialectId) {
    var out = String(text || '');
    out = applyTerms(out, COMMON_TERMS);
    out = applyTerms(out, dialect(dialectId).terms);
    /* 组合词归一后若残留孤立部位字（头/心/脑），清掉，让输出更干净 */
    out = out.replace(/[头頭心腦脑](?=劇烈頭痛|胸痛|呼吸困難|說不出話)/g, '');
    return out.replace(/\s+/g, ' ').trim();
  }
  function status(text, kind) {
    var el = document.getElementById('voice-status');
    if (!el) return;
    el.textContent = text;
    el.className = 'voice-status' + (kind ? ' ' + kind : '');
  }
  function showText(text) {
    var el = document.getElementById('voice-result');
    if (el) el.value = text;
  }
  function getText() {
    var el = document.getElementById('voice-result');
    return el ? el.value.trim() : '';
  }

  function mount(opts) {
    current = { opts: opts || {}, dialectId: 'mandarin' };
    var host = document.createElement('div');
    host.className = 'voice-overlay';
    host.id = 'voice-overlay';
    host.innerHTML =
      '<div class="voice-panel">' +
        '<div class="voice-head"><div><h2>用講的，不用打字</h2><p class="voice-sub">選一種說法，說完要確認一次才會送出</p></div>' +
        '<button class="voice-close" id="voice-close" aria-label="關閉">✕</button></div>' +
        '<div class="voice-label">您習慣說哪種話？</div>' +
        '<div class="voice-dialects">' + DIALECTS.map(function (d, i) {
          return '<button class="voice-dialect' + (i === 0 ? ' active' : '') + '" data-dialect="' + d.id + '">' + d.name + '</button>';
        }).join('') + '</div>' +
        '<button class="voice-mic" id="voice-mic"><span class="voice-mic-icon">🎤</span><span id="voice-mic-label">點一下開始說</span></button>' +
        '<div class="voice-status" id="voice-status">' + (cloudMode() ? '雲端辨識已開啟，點話筒說方言' : (SpeechRecognition ? '點一下話筒開始說' : '此瀏覽器不支援語音辨識，請點下方常用說法')) + '</div>' +
        '<div class="voice-label">我聽懂的是（可以修改）：</div>' +
        '<textarea id="voice-result" class="voice-result" placeholder="聽完會顯示在這裡"></textarea>' +
        '<div class="voice-samples" id="voice-samples"></div>' +
        '<div class="voice-actions">' +
          '<button class="voice-btn gray" id="voice-retry">重說一次</button>' +
          '<button class="voice-btn primary" id="voice-confirm">確認並送出</button>' +
        '</div>' +
        '<p class="voice-foot">' + (cloudMode() ? '雲端辨識：錄音傳至您設定的語音服務，金鑰只存本機，文字會再做方言歸一。急症請直接撥 120。' : '演示說明：方言詞表在本機做詞語歸一，不上傳錄音。急症請直接撥 120。') + '</p>' +
      '</div>';
    document.body.appendChild(host);

    renderSamples();
    document.getElementById('voice-close').onclick = close;
    document.getElementById('voice-mic').onclick = start;
    document.getElementById('voice-retry').onclick = retry;
    document.getElementById('voice-confirm').onclick = confirm;
    host.querySelectorAll('[data-dialect]').forEach(function (b) {
      b.onclick = function () {
        current.dialectId = b.getAttribute('data-dialect');
        host.querySelectorAll('[data-dialect]').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        renderSamples();
        status('已切換為' + b.textContent + '，點話筒開始說');
      };
    });
    document.getElementById('voice-samples').addEventListener('click', function (e) {
      var b = e.target.closest('[data-say]');
      if (!b) return;
      showText(b.getAttribute('data-standard'));
      status('已選用常見說法，確認後送出', 'ok');
    });
  }

  function renderSamples() {
    var box = document.getElementById('voice-samples');
    if (!box) return;
    var d = dialect(current.dialectId);
    box.innerHTML = '<div class="voice-label">不會說也沒關係，點一個常見說法：</div>' +
      d.samples.map(function (s) {
        return '<button class="voice-sample" data-say="' + esc(s.say) + '" data-standard="' + esc(s.standard) + '">' +
          '<b>' + esc(s.say) + '</b><span>→ ' + esc(s.standard) + '</span></button>';
      }).join('');
  }

  function cloudMode() { return !!asrConfig(); }

  /* 雲端語音辨識：錄音 → FormData → ASR 端點 → 文字 → 詞表歸一 → 大字確認 */
  function startCloud() {
    var cfg = asrConfig();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      status('此環境無法錄音，請點下方常見說法', 'warn');
      return;
    }
    if (recording) { stopCloud(); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      try {
        audioChunks = [];
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = function (e) { if (e.data && e.data.size) audioChunks.push(e.data); };
        mediaRecorder.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          var blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
          transcribeCloud(blob, cfg);
        };
        mediaRecorder.start();
        recording = true;
        status('正在錄音…說完再點一次話筒', 'listening');
        var label = document.getElementById('voice-mic-label');
        if (label) label.textContent = '正在聽…點一下結束並辨識';
      } catch (err) {
        status('無法啟動錄音，請點下方常見說法', 'warn');
      }
    }).catch(function () {
      status('麥克風權限被拒絕，請允許後再試或點常見說法', 'warn');
    });
  }

  function stopCloud() {
    recording = false;
    resetMicLabel();
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
    mediaRecorder = null;
    status('正在辨識中…', 'listening');
  }

  function transcribeCloud(blob, cfg) {
    var form = new FormData();
    var ext = (blob.type && blob.type.indexOf('ogg') >= 0) ? 'ogg' : 'webm';
    form.append('file', blob, 'voice.' + ext);
    form.append('model', cfg.model || 'FunAudioLLM/SenseVoiceSmall');
    fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + cfg.key },
      body: form
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (json) {
      var raw = (json && (json.text || json.transcript)) || '';
      if (!raw) throw new Error('empty');
      var mapped = normalize(raw, current.dialectId);
      showText(mapped);
      status('辨識完成：' + (mapped || '（空）') + '，請確認或修改', 'ok');
    }).catch(function (err) {
      status('雲端辨識失敗（' + (err && err.message ? err.message : '網路錯誤') + '），請重說或點常見說法', 'warn');
    });
  }

  function start() {
    if (cloudMode()) { startCloud(); return; }
    if (!SpeechRecognition) {
      status('瀏覽器不支援語音辨識，請點下方常見說法', 'warn');
      return;
    }
    stopRecognition();
    try {
      recognition = new SpeechRecognition();
      recognition.lang = dialect(current.dialectId).locale;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onstart = function () {
        status('正在聽，請慢慢說…', 'listening');
        var label = document.getElementById('voice-mic-label');
        if (label) label.textContent = '正在聽…再說一次請點這裡';
      };
      recognition.onresult = function (e) {
        var raw = '';
        for (var i = 0; i < e.results.length; i++) raw += e.results[i][0].transcript;
        var mapped = normalize(raw, current.dialectId);
        showText(mapped);
        if (e.results[e.results.length - 1].isFinal) {
          status('聽懂了：' + (mapped || '（空）') + '，請確認或修改', 'ok');
          resetMicLabel();
        } else {
          status('正在聽：' + mapped);
        }
      };
      recognition.onerror = function (e) {
        var msg = e.error === 'no-speech' ? '沒聽到聲音，請靠近話筒再說一次'
          : e.error === 'audio-capture' ? '麥克風不可用，可點下方常見說法'
          : e.error === 'not-allowed' ? '請允許麥克風權限，或點下方常見說法'
          : '辨識失敗，請再說一次或點下方常見說法';
        status(msg, 'warn');
        resetMicLabel();
      };
      recognition.onend = function () { resetMicLabel(); };
      recognition.start();
    } catch (err) {
      status('無法啟動語音辨識，請點下方常見說法', 'warn');
      resetMicLabel();
    }
  }
  function stopRecognition() {
    if (!recognition) return;
    try { recognition.stop(); } catch (e) {}
    recognition = null;
  }
  function resetMicLabel() {
    var label = document.getElementById('voice-mic-label');
    if (label) label.textContent = '點一下重新開始說';
  }
  function retry() {
    stopRecognition();
    if (recording && mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
    recording = false;
    mediaRecorder = null;
    showText('');
    status('請重新說一次', 'warn');
    resetMicLabel();
  }
  function confirm() {
    var text = getText();
    if (!text) { status('還沒有聽懂內容，請說話或點一個常見說法', 'warn'); return; }
    stopRecognition();
    var cb = current && current.opts && current.opts.onConfirm;
    close();
    if (typeof cb === 'function') cb(text);
  }
  function close() {
    stopRecognition();
    if (recording && mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
    recording = false;
    mediaRecorder = null;
    var el = document.getElementById('voice-overlay');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    current = null;
  }

  global.RuralVoice = {
    DIALECTS: DIALECTS,
    normalize: normalize,
    open: function (opts) { close(); mount(opts); },
    close: close
  };
})(window);
