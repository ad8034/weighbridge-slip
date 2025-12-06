/* ---------- Utilities ---------- */

// convert numbers to English words (supports up to billions)
// returns uppercase string (kept for reference / reuse)
function numberToWords(num) {
  if (!isFinite(num)) return '';
  num = Math.round(num*100)/100; // round to 2 decimals
  const intPart = Math.floor(num);
  const decPart = Math.round((num - intPart)*100);
  if (intPart === 0 && decPart === 0) return 'ZERO';

  const a = ['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
  const b = ['', '', 'twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];

  function chunkToWords(n) {
    let s = '';
    if (n >= 100) {
      s += a[Math.floor(n/100)] + ' hundred';
      n = n % 100;
      if (n) s += ' ';
    }
    if (n >= 20) {
      s += b[Math.floor(n/10)];
      if (n % 10) s += ' ' + a[n % 10];
    } else if (n > 0) {
      s += a[n];
    }
    return s;
  }

  const units = ['','thousand','million','billion'];
  let n = intPart;
  let words = [];
  let i = 0;
  while (n > 0) {
    const chunk = n % 1000;
    if (chunk) {
      let s = chunkToWords(chunk);
      if (units[i]) s += (s ? ' ' + units[i] : units[i]);
      words.unshift(s);
    }
    n = Math.floor(n/1000);
    i++;
  }

  let result = words.join(' ').trim();
  if (decPart > 0) {
    result += ' and ' + (decPart < 10 ? '0' + decPart : decPart) + '/100';
  }
  return result.toUpperCase();
}

// NEW: Convert a number to digit-words: 40710 -> "FOUR ZERO SEVEN ONE ZERO"
function numberToDigitWords(num) {
  if (!isFinite(num)) return '';
  // Round and take absolute integer part
  const intPart = Math.floor(Math.abs(Math.round(num)));
  if (intPart === 0) return 'ZERO';
  const map = {
    '0':'ZERO','1':'ONE','2':'TWO','3':'THREE','4':'FOUR','5':'FIVE',
    '6':'SIX','7':'SEVEN','8':'EIGHT','9':'NINE'
  };
  return String(intPart).split('').map(d => map[d] || d).join(' ');
}

// safe number parse
function toNum(v) {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

// round to 2 decimals
function round2(n) {
  return Math.round(n*100)/100;
}

/* ---------- DOM Helpers ---------- */
const $ = id => document.getElementById(id);

/* ---------- Uppercase paste & enforce uppercase for text fields ---------- */
function enforceUppercase(e){
  if (e.target && e.target.type === 'text') {
    const pos = e.target.selectionStart;
    e.target.value = e.target.value.toUpperCase();
    try { e.target.setSelectionRange(pos, pos); } catch(err) {}
  }
}
document.addEventListener('input', enforceUppercase);

// handle paste -> uppercase
document.addEventListener('paste', function(e){
  const el = e.target;
  if (el && el.tagName === 'INPUT' && el.type === 'text') {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text').toUpperCase();
    const start = el.selectionStart||0;
    const end = el.selectionEnd||0;
    const newVal = el.value.slice(0,start) + text + el.value.slice(end);
    el.value = newVal;
    const newPos = start + text.length;
    try { el.setSelectionRange(newPos,newPos); } catch(err){}
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
});

/* ---------- Mobile input digits only ---------- */
function attachMobileHandler() {
  const mobile = $('mobile');
  if (mobile) {
    mobile.addEventListener('input', function(){
      this.value = this.value.replace(/[^0-9]/g,'');
    });
  }
}

/* ---------- Auto-fill date & time when user enters gross/tare ---------- */
function getNowDate() {
  const d = new Date();
  return d.toISOString().slice(0,10); // yyyy-mm-dd
}
function getNowTime() {
  const d = new Date();
  return d.toTimeString().slice(0,5);  // hh:mm
}

function attachAutoDateTimeHandlers() {
  const gross = $('gross');
  const grossDate = $('grossDate');
  const grossTime = $('grossTime');
  if (gross) {
    gross.addEventListener('input', function() {
      if (this.value !== '' && (grossDate && !grossDate.value)) grossDate.value = getNowDate();
      if (this.value !== '' && (grossTime && !grossTime.value)) grossTime.value = getNowTime();
      calculateAll();
    });
    gross.addEventListener('focus', function() {
      if (this.value !== '' && (grossDate && !grossDate.value)) grossDate.value = getNowDate();
      if (this.value !== '' && (grossTime && !grossTime.value)) grossTime.value = getNowTime();
    });
  }

  const tare = $('tare');
  const tareDate = $('tareDate');
  const tareTime = $('tareTime');
  if (tare) {
    tare.addEventListener('input', function() {
      if (this.value !== '' && (tareDate && !tareDate.value)) tareDate.value = getNowDate();
      if (this.value !== '' && (tareTime && !tareTime.value)) tareTime.value = getNowTime();
      calculateAll();
    });
    tare.addEventListener('focus', function() {
      if (this.value !== '' && (tareDate && !tareDate.value)) tareDate.value = getNowDate();
      if (this.value !== '' && (tareTime && !tareTime.value)) tareTime.value = getNowTime();
    });
  }
}

/* ---------- Auto-calc logic ---------- */
function calculateAll(){
  const gross = toNum($('gross').value);
  const tare = toNum($('tare').value);
  const net = round2(Math.max(0, gross - tare));
  $('net').value = (net || net === 0) ? net : '';

  // Use digit-words representation as requested
  $('netWords').value = (net || net === 0) ? numberToDigitWords(net) : '';

  const c1 = toNum($('c1').value);
  const c2 = toNum($('c2').value);
  $('totalCharges').value = (c1 || c2) ? round2(c1 + c2) : '';
}

// auto-calc on relevant inputs
['gross','tare','c1','c2'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('input', calculateAll);
});

/* ---------- Save to localStorage (simple DB) ---------- */
const STORAGE_KEY = 'weighbridge_slips_v1';

function loadSaved() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try { return JSON.parse(raw); } catch(e) { return []; }
}

function saveAll(arr) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
  renderSaved();
}

function getCurrentSlipData() {
  return {
    id: 'slip_' + Date.now(),
    rst: $('rst').value || '',
    vehicle: $('vehicle').value || '',
    customer: $('customer').value || '',
    material: $('material').value || '',
    contract: $('contract').value || '',
    source: $('source').value || '',
    mobile: $('mobile').value || '',
    gross: $('gross').value || '',
    grossDate: $('grossDate').value || '',
    grossTime: $('grossTime').value || '',
    tare: $('tare').value || '',
    tareDate: $('tareDate').value || '',
    tareTime: $('tareTime').value || '',
    net: $('net').value || '',
    netWords: $('netWords').value || '',
    c1: $('c1').value || '',
    c2: $('c2').value || '',
    totalCharges: $('totalCharges').value || '',
    opsign: $('opsign').value || '',
    custsign: $('custsign').value || '',
    createdAt: new Date().toISOString()
  };
}

function saveCurrentSlip() {
  const slip = getCurrentSlipData();
  // basic validation: vehicle present
  if (!slip.vehicle.trim()) {
    alert('Please enter VEHICLE NO before saving.');
    return;
  }
  if (toNum(slip.gross) <= 0) {
    if (!confirm('Gross weight is zero or empty. Save anyway?')) return;
  }
  const arr = loadSaved();
  arr.unshift(slip); // latest first
  saveAll(arr);
  alert('Slip saved locally.');
}

/* ---------- Init & DOM bindings ---------- */
document.addEventListener('DOMContentLoaded', function(){
  // Attach handlers
  attachMobileHandler();
  attachAutoDateTimeHandlers();

  const saveBtn = $('saveBtn');
  if (saveBtn) saveBtn.addEventListener('click', saveCurrentSlip);

  const exportBtn = $('exportBtn');
  if (exportBtn) exportBtn.addEventListener('click', function(){
    const slip = getCurrentSlipData();
    const blob = new Blob([JSON.stringify(slip, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (slip.vehicle ? slip.vehicle + '_' : 'slip_') + Date.now() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  const printBtn = $('printBtn');
  if (printBtn) printBtn.addEventListener('click', function(){
    calculateAll();
    window.print();
  });

  const resetBtn = $('resetBtn');
  if (resetBtn) resetBtn.addEventListener('click', function(){
    if (!confirm('Clear all fields?')) return;
    document.querySelectorAll('.container input').forEach(i => i.value = '');
    calculateAll();
  });

  const clearAllSavedBtn = $('clearAllSavedBtn');
  if (clearAllSavedBtn) clearAllSavedBtn.addEventListener('click', function(){
    if (!confirm('Delete all saved slips from this browser?')) return;
    localStorage.removeItem(STORAGE_KEY);
    renderSaved();
  });

  renderSaved();
  calculateAll();

  // NOTE: removed automatic prefill on load.
  // Date/time will be populated ONLY when user enters gross or tare (via attachAutoDateTimeHandlers).
});

/* ---------- Rendering saved slips ---------- */
function renderSaved(){
  const list = loadSaved();
  const $list = $('savedList');
  $list.innerHTML = '';
  if (!list.length) {
    $list.innerHTML = '<div style="color:#666">No saved slips yet. Click Save to store this slip locally.</div>';
    return;
  }

  list.forEach(slip => {
    const div = document.createElement('div');
    div.className = 'saved-item';
    const header = document.createElement('div');
    header.innerHTML = `<strong>${slip.vehicle || 'VEHICLE N/A'}</strong> — Net: ${slip.net || '0'} Kg — ${new Date(slip.createdAt).toLocaleString()}`;
    div.appendChild(header);

    const details = document.createElement('div');
    details.style.marginTop = '6px';
    details.innerHTML = `
      <div style="font-size:13px; color:#333;">
        Customer: ${slip.customer || '-'}<br>
        Material: ${slip.material || '-'}<br>
        Source: ${slip.source || '-'}<br>
        Mobile: ${slip.mobile || '-'}
      </div>
    `;
    div.appendChild(details);

    const actions = document.createElement('div');
    actions.className = 'saved-actions';

    const loadBtn = document.createElement('button');
    loadBtn.textContent = 'Load';
    loadBtn.title = 'Load this slip into form';
    loadBtn.addEventListener('click', function(){
      loadIntoForm(slip);
    });

    const downloadBtn = document.createElement('button');
    downloadBtn.textContent = 'Download JSON';
    downloadBtn.addEventListener('click', function(){
      const blob = new Blob([JSON.stringify(slip, null, 2)], {type:'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = (slip.vehicle ? slip.vehicle + '_' : 'slip_') + slip.createdAt + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });

    const removeBtn = document.createElement('button');
    removeBtn.textContent = 'Delete';
    removeBtn.addEventListener('click', function(){
      if (!confirm('Delete this saved slip?')) return;
      deleteSavedSlip(slip.id);
    });

    actions.appendChild(loadBtn);
    actions.appendChild(downloadBtn);
    actions.appendChild(removeBtn);
    div.appendChild(actions);

    $list.appendChild(div);
  });
}

function deleteSavedSlip(id) {
  const arr = loadSaved().filter(s => s.id !== id);
  saveAll(arr);
}

/* ---------- Load saved slip into form ---------- */
function loadIntoForm(slip) {
  if (!slip) return;
  $('rst').value = slip.rst || '';
  $('vehicle').value = (slip.vehicle || '').toUpperCase();
  $('customer').value = (slip.customer || '').toUpperCase();
  $('material').value = (slip.material || '').toUpperCase();
  $('contract').value = (slip.contract || '').toUpperCase();
  $('source').value = (slip.source || '').toUpperCase();
  $('mobile').value = slip.mobile || '';
  $('gross').value = slip.gross || '';
  $('grossDate').value = slip.grossDate || '';
  $('grossTime').value = slip.grossTime || '';
  $('tare').value = slip.tare || '';
  $('tareDate').value = slip.tareDate || '';
  $('tareTime').value = slip.tareTime || '';
  $('net').value = slip.net || '';
  $('netWords').value = slip.netWords || '';
  $('c1').value = slip.c1 || '';
  $('c2').value = slip.c2 || '';
  $('totalCharges').value = slip.totalCharges || '';
  $('opsign').value = (slip.opsign || '').toUpperCase();
  $('custsign').value = (slip.custsign || '').toUpperCase();
  calculateAll();
}
