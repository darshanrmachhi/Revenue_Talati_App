// js/135d.js

var currentVillageFilter = 'all';
var currentTypeFilter = 'all';
var currentEditingNoticeId = null;
var is135dTableMode = false;

var STANDARD_NOTICE_TYPES = [
    'વારસાઈ',
    'હયાતીમાં હક્ક દાખલ',
    'વેચાણ',
    'બોજો દાખલ',
    'બોજો કમી',
    'વહેંચણી',
    'અન્ય'
];

// =========================================================
// ૧. હેલ્પર ફંક્શન્સ (ડેટા રીડર્સ, સર્વે/મોબાઈલ & સ્ટેટસ કેલ્ક્યુલેટર)
// =========================================================
function getNoticeType(item) {
    if (!item || typeof item !== 'object') return '';
    var directVal = item.Notice_Type || item.notice_type || item.NoticeType ||
                    item.type || item.Type || item.Prakar || item.prakar ||
                    item.Subject || item.Notice_Subject;
    if (directVal && String(directVal).trim() !== '' && String(directVal).trim() !== '-') {
        return String(directVal).trim();
    }
    var keys = Object.keys(item);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i].toLowerCase();
        if (k.includes('type') || k.includes('prakar') || k.includes('subject')) {
            var val = item[keys[i]];
            if (val && String(val).trim() !== '' && String(val).trim() !== '-') {
                return String(val).trim();
            }
        }
    }
    var rem = String(item.Remarks || item.remarks || '').trim();
    for (var j = 0; j < STANDARD_NOTICE_TYPES.length; j++) {
        if (rem.includes(STANDARD_NOTICE_TYPES[j])) {
            return STANDARD_NOTICE_TYPES[j];
        }
    }
    return '';
}

function getNoticeGenDate(item) {
    return item ? (item.Generated_Date || item.Notice_Date || item.NoticeDate || item.date || item.Date || '') : '';
}

function getNoticeRecDate(item) {
    return item ? (item.Received_Date || item.ReceivedDate || item.received_date || item.Rec_Date || '') : '';
}

function getNoticeServedDate(item) {
    return item ? (item.Served_Date || item.ServedDate || item.served_date || '') : '';
}

function getNoticeSubDate(item) {
    return item ? (item.Submitted_Date || item.SubmittedDate || item.submitted_date || '') : '';
}

function getNoticeMobile(item) {
    if (!item || typeof item !== 'object') return '';
    var raw = item.Mobile_No || item.Khatedar_Mobile || item.mobile || item.Mobile || '';
    var clean = toEnglishDigits(String(raw)).replace(/[^0-9]/g, '');
    return clean.length >= 10 ? clean.slice(-10) : '';
}

function formatSurveysText(item, fallbackText) {
    var fb = fallbackText !== undefined ? fallbackText : '';
    if (!item || !item.Survey_Numbers) return fb;
    if (Array.isArray(item.Survey_Numbers)) {
        if (item.Survey_Numbers.length === 0) return fb;
        return item.Survey_Numbers.map(function(s) { return toGujaratiDigits(s); }).join(', ');
    }
    var str = String(item.Survey_Numbers).trim();
    return str ? toGujaratiDigits(str) : fb;
}

function buildNoticeCallButtonHtml(mobile10) {
    if (!mobile10 || mobile10.length !== 10) return '';
    return `
        <a href="tel:${mobile10}" onclick="event.stopPropagation();" title="ખાતેદારને કોલ કરો (${toGujaratiDigits(mobile10)})"
           style="background:#dcfce7; color:#15803d; border:1px solid #86efac; width:36px; height:36px; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; text-decoration:none; box-shadow:0 1px 3px rgba(0,0,0,0.06);">
            <i class="bi bi-telephone-fill" style="font-size:14px;"></i>
        </a>
    `;
}

function evaluateNoticeStatus(item, todayDate) {
    var today = todayDate ? new Date(todayDate) : new Date();
    today.setHours(0, 0, 0, 0);

    var servedD = getNoticeServedDate(item);
    var subD = getNoticeSubDate(item);
    var isSubmitted = (String(item.Current_Status || '').includes("જમા") || !!subD);
    var sDate = servedD ? parseUniversalDate(servedD) : null;
    var diffDays = null;

    if (sDate && !isNaN(sDate.getTime())) {
        sDate.setHours(0, 0, 0, 0);
        diffDays = Math.floor((today - sDate) / (1000 * 60 * 60 * 24));
    }

    var state = 'pending';
    if (isSubmitted) {
        state = 'completed';
    } else if (servedD && sDate) {
        state = (diffDays !== null && diffDays >= 30) ? 'ready' : 'active';
    }

    return {
        state: state,
        isSubmitted: isSubmitted,
        servedD: servedD,
        subD: subD,
        diffDays: diffDays
    };
}

// =========================================================
// ૨. નોંધ પ્રકાર આધારિત ડાયનેમિક ફિલ્ડ્સ રેન્ડરર
// =========================================================
function handleNoticeTypeChange(prefix, initialData) {
    var typeSel = document.getElementById(prefix === 'new' ? 'notice-type' : 'edit-notice-type');
    var container = document.getElementById(prefix === 'new' ? 'notice-dynamic-fields-new' : 'notice-dynamic-fields-edit');
    if (!typeSel || !container) return;

    var nType = typeSel.value;
    var data = initialData || {};
    var html = '';

    if (nType === 'વારસાઈ') {
        html = `
            <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">મરનાર ખાતેદારનું નામ:</label>
                <input type="text" class="form-control" id="${prefix}-dyn-deceased" placeholder="મરનારનું પૂરું નામ" value="${data.Deceased_Name || data.Khatedar_Name || ''}">
            </div>
            <div class="form-group">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">ઉમેરાતા વારસદારોની સંખ્યા:</label>
                <input type="number" min="1" class="form-control" id="${prefix}-dyn-heirs-count" placeholder="દા.ત. 4" value="${data.Heirs_Count || ''}">
            </div>
        `;
    } else if (nType === 'હયાતીમાં હક્ક દાખલ') {
        html = `
            <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">મૂળ ખાતેદારનું નામ (હક્ક આપનાર):</label>
                <input type="text" class="form-control" id="${prefix}-dyn-giver" placeholder="હક્ક આપનાર ખાતેદારનું નામ" value="${data.Giver_Name || data.Khatedar_Name || ''}">
            </div>
            <div class="form-group">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">હક્ક મેળવનાર વારસદારોની સંખ્યા:</label>
                <input type="number" min="1" class="form-control" id="${prefix}-dyn-takers-count" placeholder="દા.ત. 3" value="${data.Takers_Count || ''}">
            </div>
        `;
    } else if (nType === 'વેચાણ') {
        html = `
            <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">વેચનારનું નામ (Seller):</label>
                <input type="text" class="form-control" id="${prefix}-dyn-seller" placeholder="જમીન વેચનાર પક્ષકારનું નામ" value="${data.Seller_Name || ''}">
            </div>
            <div class="form-group">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">ખરીદનારનું નામ (Buyer):</label>
                <input type="text" class="form-control" id="${prefix}-dyn-buyer" placeholder="જમીન ખરીદનાર પક્ષકારનું નામ" value="${data.Buyer_Name || ''}">
            </div>
        `;
    } else if (nType === 'બોજો દાખલ') {
        html = `
            <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">ધિરાણ લેનાર ખાતેદારનું નામ:</label>
                <input type="text" class="form-control" id="${prefix}-dyn-borrower" placeholder="ખાતેદારનું પૂરું નામ" value="${data.Borrower_Name || data.Khatedar_Name || ''}">
            </div>
            <div class="form-group">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">બેન્ક / મંડળીનું નામ:</label>
                <input type="text" class="form-control" id="${prefix}-dyn-bank" placeholder="દા.ત. બેન્ક ઓફ બરોડા અથવા સેવા સહકારી મંડળી" value="${data.Bank_Name || ''}">
            </div>
        `;
    } else if (nType === 'બોજો કમી') {
        html = `
            <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">ખાતેદારનું નામ:</label>
                <input type="text" class="form-control" id="${prefix}-dyn-borrower-rel" placeholder="ખાતેદારનું પૂરું નામ" value="${data.Borrower_Name || data.Khatedar_Name || ''}">
            </div>
            <div class="form-group">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">બોજો કમી કરનાર બેન્કનું નામ:</label>
                <input type="text" class="form-control" id="${prefix}-dyn-bank-rel" placeholder="દા.ત. સ્ટેટ બેન્ક ઓફ ઇન્ડિયા" value="${data.Bank_Name || ''}">
            </div>
        `;
    } else if (nType === 'વહેંચણી') {
        html = `
            <div class="form-group">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">મુખ્ય ખાતેદારો / પક્ષકારોનાં નામ:</label>
                <input type="text" class="form-control" id="${prefix}-dyn-share-parties" placeholder="દા.ત. રમેશભાઈ અને સુરેશભાઈ વિગેરે" value="${data.Khatedar_Name || ''}">
            </div>
        `;
    } else {
        html = `
            <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label" style="font-weight:700; color:#0d47a1;">ખાતેદાર / પક્ષકારનું નામ:</label>
                <input type="text" class="form-control" id="${prefix}-dyn-other-party" placeholder="પક્ષકારનું નામ" value="${data.Khatedar_Name || ''}">
            </div>
            <div class="form-group">
                <label class="form-label">વિષય / ટૂંકી વિગત:</label>
                <input type="text" class="form-control" id="${prefix}-dyn-other-detail" placeholder="દા.ત. હક્ક કમી હુકમ" value="${data.Other_Detail || ''}">
            </div>
        `;
    }

    container.innerHTML = html;
}

