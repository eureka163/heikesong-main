/* 偏鄉醫療輔助平台 — 應用邏輯 */
(function () {
  'use strict';

  var db = RCData.load();
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(t._timer); t._timer = setTimeout(function () { t.classList.remove('show'); }, 3200);
  }
  function save() { if (!RCData.save(db)) toast('儲存失敗：瀏覽器空間不足'); }
  function fmtDate(d) { return new Date(d).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); }

  var state = {
    role: 'elder', patientId: 'p1', doctorId: 'd1', specialty: '全部',
    coords: null, map: null, markers: null, routeLayer: null,
    apptDoctorId: null, selectedSlot: null, listening: false
  };

  /* ---------- 地理位置 ---------- */
  function wgs84ToGcj02(lat, lng) {
    function outOfChina(la, lo) { return !(la > 35.75 && la < 53.55 && lo > 73.66 && lo < 135.05); }
    if (outOfChina(lat, lng)) return { lat: lat, lng: lng };
    var a = 6378245.0, ee = 0.00669342162296594323;
    function transLat(x, y) {
      var r = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
      r += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
      r += (20 * Math.sin(y * Math.PI) + 40 * Math.sin(y / 3 * Math.PI)) * 2 / 3;
      r += (160 * Math.sin(y / 12 * Math.PI) + 320 * Math.sin(y * Math.PI / 30)) * 2 / 3;
      return r;
    }
    function transLng(x, y) {
      var r = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
      r += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
      r += (20 * Math.sin(x * Math.PI) + 40 * Math.sin(x / 3 * Math.PI)) * 2 / 3;
      r += (150 * Math.sin(x / 12 * Math.PI) + 300 * Math.sin(x / 30 * Math.PI)) * 2 / 3;
      return r;
    }
    var dLat = transLat(lng - 105.0, lat - 35.0), dLng = transLng(lng - 105.0, lat - 35.0);
    var radLat = lat / 180.0 * Math.PI, magic = Math.sin(radLat); magic = 1 - ee * magic * magic;
    var sqrtMagic = Math.sqrt(magic);
    dLat = (dLat * 180.0) / ((a * (1 - ee)) / (magic * sqrtMagic) * Math.PI);
    dLng = (dLng * 180.0) / (a / sqrtMagic * Math.cos(radLat) * Math.PI);
    return { lat: lat + dLat, lng: lng + dLng };
  }
  function distance(a, b) {
    var r = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * r * Math.asin(Math.sqrt(s));
  }
  function currentCoords() {
    return state.coords || { lat: 22.5320, lng: 113.9350, demo: true };
  }
  function nearestHospitals() {
    var c = currentCoords();
    return db.hospitals.map(function (h) { h._dist = distance(c, h); return h; })
      .sort(function (a, b) { return a._dist - b._dist; });
  }
  function locate(silent) {
    if (!navigator.geolocation) {
      state.coords = { lat: 22.5320, lng: 113.9350, demo: true };
      afterLocate('瀏覽器不支援定位，已使用示範位置'); return;
    }
    $('mapStatus').textContent = '正在定位…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      var g = wgs84ToGcj02(pos.coords.latitude, pos.coords.longitude);
      state.coords = { lat: g.lat, lng: g.lng, accuracy: pos.coords.accuracy };
      var p = db.patients.find(function (x) { return x.id === state.patientId; });
      if (p) { p.lat = g.lat; p.lng = g.lng; p.locatedAt = new Date().toISOString(); save(); }
      afterLocate('定位成功 · ' + g.lat.toFixed(4) + ', ' + g.lng.toFixed(4));
      if (!silent) toast('定位完成，已更新附近醫院');
    }, function () {
      state.coords = { lat: 22.5320, lng: 113.9350, demo: true };
      afterLocate('定位失敗，已使用示範位置（南山區）');
      if (!silent) toast('無法取得定位，已使用示範位置');
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }
  function afterLocate(status) {
    $('mapStatus').textContent = status;
    if (state.map) { renderMap(); } else { renderOfflineMap(); $('mapStatus').textContent = status + ' · 離線示意圖'; }
    renderNearby(); renderDoctors(); renderParentCards(); updateStats();
  }

  /* ---------- 地圖 ---------- */
  function markerIcon(color, letter) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34">' +
      '<circle cx="17" cy="17" r="15" fill="' + color + '" stroke="#fff" stroke-width="3"/>' +
      '<text x="17" y="23" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="bold" fill="#fff">' + letter + '</text></svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  function initMap() {
    if (window.__RC_MAP_MODE === 'offline') { renderOfflineMap(); return; }
    if (typeof TMap === 'undefined') { renderOfflineMap(); return; }
    var c = currentCoords();
    try {
      state.map = new TMap.Map('map', { zoom: 12, center: new TMap.LatLng(c.lat, c.lng) });
      renderMap();
    } catch (e) { renderOfflineMap(); }
  }
  /* 無地圖 SDK 時的離線分佈圖：以經緯度投影畫點，維持「一眼看懂遠近」的演示效果 */
  function renderOfflineMap() {
    state.map = null;
    var box = $('map');
    if (!box) return;
    var c = currentCoords();
    // 只顯示最近 10 家，投影範圍也必須用同一批點計算，否則遠端醫院會把比例尺拉大、
    // 讓可見的點全部擠在角落。
    var list = nearestHospitals().slice(0, 10);
    var lats = list.map(function (h) { return h.lat; }).concat([c.lat]);
    var lngs = list.map(function (h) { return h.lng; }).concat([c.lng]);
    var minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats);
    var minLng = Math.min.apply(null, lngs), maxLng = Math.max.apply(null, lngs);
    var padLat = Math.max((maxLat - minLat) * 0.18, 0.01), padLng = Math.max((maxLng - minLng) * 0.18, 0.01);
    minLat -= padLat; maxLat += padLat; minLng -= padLng; maxLng += padLng;
    function px(h) {
      var x = ((h.lng - minLng) / (maxLng - minLng)) * 100;
      var y = (1 - (h.lat - minLat) / (maxLat - minLat)) * 100;
      return { x: x.toFixed(2), y: y.toFixed(2) };
    }
    var me = px(c);
    var html = '<div class="offline-map">' +
      '<div class="om-grid"></div>' +
      '<div class="om-me" style="left:' + me.x + '%;top:' + me.y + '%"><span>我</span></div>' +
      list.map(function (h, i) {
        var p = px(h);
        return '<button class="om-pin" style="left:' + p.x + '%;top:' + p.y + '%" title="' + esc(h.name) + ' · ' +
          h._dist.toFixed(1) + ' km" data-om="' + h.id + '">' + (i + 1) + '</button>';
      }).join('') +
      '<div class="om-legend">示意分佈圖 · 未載入線上地圖</div></div>';
    box.innerHTML = html;
    box.querySelectorAll('[data-om]').forEach(function (b) {
      b.onclick = function () {
        var h = db.hospitals.find(function (x) { return x.id === b.dataset.om; });
        if (h) toast(h.name + ' · ' + h._dist.toFixed(1) + ' km · ' + h.address);
      };
    });
    $('mapStatus').textContent = c.demo ? '示範位置（南山區）· 離線示意圖' : '已定位 · 離線示意圖';
  }
  function renderMap() {
    if (!state.map) return;
    var c = currentCoords(), hospitals = nearestHospitals();
    state.map.setCenter(new TMap.LatLng(c.lat, c.lng));
    if (state.markers) state.markers.setMap(null);
    var styles = {
      patient: new TMap.MarkerStyle({ width: 34, height: 34, src: markerIcon('#1f6feb', '我') }),
      hospital: new TMap.MarkerStyle({ width: 30, height: 30, src: markerIcon('#0d9488', '＋') })
    };
    var geometries = [{ id: 'me', styleId: 'patient', position: new TMap.LatLng(c.lat, c.lng) }];
    hospitals.forEach(function (h, i) {
      geometries.push({ id: h.id, styleId: 'hospital', position: new TMap.LatLng(h.lat, h.lng) });
    });
    state.markers = new TMap.MultiMarker({ map: state.map, styles: styles, geometries: geometries });
    state.markers.on('click', function (evt) {
      var h = hospitals.find(function (x) { return x.id === evt.geometry.id; });
      var content = h
        ? '<div style="font-family:sans-serif;padding:6px 8px;min-width:200px"><b>' + esc(h.name) + '</b><br><span style="color:#6b7c93;font-size:12px">' + esc(h.level) + ' · ' + h._dist.toFixed(1) + ' km<br>' + esc(h.address) + '</span><br><button onclick="window.__rcRoute(\'' + h.id + '\')" style="margin-top:6px;background:#1f6feb;color:#fff;border:0;border-radius:6px;padding:5px 10px;font-size:12px">導航到醫院</button></div>'
        : '<div style="font-family:sans-serif;padding:6px 8px"><b>我的位置</b><br><span style="color:#6b7c93;font-size:12px">' + c.lat.toFixed(4) + ', ' + c.lng.toFixed(4) + '</span></div>';
      if (state.infoWindow) state.infoWindow.close();
      state.infoWindow = new TMap.InfoWindow({ map: state.map, position: evt.geometry.position, content: content, offset: { x: 0, y: -32 } });
      state.infoWindow.open();
    });
  }
  window.__rcRoute = function (hospitalId) {
    if (!state.map || typeof TMap === 'undefined' || typeof TMap.service === 'undefined') {
      var hh = db.hospitals.find(function (x) { return x.id === hospitalId; });
      if (hh) {
        var cc = currentCoords();
        window.open('https://uri.amap.com/navigation?to=' + hh.lng + ',' + hh.lat + ',' +
          encodeURIComponent(hh.name) + '&from=' + cc.lng + ',' + cc.lat + ',' +
          encodeURIComponent('我的位置') + '&mode=car&coordinate=gaode', '_blank', 'noopener');
        toast('已開啟外部地圖導航');
      } else { toast('導航服務未就緒'); }
      return;
    }
    var h = db.hospitals.find(function (x) { return x.id === hospitalId; }); if (!h) return;
    var c = currentCoords();
    var driving = new TMap.service.Driving({ policy: 'LEAST_TIME' });
    driving.getDirection({ from: new TMap.LatLng(c.lat, c.lng), to: new TMap.LatLng(h.lat, h.lng) })
      .then(function (res) {
        var route = res.result.routes[0]; if (!route) return;
        if (state.routeLayer) state.routeLayer.setMap(null);
        state.routeLayer = new TMap.MultiPolyline({
          map: state.map,
          styles: { route: new TMap.PolylineStyle({ color: '#1f6feb', width: 6, borderWidth: 2, borderColor: '#ffffff' }) },
          geometries: [{ styleId: 'route', paths: route.polyline }]
        });
        toast('已规划到 ' + h.name + ' 的路線');
      })
      .catch(function () { toast('無法取得路線，請直接前往醫院'); });
  };
  function renderNearby() {
    var list = nearestHospitals().slice(0, 4);
    $('nearbyList').innerHTML = list.map(function (h, i) {
      return '<div class="nearby-item"><div class="nearby-rank">' + (i + 1) + '</div><div class="nearby-main">' +
        '<div class="nearby-name">' + esc(h.name) + ' <span class="tag blue">' + esc(h.level) + '</span>' +
        (h.virtual ? ' <span class="tag amber">虛擬</span>' : '') + '</div>' +
        '<div class="nearby-meta">' + esc(h.district || '') + ' · ' + esc(h.address) + ' · ' + esc(h.dept.join(' / ')) + '</div></div>' +
        '<div class="nearby-dist">' + h._dist.toFixed(1) + ' km</div>' +
        '<button class="btn btn-sm" data-route="' + h.id + '">導航</button></div>';
    }).join('');
    $('nearbyList').querySelectorAll('[data-route]').forEach(function (b) {
      b.onclick = function () { window.__rcRoute(b.dataset.route); };
    });
  }

  /* ---------- 健康知識同步（AI 爬蟲） ---------- */
  var SYNC_QUERIES = [
    { topic: '高血壓', q: 'hypertension older adults' },
    { topic: '跌倒預防', q: 'falls prevention older adults' },
    { topic: '糖尿病', q: 'type 2 diabetes older adults care' },
    { topic: '心衰竭', q: 'heart failure elderly care' }
  ];
  function zhSummary(topic, title) {
    var map = {
      '高血壓': '最新研究提醒：高齡長輩的血壓控制應避免過度降壓，建議居家固定時間量測並記錄，回診時與醫師討論用藥。',
      '跌倒預防': '最新研究提醒：跌倒與肌少症、用藥與居家環境有關，建議做肌力訓練、改善照明、移除地毯與門檻。',
      '糖尿病': '最新研究提醒：高齡糖尿病照護首重避免低血糖，建議簡化服藥流程、定期追蹤視力與足部。',
      '心衰竭': '最新研究提醒：心衰竭長輩應留意體重短期變化、呼吸喘與水腫，出現症狀應及早聯繫醫師。'
    };
    return map[topic] || ('最新研究：《' + title + '》。建議與醫師討論是否適用於自身狀況。');
  }
  async function syncKnowledge(manual) {
    var btn = manual ? $('syncBtn') : null; if (btn) { btn.disabled = true; btn.textContent = '同步中…'; }
    var added = 0, errors = 0;
    for (var i = 0; i < SYNC_QUERIES.length; i++) {
      var item = SYNC_QUERIES[i];
      var url = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=' +
        encodeURIComponent(item.q + ' AND FIRST_PDATE:[2025-01-01 TO 2026-12-31]') +
        '&format=json&pageSize=3';
      try {
        var res = await fetch(url, { mode: 'cors' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var json = await res.json();
        var results = (json.resultList && json.resultList.result) || [];
        results.forEach(function (r) {
          var key = r.pmid || r.id;
          if (!key || db.knowledge.some(function (k) { return k.pmid === key || k.id === key; })) return;
          db.knowledge.unshift({
            id: 'k_' + key, title: r.title || '', zh: zhSummary(item.topic, r.title || ''),
            source: (r.journalTitle || 'Europe PMC') + ' · Europe PMC',
            date: r.firstPublicationDate || '', pmid: key, doi: r.doi || '',
            topic: item.topic, url: r.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + r.pmid + '/' : ('https://doi.org/' + (r.doi || '')),
            live: true
          });
          added++;
        });
      } catch (e) { errors++; }
    }
    db.settings.lastSync = new Date().toISOString(); save();
    if (btn) { btn.disabled = false; btn.textContent = '立即同步'; }
    renderKnowledge(); updateStats();
    if (added) toast('已同步 ' + added + ' 篇最新文獻到健康知識庫');
    else if (errors === SYNC_QUERIES.length) toast('無法連線文獻庫，目前顯示內建真實文獻快照');
    else toast('已是最新，沒有新文獻');
  }
  function renderKnowledge() {
    var html = db.knowledge.slice(0, 14).map(function (k) {
      return '<div class="knowledge-item"><div class="knowledge-top"><span class="tag">' + esc(k.topic) + '</span>' +
        (k.live ? '<span class="tag blue">即時同步</span>' : '<span class="tag amber">文獻快照</span>') + '</div>' +
        '<div class="knowledge-title">' + esc(k.title) + '</div>' +
        '<div class="knowledge-zh">' + esc(k.zh) + '</div>' +
        '<div class="knowledge-foot"><span>' + esc(k.source) + '</span><span>' + esc(k.date) + '</span>' +
        (k.url ? '<a href="' + esc(k.url) + '" target="_blank" rel="noopener">查看原文 ↗</a>' : '') + '</div></div>';
    }).join('');
    $('knowledgeList').innerHTML = html || '<div class="empty">尚無知識</div>';
    $('knowledgeListChild').innerHTML = html || '<div class="empty">尚無知識</div>';
  }

  /* ---------- 醫生推薦與掛號 ---------- */
  function renderFilter() {
    // 分類必須由實際資料產生，否則新增科別後會被漏掉、該科醫師永遠篩不到
    var topics = ['全部'].concat(db.doctors.map(function (d) { return d.specialty; })
      .filter(function (s, i, arr) { return s && arr.indexOf(s) === i; }));
    if (topics.indexOf(state.specialty) < 0) state.specialty = '全部';
    $('specialtyFilter').innerHTML = topics.map(function (t) {
      return '<button class="chip' + (state.specialty === t ? ' active' : '') + '" data-sp="' + t + '">' + t + '</button>';
    }).join('');
    $('specialtyFilter').querySelectorAll('[data-sp]').forEach(function (b) {
      b.onclick = function () { state.specialty = b.dataset.sp; renderFilter(); renderDoctors(); };
    });
  }
  function doctorHospital(id) { return db.hospitals.find(function (h) { return h.id === id; }) || {}; }
  function doctorReviews(id) { return db.reviews.filter(function (r) { return r.doctorId === id; }); }
  function sortedDoctors() {
    var c = currentCoords();
    return db.doctors.filter(function (d) { return state.specialty === '全部' || d.specialty === state.specialty; })
      .map(function (d) {
        var h = doctorHospital(d.hospitalId);
        d._dist = h.lat != null ? distance(c, h) : 999;
        d._hospital = h;
        return d;
      })
      .sort(function (a, b) {
        // 專長對口優先（若由症狀帶入），再比距離與評價
        if (state.matchSpecialty) {
          var am = a.specialty === state.matchSpecialty ? 0 : 1, bm = b.specialty === state.matchSpecialty ? 0 : 1;
          if (am !== bm) return am - bm;
        }
        return (a._dist - b._dist) || (b.rating - a.rating);
      });
  }
  function doctorCard(d) {
    var rv = doctorReviews(d.id);
    return '<div class="doctor-card"><div class="doctor-head"><div class="avatar">' + esc(d.name.charAt(0)) + '</div>' +
      '<div><div class="doctor-name">' + esc(d.name) + ' <span class="tag blue">' + esc(d.specialty) + '</span>' +
      (d.virtual ? ' <span class="tag amber">虛擬</span>' : '') + '</div>' +
      '<div class="doctor-meta">' + esc(d.title) + ' · 從業 ' + d.years + ' 年 · ' + esc((d._hospital || {}).district || '') + ' ' + esc((d._hospital || {}).name || '') + '</div>' +
      '<div class="doctor-meta"><span class="rating">★ ' + d.rating.toFixed(1) + '</span> (' + d.reviewCount + ' 則評價) · ' + d._dist.toFixed(1) + ' km</div></div></div>' +
      '<div class="doctor-tags">' + d.tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<div class="doctor-bio">' + esc(d.bio) + '</div>' +
      '<div class="doctor-foot"><div class="price">¥' + d.price + ' <small>/ 次</small></div>' +
      '<div class="doctor-actions"><button class="btn btn-sm" data-reviews="' + d.id + '">評價</button>' +
      '<button class="btn btn-sm btn-primary" data-book="' + d.id + '">立即掛號</button></div></div>' +
      '<div class="review-box" id="reviews-' + d.id + '" hidden>' +
      (rv.length ? rv.map(function (r) {
        return '<div class="review-item"><b>★' + r.rating + '</b> ' + esc(r.patient) + ' · ' + esc(r.date) + '<br>' + esc(r.text) +
          (r.tags && r.tags.length ? '<br><span style="color:#6b7c93">' + r.tags.map(esc).join(' · ') + '</span>' : '') + '</div>';
      }).join('') : '<div class="empty">尚無評價</div>') + '</div></div>';
  }
  function bindDoctorCards(root) {
    root.querySelectorAll('[data-reviews]').forEach(function (b) {
      b.onclick = function () {
        var box = $('reviews-' + b.dataset.reviews);
        box.hidden = !box.hidden; b.textContent = box.hidden ? '評價' : '收起';
      };
    });
    root.querySelectorAll('[data-book]').forEach(function (b) { b.onclick = function () { openAppt(b.dataset.book); }; });
  }
  function renderDoctors() {
    var html = sortedDoctors().map(doctorCard).join('') || '<div class="empty">這個科別暫無醫生</div>';
    $('doctorGridElder').innerHTML = html;
    bindDoctorCards($('doctorGridElder'));
  }
  function openAppt(doctorId) {
    var d = db.doctors.find(function (x) { return x.id === doctorId; }); if (!d) return;
    state.apptDoctorId = doctorId; state.selectedSlot = d.slots[0];
    var today = new Date().toISOString().slice(0, 10);
    $('apptTitle').textContent = '掛號 · ' + d.name + ' 醫師';
    $('apptBody').innerHTML =
      '<div class="appt-summary"><b>' + esc(d.name) + '</b> · ' + esc(d.specialty) + ' · ' + esc(d.title) + '<br>' +
      '<span style="color:#6b7c93">' + esc((d._hospital || doctorHospital(d.hospitalId)).name) + ' · 掛號費 ¥' + d.price + ' · ★' + d.rating + '</span></div>' +
      '<div class="appt-row"><label>就診者</label><select id="apptPatient">' +
      db.patients.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '（' + p.age + '歲）</option>'; }).join('') + '</select></div>' +
      '<div class="appt-row"><label>日期</label><input type="date" id="apptDate" value="' + today + '" min="' + today + '"></div>' +
      '<div class="appt-row"><label>時段</label><div class="slot-grid">' +
      d.slots.map(function (s, i) { return '<button class="slot' + (i === 0 ? ' active' : '') + '" data-slot="' + s + '">' + s + '</button>'; }).join('') + '</div></div>' +
      '<div class="appt-row"><label>症狀</label><textarea id="apptReason" rows="2" placeholder="簡述不適，方便醫師準備"></textarea></div>' +
      '<div class="modal-actions"><button class="btn btn-ghost" id="cancelAppt">取消</button><button class="btn btn-primary" id="confirmAppt">確認掛號</button></div>';
    $('apptBody').querySelectorAll('[data-slot]').forEach(function (b) {
      b.onclick = function () {
        state.selectedSlot = b.dataset.slot;
        $('apptBody').querySelectorAll('.slot').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
      };
    });
    $('cancelAppt').onclick = closeAppt;
    $('confirmAppt').onclick = function () {
      var date = $('apptDate').value, reason = $('apptReason').value.trim();
      if (!date || !state.selectedSlot) { toast('請選擇日期與時段'); return; }
      db.appointments.unshift({
        id: RCData.uid('a'), patientId: $('apptPatient').value, doctorId: doctorId,
        date: date, slot: state.selectedSlot, reason: reason || '一般諮詢',
        status: 'confirmed', createdAt: new Date().toISOString()
      });
      save(); closeAppt(); renderAll(); toast('掛號成功，已加入行程');
    };
    $('apptModal').classList.add('open');
  }
  function closeAppt() { $('apptModal').classList.remove('open'); }

  /* ---------- AI 諮詢 ---------- */
  var RED_FLAGS = ['胸痛', '胸悶', '呼吸困难', '呼吸困難', '意識', '昏迷', '說不出話', '講不出話', '中風', '劇烈頭痛', '吐血', '180/120'];
  function retrieveKnowledge(text) {
    return db.knowledge.filter(function (k) {
      var hay = (k.title + ' ' + k.zh + ' ' + k.topic).toLowerCase();
      return text.toLowerCase().split(/[\s,，。！？、]+/).some(function (w) { return w.length >= 2 && hay.indexOf(w) >= 0; });
    }).slice(0, 4);
  }
  function recommendSpecialty(text) {
    if (/血壓|頭暈|眩暈|心臟|心悸/.test(text)) return '心內科';
    if (/頭痛|中風|手麻|說不出話/.test(text)) return '神經內科';
    if (/跌倒|骨|膝蓋|腰痠|關節/.test(text)) return '骨科';
    if (/血糖|糖尿病|尿多|口渴/.test(text)) return '內分泌科';
    if (/咳嗽|氣喘|喘|呼吸|痰/.test(text)) return '呼吸內科';
    if (/吃藥|藥物|記憶|失智|衰弱/.test(text)) return '老年醫學科';
    return null;
  }
  function offlineAnswer(text, docs) {
    var high = RED_FLAGS.some(function (f) { return text.indexOf(f) >= 0; });
    var sp = recommendSpecialty(text);
    var doctor = sp ? db.doctors.filter(function (d) { return d.specialty === sp; })
      .sort(function (a, b) { return b.rating - a.rating; })[0] : null;
    var lines = [];
    if (high) {
      lines.push('⚠️ 你描述的症狀可能是緊急狀況。請立即撥打 120 或請家人陪同前往急診，不要自行開車。');
    } else {
      lines.push('我先幫你整理一下：');
      lines.push('1. 先坐下或躺下休息，避免跌倒；如果在戶外，請先到陰涼安全的地方。');
      if (/血壓/.test(text)) lines.push('2. 請再量一次血壓並記下時間與數值，回診時告訴醫師。');
      if (/血糖/.test(text)) lines.push('2. 請記錄最近一次血糖數值與用餐時間。');
      if (/跌倒|撞到/.test(text)) lines.push('2. 若有撞到頭、意識不清或持續嘔吐，請立刻就醫。');
      lines.push('3. 記錄症狀開始時間、加重或緩解的因素，方便醫師判斷。');
      lines.push('');
      lines.push('什麼情況要趕快就醫：胸痛、呼吸困難、意識改變、單側無力或說不出話、血壓超過 180/120、持續高燒。');
      if (doctor) {
        lines.push('');
        lines.push('建議看「' + sp + '」。附近評價較高的醫師是 ' + doctor.name + '（' + doctor.title + '，★' + doctor.rating + '），可在下方「醫生推薦」直接掛號。');
      }
    }
    if (docs.length) {
      lines.push('');
      lines.push('依據最新文獻的照護提醒：');
      docs.forEach(function (d, i) { lines.push('• ' + d.zh); });
    }
    lines.push('');
    lines.push('（離線示範模式：以上由內建規則與文獻庫產生，未串接大型語言模型。可於右上角設定填入自己的 API 啟用模型回答。）');
    return { text: lines.join('\n'), docs: docs, high: high, sp: sp };
  }
  function addMsg(role, text, sources) {
    var el = document.createElement('div');
    el.className = 'msg ' + role;
    el.innerHTML = esc(text) + (sources && sources.length
      ? '<span class="src">參考文獻：' + sources.map(function (s) { return esc(s.source + ' · ' + s.date); }).join('；') + '</span>' : '');
    $('chatLog').appendChild(el);
    $('chatLog').scrollTop = $('chatLog').scrollHeight;
  }
  async function askAI(text) {
    text = (text || '').trim(); if (!text) return;
    addMsg('user', text);
    $('chatInput').value = '';
    var docs = retrieveKnowledge(text);
    var result = null, typed = false;
    var cfg = db.settings;
    if (cfg.apiKey && cfg.endpoint && cfg.model) {
      var sys = '你是台灣/中國偏鄉醫療助理，用溫暖易懂的繁體中文回答長輩。請依據提供的文獻摘要給予衛教與就醫建議，' +
        '先判斷是否緊急（胸痛、呼吸困難、意識改變、單側無力等請立即撥120），再給居家照護建議，最後提醒不取代醫師診斷。' +
        '\n\n可用文獻：\n' + docs.map(function (d) { return '- ' + d.title + ' (' + d.source + ', ' + d.date + ')：' + d.zh; }).join('\n');
      try {
        var res = await fetch(cfg.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
          body: JSON.stringify({ model: cfg.model, messages: [{ role: 'system', content: sys }, { role: 'user', content: text }], temperature: 0.3 })
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var json = await res.json();
        var answer = json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
        if (!answer) throw new Error('empty');
        result = { text: answer, docs: docs, high: /120|急診|立即/.test(answer), sp: recommendSpecialty(text) };
        typed = true;
      } catch (e) {
        toast('模型串接失敗，已切換為離線示範模式');
      }
    }
    if (!result) result = offlineAnswer(text, docs);
    addMsg('ai', result.text, result.docs);
    var p = db.patients.find(function (x) { return x.id === state.patientId; }) || db.patients[0];
    db.consultations.unshift({
      id: RCData.uid('c'), patientId: p.id, symptom: text, severity: result.high ? 'high' : (result.sp ? 'medium' : 'low'),
      advice: result.text.slice(0, 200), sources: result.docs.map(function (d) { return d.id; }),
      createdAt: new Date().toISOString(), author: typed ? 'AI 模型' : 'AI 助手（離線示範）'
    });
    save(); renderConsultList(); renderParentCards(); updateStats();
    if (result.sp) { state.matchSpecialty = result.sp; renderDoctors(); toast('已依症狀優先推薦「' + result.sp + '」醫師'); }
  }
  function openConsult() {
    $('consultDrawer').classList.add('open');
    $('consultMode').textContent = (db.settings.apiKey && db.settings.endpoint && db.settings.model) ? '模型串接模式' : '離線示範模式（可於設定串接模型）';
    if (!$('chatLog').children.length) {
      addMsg('ai', '你好，我是你的健康助理。請直接說哪裡不舒服、什麼時候開始，或有沒有量到血壓／血糖。我會問幾個問題，再告訴你怎麼辦。');
    }
    setTimeout(function () { $('chatInput').focus(); }, 320);
  }
  function closeConsult() { $('consultDrawer').classList.remove('open'); }

  /* 開啟方言語音輸入面板：確認後寫入輸入框並直接提問（UI 不變，僅接線） */
  function openVoiceInput() {
    if (!window.RuralVoice) { toast('語音模組未載入，請直接打字'); return; }
    window.RuralVoice.open({
      onConfirm: function (text) {
        $('chatInput').value = text;
        askAI(text);
      }
    });
  }

  /* ---------- 子女 / 醫生 ---------- */
  function renderParentCards() {
    $('parentCards').innerHTML = db.patients.map(function (p) {
      var loc = p.locatedAt ? fmtDate(p.locatedAt) : '尚未定位';
      var appts = db.appointments.filter(function (a) { return a.patientId === p.id; }).length;
      return '<div class="parent-card"><div class="avatar">' + esc(p.avatar) + '</div><div class="parent-info">' +
        '<div class="parent-name">' + esc(p.name) + ' <span class="doctor-meta">' + p.age + ' 歲 · ' + esc(p.gender) + '</span></div>' +
        '<div class="parent-meta">' + esc(p.chronic.join(' / ')) + ' · 最後位置：' + esc(p.address) + ' · ' + loc + '</div>' +
        '<div class="parent-meta">待就醫 ' + appts + ' 筆</div></div>' +
        '<button class="btn btn-sm btn-primary" data-parent="' + p.id + '">切換諮詢對象</button></div>';
    }).join('');
    $('parentCards').querySelectorAll('[data-parent]').forEach(function (b) {
      b.onclick = function () { state.patientId = b.dataset.parent; openConsult(); toast('已切換諮詢對象'); };
    });
  }
  function renderConsultList() {
    var list = db.consultations.slice(0, 12);
    $('consultList').innerHTML = list.map(function (c) {
      var p = db.patients.find(function (x) { return x.id === c.patientId; }) || {};
      var src = (c.sources || []).map(function (id) { return db.knowledge.find(function (k) { return k.id === id; }); }).filter(Boolean);
      var sev = c.severity === 'high' ? 'high' : (c.severity === 'medium' ? 'medium' : '');
      return '<div class="time-item ' + sev + '"><div class="time-symptom">' + esc(p.name || '') + '：' + esc(c.symptom) + '</div>' +
        '<div class="time-advice">' + esc(c.advice) + '</div>' +
        '<div class="time-meta">' + fmtDate(c.createdAt) + ' · ' + esc(c.author || '') + (src.length ? ' · 參考 ' + src.length + ' 篇文獻' : '') + '</div></div>';
    }).join('') || '<div class="empty">尚無諮詢紀錄</div>';

    $('doctorConsultList').innerHTML = list.filter(function (c) {
      return db.consultations.indexOf(c) >= 0;
    }).slice(0, 8).map(function (c) {
      var p = db.patients.find(function (x) { return x.id === c.patientId; }) || {};
      return '<div class="time-item ' + (c.severity === 'high' ? 'high' : '') + '"><div class="time-symptom">' + esc(p.name || '') + '：' + esc(c.symptom) + '</div>' +
        '<div class="time-advice">' + esc(c.advice) + '</div><div class="time-meta">' + fmtDate(c.createdAt) + '</div></div>';
    }).join('') || '<div class="empty">尚無諮詢紀錄</div>';
  }
  function renderAppointments() {
    function table(rows, role) {
      if (!rows.length) return '<div class="empty">尚無掛號紀錄</div>';
      return '<table><thead><tr><th>就診者</th><th>醫師</th><th>科別</th><th>日期</th><th>時段</th><th>症狀</th><th>狀態</th>' +
        (role === 'doctor' ? '<th>操作</th>' : '') + '</tr></thead><tbody>' + rows.map(function (a) {
          var p = db.patients.find(function (x) { return x.id === a.patientId; }) || {};
          var d = db.doctors.find(function (x) { return x.id === a.doctorId; }) || {};
          var statusText = { confirmed: '已確認', pending: '待確認', done: '已完成' }[a.status] || a.status;
          return '<tr><td>' + esc(p.name || '') + '</td><td>' + esc(d.name || '') + '</td><td>' + esc(d.specialty || '') + '</td>' +
            '<td>' + esc(a.date) + '</td><td>' + esc(a.slot) + '</td><td>' + esc(a.reason) + '</td>' +
            '<td><span class="status ' + esc(a.status) + '">' + statusText + '</span></td>' +
            (role === 'doctor' ? '<td>' + (a.status !== 'done' ? '<button class="btn btn-sm" data-done="' + a.id + '">完成</button>' : '—') + '</td>' : '') + '</tr>';
        }).join('') + '</tbody></table>';
    }
    $('appointmentListChild').innerHTML = table(db.appointments, 'child');
    var mine = db.appointments.filter(function (a) { return a.doctorId === state.doctorId; });
    $('appointmentListDoctor').innerHTML = table(mine, 'doctor');
    $('appointmentListDoctor').querySelectorAll('[data-done]').forEach(function (b) {
      b.onclick = function () {
        var a = db.appointments.find(function (x) { return x.id === b.dataset.done; });
        if (a) { a.status = 'done'; save(); renderAll(); toast('已標記為完成'); }
      };
    });
  }
  function renderDoctorPanel() {
    var d = db.doctors.find(function (x) { return x.id === state.doctorId; }) || db.doctors[0];
    var mine = db.appointments.filter(function (a) { return a.doctorId === d.id; });
    var today = new Date().toISOString().slice(0, 10);
    $('docStatToday').textContent = mine.filter(function (a) { return a.date === today; }).length;
    $('docStatPending').textContent = mine.filter(function (a) { return a.status === 'pending'; }).length;
    $('docStatConsult').textContent = db.consultations.length;
    $('docStatRating').textContent = '★ ' + d.rating.toFixed(1);
    var rv = doctorReviews(d.id);
    $('doctorReviews').innerHTML = rv.map(function (r) {
      return '<div class="review-item"><b>★ ' + r.rating + '</b> ' + esc(r.patient) + ' · ' + esc(r.date) + '<br>' + esc(r.text) + '</div>';
    }).join('') || '<div class="empty">尚無評價</div>';
  }
  function updateStats() {
    var p = db.patients.find(function (x) { return x.id === state.patientId; }) || db.patients[0];
    var c = currentCoords();
    $('statLocation').textContent = c.demo ? '示範位置' : c.lat.toFixed(3) + ', ' + c.lng.toFixed(3);
    $('statLocationTime').textContent = p.locatedAt ? fmtDate(p.locatedAt) : '尚未更新';
    $('statConsult').innerHTML = db.consultations.filter(function (x) { return x.patientId === state.patientId; }).length + ' <small>次</small>';
    $('statAppt').innerHTML = db.appointments.filter(function (a) { return a.status !== 'done'; }).length + ' <small>筆</small>';
    $('statKnowledge').innerHTML = db.knowledge.length + ' <small>篇</small>';
    $('statSyncTime').textContent = db.settings.lastSync ? fmtDate(db.settings.lastSync) : '尚未同步';
  }
  function renderAll() {
    var hint = $('doctorCountHint');
    if (hint) hint.textContent = '深圳 ' + db.hospitals.length + ' 家醫院 · ' + db.doctors.length + ' 位醫生 · 虛擬示範資料｜依專長對口、距離、評價排序';
    renderNearby(); renderKnowledge(); renderFilter(); renderDoctors();
    renderParentCards(); renderConsultList(); renderAppointments(); renderDoctorPanel(); updateStats();
  }

  /* ---------- 事件綁定 ---------- */
  function bind() {
    $('roleTabs').querySelectorAll('[data-role]').forEach(function (b) {
      b.onclick = function () {
        state.role = b.dataset.role;
        $('roleTabs').querySelectorAll('.role-tab').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active'); });
        $('view-' + state.role).classList.add('active');
        if (state.role === 'doctor') renderDoctorPanel();
      };
    });
    /* 首頁主按鈕與子女端：打開諮詢抽屉後直接彈出方言語音面板 */
    $('startConsultBtn').onclick = function () { openConsult(); openVoiceInput(); };
    $('childConsultBtn').onclick = function () { openConsult(); openVoiceInput(); };
    $('closeConsult').onclick = closeConsult;
    $('locateBtn').onclick = function () { locate(false); };
    $('refreshMapBtn').onclick = function () { locate(false); };
    $('syncBtn').onclick = function () { syncKnowledge(true); };
    $('syncBtnChild').onclick = function () { syncKnowledge(true); };
    $('sendBtn').onclick = function () { askAI($('chatInput').value); };
    $('chatInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); askAI($('chatInput').value); }
    });
    $('quickSymptoms').innerHTML = ['頭暈', '血壓偏高', '咳嗽有痰', '差點跌倒', '血糖不穩', '睡不好'].map(function (s) {
      return '<button data-symptom="' + s + '">' + s + '</button>';
    }).join('');
    $('quickSymptoms').querySelectorAll('[data-symptom]').forEach(function (b) {
      b.onclick = function () { $('chatInput').value = b.dataset.symptom; $('chatInput').focus(); };
    });
    $('micBtn').onclick = openVoiceInput;
    $('closeAppt').onclick = closeAppt;
    $('apptModal').addEventListener('click', function (e) { if (e.target === $('apptModal')) closeAppt(); });
    $('settingsBtn').onclick = function () {
      $('cfgEndpoint').value = db.settings.endpoint || '';
      $('cfgModel').value = db.settings.model || '';
      $('cfgKey').value = db.settings.apiKey || '';
      $('cfgAsrEndpoint').value = db.settings.asrEndpoint || '';
      $('cfgAsrModel').value = db.settings.asrModel || '';
      $('settingsModal').classList.add('open');
    };
    $('closeSettings').onclick = function () { $('settingsModal').classList.remove('open'); };
    $('settingsModal').addEventListener('click', function (e) { if (e.target === $('settingsModal')) $('settingsModal').classList.remove('open'); });
    $('saveSettingsBtn').onclick = function () {
      db.settings.endpoint = $('cfgEndpoint').value.trim();
      db.settings.model = $('cfgModel').value.trim();
      db.settings.apiKey = $('cfgKey').value.trim();
      db.settings.asrEndpoint = $('cfgAsrEndpoint').value.trim();
      db.settings.asrModel = $('cfgAsrModel').value.trim();
      save(); $('settingsModal').classList.remove('open');
      toast('設定已儲存（金鑰只存在本機）');
      $('consultMode').textContent = (db.settings.apiKey && db.settings.endpoint && db.settings.model) ? '模型串接模式' : '離線示範模式（可於設定串接模型）';
    };
    $('resetDataBtn').onclick = function () {
      if (!confirm('確定要重置所有示範資料嗎？掛號與諮詢紀錄會被清除。')) return;
      db = RCData.reset(); location.reload();
    };
    $('doctorSelect').innerHTML = db.doctors.map(function (d) {
      return '<option value="' + d.id + '">' + esc(d.name) + ' · ' + esc(d.specialty) + '</option>';
    }).join('');
    $('doctorSelect').onchange = function () { state.doctorId = this.value; renderAppointments(); renderDoctorPanel(); };
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeConsult(); closeAppt(); $('settingsModal').classList.remove('open'); }
    });
  }

  /* ---------- 啟動 ---------- */
  bind();
  renderAll();
  initMap();
  // 自動定期同步：超過 6 小時才抓，避免每次開頁都打 API
  var last = db.settings.lastSync ? new Date(db.settings.lastSync).getTime() : 0;
  if (!last || Date.now() - last > 6 * 3600 * 1000) setTimeout(function () { syncKnowledge(false); }, 800);
})();
