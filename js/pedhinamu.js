// js/pedhinamu.js

let editHeirId = null;
let editPanchId = null;
let currentActiveJavakNo = "";
let treeScale = 1.0;
let treeSpacing = 18;
var isPedhinamuTableMode = false;

// =========================================================
// ૧. પેઢીનામું રજીસ્ટર લિસ્ટ અને સર્ચ (Central Sync)
// =========================================================
function loadPedhinamuList() {
    renderPedhinamuList();
    if (!unsubscribePedhinamu && typeof loadDashboardData === 'function') {
        loadDashboardData();
    }
}

function filterPedhinamuList(query) {
    pedhinamuSearchQuery = String(query || '').trim().toLowerCase();
    let clearBtn = document.getElementById('clear-pedhinamu-search');
    if (clearBtn) clearBtn.style.display = pedhinamuSearchQuery ? "block" : "none";
    renderPedhinamuList();
}

function clearPedhinamuSearch() {
    safeSetValue('pedhinamu-search-input', '');
    let clearBtn = document.getElementById('clear-pedhinamu-search');
    if (clearBtn) clearBtn.style.display = "none";
    pedhinamuSearchQuery = "";
    renderPedhinamuList();
}

function renderPedhinamuList() {
    let container = document.getElementById('pedhinamu-history-container');
    if (!container) return;

    let filtered = allPedhinamuList.filter(r => {
        if (!pedhinamuSearchQuery) return true;
        let q = pedhinamuSearchQuery;
        return String(r.Pedhinamu_ID || '').toLowerCase().includes(q) ||
               matchesSmartSearch(r.Deceased_Name, q) ||
               matchesSmartSearch(r.Applicant_Name, q) ||
               matchesSmartSearch(r.Village_Name, q) ||
               matchesSmartSearch(r.Remarks, q);
    });

    if (filtered.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding: 45px 15px; color: #94a3b8; background: #ffffff; border-radius: 16px; border: 1.5px dashed #cbd5e1; margin-top: 10px;">
                <i class="bi bi-diagram-3" style="font-size: 38px; display:block; margin-bottom: 10px; color: #cbd5e1;"></i>
                <h4 style="font-size: 15px; margin: 0; color: #475569; font-weight: 700;">કોઈ પેઢીનામું મળ્યું નથી</h4>
                <p style="font-size: 12px; margin: 4px 0 0 0;">નવું પેઢીનામું બનાવવા ઉપર "નવું બનાવો" બટન દબાવો.</p>
            </div>
        `;
    } else {
        container.innerHTML = filtered.map(r => {
            let safeDecName = String(r.Deceased_Name || '').replace(/'/g, "\\'");
            return `
            <div class="pedhinamu-card">
                <div style="flex:1; cursor:pointer;" onclick="viewAndPrintExisting('${r.Pedhinamu_ID}')">
                    <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:3px;">
                        <h3 style="font-size:15px; font-weight:800; color:var(--primary-blue); margin:0;">
                            ${r.Deceased_Name || 'વારસાઈ'}
                        </h3>
                        <span style="font-size:11px; font-weight:700; color:#64748b; background:#f1f5f9; padding:1px 6px; border-radius:4px;">
                            ${formatDisplayDateGujarati(r.Issued_Date) || '-'}
                        </span>
                    </div>
                    <p style="font-size:12.5px; color:#334155; margin:0 0 4px 0; font-weight:600;">
                        <b>અરજદાર:</b> ${r.Applicant_Name || '-'} <span style="font-size:11px; color:#64748b;">(${r.Applicant_Relation || '-'})</span>
                    </p>
                    <p style="font-size:11.5px; color:#64748b; margin:0; display:flex; gap:8px;">
                        <span style="color:#0284c7; font-weight:600;"><i class="bi bi-geo-alt-fill"></i> ${r.Village_Name || '-'}</span>
                        <span>•</span>
                        <span><b>હેતુ:</b> ${r.Remarks || 'વારસાઈ'}</span>
                    </p>
                </div>
                <div style="margin-left:12px; display:flex; gap:6px;">
                    <button class="btn btn-primary" style="padding:6px 10px; font-size:12px; display:flex; align-items:center; gap:4px; border-radius:8px;" onclick="viewAndPrintExisting('${r.Pedhinamu_ID}')" title="પ્રિન્ટ કરો">
                        <i class="bi bi-printer-fill"></i>
                    </button>
                    <button class="btn btn-secondary" style="padding:6px 10px; font-size:12px; background:#f1f5f9; color:#1e293b; display:flex; align-items:center; gap:4px; border-radius:8px;" onclick="loadPedhinamuForEditing('${r.Pedhinamu_ID}')" title="સુધારો">
                        <i class="bi bi-pencil-square"></i>
                    </button>
                    <button class="btn btn-secondary" style="padding:6px 8px; font-size:12px; background:#fee2e2; color:#b91c1c; display:flex; align-items:center; border-radius:8px;" onclick="deletePedhinamuAction('${r.Pedhinamu_ID}', '${safeDecName}')" title="રદ કરો">
                        <i class="bi bi-trash-fill"></i>
                    </button>
                </div>
            </div>`;
        }).join('');
    }

    if (isPedhinamuTableMode && typeof renderPedhinamuTableView === 'function') {
        renderPedhinamuTableView();
    }
}

// =========================================================
// ૨. મોડલ અને સ્ટેપ કંટ્રોલર્સ
// =========================================================
function openPedhinamuModal(isEdit = false) {
    let vSelect = document.getElementById('inp-village');
    let pSelect = document.getElementById('panch-vill');
    let vList = (activeSeja && activeSeja.villages && activeSeja.villages.length > 0) ? activeSeja.villages : [];
    let optionsHtml = vList.map(v => `<option value="${v}">${v}</option>`).join('');

    if (vSelect) vSelect.innerHTML = optionsHtml;
    if (pSelect) pSelect.innerHTML = optionsHtml;

    if (!isEdit) {
        currentEditingPedhinamuId = null;
        currentActiveJavakNo = "";
        editHeirId = null;
        editPanchId = null;
        let todayStr = new Date().toISOString().split('T')[0];

        safeSetValue('inp-main-status', 'મરણ');
        safeSetValue('inp-purpose', 'જમીન વારસાઈ કરવા');
        safeSetValue('inp-purpose-custom', '');
        safeSetValue('inp-bene-rel', 'પોતાના માટે');
        safeSetValue('inp-bene-rel-custom', '');
        safeSetValue('inp-bene-name', '');
        safeSetValue('inp-applicant', '');
        safeSetValue('inp-age', '');
        safeSetValue('inp-deceased', '');
        safeSetValue('inp-applicant-relation', 'પિતા');
        safeSetValue('inp-app-rel-custom', '');
        safeSetValue('inp-deathdate', '');
        safeSetValue('inp-main-age', '');
        safeSetValue('inp-date', todayStr);
        safeSetValue('inp-advocate-name', '');
        safeSetValue('inp-affidavit-no', '');
        safeSetValue('inp-affidavit-date', todayStr);

        let pCust = document.getElementById('inp-purpose-custom'); if (pCust) pCust.style.display = 'none';
        let rCust = document.getElementById('inp-app-rel-custom'); if (rCust) rCust.style.display = 'none';

        toggleBeneNameInput();
        heirsArray = [];
        panchArray = [];
        toggleTypeSpecificInputs();
        updateParentDropdown();
        updateHeirListDisplay();
        updatePanchListDisplay();
        changeStep(1);
    }
    let modal = document.getElementById('modal-pedhinamu-form');
    if (modal) modal.style.display = 'flex';
}

function closePedhinamuModal() {
    let modal = document.getElementById('modal-pedhinamu-form');
    if (modal) modal.style.display = 'none';
}

function onParentChange() {
    let pId = safeGetValue('heir-parent');
    let existingHeirs = heirsArray.filter(h => h.parentId === pId);

    if (existingHeirs.length === 0) {
        safeSetValue('heir-gender', 'સ્ત્રી');
        updateRelationDropdown();
        safeSetValue('heir-relation', 'પત્ની');
    } else {
        safeSetValue('heir-gender', 'પુરુષ');
        updateRelationDropdown();
        safeSetValue('heir-relation', 'પુત્ર');
    }
}

function proceedToStep2() {
    if (!safeGetValue('inp-applicant')) return alert('કૃપા કરીને અરજદારનું નામ દાખલ કરો.');
    let mainStatus = safeGetValue('inp-main-status');
    let appRel = getVal('inp-applicant-relation', 'inp-app-rel-custom');
    if (mainStatus !== 'હયાત' && appRel !== 'પોતે' && !safeGetValue('inp-deceased')) {
        return alert('કૃપા કરીને મુખ્ય ગુજરનાર વ્યક્તિનું નામ દાખલ કરો.');
    }
    updateRootName();
    changeStep(2);
}

function proceedToStep3() {
    let deceasedHeirsWithoutKids = heirsArray.filter(h => {
        if (h.status === 'મરણ') {
            let hasKids = heirsArray.some(c => c.parentId === h.id);
            if (!hasKids && !h.nirvansh) return true;
        }
        return false;
    });
    if (deceasedHeirsWithoutKids.length > 0) {
        let names = deceasedHeirsWithoutKids.map(h => h.name).join(', ');
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: 'ધ્યાન આપો',
                text: `${names} મરણ પામેલ છે પણ વારસદાર દર્શાવેલ નથી કે નિર્વંશ નથી. આગળ વધવું છે?`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'હા, આગળ વધો',
                cancelButtonText: 'સુધારો કરવો છે'
            }).then(res => { if (res.isConfirmed) changeStep(3); });
            return;
        } else {
            if (!confirm(`${names} મરણ પામેલ છે પણ વારસદાર કે નિર્વંશ નથી. આગળ વધવું છે?`)) return;
        }
    }
    changeStep(3);
}

// =========================================================
// ૩. વારસદારો અને પંચોનું મેનેજમેન્ટ
// =========================================================
function addOrUpdateHeir() {
    let name = safeGetValue('heir-name');
    if (!name) return alert('વારસદારનું નામ લખો.');
    let pId = safeGetValue('heir-parent');
    let age = parseInt(safeGetValue('heir-age'), 10) || 0;
    let status = safeGetValue('heir-status');

    if (pId !== 'root' && status === 'હયાત') {
        let parentHeir = heirsArray.find(h => h.id === pId);
        if (parentHeir && parentHeir.age) {
            let parentAge = parseInt(parentHeir.age, 10);
            if (age >= parentAge) {
                return alert(`અમાન્ય ઉંમર: વારસદારની ઉંમર (${age}) પિતા/માતા (${parentAge}) કરતાં વધારે કે સરખી હોઈ શકે નહીં.`);
            }
        }
    }

    let hData = {
        parentId: pId,
        name: name,
        gender: safeGetValue('heir-gender'),
        relation: safeGetValue('heir-relation'),
        status: status,
        age: safeGetValue('heir-age'),
        deathDate: safeGetValue('heir-death-date'),
        wrap: document.getElementById('heir-wrap').checked,
        nirvansh: document.getElementById('heir-nirvansh').checked
    };

    if (editHeirId !== null) {
        let idx = heirsArray.findIndex(h => h.id === editHeirId);
        if (idx !== -1) heirsArray[idx] = { id: editHeirId, ...hData };
        editHeirId = null;
        safeSetText('add-btn', '+ વારસદાર ઉમેરો');
        showToast("સુધારી લેવાઈ છે.");
    } else {
        hData.id = 'h_' + Date.now();
        heirsArray.push(hData);
        showToast("વારસદાર ઉમેરાઈ ગયા.");
    }

    safeSetValue('heir-name', '');
    safeSetValue('heir-age', '');
    safeSetValue('heir-death-date', '');
    document.getElementById('heir-wrap').checked = false;
    document.getElementById('heir-nirvansh').checked = false;

    updateParentDropdown();
    onParentChange();
    updateHeirListDisplay();
    generatePDF();
}

function editHeir(id) {
    let h = heirsArray.find(item => item.id === id);
    if (!h) return;
    editHeirId = h.id;
    safeSetValue('heir-parent', h.parentId);
    safeSetValue('heir-name', h.name);
    safeSetValue('heir-gender', h.gender);
    updateRelationDropdown();
    safeSetValue('heir-relation', h.relation);
    safeSetValue('heir-status', h.status);
    toggleStatusInputs();
    safeSetValue('heir-age', h.age || '');
    safeSetValue('heir-death-date', h.deathDate || '');
    document.getElementById('heir-wrap').checked = !!h.wrap;
    document.getElementById('heir-nirvansh').checked = !!h.nirvansh;
    safeSetText('add-btn', '✔ સુધારો સેવ કરો');
    document.getElementById('heir-name').focus();
}

function deleteHeir(id) {
    if (!confirm('આ વારસદાર (અને જો તેમની નીચે સંતાનો હોય તો તેમને પણ) રદ કરવા માંગો છો?')) return;

    let idsToRemove = new Set([id]);
    let added = true;
    while (added) {
        added = false;
        heirsArray.forEach(h => {
            if (idsToRemove.has(h.parentId) && !idsToRemove.has(h.id)) {
                idsToRemove.add(h.id);
                added = true;
            }
        });
    }

    heirsArray = heirsArray.filter(h => !idsToRemove.has(h.id));
    if (idsToRemove.has(editHeirId)) {
        editHeirId = null;
        safeSetText('add-btn', '+ વારસદાર ઉમેરો');
    }
    updateParentDropdown();
    updateHeirListDisplay();
    generatePDF();
}

function updateParentDropdown() {
    let s = document.getElementById('heir-parent');
    if (!s) return;

    let rootText = s.options.length > 0 ? s.options[0].text : "મુખ્ય ગુજરનાર";
    let currentSelection = s.value;

    s.innerHTML = `<option value="root">${rootText}</option>` + heirsArray.map(h => `<option value="${h.id}">${h.name} (${h.relation})</option>`).join('');

    if (currentSelection && Array.from(s.options).some(opt => opt.value === currentSelection)) {
        s.value = currentSelection;
    }
}

function updateHeirListDisplay() {
    let container = document.getElementById('heir-list-display');
    if (!container) return;
    container.innerHTML = heirsArray.length === 0
        ? "<span style='color:#777;'>ઉમેરાયેલા વારસદારો અહીં દેખાશે...</span>"
        : heirsArray.map(h => {
            let statText = h.status === 'હયાત'
                ? `ઉ.વ. ${toGujaratiDigits(h.age)}`
                : `મરણ (${formatDisplayDateGujarati(h.deathDate)}) ${h.nirvansh ? '[નિર્વંશ]' : ''}`;
            return `<div class="list-item" style="display:flex; justify-content:space-between; align-items:center;"><div><b>${h.name}</b> (${h.relation}) - <span style="font-size:12px; color:#475569;">${statText}</span></div><div style="display:flex; gap:6px;"><button class="btn btn-secondary" style="padding:4px 8px; font-size:11px;" onclick="editHeir('${h.id}')"><i class="bi bi-pencil"></i> સુધારો</button><button class="btn-delete" style="padding:4px 8px; font-size:11px;" onclick="deleteHeir('${h.id}')"><i class="bi bi-trash"></i> રદ</button></div></div>`;
        }).join('');
}

function addOrUpdatePanch() {
    let name = safeGetValue('panch-name');
    if (!name) return alert('પંચનું નામ લખો.');
    let aadharVal = safeGetValue('panch-aadhar').replace(/[^0-9]/g, '');
    if (aadharVal.length > 0 && aadharVal.length !== 12) {
        return alert('કૃપા કરી ૧૨ આંકડાનો સાચો આધાર નંબર દાખલ કરો અથવા ખાનું ખાલી રાખો.');
    }
    let pData = {
        name: name,
        age: safeGetValue('panch-age'),
        occ: safeGetValue('panch-occ') || 'ખેતી',
        vill: safeGetValue('panch-vill'),
        aadhar: safeGetValue('panch-aadhar')
    };

    if (editPanchId !== null) {
        let idx = panchArray.findIndex(p => p.id === editPanchId);
        if (idx !== -1) panchArray[idx] = { id: editPanchId, ...pData };
        editPanchId = null;
        safeSetText('add-panch-btn', '+ પંચ ઉમેરો');
    } else {
        pData.id = 'p_' + Date.now();
        panchArray.push(pData);
    }
    safeSetValue('panch-name', '');
    safeSetValue('panch-age', '');
    safeSetValue('panch-aadhar', '');
    updatePanchListDisplay();
    generatePDF();
}

function editPanch(id) {
    let p = panchArray.find(item => item.id === id);
    if (!p) return;
    editPanchId = p.id;
    safeSetValue('panch-name', p.name);
    safeSetValue('panch-age', p.age || '');
    safeSetValue('panch-occ', p.occ || 'ખેતી');
    safeSetValue('panch-vill', p.vill || '');
    safeSetValue('panch-aadhar', p.aadhar || '');
    safeSetText('add-panch-btn', '✔ સુધારો સેવ કરો');
    document.getElementById('panch-name').focus();
}

function deletePanch(id) {
    if (!confirm('આ પંચને રદ કરવા માંગો છો?')) return;
    panchArray = panchArray.filter(p => p.id !== id);
    if (editPanchId === id) {
        editPanchId = null;
        safeSetText('add-panch-btn', '+ પંચ ઉમેરો');
    }
    updatePanchListDisplay();
    generatePDF();
}

function updatePanchListDisplay() {
    let container = document.getElementById('panch-list-display');
    if (!container) return;
    container.innerHTML = panchArray.length === 0
        ? "<span style='color:#777;'>ઉમેરાયેલા પંચો અહીં દેખાશે...</span>"
        : panchArray.map(p => `<div class="list-item" style="display:flex; justify-content:space-between; align-items:center;"><div><b>${p.name}</b> (${p.vill})</div><div style="display:flex; gap:6px;"><button class="btn btn-secondary" style="padding:4px 8px; font-size:11px;" onclick="editPanch('${p.id}')"><i class="bi bi-pencil"></i></button><button class="btn-delete" style="padding:4px 8px; font-size:11px;" onclick="deletePanch('${p.id}')"><i class="bi bi-trash"></i></button></div></div>`).join('');
}

// =========================================================
// ૪. પેઢી આંબો અને A4 પ્રિન્ટ જનરેશન
// =========================================================
function buildTreeHTML(pId) {
    let ch = heirsArray.filter(h => h.parentId === pId);
    if (ch.length === 0 && pId !== 'root') return '';

    let html = `<ul>`;

    ch.forEach(c => {
        let boxClass = c.gender === 'સ્ત્રી' ? 'female-box' : 'male-box';
        if (c.status === 'મરણ') boxClass += ' deceased-box';
        let ageNum = parseInt(c.age, 10) || 0;
        if (c.status === 'હયાત' && ageNum < 18 && ageNum > 0) boxClass += ' minor-box';
        if (c.wrap) boxClass += ' wrapped-box';

        let isMinor = (c.status === 'હયાત' && ageNum > 0 && ageNum < 18);
        let stat = c.status === 'મરણ'
            ? `<br><span style="font-size:11.5px;">(મરણ તા. ${formatDisplayDateGujarati(c.deathDate)})</span>`
            : `<br><span>ઉ.વ. ${toGujaratiDigits(c.age)}${isMinor ? '<br><b>(સગીર)</b>' : ''}</span>`;

        html += `<li><div class="heir-box ${boxClass}"><span class="bold">${c.name}</span><br>(${c.relation})${stat}</div>`;

        let childHTML = buildTreeHTML(c.id);
        if (c.nirvansh && childHTML === '') {
            childHTML = `<ul><li>
                <div style="border:none; background:transparent; padding:6px 2px;">
                    <span class="bold" style="font-size:13px; color:#475569;">[નિર્વંશ]</span>
                </div>
            </li></ul>`;
        }

        html += childHTML + `</li>`;
    });

    if (pId === 'root' || ch.length > 0) {
        html += `<li>
            <div style="border:none; background:transparent; padding:6px 2px; width:110px; white-space:nowrap; display:inline-block; vertical-align:top;">
                <span class="bold underline" style="font-size:11.5px; line-height:1.4; color:#0f172a;">આ સિવાય અન્ય<br>કોઈ વારસ નથી.</span>
            </div>
        </li>`;
    }

    html += `</ul>`;
    return html;
}

function formatNameThreeRows(fullName) {
    if (!fullName) return '-';
    let parts = String(fullName).trim().split(/\s+/);
    if (parts.length >= 3) return `${parts[0]}<br>${parts[1]}<br>${parts.slice(2).join(' ')}`;
    if (parts.length === 2) return `${parts[0]}<br>${parts[1]}`;
    return fullName;
}

function generatePDF() {
    let mainStatus = safeGetValue('inp-main-status') || 'મરણ';
    let purpose = getVal('inp-purpose', 'inp-purpose-custom') || "જમીન વારસાઈ કરવા";
    let beneRel = getVal('inp-bene-rel', 'inp-bene-rel-custom') || "પોતાના માટે";
    let beneName = safeGetValue('inp-bene-name') || "";
    let appRel = getVal('inp-applicant-relation', 'inp-app-rel-custom') || "પિતા";

    let app = safeGetValue('inp-applicant') || "__________";
    let dec = appRel === 'પોતે' ? app : (safeGetValue('inp-deceased') || "__________");
    let age = toGujaratiDigits(safeGetValue('inp-age')) || "____";
    let mainAge = toGujaratiDigits(safeGetValue('inp-main-age')) || "____";
    let vill = safeGetValue('inp-village') || "__________";
    let formattedDate = formatDisplayDateGujarati(safeGetValue('inp-date'));
    let deathDate = formatDisplayDateGujarati(safeGetValue('inp-deathdate'));

    safeSetText('out-applicant', app);
    safeSetText('out-applicant2', app);
    safeSetText('out-age', age);
    safeSetText('out-village', vill);
    safeSetText('out-place', vill);
    safeSetText('out-place2', vill);
    safeSetText('out-date', formattedDate);
    safeSetText('out-date2', formattedDate);
    safeSetText('out-date4', formattedDate);
    safeSetText('tree-deceased-name', dec);

    if (currentActiveJavakNo) {
        safeSetText('out-javak-no', currentActiveJavakNo);
    } else {
        let curDate = new Date();
        safeSetText('out-javak-no', `જાવક નં. : ${toGujaratiDigits(curDate.getFullYear())}/${toGujaratiDigits(('0' + (curDate.getMonth() + 1)).slice(-2))}/${toGujaratiDigits(allPedhinamuList ? allPedhinamuList.length + 1 : 1)}`);
    }

    let beneString = "";
    if (beneRel === "પોતાના માટે") {
        beneString = "પોતાના માટે";
    } else {
        let salutation = "";
        if (beneName && !beneName.includes("શ્રી") && !beneName.includes("કુમારી")) {
            if (beneRel.includes("પત્ની") || beneRel.includes("પુત્રી") || beneRel.includes("માતા")) salutation = "શ્રીમતી/કુમારી ";
            else salutation = "શ્રી ";
        }
        beneString = `${beneRel} ${salutation}${beneName} ના`;
    }

    safeSetHTML('out-purpose-str', `<span class="bold underline">${beneString} ${purpose}</span>`);

    let dPara = document.getElementById('out-dynamic-para');
    let rBox = document.getElementById('root-box-display');
    let rStat = document.getElementById('tree-root-status');

    if (appRel === 'પોતે') {
        if (dPara) dPara.innerHTML = `તે સંદર્ભે આજરોજ લખાવું છું કે, હું પોતે હાલ હયાત છું અને મારા કાયદેસરના વારસદારોની વિગત નીચે મુજબ છે.`;
        if (rBox) rBox.className = "heir-box root-box male-box";
        if (rStat) rStat.innerHTML = `<span class='bold'>ઉ.વ. ${age}</span><br>(હયાત)`;
    } else {
        let title = dec.startsWith("શ્રી") ? "" : (appRel.includes("માતા") || appRel.includes("પત્ની") ? "શ્રીમતી " : "શ્રી ");

        if (mainStatus === 'હયાત') {
            if (dPara) dPara.innerHTML = `તે સંદર્ભે આજરોજ લખાવું છું કે, મારા <span class="bold">${appRel} ${title}${dec}</span> હાલ હયાત છે અને તેમના કાયદેસરના વારસદારોની વિગત નીચે મુજબ છે.`;
            if (rBox) rBox.className = "heir-box root-box male-box";
            if (rStat) rStat.innerHTML = `<span class='bold'>ઉ.વ. ${mainAge}</span><br>(હયાત)`;
        } else {
            if (dPara) dPara.innerHTML = `તે સંદર્ભે આજરોજ લખાવું છું કે, મારા <span class="bold">${appRel} ${title}${dec}</span> નું તા. <span class="bold">${deathDate}</span> ના રોજ અવસાન થયેલ છે અને તેમના વારસદારોની વિગત નીચે મુજબ છે.`;
            if (rBox) rBox.className = "heir-box root-box male-box deceased-box";
            if (rStat) rStat.innerHTML = `<span class="bold" style="font-size:12.5px;">(મરણ તા. ${deathDate})</span>`;
        }
    }

    safeSetHTML('dynamic-tree-children', buildTreeHTML('root'));
    let treeEl = document.getElementById('main-tree');
    if (treeEl) {
        treeEl.style.setProperty('--tree-space', `${treeSpacing}px`);
        treeEl.style.transform = `scale(${treeScale})`;
        treeEl.style.transformOrigin = 'top center';
    }

    let showAadhar = document.getElementById('chk-show-aadhar') ? document.getElementById('chk-show-aadhar').checked : true;
    let showPhoto = document.getElementById('chk-show-photo') ? document.getElementById('chk-show-photo').checked : true;
    let tHead = document.getElementById('pdf-panch-head');
    let tBody = document.getElementById('pdf-panch-body') || document.getElementById('pdf-panch-table');

    if (tHead && tBody) {
        tHead.innerHTML = `<tr style="background: #f8fafc;">
            <th style="width: 5%;">અ.નં</th>
            <th style="width: ${showAadhar ? '17%' : '20%'};">પંચનું નામ</th>
            <th style="width: 6%;">ઉ.વ.</th>
            <th style="width: ${showAadhar ? '8%' : '12%'};">ધંધો</th>
            <th style="width: ${showAadhar ? '17%' : '25%'};">રહેવાસી</th>
            ${showAadhar ? `<th style="width: 15%;">આધાર કાર્ડ નંબર</th>` : ''}
            <th style="width: ${showPhoto ? '18%' : '22%'};">રૂબરૂ સહી</th>
            ${showPhoto ? `<th style="width: 14%;">ફોટો</th>` : ''}
        </tr>`;

        tBody.innerHTML = panchArray.map((p, i) => {
            let aadharTd = showAadhar ? `<td style="line-height: 1.25; font-weight: 600; letter-spacing: 0.5px;">${formatAadharThreeRows(p.aadhar)}</td>` : '';
            let photoTd = showPhoto ? `<td style="height: 34mm; vertical-align: middle;"><div class="photo-box panch-photo">ફોટો</div></td>` : '';
            return `<tr style="height: 34mm;">
                <td class="bold">${toGujaratiDigits(i + 1)}.</td>
                <td class="bold" style="line-height: 1.35; padding: 4px 2px;">${formatNameThreeRows(p.name)}</td>
                <td>${toGujaratiDigits(p.age) || '-'}</td>
                <td>${p.occ || 'ખેતી'}</td>
                <td style="line-height: 1.3; font-size: 11.5px;">${p.vill || vill}</td>
                ${aadharTd}
                <td style="height: 34mm;"></td>
                ${photoTd}
            </tr>`;
        }).join('');
    }

    let rawAdv = safeGetValue('inp-advocate-name');
    let advName = rawAdv ? (rawAdv.startsWith('શ્રી') ? rawAdv : 'શ્રી ' + rawAdv) : 'શ્રી <span style="display:inline-block; min-width:180px; border-bottom:1px solid #000; margin:0 5px;"></span>';
    let affNo = safeGetValue('inp-affidavit-no');
    let affNoStr = affNo ? toGujaratiDigits(affNo) : '<span style="display:inline-block; min-width:100px; border-bottom:1px solid #000; margin:0 5px;"></span>';
    let affDateInput = safeGetValue('inp-affidavit-date');
    let affDate = affDateInput ? formatDisplayDateGujarati(affDateInput) : '<span style="display:inline-block; min-width:90px; border-bottom:1px solid #000; margin:0 5px;"></span>';

    safeSetHTML('out-talati-shero-para', `ઉપર પ્રમાણેનું પેઢીનામું આ કામના અરજદારના રૂબરૂ જવાબ તા. <span class="bold">${formattedDate}</span> ના રોજ ${advName} ની રૂબરૂ કરેલા સોગંદનામા ક્રમાંક: <span class="bold">${affNoStr}</span>, તારીખ: <span class="bold">${affDate}</span> માં રજૂ કરેલ સાધનિક કાગળો તથા પંચોના લખાવ્યા મુજબનું તૈયાર કરી આપેલ છે. જેમાં તલાટીશ્રી જવાબદાર નથી. સદર પેઢીનામું વારસાઈ પ્રમાણપત્ર કે પ્રોબેટ નથી અને કોઈપણ કોર્ટના કામમાં ઉપયોગ કરી શકાશે નહીં.`);
}

// =========================================================
// ૫. રેકોર્ડ સેવિંગ, એડિટ, ડિલીટ અને પ્રિન્ટિંગ
// =========================================================
function populatePedhinamuFormFromRecord(rec) {
    let loadedFromJson = false;
    currentActiveJavakNo = rec.Javak_No || "";

    if (rec.Full_JSON_Data && rec.Full_JSON_Data.trim() !== "") {
        try {
            let full = JSON.parse(rec.Full_JSON_Data);
            if (full && full.form) {
                if (full.form.javakNo) currentActiveJavakNo = full.form.javakNo;

                let mStatus = full.form.mainStatus || (full.form.type === 'હયાત' ? 'હયાત' : (full.form.type === 'અન્ય' ? full.form.otherStatus || 'હયાત' : 'મરણ'));
                safeSetValue('inp-main-status', mStatus);

                let purp = full.form.purpose || "જમીન વારસાઈ કરવા";
                let pSel = document.getElementById('inp-purpose');
                if (pSel && [...pSel.options].some(o => o.value === purp)) {
                    safeSetValue('inp-purpose', purp); safeSetValue('inp-purpose-custom', '');
                } else {
                    safeSetValue('inp-purpose', 'custom'); safeSetValue('inp-purpose-custom', purp);
                }
                checkCustom(pSel, 'inp-purpose-custom');

                let bRel = full.form.beneRel || "પોતાના માટે";
                let bSel = document.getElementById('inp-bene-rel');
                if (bSel && [...bSel.options].some(o => o.value === bRel)) {
                    safeSetValue('inp-bene-rel', bRel); safeSetValue('inp-bene-rel-custom', '');
                } else {
                    safeSetValue('inp-bene-rel', 'custom'); safeSetValue('inp-bene-rel-custom', bRel);
                }
                toggleBeneNameInput();
                safeSetValue('inp-bene-name', full.form.beneName || "");

                safeSetValue('inp-date', formatForDateInput(full.form.date || rec.Issued_Date));
                safeSetValue('inp-advocate-name', full.form.advocateName || "");
                safeSetValue('inp-affidavit-no', full.form.affidavitNo || "");
                safeSetValue('inp-affidavit-date', formatForDateInput(full.form.affidavitDate || rec.Issued_Date));
                safeSetValue('inp-applicant', full.form.applicant || rec.Applicant_Name || "");
                safeSetValue('inp-age', full.form.age || "");

                let vSel = document.getElementById('inp-village');
                let targetVill = full.form.village || rec.Village_Name || "-";
                if (vSel && ![...vSel.options].some(o => o.value === targetVill)) {
                    vSel.innerHTML += `<option value="${targetVill}">${targetVill}</option>`;
                }
                safeSetValue('inp-village', targetVill);
                safeSetValue('inp-deceased', full.form.deceased || rec.Deceased_Name || "");

                let rel = full.form.applicantRelation || rec.Applicant_Relation || "પિતા";
                let rSel = document.getElementById('inp-applicant-relation');
                if (rSel && [...rSel.options].some(o => o.value === rel)) {
                    safeSetValue('inp-applicant-relation', rel); safeSetValue('inp-app-rel-custom', '');
                } else {
                    safeSetValue('inp-applicant-relation', 'custom'); safeSetValue('inp-app-rel-custom', rel);
                }
                checkCustom(rSel, 'inp-app-rel-custom');

                safeSetValue('inp-deathdate', formatForDateInput(full.form.deathdate || rec.Death_Date));
                safeSetValue('inp-main-age', full.form.mainAge || "");

                heirsArray = Array.isArray(full.heirs) ? full.heirs : [];
                panchArray = Array.isArray(full.panch) ? full.panch : [];
                loadedFromJson = true;
            }
        } catch (err) { console.warn("JSON Parse Error:", err); }
    }

    if (!loadedFromJson) {
        safeSetValue('inp-main-status', "મરણ");
        safeSetValue('inp-purpose', "જમીન વારસાઈ કરવા");
        safeSetValue('inp-bene-rel', "પોતાના માટે");
        toggleBeneNameInput();
        safeSetValue('inp-date', formatForDateInput(rec.Issued_Date));
        safeSetValue('inp-applicant', rec.Applicant_Name || "");
        safeSetValue('inp-village', rec.Village_Name || "");
        safeSetValue('inp-deceased', rec.Deceased_Name || "");
        safeSetValue('inp-applicant-relation', rec.Applicant_Relation || "પિતા");
        safeSetValue('inp-deathdate', formatForDateInput(rec.Death_Date));
    }
}

function viewAndPrintExisting(pid) {
    let rec = allPedhinamuList.find(i => String(i.Pedhinamu_ID).trim() === String(pid).trim());
    if (!rec) return alert('પેઢીનામું રેકોર્ડ મળ્યો નથી.');

    populatePedhinamuFormFromRecord(rec);
    updateRootName();
    generatePDF();

    let page = document.getElementById('pedhinamu-page');
    if (page) page.style.display = 'block';

    setTimeout(() => {
        window.print();
        setTimeout(() => {
            if (page) page.style.display = 'none';
        }, 500);
    }, 300);
}

function saveAndPrint() {
    let btn = document.getElementById('print-btn');
    if (btn) { btn.innerHTML = "⏳ સેવ થાય છે..."; btn.disabled = true; }

    let mainStatus = safeGetValue('inp-main-status') || 'મરણ';
    let appRel = getVal('inp-applicant-relation', 'inp-app-rel-custom') || "પિતા";
    let app = safeGetValue('inp-applicant') || "-";
    let dec = appRel === 'પોતે' ? app : (safeGetValue('inp-deceased') || "-");

    let p1 = panchArray.length > 0 ? panchArray[0].name : "-";
    let p2 = panchArray.length > 1 ? panchArray[1].name : "-";
    let isEditing = currentEditingPedhinamuId !== null;

    updateRootName();
    generatePDF();
    let javakText = document.getElementById('out-javak-no') ? document.getElementById('out-javak-no').innerText : "";

    let fullSnapshot = {
        form: {
            javakNo: javakText,
            mainStatus: mainStatus,
            purpose: getVal('inp-purpose', 'inp-purpose-custom') || "જમીન વારસાઈ કરવા",
            beneRel: getVal('inp-bene-rel', 'inp-bene-rel-custom') || "પોતાના માટે",
            beneName: safeGetValue('inp-bene-name'),
            date: safeGetValue('inp-date'),
            advocateName: safeGetValue('inp-advocate-name'),
            affidavitNo: safeGetValue('inp-affidavit-no'),
            affidavitDate: safeGetValue('inp-affidavit-date'),
            applicant: app,
            age: safeGetValue('inp-age'),
            village: safeGetValue('inp-village') || "-",
            deceased: safeGetValue('inp-deceased'),
            applicantRelation: appRel,
            deathdate: safeGetValue('inp-deathdate'),
            mainAge: safeGetValue('inp-main-age')
        },
        heirs: heirsArray,
        panch: panchArray
    };

    let payload = {
        Javak_No: javakText,
        Village_Name: safeGetValue('inp-village') || "-",
        Deceased_Name: dec + (mainStatus === 'હયાત' ? " (હયાતીમાં)" : ""),
        Death_Date: safeGetValue('inp-deathdate') || "-",
        Applicant_Name: app,
        Applicant_Relation: appRel,
        Applicant_Mobile: "-",
        Issued_Date: safeGetValue('inp-date') ? formatDisplayDateGujarati(safeGetValue('inp-date')) : new Date().toLocaleDateString('en-GB'),
        Panch_1_Name: p1,
        Panch_2_Name: p2,
        Remarks: getVal('inp-purpose', 'inp-purpose-custom') || "જમીન વારસાઈ",
        Full_JSON_Data: JSON.stringify(fullSnapshot)
    };

    let afterSuccess = function() {
        if (btn) { btn.innerHTML = "<i class='bi bi-printer-fill'></i> પ્રિન્ટ અને સેવ કરો"; btn.disabled = false; }
        let page = document.getElementById('pedhinamu-page');
        if (page) page.style.display = 'block';
        setTimeout(() => {
            window.print();
            setTimeout(() => {
                if (page) page.style.display = 'none';
                currentEditingPedhinamuId = null;
                closePedhinamuModal();
                showToast(isEditing ? "✅ પેઢીનામું સુધારી લેવાયું છે!" : "✅ નવું પેઢીનામું સેવ થઈ ગયું!");
            }, 500);
        }, 300);
    };

    let afterFailure = function(error) {
        if (btn) { btn.innerHTML = "<i class='bi bi-printer-fill'></i> પ્રિન્ટ અને સેવ કરો"; btn.disabled = false; }
        alert("ફાયરબેઝ એરર: " + error.message);
    };

    if (isEditing) {
        db.collection("Pedhinamu_Register").doc(currentEditingPedhinamuId).update(payload).then(afterSuccess).catch(afterFailure);
    } else {
        payload.timestamp = firebase.firestore.FieldValue.serverTimestamp();
        db.collection("Pedhinamu_Register").add(payload).then(afterSuccess).catch(afterFailure);
    }
}

function loadPedhinamuForEditing(pid) {
    let rec = allPedhinamuList.find(i => String(i.Pedhinamu_ID).trim() === String(pid).trim());
    if (!rec) return alert('પેઢીનામું રેકોર્ડ મળ્યો નથી.');

    currentEditingPedhinamuId = pid;
    openPedhinamuModal(true);
    populatePedhinamuFormFromRecord(rec);

    updateParentDropdown();
    updateHeirListDisplay();
    updatePanchListDisplay();
    toggleTypeSpecificInputs();
    updateRootName();
    changeStep(1);
    showToast("✏️ વિગતો ફોર્મમાં લોડ થઈ ગઈ છે.");
}

function deletePedhinamuAction(pid, decName) {
    let proceed = () => {
        showToast("રદ થાય છે...", "info");
        db.collection("Pedhinamu_Register").doc(pid).delete().then(() => {
            showToast("🗑️ પેઢીનામું રજીસ્ટરમાંથી રદ થયું!");
        }).catch((error) => alert("ફાયરબેઝ એરર: " + error.message));
    };

    if (typeof Swal !== 'undefined') {
        Swal.fire({
            title: 'પેઢીનામું રદ કરવું છે?',
            text: `${decName ? decName + ' નું ' : ''}પેઢીનામું રજીસ્ટરમાંથી નીકળી જશે.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'હા, રદ કરો',
            cancelButtonText: 'ના'
        }).then((result) => { if (result.isConfirmed) proceed(); });
    } else {
        if (confirm(`શું તમે આ પેઢીનામું રજીસ્ટરમાંથી રદ કરવા માંગો છો?`)) proceed();
    }
}