function updateNoticeDueDatePreview(prefix) {
    var sInput = document.getElementById(prefix === 'new' ? 'notice-served-date' : 'edit-notice-served-date');
    var pDiv = document.getElementById(prefix === 'new' ? 'notice-due-preview-new' : 'notice-due-preview-edit');
    if (!sInput || !pDiv) return;

    var sDate = sInput.value ? parseUniversalDate(sInput.value) : null;
    if (!sDate || isNaN(sDate.getTime())) {
        pDiv.style.display = 'none';
        return;
    }

    var dueDate = new Date(sDate.getTime() + (30 * 24 * 60 * 60 * 1000));
    pDiv.innerHTML = `<i class="bi bi-calendar-check-fill"></i> કાનૂની ૩૦ દિવસ પૂર્ણ તારીખ: ${formatDisplayDateGujarati(dueDate)}`;
    pDiv.style.display = 'block';
}

function buildDynamicNoticePayload(prefix, type) {
    var khatedarSummary = "";
    var dynData = {};

    if (type === 'વારસાઈ') {
        var decName = safeGetValue(prefix + '-dyn-deceased');
        var hCount = safeGetValue(prefix + '-dyn-heirs-count');
        if (!decName) return { error: "કૃપા કરી મરનાર ખાતેદારનું નામ દાખલ કરો." };
        dynData.Deceased_Name = decName;
        dynData.Heirs_Count = hCount ? parseInt(toEnglishDigits(hCount), 10) : 0;
        khatedarSummary = "મરનાર: " + decName + (dynData.Heirs_Count ? " (કુલ વારસદાર: " + toGujaratiDigits(dynData.Heirs_Count) + ")" : "");
    } else if (type === 'હયાતીમાં હક્ક દાખલ') {
        var giver = safeGetValue(prefix + '-dyn-giver');
        var tCount = safeGetValue(prefix + '-dyn-takers-count');
        if (!giver) return { error: "કૃપા કરી મૂળ ખાતેદારનું નામ દાખલ કરો." };
        dynData.Giver_Name = giver;
        dynData.Takers_Count = tCount ? parseInt(toEnglishDigits(tCount), 10) : 0;
        khatedarSummary = "હયાતી વારસાઈ: " + giver + (dynData.Takers_Count ? " (વારસદાર: " + toGujaratiDigits(dynData.Takers_Count) + ")" : "");
    } else if (type === 'વેચાણ') {
        var seller = safeGetValue(prefix + '-dyn-seller');
        var buyer = safeGetValue(prefix + '-dyn-buyer');
        if (!seller || !buyer) return { error: "કૃપા કરી વેચનાર અને ખરીદનાર બંનેનાં નામ દાખલ કરો." };
        dynData.Seller_Name = seller;
        dynData.Buyer_Name = buyer;
        khatedarSummary = "વેચનાર: " + seller + " ➔ ખરીદનાર: " + buyer;
    } else if (type === 'બોજો દાખલ') {
        var borrower = safeGetValue(prefix + '-dyn-borrower');
        var bank = safeGetValue(prefix + '-dyn-bank');
        if (!borrower) return { error: "કૃપા કરી ખાતેદારનું નામ દાખલ કરો." };
        dynData.Borrower_Name = borrower;
        dynData.Bank_Name = bank;
        khatedarSummary = "ખાતેદાર: " + borrower + (bank ? " [" + bank + "]" : "");
    } else if (type === 'બોજો કમી') {
        var borrowerRel = safeGetValue(prefix + '-dyn-borrower-rel');
        var bankRel = safeGetValue(prefix + '-dyn-bank-rel');
        if (!borrowerRel) return { error: "કૃપા કરી ખાતેદારનું નામ દાખલ કરો." };
        dynData.Borrower_Name = borrowerRel;
        dynData.Bank_Name = bankRel;
        khatedarSummary = "બોજો કમી: " + borrowerRel + (bankRel ? " [" + bankRel + "]" : "");
    } else if (type === 'વહેંચણી') {
        var parties = safeGetValue(prefix + '-dyn-share-parties');
        if (!parties) return { error: "કૃપા કરી ખાતેદારોનાં નામ દાખલ કરો." };
        khatedarSummary = "વહેંચણી: " + parties;
    } else {
        var otherParty = safeGetValue(prefix + '-dyn-other-party');
        var otherDet = safeGetValue(prefix + '-dyn-other-detail');
        if (!otherParty) return { error: "કૃપા કરી ખાતેદાર/પક્ષકારનું નામ દાખલ કરો." };
        dynData.Other_Detail = otherDet;
        khatedarSummary = otherParty + (otherDet ? " (" + otherDet + ")" : "");
    }

    return { khatedarSummary: khatedarSummary, dynData: dynData };
}

function parseSurveyNumbersArray(rawText) {
    if (!rawText) return [];
    return rawText.split(',')
        .map(function(s) { return toEnglishDigits(s.trim()); })
        .filter(function(s) { return s !== ""; });
}

// =========================================================
// ૩. ૧૩૫-ડી ડેસ્ક લોડ કરવું & ફિલ્ટર્સ
// =========================================================
function loadNoticesDesk() {
    renderNoticeVillageFilters();
    renderNoticeTypeFilters();
    updateStatusTabsUIAndCounts();
    applyNoticeFilters();

    if (!unsubscribeNotices && typeof loadDashboardData === 'function') {
        loadDashboardData();
    }
}

function renderNoticeVillageFilters() {
    var cont = document.getElementById('notice-village-filters');
    if (!cont) return;

    var currentVillages = (typeof activeSeja !== 'undefined' && activeSeja && activeSeja.villages) ? activeSeja.villages : [];
    if (currentVillages.length === 0) {
        cont.innerHTML = '';
        return;
    }

    if (currentVillageFilter !== 'all' && !currentVillages.some(function(v) { return isSameVillage(v, currentVillageFilter); })) {
        currentVillageFilter = 'all';
    }

    var counts = { all: noticesData.length };
    currentVillages.forEach(function(v) {
        counts[v] = noticesData.filter(function(n) {
            return isSameVillage(n.Village_Name || n.village, v);
        }).length;
    });

    var html = '<button class="village-filter-btn ' + (currentVillageFilter === 'all' ? 'active' : '') + '" onclick="switchNoticeVillage(\'all\', this)">' +
               '<i class="bi bi-grid-fill"></i> બધા ગામો <span class="badge-count">' + toGujaratiDigits(counts.all) + '</span></button>';

    currentVillages.forEach(function(v) {
        var isAct = (currentVillageFilter === v);
        html += '<button class="village-filter-btn ' + (isAct ? 'active' : '') + '" onclick="switchNoticeVillage(\'' + v + '\', this)">' +
                '<i class="bi bi-geo-alt-fill"></i> ' + v + ' <span class="badge-count">' + toGujaratiDigits(counts[v] || 0) + '</span></button>';
    });

    cont.innerHTML = html;
}

function switchNoticeVillage(vName, btnElem) {
    currentVillageFilter = vName;
    document.querySelectorAll('.village-filter-btn').forEach(function(b) { b.classList.remove('active'); });
    if (btnElem) btnElem.classList.add('active');

    renderNoticeTypeFilters();
    updateStatusTabsUIAndCounts();
    applyNoticeFilters();
}