// =========================================================
// ૬. UI ઈવેન્ટ હેન્ડલર્સ, લાઈવ પ્રિવ્યૂ & વેલિડેશન
// =========================================================
function checkCustom(sel, cid) {
    if (!sel) return;
    let el = document.getElementById(cid);
    if (el) el.style.display = (sel.value === 'custom') ? 'block' : 'none';
    generatePDF();
}

function setupLivePreview() {
    document.querySelectorAll('#modal-pedhinamu-form input, #modal-pedhinamu-form select').forEach(el => {
        if (!['heir-name', 'heir-age', 'panch-name', 'panch-age', 'panch-aadhar', 'heir-death-date'].includes(el.id)) {
            el.addEventListener('input', function() {
                updateRootName();
                generatePDF();
                if (isStep3Active()) renderLivePreview();
            });
            el.addEventListener('change', function() {
                updateRootName();
                generatePDF();
                if (isStep3Active()) renderLivePreview();
            });
        }
    });
}

function isStep3Active() {
    let s3 = document.getElementById('step-content-3');
    return !!(s3 && s3.classList.contains('active'));
}

function changeStep(step) {
    document.querySelectorAll('.step-indicator, .step-content').forEach(el => el.classList.remove('active'));
    let ind = document.getElementById('step-ind-' + step);
    let cnt = document.getElementById('step-content-' + step);
    if (ind) ind.classList.add('active');
    if (cnt) cnt.classList.add('active');
    if (step === 2) updateRootName();
    if (step === 3) applyAutoFitScale();
    generatePDF();
}

function toggleBeneNameInput() {
    let rel = getVal('inp-bene-rel', 'inp-bene-rel-custom');
    let grpName = document.getElementById('grp-bene-name');
    if (grpName) grpName.style.display = (rel === 'પોતાના માટે') ? 'none' : 'flex';
    checkCustom(document.getElementById('inp-bene-rel'), 'inp-bene-rel-custom');
    generatePDF();
}

function toggleTypeSpecificInputs() {
    let mainStatus = safeGetValue('inp-main-status') || 'મરણ';
    let appRel = getVal('inp-applicant-relation', 'inp-app-rel-custom');

    let titleMain = document.getElementById('title-main-person');
    let labelDec = document.getElementById('label-deceased');
    let grpDec = document.getElementById('grp-deceased');
    let grpDeath = document.getElementById('grp-deathdate');
    let grpMainAge = document.getElementById('grp-main-age');

    if (appRel === 'પોતે') {
        if (titleMain) titleMain.innerText = '૪. મુખ્ય વ્યક્તિની વિગત (અરજદાર પોતે)';
        if (grpDec) grpDec.style.display = 'none';
        if (grpDeath) grpDeath.style.display = 'none';
        if (grpMainAge) grpMainAge.style.display = 'none';
    } else {
        if (titleMain) titleMain.innerText = mainStatus === 'હયાત' ? '૪. મુખ્ય વ્યક્તિની વિગત' : '૪. મુખ્ય ગુજરનારની વિગત';
        if (labelDec) labelDec.innerText = mainStatus === 'હયાત' ? 'મુખ્ય વ્યક્તિનું નામ:' : 'ગુજરનારનું નામ:';
        if (grpDec) grpDec.style.display = 'flex';

        if (mainStatus === 'હયાત') {
            if (grpDeath) grpDeath.style.display = 'none';
            if (grpMainAge) grpMainAge.style.display = 'flex';
        } else {
            if (grpDeath) grpDeath.style.display = 'flex';
            if (grpMainAge) grpMainAge.style.display = 'none';
        }
    }

    updateRootName();
    generatePDF();
}