function renderNoticeTypeFilters() {
    var cont = document.getElementById('notice-type-filters');
    if (!cont) return;

    var baseList = currentVillageFilter === 'all'
        ? noticesData
        : noticesData.filter(function(n) { return isSameVillage(n.Village_Name || n.village, currentVillageFilter); });

    var displayTypes = STANDARD_NOTICE_TYPES.slice();
    baseList.forEach(function(n) {
        var t = getNoticeType(n);
        if (t && displayTypes.indexOf(t) === -1) displayTypes.push(t);
    });

    var counts = { all: baseList.length };
    displayTypes.forEach(function(t) {
        counts[t] = baseList.filter(function(n) {
            var nt = getNoticeType(n);
            return nt && (nt.toLowerCase() === t.toLowerCase() || nt.includes(t) || t.includes(nt));
        }).length;
    });

    if (currentTypeFilter !== 'all' && (!counts[currentTypeFilter] || counts[currentTypeFilter] === 0)) {
        currentTypeFilter = 'all';
    }

    var html = '<button class="type-filter-btn ' + (currentTypeFilter === 'all' ? 'active' : '') + '" onclick="switchNoticeType(\'all\', this)">' +
               'બધા પ્રકાર <span class="badge-count">' + toGujaratiDigits(counts.all) + '</span></button>';

    displayTypes.forEach(function(t) {
        var count = counts[t] || 0;
        if (count > 0 || STANDARD_NOTICE_TYPES.indexOf(t) !== -1) {
            var isAct = (currentTypeFilter === t);
            html += '<button class="type-filter-btn ' + (isAct ? 'active' : '') + '" onclick="switchNoticeType(\'' + t + '\', this)">' +
                    t + ' <span class="badge-count">' + toGujaratiDigits(count) + '</span></button>';
        }
    });

    cont.innerHTML = html;
}

function switchNoticeType(tName, btnElem) {
    currentTypeFilter = tName;
    document.querySelectorAll('.type-filter-btn').forEach(function(b) { b.classList.remove('active'); });
    if (btnElem) btnElem.classList.add('active');

    updateStatusTabsUIAndCounts();
    applyNoticeFilters();
}