function updateRootName() {
    let mainStatus = safeGetValue('inp-main-status') || 'મરણ';
    let appRel = getVal('inp-applicant-relation', 'inp-app-rel-custom');
    let rName = appRel === 'પોતે' ? (safeGetValue('inp-applicant') || "____") : (safeGetValue('inp-deceased') || "____");
    let pSelect = document.getElementById('heir-parent');

    if (pSelect && pSelect.options.length > 0) {
        let prefix = mainStatus === 'હયાત' ? "મુખ્ય વ્યક્તિ (" : "ગુજરનાર (";
        pSelect.options[0].text = prefix + rName + ")";
    }
}

function updateRelationDropdown() {
    let gender = safeGetValue('heir-gender');
    let relSelect = document.getElementById('heir-relation');
    if (!relSelect) return;

    if (gender === 'પુરુષ') {
        relSelect.innerHTML = '<option value="પુત્ર">પુત્ર</option><option value="પતિ">પતિ</option>';
    } else {
        relSelect.innerHTML = '<option value="પત્ની">પત્ની</option><option value="પુત્રી">પુત્રી</option>';
    }
}

function toggleStatusInputs() {
    let s = safeGetValue('heir-status');
    document.getElementById('age-group').style.display = (s === 'હયાત') ? 'flex' : 'none';
    document.getElementById('deathdate-group').style.display = (s === 'મરણ') ? 'flex' : 'none';
}