function updateStatusTabsUIAndCounts() {
    var baseList = noticesData.filter(function(item) {
        if (currentVillageFilter !== 'all' && !isSameVillage(item.Village_Name || item.village, currentVillageFilter)) return false;
        if (currentTypeFilter !== 'all') {
            var nType = getNoticeType(item);
            if (!nType || (nType.toLowerCase() !== currentTypeFilter.toLowerCase() && !nType.includes(currentTypeFilter))) return false;
        }
        return true;
    });

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    var counts = { all: baseList.length, pending: 0, active: 0, ready: 0, completed: 0 };
    baseList.forEach(function(item) {
        var st = evaluateNoticeStatus(item, today);
        if (counts[st.state] !== undefined) counts[st.state]++;
    });

    safeSetText('badge-tab-all', toGujaratiDigits(counts.all));
    safeSetText('badge-tab-pending', toGujaratiDigits(counts.pending));
    safeSetText('badge-tab-active', toGujaratiDigits(counts.active));
    safeSetText('badge-tab-ready', toGujaratiDigits(counts.ready));
    safeSetText('badge-tab-completed', toGujaratiDigits(counts.completed));

    document.querySelectorAll('.notice-tabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    var activeTabEl = document.getElementById('tab-btn-' + currentNoticeTab) || document.getElementById('tab-btn-all');
    if (activeTabEl) activeTabEl.classList.add('active');
}

function switchNoticeTab(tabKey, btnElem) {
    currentNoticeTab = tabKey;
    document.querySelectorAll('.notice-tabs .tab-btn').forEach(function(b) { b.classList.remove('active'); });
    if (btnElem) btnElem.classList.add('active');
    applyNoticeFilters();
}

function switchNoticeTabAndShow(tabKey) {
    currentNoticeTab = tabKey;
    showView('135d-desk');
}

// =========================================================
// ૪. ફિલ્ટરિંગ અને કાર્ડ્સ રેન્ડરિંગ લોજિક
// =========================================================
function matchesBaseNoticeFilters(item, today) {
    if (currentVillageFilter !== 'all' && !isSameVillage(item.Village_Name || item.village, currentVillageFilter)) {
        return false;
    }
    if (currentTypeFilter !== 'all') {
        var nType = getNoticeType(item);
        var matchType = nType && (nType.toLowerCase() === currentTypeFilter.toLowerCase() ||
                        nType.includes(currentTypeFilter) ||
                        currentTypeFilter.includes(nType));
        if (!matchType) return false;
    }
    if (currentNoticeTab !== 'all') {
        var st = evaluateNoticeStatus(item, today);
        if (st.state !== currentNoticeTab) return false;
    }
    var query = safeGetValue('notice-search-input').toLowerCase();
    if (query) {
        var mNo = String(item.Mutation_No || '');
        var surveysStr = Array.isArray(item.Survey_Numbers) ? item.Survey_Numbers.join(' ') : String(item.Survey_Numbers || '');
        var mob10 = getNoticeMobile(item);

        var match = mNo.includes(query) ||
                    toGujaratiDigits(mNo).includes(query) ||
                    surveysStr.includes(query) ||
                    toGujaratiDigits(surveysStr).includes(query) ||
                    (mob10 && (mob10.includes(query) || toGujaratiDigits(mob10).includes(query))) ||
                    matchesSmartSearch(item.Khatedar_Name, query) ||
                    matchesSmartSearch(item.Seller_Name, query) ||
                    matchesSmartSearch(item.Buyer_Name, query) ||
                    matchesSmartSearch(item.Bank_Name, query) ||
                    matchesSmartSearch(item.Deceased_Name, query) ||
                    matchesSmartSearch(item.Village_Name || item.village, query) ||
                    matchesSmartSearch(getNoticeType(item), query);
        if (!match) return false;
    }
    return true;
}

function applyNoticeFilters() {
    var query = safeGetValue('notice-search-input').toLowerCase();
    var clearBtn = document.getElementById('clear-notice-search');
    if (clearBtn) clearBtn.style.display = query ? 'block' : 'none';

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    var filtered = noticesData.filter(function(item) {
        return matchesBaseNoticeFilters(item, today);
    });

    renderNoticeList(filtered, today);
    if (is135dTableMode) render135dTableView();
}

function filterNotices() { applyNoticeFilters(); }

function clearNoticeSearch() {
    safeSetValue('notice-search-input', '');
    applyNoticeFilters();
}

function renderNoticeList(list, today) {
    var container = document.getElementById('notice-list-container');
    if (!container) return;

    if (!isNoticesLoaded) {
        container.innerHTML = getSkeletonCardsHtml(3);
        return;
    }

    if (list.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding: 45px 15px; color: #94a3b8; background: #ffffff; border-radius: 16px; border: 1.5px dashed #cbd5e1; margin-top: 10px;">
                <i class="bi bi-inbox" style="font-size: 38px; display:block; margin-bottom: 10px; color: #cbd5e1;"></i>
                <h4 style="font-size: 15px; margin: 0; color: #475569; font-weight: 700;">કોઈ ૧૩૫-ડી નોટિસ મળી નથી</h4>
                <p style="font-size: 12px; margin: 4px 0 0 0;">પસંદ કરેલા ફિલ્ટરમાં કોઈ રેકોર્ડ ઉપલબ્ધ નથી.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = list.map(function(item) {
        var st = evaluateNoticeStatus(item, today);
        var stateClass = 'state-' + st.state;
        var badgeHtml = '';

        if (st.state === 'completed') {
            badgeHtml = '<span class="notice-badge-pill badge-pill-completed"><i class="bi bi-check-circle-fill"></i> કચેરીએ જમા (' + formatDisplayDateGujarati(st.subD) + ')</span>';
        } else if (st.state === 'ready') {
            badgeHtml = '<span class="notice-badge-pill badge-pill-ready"><i class="bi bi-bell-fill"></i> ૩૦ દિવસ પૂર્ણ (' + toGujaratiDigits(st.diffDays) + ' દિવસ થયા)</span>';
        } else if (st.state === 'active') {
            var remaining = Math.max(0, 30 - (st.diffDays || 0));
            badgeHtml = '<span class="notice-badge-pill badge-pill-active"><i class="bi bi-hourglass-split"></i> મુદતમાં (' + toGujaratiDigits(remaining) + ' દિવસ બાકી)</span>';
        } else {
            badgeHtml = '<span class="notice-badge-pill badge-pill-pending"><i class="bi bi-exclamation-triangle-fill"></i> બજવણી બાકી</span>';
        }

        var genDateDisplay = formatDisplayDateGujarati(getNoticeGenDate(item));
        var recDateDisplay = formatDisplayDateGujarati(getNoticeRecDate(item));
        var noticeTypeDisplay = getNoticeType(item) || '-';
        var mob10 = getNoticeMobile(item);
        var callBtnHtml = buildNoticeCallButtonHtml(mob10);
        var surveysText = formatSurveysText(item, '');

        return `
            <div class="modern-notice-card ${stateClass}" onclick="openNoticeDetailModal('${item.id}')" style="cursor:pointer;">
                <div style="flex: 1; min-width: 0;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                        <span style="font-size:15px; font-weight:800; color:#0d47a1;">
                            નોંધ નં: ${toGujaratiDigits(item.Mutation_No)}
                        </span>
                        <span style="font-size:11px; color:#64748b; font-weight:600;">
                            મળ્યા: ${recDateDisplay}
                        </span>
                    </div>

                    <div style="font-size:13.5px; font-weight:700; color:#1e293b; margin-bottom:4px; line-height:1.4;">
                        ${item.Khatedar_Name || '-'}
                    </div>

                    ${mob10 ? `
                    <div style="font-size:11.5px; color:#15803d; margin-bottom:4px; font-weight:700;">
                        <i class="bi bi-telephone-fill"></i> મોબાઈલ: ${toGujaratiDigits(mob10)}
                    </div>` : ''}

                    ${surveysText ? `
                    <div style="font-size:11.5px; color:#0369a1; margin-bottom:4px; font-weight:600;">
                        <i class="bi bi-geo"></i> સર્વે નં: <b>${surveysText}</b>
                    </div>` : ''}

                    <div style="font-size:11.5px; color:#475569; margin-bottom:6px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span style="color:#0284c7; font-weight:700;"><i class="bi bi-geo-alt-fill"></i> ${item.Village_Name || item.village || '-'}</span>
                        <span style="color:#cbd5e1;">•</span>
                        <span style="background:#f1f5f9; padding:1px 6px; border-radius:4px; font-weight:600; color:#334155;">${noticeTypeDisplay}</span>
                        <span style="color:#cbd5e1;">•</span>
                        <span>તા: ${genDateDisplay}</span>
                    </div>

                    <div>${badgeHtml}</div>
                </div>

                <div class="no-print" onclick="event.stopPropagation();" style="margin-left:10px; align-self:center; display:flex; flex-direction:column; gap:8px;">
                    ${callBtnHtml}
                    <button class="btn-icon-circle" onclick="openEditNoticeModal('${item.id}')" title="સુધારો કરો" style="background:#f1f5f9; border:none; width:36px; height:36px; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; color:#1e3a8a; box-shadow:0 1px 3px rgba(0,0,0,0.06);">
                        <i class="bi bi-pencil-fill" style="font-size:13px;"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// =========================================================
// ૫. નવી નોટિસ & સુધારો (NEW & EDIT NOTICE)
// =========================================================
function openNewNoticeModal() {
    var todayStr = new Date().toISOString().split('T')[0];

    safeSetValue('notice-mutation-no', '');
    safeSetValue('notice-surveys', '');
    safeSetValue('notice-mobile', '');
    safeSetValue('notice-type', 'વારસાઈ');
    safeSetValue('notice-gen-date', todayStr);
    safeSetValue('notice-received-date', todayStr);
    safeSetValue('notice-served-date', '');
    safeSetValue('notice-remarks', '');

    var previewDiv = document.getElementById('notice-due-preview-new');
    if (previewDiv) previewDiv.style.display = 'none';

    var vSel = document.getElementById('notice-village');
    if (vSel && typeof activeSeja !== 'undefined' && activeSeja && activeSeja.villages) {
        vSel.innerHTML = activeSeja.villages.map(function(v) { return '<option value="' + v + '">' + v + '</option>'; }).join('');
        if (currentVillageFilter !== 'all') {
            var matchedV = activeSeja.villages.find(function(v) { return isSameVillage(v, currentVillageFilter); });
            if (matchedV) vSel.value = matchedV;
        }
    }

    handleNoticeTypeChange('new');
    document.getElementById('modal-new-notice').style.display = 'flex';
}

function saveNewNotice() {
    var mutationNo = toEnglishDigits(safeGetValue('notice-mutation-no'));
    var village = safeGetValue('notice-village');
    var type = safeGetValue('notice-type');
    var surveysRaw = safeGetValue('notice-surveys');
    var mobileNo = toEnglishDigits(safeGetValue('notice-mobile')).replace(/[^0-9]/g, '');
    var genDate = safeGetValue('notice-gen-date');
    var recDate = safeGetValue('notice-received-date');
    var servedDate = safeGetValue('notice-served-date');
    var remarks = safeGetValue('notice-remarks');

    if (!mutationNo) { alert("કૃપા કરી નોંધ નંબર દાખલ કરો."); return; }
    if (!village) { alert("કૃપા કરી ગામ પસંદ કરો."); return; }
    if (mobileNo && mobileNo.length !== 10) {
        alert("કૃપા કરી ૧૦ આંકડાનો સાચો મોબાઈલ નંબર દાખલ કરો અથવા ખાલી રાખો.");
        return;
    }

    var dynRes = buildDynamicNoticePayload('new', type);
    if (dynRes.error) { alert(dynRes.error); return; }

    var isDuplicate = noticesData.some(function(n) {
        return isSameVillage(n.Village_Name || n.village, village) &&
               String(n.Mutation_No || '').trim() === String(mutationNo).trim();
    });
    if (isDuplicate) {
        if (!confirm("મોજે " + village + " માં નોંધ નં. " + toGujaratiDigits(mutationNo) + " પહેલેથી અસ્તિત્વમાં છે! શું તમે તેમ છતાં સેવ કરવા માંગો છો?")) {
            return;
        }
    }

    var btn = document.getElementById('btn-save-notice');
    if (btn) { btn.disabled = true; btn.innerText = "સેવ થાય છે..."; }

    var payload = Object.assign({
        Mutation_No: mutationNo,
        Village_Name: village,
        Notice_Type: type,
        Survey_Numbers: parseSurveyNumbersArray(surveysRaw),
        Khatedar_Name: dynRes.khatedarSummary,
        Mobile_No: mobileNo,
        Generated_Date: genDate,
        Notice_Date: genDate,
        Received_Date: recDate,
        Served_Date: servedDate,
        Submitted_Date: "",
        Remarks: remarks,
        Current_Status: servedDate ? "મુદતમાં" : "બજાવવાની બાકી",
        Seja_Name: (typeof activeSeja !== 'undefined' && activeSeja) ? activeSeja.sejaName : "",
        Created_By: (currentUser && currentUser.mobile) ? currentUser.mobile : "",
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    }, dynRes.dynData);

    db.collection("Notices_135D").add(payload).then(function() {
        if (btn) { btn.disabled = false; btn.innerText = "સેવ કરો"; }
        document.getElementById('modal-new-notice').style.display = 'none';
        showToast("નવી ૧૩૫-ડી નોટિસ ઉમેરાઈ ગઈ!");
    }).catch(function(err) {
        if (btn) { btn.disabled = false; btn.innerText = "સેવ કરો"; }
        alert("એરર: " + err.message);
    });
}

function openEditNoticeModal(id) {
    var item = noticesData.find(function(n) { return n.id === id; });
    if (!item) return;

    currentEditingNoticeId = id;
    safeSetValue('edit-notice-id', id);
    safeSetValue('edit-notice-mutation-no', item.Mutation_No);
    safeSetValue('edit-notice-type', getNoticeType(item) || 'વારસાઈ');
    safeSetValue('edit-notice-surveys', formatSurveysText(item, '').replace(/[૦-૯]/g, function(d) { return toEnglishDigits(d); }));
    safeSetValue('edit-notice-mobile', getNoticeMobile(item));
    safeSetValue('edit-notice-gen-date', formatForDateInput(getNoticeGenDate(item)));
    safeSetValue('edit-notice-received-date', formatForDateInput(getNoticeRecDate(item)));
    safeSetValue('edit-notice-served-date', formatForDateInput(getNoticeServedDate(item)));
    safeSetValue('edit-notice-submitted-date', formatForDateInput(getNoticeSubDate(item)));
    safeSetValue('edit-notice-remarks', item.Remarks || '');

    var vSel = document.getElementById('edit-notice-village');
    if (vSel && typeof activeSeja !== 'undefined' && activeSeja && activeSeja.villages) {
        var opts = activeSeja.villages.slice();
        var curVill = item.Village_Name || item.village || '';
        var matchedOpt = opts.find(function(v) { return isSameVillage(v, curVill); });

        if (matchedOpt) {
            vSel.innerHTML = opts.map(function(v) { return '<option value="' + v + '">' + v + '</option>'; }).join('');
            vSel.value = matchedOpt;
        } else if (curVill) {
            opts.push(curVill);
            vSel.innerHTML = opts.map(function(v) { return '<option value="' + v + '">' + v + '</option>'; }).join('');
            vSel.value = curVill;
        }
    }

    var statusSel = document.getElementById('edit-notice-status');
    var subD = getNoticeSubDate(item);
    var servD = getNoticeServedDate(item);
    if (statusSel) {
        if (subD || String(item.Current_Status || '').includes('જમા')) {
            statusSel.value = 'કચેરીએ જમા';
        } else if (servD) {
            statusSel.value = 'મુદતમાં';
        } else {
            statusSel.value = 'બજાવવાની બાકી';
        }
    }

    handleNoticeTypeChange('edit', item);
    updateNoticeDueDatePreview('edit');
    toggleSubmittedDateInput();
    document.getElementById('modal-edit-notice').style.display = 'flex';
}

function toggleSubmittedDateInput() {
    var sVal = safeGetValue('edit-notice-status');
    var grp = document.getElementById('grp-submitted-date');
    var subInput = document.getElementById('edit-notice-submitted-date');

    if (grp) grp.style.display = (sVal === 'કચેરીએ જમા') ? 'block' : 'none';
    if (sVal === 'કચેરીએ જમા' && subInput && !subInput.value) {
        subInput.value = new Date().toISOString().split('T')[0];
    }
}

function submitNoticeUpdate() {
    if (!currentEditingNoticeId) return;

    var mutationNo = toEnglishDigits(safeGetValue('edit-notice-mutation-no'));
    var village = safeGetValue('edit-notice-village');
    var type = safeGetValue('edit-notice-type');
    var surveysRaw = safeGetValue('edit-notice-surveys');
    var mobileNo = toEnglishDigits(safeGetValue('edit-notice-mobile')).replace(/[^0-9]/g, '');
    var genDate = safeGetValue('edit-notice-gen-date');
    var recDate = safeGetValue('edit-notice-received-date');
    var servedDate = safeGetValue('edit-notice-served-date');
    var subDate = safeGetValue('edit-notice-submitted-date');
    var status = safeGetValue('edit-notice-status');
    var remarks = safeGetValue('edit-notice-remarks');

    if (!mutationNo) { alert("કૃપા કરી નોંધ નંબર દાખલ કરો."); return; }
    if (!village) { alert("કૃપા કરી ગામ પસંદ કરો."); return; }
    if (mobileNo && mobileNo.length !== 10) {
        alert("કૃપા કરી ૧૦ આંકડાનો સાચો મોબાઈલ નંબર દાખલ કરો અથવા ખાલી રાખો.");
        return;
    }

    var dynRes = buildDynamicNoticePayload('edit', type);
    if (dynRes.error) { alert(dynRes.error); return; }

    if (status === 'કચેરીએ જમા') {
        if (!subDate) subDate = new Date().toISOString().split('T')[0];
    } else if (status === 'બજાવવાની બાકી') {
        servedDate = '';
        subDate = '';
    } else {
        subDate = '';
        if (!servedDate) servedDate = new Date().toISOString().split('T')[0];
    }

    var btn = document.getElementById('btn-update-notice');
    if (btn) { btn.disabled = true; btn.innerText = "અપડેટ થાય છે..."; }

    var updatePayload = Object.assign({
        Mutation_No: mutationNo,
        Village_Name: village,
        Notice_Type: type,
        Survey_Numbers: parseSurveyNumbersArray(surveysRaw),
        Khatedar_Name: dynRes.khatedarSummary,
        Mobile_No: mobileNo,
        Generated_Date: genDate,
        Notice_Date: genDate,
        Received_Date: recDate,
        Served_Date: servedDate,
        Submitted_Date: subDate,
        Current_Status: status,
        Remarks: remarks,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, dynRes.dynData);

    db.collection("Notices_135D").doc(currentEditingNoticeId).update(updatePayload).then(function() {
        if (btn) { btn.disabled = false; btn.innerText = "સુધારો સેવ કરો"; }
        document.getElementById('modal-edit-notice').style.display = 'none';
        showToast("નોટિસ સફળતાપૂર્વક અપડેટ થઈ!");
    }).catch(function(err) {
        if (btn) { btn.disabled = false; btn.innerText = "સુધારો સેવ કરો"; }
        alert("એરર: " + err.message);
    });
}

function deleteNoticeAction() {
    if (!currentEditingNoticeId) return;

    var proceedDelete = function() {
        db.collection("Notices_135D").doc(currentEditingNoticeId).delete().then(function() {
            document.getElementById('modal-edit-notice').style.display = 'none';
            showToast("નોટિસ રદ થઈ ગઈ!");
        }).catch(function(err) {
            alert("ડિલીટ એરર: " + err.message);
        });
    };

    if (typeof Swal !== 'undefined') {
        Swal.fire({
            title: '૧૩૫-ડી નોટિસ રદ કરવી છે?',
            text: 'આ નોટિસ કાયમ માટે રદ થઈ જશે.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'હા, રદ કરો',
            cancelButtonText: 'ના'
        }).then(function(result) {
            if (result.isConfirmed) proceedDelete();
        });
    } else {
        if (confirm("શું તમે આ ૧૩૫-ડી નોટિસ ખરેખર રદ કરવા માંગો છો?")) {
            proceedDelete();
        }
    }
}

// =========================================================
// ૬. નોટિસ ડિટેલ મોડલ & ઝડપી એક્શન્સ
// =========================================================
function openNoticeDetailModal(id) {
    var item = noticesData.find(function(n) { return n.id === id; });
    if (!item) return;

    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var st = evaluateNoticeStatus(item, today);
    var mob10 = getNoticeMobile(item);
    var servD = getNoticeServedDate(item);
    var sDateObj = servD ? parseUniversalDate(servD) : null;
    var dueDateText = '-';
    if (sDateObj && !isNaN(sDateObj.getTime())) {
        dueDateText = formatDisplayDateGujarati(new Date(sDateObj.getTime() + (30 * 24 * 60 * 60 * 1000)));
    }

    var surveysText = formatSurveysText(item, '-');
    safeSetText('nd-title', 'નોંધ નં. ' + toGujaratiDigits(item.Mutation_No || '-'));
    safeSetText('nd-subtitle', 'મોજે: ' + (item.Village_Name || item.village || '-') + ' • ' + (getNoticeType(item) || 'નોંધ'));

    var rowsHtml = `
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px; display:flex; flex-direction:column; gap:8px;">
            <div><span style="color:#64748b; font-weight:600;">પક્ષકાર / ખાતેદાર:</span> <b style="color:#0f172a;">${item.Khatedar_Name || '-'}</b></div>
            <div><span style="color:#64748b; font-weight:600;">સર્વે / બ્લોક નં.:</span> <b>${surveysText}</b></div>
            <div><span style="color:#64748b; font-weight:600;">મોબાઈલ નંબર:</span> ${mob10 ? '<b style="color:#15803d;">' + toGujaratiDigits(mob10) + '</b>' : '<span style="color:#94a3b8;">નોંધાયેલ નથી</span>'}</div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; padding-top:4px; border-top:1px dashed #cbd5e1;">
                <div><span style="color:#64748b; font-size:12px;">નોટિસ તારીખ:</span><br><b>${formatDisplayDateGujarati(getNoticeGenDate(item))}</b></div>
                <div><span style="color:#64748b; font-size:12px;">મળ્યા તારીખ:</span><br><b>${formatDisplayDateGujarati(getNoticeRecDate(item))}</b></div>
                <div><span style="color:#64748b; font-size:12px;">બજાવ્યા તારીખ:</span><br><b>${formatDisplayDateGujarati(servD)}</b></div>
                <div><span style="color:#64748b; font-size:12px;">૩૦ દિવસ પૂર્ણ:</span><br><b>${dueDateText}</b></div>
            </div>
            ${st.isSubmitted ? `<div style="padding-top:4px; border-top:1px dashed #cbd5e1;"><span style="color:#047857; font-weight:700;">કચેરીએ જમા તારીખ:</span> <b>${formatDisplayDateGujarati(st.subD)}</b></div>` : ''}
            ${item.Remarks ? `<div style="padding-top:4px; border-top:1px dashed #cbd5e1;"><span style="color:#64748b; font-weight:600;">શેરો:</span> ${item.Remarks}</div>` : ''}
        </div>
    `;
    safeSetHTML('nd-body', rowsHtml);

    var quickStatusBtnHtml = '';
    if (st.state === 'pending') {
        quickStatusBtnHtml = `<button type="button" class="btn btn-primary" style="background:#d97706;" onclick="quickMarkNoticeServed('${item.id}')"><i class="bi bi-check2-circle"></i> આજની તારીખે બજાવી ગણો (મુદતમાં)</button>`;
    } else if (!st.isSubmitted) {
        quickStatusBtnHtml = `<button type="button" class="btn btn-success" style="padding:10px 14px; font-size:13px;" onclick="quickMarkNoticeSubmitted('${item.id}')"><i class="bi bi-archive-fill"></i> ઈ-ધરામાં જમા / પ્રમાણિત કરો</button>`;
    }

    var callActionHtml = mob10
        ? `<a href="tel:${mob10}" class="btn btn-secondary" style="background:#dcfce7; color:#15803d; text-decoration:none;"><i class="bi bi-telephone-fill"></i> ખાતેદારને કોલ કરો (${toGujaratiDigits(mob10)})</a>`
        : '';

    var actionsHtml = `
        <div style="display:grid; grid-template-columns:${mob10 ? '1fr 1fr' : '1fr'}; gap:8px;">
            ${callActionHtml}
            <button type="button" class="btn btn-primary" onclick="closeNoticeDetailModal(); openEditNoticeModal('${item.id}');"><i class="bi bi-pencil-square"></i> વિગત સુધારો</button>
        </div>
        ${quickStatusBtnHtml}
    `;
    safeSetHTML('nd-actions', actionsHtml);

    var modal = document.getElementById('modal-notice-detail');
    if (modal) modal.style.display = 'flex';
}

function closeNoticeDetailModal() {
    var modal = document.getElementById('modal-notice-detail');
    if (modal) modal.style.display = 'none';
}

function quickMarkNoticeServed(id) {
    var todayStr = new Date().toISOString().split('T')[0];
    db.collection("Notices_135D").doc(id).update({
        Served_Date: todayStr,
        Current_Status: 'મુદતમાં',
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }).then(function() {
        closeNoticeDetailModal();
        showToast("નોટિસ બજાવી ગણી 'મુદતમાં' મૂકી દીધી!");
    }).catch(function(err) {
        alert("અપડેટ એરર: " + err.message);
    });
}

function quickMarkNoticeSubmitted(id) {
    var todayStr = new Date().toISOString().split('T')[0];
    db.collection("Notices_135D").doc(id).update({
        Submitted_Date: todayStr,
        Current_Status: 'કચેરીએ જમા',
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }).then(function() {
        closeNoticeDetailModal();
        showToast("નોટિસ 'કચેરીએ જમા' તરીકે નોંધાઈ ગઈ!");
    }).catch(function(err) {
        alert("અપડેટ એરર: " + err.message);
    });
}

// =========================================================
// ૭. ટેબલ વ્યૂ, મહિના/તારીખ રેન્જ & EXCEL / સીધી PDF / A4 PRINT
// =========================================================
function toggle135dViewMode() {
    is135dTableMode = !is135dTableMode;
    var cardCont = document.getElementById('notice-list-container');
    var tableCont = document.getElementById('notice-table-view-container');
    var btn = document.getElementById('btn-toggle-135d-view');

    if (is135dTableMode) {
        if (cardCont) cardCont.style.display = 'none';
        if (tableCont) tableCont.style.display = 'block';
        if (btn) btn.innerHTML = '<i class="bi bi-card-list"></i> કાર્ડ વ્યૂ';
        populate135dMonthDropdown();
        render135dTableView();
    } else {
        if (cardCont) cardCont.style.display = 'flex';
        if (tableCont) tableCont.style.display = 'none';
        if (btn) btn.innerHTML = '<i class="bi bi-table"></i> ટેબલ વ્યૂ';
    }
}

function getNoticeEffectiveDateObj(item) {
    var rawDate = getNoticeRecDate(item) || getNoticeGenDate(item) || getNoticeServedDate(item);
    var d = rawDate ? parseUniversalDate(rawDate) : null;
    if (!d && item && item.createdAt && typeof item.createdAt.toDate === 'function') {
        d = item.createdAt.toDate();
    }
    return (d && !isNaN(d.getTime())) ? d : null;
}

function getGujaratiMonthYearLabel(monthKey) {
    if (!monthKey || monthKey === 'all') return '';
    var parts = monthKey.split('-');
    if (parts.length !== 2) return toGujaratiDigits(monthKey);
    var gujMonths = ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'];
    var mIdx = parseInt(parts[1], 10) - 1;
    var yStr = toGujaratiDigits(parts[0]);
    return (gujMonths[mIdx] ? gujMonths[mIdx] + ' ' : '') + yStr;
}

function populate135dMonthDropdown() {
    var sel = document.getElementById('table-135d-month');
    if (!sel) return;

    var prevVal = sel.value || 'all';
    var monthMap = {};

    noticesData.forEach(function(item) {
        var d = getNoticeEffectiveDateObj(item);
        if (d) {
            var y = d.getFullYear();
            var m = d.getMonth();
            var key = y + '-' + ('0' + (m + 1)).slice(-2);
            if (!monthMap[key]) {
                monthMap[key] = getGujaratiMonthYearLabel(key);
            }
        }
    });

    var sortedKeys = Object.keys(monthMap).sort().reverse();
    var html = '<option value="all">બધા મહિના</option>';
    sortedKeys.forEach(function(k) {
        html += '<option value="' + k + '">' + monthMap[k] + '</option>';
    });
    sel.innerHTML = html;

    sel.value = Array.from(sel.options).some(function(o) { return o.value === prevVal; }) ? prevVal : 'all';
}

function onTable135dMonthChange(monthKey) {
    if (monthKey && monthKey !== 'all') {
        var parts = monthKey.split('-');
        if (parts.length === 2) {
            var year = parseInt(parts[0], 10);
            var monthIdx = parseInt(parts[1], 10) - 1;
            var firstDay = new Date(year, monthIdx, 1);
            var lastDay = new Date(year, monthIdx + 1, 0);
            var fmt = function(dt) {
                return dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
            };
            safeSetValue('table-135d-from', fmt(firstDay));
            safeSetValue('table-135d-to', fmt(lastDay));
        }
    }
    render135dTableView();
}

function reset135dTableDateFilters() {
    safeSetValue('table-135d-month', 'all');
    safeSetValue('table-135d-from', '');
    safeSetValue('table-135d-to', '');
    render135dTableView();
}

function getFiltered135dTableRows() {
    var monthVal = safeGetValue('table-135d-month') || 'all';
    var fromVal = safeGetValue('table-135d-from');
    var toVal = safeGetValue('table-135d-to');

    var fromDate = fromVal ? parseUniversalDate(fromVal) : null;
    var toDate = toVal ? parseUniversalDate(toVal) : null;
    if (fromDate) fromDate.setHours(0, 0, 0, 0);
    if (toDate) toDate.setHours(23, 59, 59, 999);

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    return noticesData.filter(function(item) {
        if (!matchesBaseNoticeFilters(item, today)) return false;

        var effDate = getNoticeEffectiveDateObj(item);
        if (monthVal !== 'all') {
            if (!effDate) return false;
            var itemKey = effDate.getFullYear() + '-' + ('0' + (effDate.getMonth() + 1)).slice(-2);
            if (itemKey !== monthVal) return false;
        }
        if (fromDate || toDate) {
            if (!effDate) return false;
            if (fromDate && effDate < fromDate) return false;
            if (toDate && effDate > toDate) return false;
        }
        return true;
    });
}

function get135dStatusLabelText(item, today) {
    var st = evaluateNoticeStatus(item, today);
    if (st.state === 'completed') return 'જમા (' + formatDisplayDateGujarati(st.subD) + ')';
    if (st.state === 'ready') return '૩૦ દિવસ પૂર્ણ (' + toGujaratiDigits(st.diffDays) + 'દિ.)';
    if (st.state === 'active') return 'મુદતમાં (' + toGujaratiDigits(Math.max(0, 30 - (st.diffDays || 0))) + 'દિ. બાકી)';
    return 'બજાવણી બાકી';
}

function render135dTableView() {
    populate135dMonthDropdown();
    var tbody = document.getElementById('table-135d-tbody');
    if (!tbody) return;

    var rows = getFiltered135dTableRows();
    safeSetText('table-135d-count-badge', 'કુલ નોંધ: ' + toGujaratiDigits(rows.length));

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding:24px; color:#64748b;">પસંદ કરેલા મહિના / તારીખ રેન્જ મુજબ કોઈ નોંધ મળી નથી.</td></tr>';
        return;
    }

    tbody.innerHTML = rows.map(function(item, idx) {
        var mob10 = getNoticeMobile(item);
        var recOrGen = formatDisplayDateGujarati(getNoticeRecDate(item) || getNoticeGenDate(item));
        var servedDisp = formatDisplayDateGujarati(getNoticeServedDate(item));
        var statusDisp = get135dStatusLabelText(item, today);

        return `
            <tr onclick="openNoticeDetailModal('${item.id}')" style="cursor:pointer;">
                <td style="text-align:center; font-weight:700;">${toGujaratiDigits(idx + 1)}</td>
                <td>${item.Village_Name || item.village || '-'}</td>
                <td style="text-align:center; font-weight:800; color:#0d47a1;">${toGujaratiDigits(item.Mutation_No || '-')}</td>
                <td>${getNoticeType(item) || '-'}</td>
                <td>${formatSurveysText(item, '-')}</td>
                <td style="font-weight:600;">${item.Khatedar_Name || '-'}</td>
                <td style="text-align:center;">${mob10 ? toGujaratiDigits(mob10) : '-'}</td>
                <td style="text-align:center;">${recOrGen}</td>
                <td style="text-align:center;">${servedDisp}</td>
                <td style="font-weight:700;">${statusDisp}</td>
            </tr>
        `;
    }).join('');
}

function get135dAppliedFiltersSummary() {
    var mVal = safeGetValue('table-135d-month');
    var fVal = safeGetValue('table-135d-from');
    var tVal = safeGetValue('table-135d-to');
    var searchVal = safeGetValue('notice-search-input');

    var sejaName = (typeof activeSeja !== 'undefined' && activeSeja && activeSeja.sejaName)
        ? activeSeja.sejaName + ' સેજો'
        : 'લુણાવાડા';

    var periodText = 'બધા સમયગાળાની';
    if (mVal && mVal !== 'all') {
        periodText = getGujaratiMonthYearLabel(mVal);
        if (fVal || tVal) {
            periodText += ' (' + (fVal ? formatDisplayDateGujarati(fVal) : '-') + ' થી ' + (tVal ? formatDisplayDateGujarati(tVal) : '-') + ')';
        }
    } else if (fVal || tVal) {
        periodText = 'તા. ' + (fVal ? formatDisplayDateGujarati(fVal) : '-') + ' થી ' + (tVal ? formatDisplayDateGujarati(tVal) : '-');
    }

    var typeText = (currentTypeFilter && currentTypeFilter !== 'all') ? currentTypeFilter : 'બધા જ પ્રકારની';
    var villageText = (currentVillageFilter && currentVillageFilter !== 'all') ? currentVillageFilter : 'બધા ગામો';

    var tabMap = {
        all: 'બધી સ્થિતિ',
        pending: 'બજાવણી બાકી',
        active: 'મુદતમાં ચાલુ',
        ready: '૩૦ દિવસ પૂર્ણ',
        completed: 'કચેરીએ જમા'
    };
    var statusText = tabMap[currentNoticeTab] || 'બધી સ્થિતિ';

    return {
        mainTitle: '135D Register',
        sejaLine: 'સેજો: ' + sejaName,
        periodLine: 'સમયગાળો: ' + periodText,
        typeLine: 'નોટીસ પ્રકાર: ' + typeText,
        filterLine: 'ગામ: ' + villageText + ' | સ્થિતિ: ' + statusText + (searchVal ? ' | શોધ: ' + searchVal : '')
    };
}

function apply135dPrintHeaderContent(totalCount) {
    var info = get135dAppliedFiltersSummary();
    var headerEl = document.getElementById('135d-table-print-header');
    if (!headerEl) return;

    headerEl.innerHTML = `
        <div style="text-align:center; font-weight:800; font-size:16px; color:#000;">
            ${info.mainTitle} - ${info.sejaLine}
        </div>
        <div style="text-align:center; font-weight:700; font-size:12.5px; margin-top:3px; color:#000;">
            ${info.periodLine} &nbsp;|&nbsp; ${info.typeLine}
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:11.5px; font-weight:600; margin-top:4px; color:#000;">
            <span>${info.filterLine}</span>
            <span>કુલ નોંધ: ${toGujaratiDigits(totalCount)}</span>
        </div>
    `;
}

function export135dTableToExcel() {
    var rows = getFiltered135dTableRows();
    if (rows.length === 0) {
        alert("એક્સપોર્ટ કરવા માટે કોઈ નોંધ ઉપલબ્ધ નથી.");
        return;
    }

    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var info = get135dAppliedFiltersSummary();

    var escapeHtml = function(str) {
        return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };

    var tableRowsHtml = rows.map(function(item, idx) {
        var surveysText = Array.isArray(item.Survey_Numbers) ? item.Survey_Numbers.join(', ') : (item.Survey_Numbers || '-');
        var mob10 = getNoticeMobile(item);
        return `
            <tr>
                <td>${idx + 1}</td>
                <td>${escapeHtml(item.Village_Name || item.village || '-')}</td>
                <td>${escapeHtml(item.Mutation_No || '-')}</td>
                <td>${escapeHtml(getNoticeType(item) || '-')}</td>
                <td>${escapeHtml(surveysText)}</td>
                <td>${escapeHtml(item.Khatedar_Name || '-')}</td>
                <td>${escapeHtml(mob10 || '-')}</td>
                <td>${escapeHtml(getNoticeGenDate(item) || '-')}</td>
                <td>${escapeHtml(getNoticeRecDate(item) || '-')}</td>
                <td>${escapeHtml(getNoticeServedDate(item) || '-')}</td>
                <td>${escapeHtml(get135dStatusLabelText(item, today))}</td>
                <td>${escapeHtml(item.Remarks || '')}</td>
            </tr>
        `;
    }).join('');

    var excelHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="UTF-8"></head>
        <body>
            <table border="1">
                <thead>
                    <tr>
                        <th colspan="12" style="font-size:15px; font-weight:bold; text-align:center;">${escapeHtml(info.mainTitle)} - ${escapeHtml(info.sejaLine)}</th>
                    </tr>
                    <tr>
                        <th colspan="12" style="font-size:12px; font-weight:bold; text-align:center;">${escapeHtml(info.periodLine)} | ${escapeHtml(info.typeLine)}</th>
                    </tr>
                    <tr>
                        <th colspan="12" style="font-size:11px; text-align:left;">${escapeHtml(info.filterLine)} | કુલ નોંધ: ${rows.length}</th>
                    </tr>
                    <tr>
                        <th>Sr. No.</th>
                        <th>Village</th>
                        <th>Mutation No</th>
                        <th>Notice Type</th>
                        <th>Survey Numbers</th>
                        <th>Khatedar / Parties</th>
                        <th>Mobile No</th>
                        <th>Notice Date</th>
                        <th>Received Date</th>
                        <th>Served Date</th>
                        <th>Status</th>
                        <th>Remarks</th>
                    </tr>
                </thead>
                <tbody>${tableRowsHtml}</tbody>
            </table>
        </body>
        </html>
    `;

    var blob = new Blob(['\ufeff', excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '135D_Register_' + new Date().toISOString().slice(0, 10) + '.xls';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Excel ફાઈલ ડાઉનલોડ થઈ ગઈ!");
}

function cleanup135dPrintMode() {
    document.body.classList.remove('printing-135d-table');
    var sheet = document.getElementById('print-135d-dedicated-sheet');
    if (sheet) sheet.remove();
    window.removeEventListener('afterprint', cleanup135dPrintMode);
}

function print135dTableA4() {
    var rows = getFiltered135dTableRows();
    if (rows.length === 0) {
        alert("પ્રિન્ટ કરવા માટે કોઈ નોંધ ઉપલબ્ધ નથી.");
        return;
    }

    cleanup135dPrintMode();

    var info = get135dAppliedFiltersSummary();
    var tableEl = document.getElementById('table-135d-register');
    if (!tableEl) return;

    var sheet = document.createElement('div');
    sheet.id = 'print-135d-dedicated-sheet';
    sheet.innerHTML = `
        <div class="p135-header">
            <div style="text-align:center; font-weight:800; font-size:16px; color:#000;">
                ${info.mainTitle} - ${info.sejaLine}
            </div>
            <div style="text-align:center; font-weight:700; font-size:12.5px; margin-top:3px; color:#000;">
                ${info.periodLine} &nbsp;|&nbsp; ${info.typeLine}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:11.5px; font-weight:600; margin-top:4px; color:#000;">
                <span>${info.filterLine}</span>
                <span>કુલ નોંધ: ${toGujaratiDigits(rows.length)}</span>
            </div>
        </div>
        ${tableEl.outerHTML}
    `;

    document.body.appendChild(sheet);
    document.body.classList.add('printing-135d-table');
    window.addEventListener('afterprint', cleanup135dPrintMode);

    setTimeout(function() {
        window.print();
        setTimeout(cleanup135dPrintMode, 1000);
    }, 150);
}

async function export135dTableToPDF() {
    var rows = getFiltered135dTableRows();
    if (rows.length === 0) {
        alert("PDF કરવા માટે કોઈ નોંધ ઉપલબ્ધ નથી.");
        return;
    }

    var tableEl = document.getElementById('table-135d-register');
    if (!tableEl || typeof html2canvas === 'undefined' || !window.jspdf || !window.jspdf.jsPDF) {
        print135dTableA4();
        return;
    }

    showToast("PDF તૈયાર થઈ રહી છે...", "info");

    var tempHost = null;

    try {
        var info = get135dAppliedFiltersSummary();

        // ૧. મોબાઈલ viewport થી સ્વતંત્ર, પૂર્ણ A4 પહોળાઈનું સ્વચ્છ કન્ટેનર બનાવો
        tempHost = document.createElement('div');
        tempHost.id = 'pdf-135d-offscreen-host';
        tempHost.style.position = 'fixed';
        tempHost.style.left = '-10000px';
        tempHost.style.top = '0';
        tempHost.style.width = '794px';
        tempHost.style.background = '#ffffff';
        tempHost.style.color = '#000000';
        tempHost.style.padding = '16px';
        tempHost.style.boxSizing = 'border-box';
        tempHost.style.zIndex = '-1';
        tempHost.style.overflow = 'visible';

        var clonedTable = tableEl.cloneNode(true);
        clonedTable.removeAttribute('id');
        clonedTable.style.width = '100%';
        clonedTable.style.minWidth = '0';
        clonedTable.style.tableLayout = 'fixed';
        clonedTable.style.borderCollapse = 'collapse';
        clonedTable.style.fontSize = '9.5px';
        clonedTable.style.wordBreak = 'break-word';
        clonedTable.style.overflowWrap = 'break-word';

        clonedTable.querySelectorAll('th, td').forEach(function(cell) {
            cell.style.border = '1px solid #000000';
            cell.style.padding = '4px 4px';
            cell.style.color = '#000000';
            cell.style.whiteSpace = 'normal';
            cell.style.verticalAlign = 'middle';
        });

        clonedTable.querySelectorAll('thead th').forEach(function(th) {
            th.style.background = '#eff6ff';
            th.style.fontWeight = '800';
        });

        tempHost.innerHTML = `
            <div class="pdf-135d-top-meta" style="border-bottom:1.5px solid #000000; padding-bottom:6px; margin-bottom:10px;">
                <div style="text-align:center; font-weight:800; font-size:15.5px; color:#000000;">
                    ${info.mainTitle} - ${info.sejaLine}
                </div>
                <div style="text-align:center; font-weight:700; font-size:12px; margin-top:3px; color:#000000;">
                    ${info.periodLine} &nbsp;|&nbsp; ${info.typeLine}
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:11px; font-weight:600; margin-top:4px; color:#000000;">
                    <span>${info.filterLine}</span>
                    <span>કુલ નોંધ: ${toGujaratiDigits(rows.length)}</span>
                </div>
            </div>
        `;
        tempHost.appendChild(clonedTable);
        document.body.appendChild(tempHost);

        // Fonts તૈયાર થાય તેની રાહ જુઓ
        if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
        }

        // ૨. દરેક row ની top/bottom boundary નોંધીને page breaks સાચા રાખો
        var hostRect = tempHost.getBoundingClientRect();
        var rowBoundaries = [0, tempHost.scrollHeight];
        var trList = clonedTable.querySelectorAll('tr');
        var breakPointsSet = new Set([0, tempHost.scrollHeight]);

        trList.forEach(function(tr) {
            var r = tr.getBoundingClientRect();
            var topY = Math.max(0, Math.round(r.top - hostRect.top));
            var botY = Math.max(topY, Math.round(r.bottom - hostRect.top));
            breakPointsSet.add(topY);
            breakPointsSet.add(botY);
        });

        var sortedBounds = Array.from(breakPointsSet).sort(function(a, b) { return a - b; });
        rowBoundaries = sortedBounds;

        var scale = 2;
        var canvas = await html2canvas(tempHost, {
            scale: scale,
            useCORS: true,
            backgroundColor: '#ffffff',
            width: tempHost.scrollWidth,
            height: tempHost.scrollHeight,
            windowWidth: tempHost.scrollWidth,
            windowHeight: tempHost.scrollHeight
        });

        var jsPDF = window.jspdf.jsPDF;
        var pdf = new jsPDF('p', 'mm', 'a4');
        var pageWidth = pdf.internal.pageSize.getWidth();
        var pageHeight = pdf.internal.pageSize.getHeight();
        var margin = 8;
        var usableWidth = pageWidth - (margin * 2);
        var usableHeight = pageHeight - (margin * 2);
        var pxPerMm = canvas.width / usableWidth;
        var maxSliceHeightCssPx = usableHeight / (pxPerMm / scale);

        // ૩. Row boundary મુજબ page split કરો જેથી કોઈ row વચ્ચેથી ન કપાય
        var pageSlices = [];
        var currentStart = 0;

        for (var i = 1; i < rowBoundaries.length; i++) {
            var candidateEnd = rowBoundaries[i];
            if (candidateEnd - currentStart > maxSliceHeightCssPx) {
                var prevBound = rowBoundaries[i - 1];
                if (prevBound > currentStart) {
                    pageSlices.push([currentStart, prevBound]);
                    currentStart = prevBound;
                } else {
                    pageSlices.push([currentStart, candidateEnd]);
                    currentStart = candidateEnd;
                }
            }
        }
        if (currentStart < tempHost.scrollHeight) {
            pageSlices.push([currentStart, tempHost.scrollHeight]);
        }

        pageSlices.forEach(function(sliceRange, idx) {
            var yStartCanvas = Math.max(0, Math.floor(sliceRange[0] * scale));
            var yEndCanvas = Math.min(canvas.height, Math.ceil(sliceRange[1] * scale));
            var sliceHeightCanvas = Math.max(1, yEndCanvas - yStartCanvas);

            var pageCanvas = document.createElement('canvas');
            pageCanvas.width = canvas.width;
            pageCanvas.height = sliceHeightCanvas;

            var ctx = pageCanvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
            ctx.drawImage(
                canvas,
                0, yStartCanvas, canvas.width, sliceHeightCanvas,
                0, 0, canvas.width, sliceHeightCanvas
            );

            var sliceHeightMm = sliceHeightCanvas / pxPerMm;
            if (idx > 0) pdf.addPage();
            pdf.addImage(pageCanvas.toDataURL('image/png'), 'PNG', margin, margin, usableWidth, sliceHeightMm);
        });

        pdf.save('135D_Register_' + new Date().toISOString().slice(0, 10) + '.pdf');
        showToast("PDF ફાઈલ ડાઉનલોડ થઈ ગઈ!");
    } catch (err) {
        console.warn("Direct PDF error, fallback to print:", err);
        print135dTableA4();
    } finally {
        if (tempHost && tempHost.parentNode) {
            tempHost.parentNode.removeChild(tempHost);
        }
    }
}