function changeTreeScale(diff) {
    treeScale += diff;
    if (treeScale < 0.3) treeScale = 0.3;
    if (treeScale > 2.0) treeScale = 2.0;
    safeSetText('val-scale', Math.round(treeScale * 100) + '%');
    renderLivePreview();
    generatePDF();
}

function changeTreeSpacing(diff) {
    treeSpacing += diff;
    if (treeSpacing < 6) treeSpacing = 6;
    if (treeSpacing > 40) treeSpacing = 40;
    safeSetText('val-spacing', treeSpacing + 'px');
    renderLivePreview();
    generatePDF();
}

function renderLivePreview() {
    let previewContainer = document.getElementById('live-tree-preview');
    if (!previewContainer) return;

    let html = buildTreeHTML('root');
    let mainStatus = safeGetValue('inp-main-status') || 'મરણ';
    let appRel = getVal('inp-applicant-relation', 'inp-app-rel-custom') || 'પિતા';
    let app = safeGetValue('inp-applicant') || "__________";
    let dec = appRel === 'પોતે' ? app : (safeGetValue('inp-deceased') || "__________");
    let age = toGujaratiDigits(safeGetValue('inp-age')) || "____";
    let mainAge = toGujaratiDigits(safeGetValue('inp-main-age')) || "____";
    let formattedDDate = formatDisplayDateGujarati(safeGetValue('inp-deathdate'));

    let rootClass = "heir-box root-box male-box";
    let rootStat = "";

    if (appRel === 'પોતે') {
        rootStat = `<span class='bold'>ઉ.વ. ${age}</span><br>(હયાત)`;
    } else if (mainStatus === 'હયાત') {
        rootStat = `<span class='bold'>ઉ.વ. ${mainAge}</span><br>(હયાત)`;
    } else {
        rootClass += " deceased-box";
        rootStat = `<span class="bold" style="font-size:12.5px;">(મરણ તા. ${formattedDDate})</span>`;
    }

    previewContainer.innerHTML = `
    <div class="tree-wrapper" style="margin:0; padding:0; overflow:visible;">
        <div class="tree" id="preview-tree-element" style="--tree-space: ${treeSpacing}px; transform: scale(${treeScale}); transform-origin: top center; transition: all 0.2s ease;">
            <ul style="padding-top:0 !important;">
                <li>
                    <div class="${rootClass}">
                        <span class="bold">${dec}</span><br>${rootStat}
                    </div>
                    ${html}
                </li>
            </ul>
        </div>
    </div>`;
}

function applyAutoFitScale() {
    treeScale = 1.0;
    treeSpacing = 18;
    safeSetText('val-scale', '100%');
    safeSetText('val-spacing', '18px');
    renderLivePreview();

    setTimeout(() => {
        let treeEl = document.getElementById('preview-tree-element');
        if (treeEl) {
            let actualWidth = treeEl.scrollWidth;
            let maxA4Width = 660;
            if (actualWidth > maxA4Width) {
                treeScale = (maxA4Width / actualWidth) - 0.02;
                treeSpacing = 10;
                safeSetText('val-scale', Math.round(treeScale * 100) + '%');
                safeSetText('val-spacing', treeSpacing + 'px');
                renderLivePreview();
                generatePDF();
            }
        }
    }, 50);
}

function autoFillAffidavitDate(selectedDate) {
    let affDateInput = document.getElementById('inp-affidavit-date');
    if (affDateInput && (!affDateInput.value || affDateInput.value === '')) {
        affDateInput.value = selectedDate;
        generatePDF();
    }
}

function validateAadharInput(inputEl) {
    let val = inputEl.value.replace(/[^0-9]/g, '');
    inputEl.value = val;
    if (val.length > 0 && val.length < 12) {
        inputEl.style.borderColor = 'red';
        inputEl.style.boxShadow = '0 0 0 3px rgba(239, 68, 68, 0.15)';
    } else {
        inputEl.style.borderColor = '#cbd5e1';
        inputEl.style.boxShadow = 'none';
    }
}

// =========================================================
// ૭. પેઢીનામું ટેબલ વ્યૂ, મહિના/તારીખ રેન્જ & EXCEL / PDF / A4 PRINT
// =========================================================
function togglePedhinamuViewMode() {
    isPedhinamuTableMode = !isPedhinamuTableMode;
    var cardCont = document.getElementById('pedhinamu-history-container');
    var tableCont = document.getElementById('pedhinamu-table-view-container');
    var btn = document.getElementById('btn-toggle-pedhinamu-view');

    if (isPedhinamuTableMode) {
        if (cardCont) cardCont.style.display = 'none';
        if (tableCont) tableCont.style.display = 'block';
        if (btn) btn.innerHTML = '<i class="bi bi-card-list"></i> કાર્ડ વ્યૂ';
        populatePedhinamuMonthDropdown();
        renderPedhinamuTableView();
    } else {
        if (cardCont) cardCont.style.display = 'block';
        if (tableCont) tableCont.style.display = 'none';
        if (btn) btn.innerHTML = '<i class="bi bi-table"></i> ટેબલ વ્યૂ';
    }
}

function getPedhinamuEffectiveDateObj(rec) {
    if (!rec) return null;
    var d = rec.Issued_Date ? parseUniversalDate(rec.Issued_Date) : null;
    if (!d && rec.Full_JSON_Data) {
        try {
            var parsed = JSON.parse(rec.Full_JSON_Data);
            if (parsed && parsed.form && parsed.form.date) {
                d = parseUniversalDate(parsed.form.date);
            }
        } catch (e) {}
    }
    if (!d && rec.timestamp && typeof rec.timestamp.toDate === 'function') {
        d = rec.timestamp.toDate();
    }
    return (d && !isNaN(d.getTime())) ? d : null;
}

function getPedhinamuCountsMeta(rec) {
    var heirsCount = 0;
    var panchCount = 0;
    if (rec && rec.Full_JSON_Data) {
        try {
            var parsed = JSON.parse(rec.Full_JSON_Data);
            if (Array.isArray(parsed.heirs)) heirsCount = parsed.heirs.length;
            if (Array.isArray(parsed.panch)) panchCount = parsed.panch.length;
        } catch (e) {}
    }
    if (!panchCount && rec) {
        if (rec.Panch_1_Name && rec.Panch_1_Name !== '-') panchCount++;
        if (rec.Panch_2_Name && rec.Panch_2_Name !== '-') panchCount++;
    }
    return { heirsCount: heirsCount, panchCount: panchCount };
}

function populatePedhinamuMonthDropdown() {
    var sel = document.getElementById('table-pedhinamu-month');
    if (!sel) return;

    var prevVal = sel.value || 'all';
    var monthMap = {};
    var gujMonths = ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'];

    allPedhinamuList.forEach(function(rec) {
        var d = getPedhinamuEffectiveDateObj(rec);
        if (d) {
            var y = d.getFullYear();
            var m = d.getMonth();
            var key = y + '-' + ('0' + (m + 1)).slice(-2);
            if (!monthMap[key]) {
                monthMap[key] = gujMonths[m] + ' ' + toGujaratiDigits(y);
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

function onTablePedhinamuMonthChange(monthKey) {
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
            safeSetValue('table-pedhinamu-from', fmt(firstDay));
            safeSetValue('table-pedhinamu-to', fmt(lastDay));
        }
    }
    renderPedhinamuTableView();
}

function resetPedhinamuTableDateFilters() {
    safeSetValue('table-pedhinamu-month', 'all');
    safeSetValue('table-pedhinamu-from', '');
    safeSetValue('table-pedhinamu-to', '');
    renderPedhinamuTableView();
}

function getFilteredPedhinamuTableRows() {
    var q = pedhinamuSearchQuery;
    var monthVal = safeGetValue('table-pedhinamu-month') || 'all';
    var fromVal = safeGetValue('table-pedhinamu-from');
    var toVal = safeGetValue('table-pedhinamu-to');

    var fromDate = fromVal ? parseUniversalDate(fromVal) : null;
    var toDate = toVal ? parseUniversalDate(toVal) : null;
    if (fromDate) fromDate.setHours(0, 0, 0, 0);
    if (toDate) toDate.setHours(23, 59, 59, 999);

    return allPedhinamuList.filter(function(r) {
        if (q) {
            var matchQ = String(r.Pedhinamu_ID || '').toLowerCase().includes(q) ||
                         String(r.Javak_No || '').toLowerCase().includes(q) ||
                         matchesSmartSearch(r.Deceased_Name, q) ||
                         matchesSmartSearch(r.Applicant_Name, q) ||
                         matchesSmartSearch(r.Village_Name, q) ||
                         matchesSmartSearch(r.Remarks, q);
            if (!matchQ) return false;
        }

        var effDate = getPedhinamuEffectiveDateObj(r);
        if (monthVal !== 'all') {
            if (!effDate) return false;
            var key = effDate.getFullYear() + '-' + ('0' + (effDate.getMonth() + 1)).slice(-2);
            if (key !== monthVal) return false;
        }
        if (fromDate || toDate) {
            if (!effDate) return false;
            if (fromDate && effDate < fromDate) return false;
            if (toDate && effDate > toDate) return false;
        }
        return true;
    });
}

function renderPedhinamuTableView() {
    var tbody = document.getElementById('table-pedhinamu-tbody');
    if (!tbody) return;

    var sel = document.getElementById('table-pedhinamu-month');
    if (sel && sel.options.length <= 1 && allPedhinamuList.length > 0) {
        populatePedhinamuMonthDropdown();
    }

    var rows = getFilteredPedhinamuTableRows();
    safeSetText('table-pedhinamu-count-badge', 'કુલ પેઢીનામા: ' + toGujaratiDigits(rows.length));

    if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:24px; color:#64748b;">પસંદ કરેલા મહિના / તારીખ રેન્જ મુજબ કોઈ પેઢીનામું મળ્યું નથી.</td></tr>';
        return;
    }

    tbody.innerHTML = rows.map(function(r, idx) {
        var effDate = getPedhinamuEffectiveDateObj(r);
        var dateDisp = effDate ? formatDisplayDateGujarati(effDate) : (r.Issued_Date ? formatDisplayDateGujarati(r.Issued_Date) : '-');
        var meta = getPedhinamuCountsMeta(r);
        var countsDisp = 'વા.: ' + toGujaratiDigits(meta.heirsCount) + ' | પંચ: ' + toGujaratiDigits(meta.panchCount);

        return `
            <tr onclick="viewAndPrintExisting('${r.Pedhinamu_ID}')" style="cursor:pointer;">
                <td style="text-align:center; font-weight:700;">${toGujaratiDigits(idx + 1)}</td>
                <td style="text-align:center;">${dateDisp}</td>
                <td>${r.Village_Name || '-'}</td>
                <td style="font-weight:700; color:#0d47a1;">${r.Deceased_Name || '-'}</td>
                <td>${r.Applicant_Name || '-'} <span style="font-size:11px; color:#64748b;">(${r.Applicant_Relation || '-'})</span></td>
                <td>${r.Remarks || 'વારસાઈ'}</td>
                <td style="text-align:center;">${countsDisp}</td>
                <td style="text-align:center;">${toGujaratiDigits(r.Javak_No || '-')}</td>
            </tr>
        `;
    }).join('');
}

function getPedhinamuAppliedFiltersSummary() {
    var mVal = safeGetValue('table-pedhinamu-month');
    var fVal = safeGetValue('table-pedhinamu-from');
    var tVal = safeGetValue('table-pedhinamu-to');
    var searchVal = safeGetValue('pedhinamu-search-input');

    var sejaName = (typeof activeSeja !== 'undefined' && activeSeja && activeSeja.sejaName)
        ? activeSeja.sejaName + ' સેજો'
        : 'લુણાવાડા';

    var periodText = 'બધા સમયગાળાની';
    if (mVal && mVal !== 'all') {
        var gujMonths = ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'];
        var pts = mVal.split('-');
        periodText = (pts.length === 2 && gujMonths[parseInt(pts[1], 10) - 1])
            ? gujMonths[parseInt(pts[1], 10) - 1] + ' ' + toGujaratiDigits(pts[0])
            : toGujaratiDigits(mVal);
        if (fVal || tVal) {
            periodText += ' (' + (fVal ? formatDisplayDateGujarati(fVal) : '-') + ' થી ' + (tVal ? formatDisplayDateGujarati(tVal) : '-') + ')';
        }
    } else if (fVal || tVal) {
        periodText = 'તા. ' + (fVal ? formatDisplayDateGujarati(fVal) : '-') + ' થી ' + (tVal ? formatDisplayDateGujarati(tVal) : '-');
    }

    return {
        mainTitle: 'Pedhinamu Register',
        sejaLine: 'સેજો: ' + sejaName,
        periodLine: 'સમયગાળો: ' + periodText,
        filterLine: searchVal ? ('શોધ: ' + searchVal) : 'બધા ગામો / બધી નોંધ'
    };
}

function exportPedhinamuTableToExcel() {
    var rows = getFilteredPedhinamuTableRows();
    if (rows.length === 0) {
        alert("એક્સપોર્ટ કરવા માટે કોઈ પેઢીનામું ઉપલબ્ધ નથી.");
        return;
    }

    var info = getPedhinamuAppliedFiltersSummary();
    var escapeHtml = function(str) {
        return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };

    var bodyHtml = rows.map(function(r, idx) {
        var effDate = getPedhinamuEffectiveDateObj(r);
        var dateDisp = effDate ? formatDisplayDateGujarati(effDate) : (r.Issued_Date || '-');
        var meta = getPedhinamuCountsMeta(r);
        return `
            <tr>
                <td>${idx + 1}</td>
                <td>${escapeHtml(dateDisp)}</td>
                <td>${escapeHtml(r.Village_Name || '-')}</td>
                <td>${escapeHtml(r.Deceased_Name || '-')}</td>
                <td>${escapeHtml(r.Applicant_Name || '-')}</td>
                <td>${escapeHtml(r.Applicant_Relation || '-')}</td>
                <td>${escapeHtml(r.Remarks || 'વારસાઈ')}</td>
                <td>${meta.heirsCount}</td>
                <td>${meta.panchCount}</td>
                <td>${escapeHtml(r.Javak_No || '-')}</td>
            </tr>
        `;
    }).join('');

    var excelHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="UTF-8"></head>
        <body>
            <table border="1">
                <thead>
                    <tr><th colspan="10" style="font-size:15px; font-weight:bold; text-align:center;">${escapeHtml(info.mainTitle)} - ${escapeHtml(info.sejaLine)}</th></tr>
                    <tr><th colspan="10" style="font-size:12px; font-weight:bold; text-align:center;">${escapeHtml(info.periodLine)} | ${escapeHtml(info.filterLine)} | કુલ: ${rows.length}</th></tr>
                    <tr>
                        <th>Sr. No.</th>
                        <th>Issued Date</th>
                        <th>Village</th>
                        <th>Main Person / Deceased</th>
                        <th>Applicant Name</th>
                        <th>Relation</th>
                        <th>Purpose</th>
                        <th>Heirs Count</th>
                        <th>Panch Count</th>
                        <th>Javak No</th>
                    </tr>
                </thead>
                <tbody>${bodyHtml}</tbody>
            </table>
        </body>
        </html>
    `;

    var blob = new Blob(['\ufeff', excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'Pedhinamu_Register_' + new Date().toISOString().slice(0, 10) + '.xls';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("પેઢીનામું Excel ફાઈલ ડાઉનલોડ થઈ ગઈ!");
}

function cleanupPedhinamuTablePrintMode() {
    document.body.classList.remove('printing-pedhinamu-table');
    var sheet = document.getElementById('print-pedhinamu-dedicated-sheet');
    if (sheet) sheet.remove();
    window.removeEventListener('afterprint', cleanupPedhinamuTablePrintMode);
}

function printPedhinamuTableA4() {
    var rows = getFilteredPedhinamuTableRows();
    if (rows.length === 0) {
        alert("પ્રિન્ટ કરવા માટે કોઈ પેઢીનામું ઉપલબ્ધ નથી.");
        return;
    }

    cleanupPedhinamuTablePrintMode();
    var info = getPedhinamuAppliedFiltersSummary();
    var tableEl = document.getElementById('table-pedhinamu-register');
    if (!tableEl) return;

    var sheet = document.createElement('div');
    sheet.id = 'print-pedhinamu-dedicated-sheet';
    sheet.innerHTML = `
        <div class="p135-header">
            <div style="text-align:center; font-weight:800; font-size:16px; color:#000;">
                ${info.mainTitle} - ${info.sejaLine}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:11.5px; font-weight:600; margin-top:4px; color:#000;">
                <span>${info.periodLine} | ${info.filterLine}</span>
                <span>કુલ પેઢીનામા: ${toGujaratiDigits(rows.length)}</span>
            </div>
        </div>
        ${tableEl.outerHTML}
    `;

    document.body.appendChild(sheet);
    document.body.classList.add('printing-pedhinamu-table');
    window.addEventListener('afterprint', cleanupPedhinamuTablePrintMode);

    setTimeout(function() {
        window.print();
        setTimeout(cleanupPedhinamuTablePrintMode, 1000);
    }, 150);
}

async function exportPedhinamuTableToPDF() {
    var rows = getFilteredPedhinamuTableRows();
    if (rows.length === 0) {
        alert("PDF કરવા માટે કોઈ પેઢીનામું ઉપલબ્ધ નથી.");
        return;
    }

    var tableEl = document.getElementById('table-pedhinamu-register');
    if (!tableEl || typeof html2canvas === 'undefined' || !window.jspdf || !window.jspdf.jsPDF) {
        printPedhinamuTableA4();
        return;
    }

    showToast("પેઢીનામું PDF તૈયાર થઈ રહી છે...", "info");
    var tempHost = null;
    var colWidths = ['6%', '11%', '12%', '21%', '20%', '11%', '10%', '9%'];

    try {
        var info = getPedhinamuAppliedFiltersSummary();
        tempHost = document.createElement('div');
        tempHost.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#ffffff;color:#000000;padding:12px;box-sizing:border-box;z-index:-1;overflow:visible;';

        var clonedTable = tableEl.cloneNode(true);
        clonedTable.removeAttribute('id');
        clonedTable.style.cssText = 'width:100%;min-width:0;table-layout:fixed;border-collapse:collapse;font-size:9px;line-height:1.35;word-break:break-word;overflow-wrap:anywhere;';

        clonedTable.querySelectorAll('tr').forEach(function(tr) {
            var cells = tr.children;
            for (var c = 0; c < cells.length; c++) {
                var cell = cells[c];
                cell.style.border = '1px solid #000000';
                cell.style.padding = '4px 3px';
                cell.style.color = '#000000';
                cell.style.whiteSpace = 'normal';
                cell.style.verticalAlign = 'middle';
                if (colWidths[c]) cell.style.width = colWidths[c];
                if (tr.parentElement && tr.parentElement.tagName === 'THEAD') {
                    cell.style.background = '#eff6ff';
                    cell.style.fontWeight = '800';
                    cell.style.textAlign = 'center';
                }
            }
        });

        tempHost.innerHTML = `
            <div style="border-bottom:1.5px solid #000000; padding-bottom:6px; margin-bottom:8px;">
                <div style="text-align:center; font-weight:800; font-size:15.5px; color:#000000;">
                    ${info.mainTitle} - ${info.sejaLine}
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:11px; font-weight:600; margin-top:4px; color:#000000;">
                    <span>${info.periodLine} | ${info.filterLine}</span>
                    <span>કુલ પેઢીનામા: ${toGujaratiDigits(rows.length)}</span>
                </div>
            </div>
        `;
        tempHost.appendChild(clonedTable);
        document.body.appendChild(tempHost);

        if (document.fonts && document.fonts.ready) await document.fonts.ready;

        var scale = 2;
        var hostRect = tempHost.getBoundingClientRect();
        var trList = clonedTable.querySelectorAll('tr');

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
        var maxPageCanvasHeightPx = Math.floor(usableHeight * pxPerMm);

        var boundsSet = new Set([0, canvas.height]);
        trList.forEach(function(tr) {
            var r = tr.getBoundingClientRect();
            var topCanvas = Math.max(0, Math.round((r.top - hostRect.top) * scale));
            var botCanvas = Math.min(canvas.height, Math.max(topCanvas, Math.round((r.bottom - hostRect.top) * scale)));
            boundsSet.add(topCanvas);
            boundsSet.add(botCanvas);
        });

        var bounds = Array.from(boundsSet).sort(function(a, b) { return a - b; });
        var pageSlices = [];
        var startY = 0;

        for (var i = 1; i < bounds.length; i++) {
            var endY = bounds[i];
            if (endY - startY > maxPageCanvasHeightPx) {
                var prevY = bounds[i - 1];
                if (prevY > startY) {
                    pageSlices.push([startY, prevY]);
                    startY = prevY;
                } else {
                    pageSlices.push([startY, endY]);
                    startY = endY;
                }
            }
        }
        if (startY < canvas.height) {
            pageSlices.push([startY, canvas.height]);
        }

        pageSlices.forEach(function(range, idx) {
            var y0 = Math.max(0, Math.floor(range[0]));
            var y1 = Math.min(canvas.height, Math.ceil(range[1]));
            var sliceH = Math.max(1, y1 - y0);

            var pageCanvas = document.createElement('canvas');
            pageCanvas.width = canvas.width;
            pageCanvas.height = sliceH;

            var ctx = pageCanvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
            ctx.drawImage(canvas, 0, y0, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

            var sliceHeightMm = sliceH / pxPerMm;
            if (idx > 0) pdf.addPage();
            pdf.addImage(pageCanvas.toDataURL('image/png'), 'PNG', margin, margin, usableWidth, sliceHeightMm);
        });

        pdf.save('Pedhinamu_Register_' + new Date().toISOString().slice(0, 10) + '.pdf');
        showToast("પેઢીનામું PDF ફાઈલ ડાઉનલોડ થઈ ગઈ!");
    } catch (err) {
        console.warn("Pedhinamu PDF fallback:", err);
        printPedhinamuTableA4();
    } finally {
        if (tempHost && tempHost.parentNode) {
            tempHost.parentNode.removeChild(tempHost);
        }
    }
}