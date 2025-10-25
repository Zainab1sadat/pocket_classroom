
 function uid(prefix='pc_'){ return prefix + Math.random().toString(36).slice(2,9); }
function timeAgo(iso){
  if(!iso) return '';
  const d = new Date(iso); const s = Math.floor((Date.now()-d.getTime())/1000);
  if(s<60) return s+'s ago';
  if(s<3600) return Math.floor(s/60)+'m ago';
  if(s<86400) return Math.floor(s/3600)+'h ago';
  return Math.floor(s/86400)+'d ago';
}

// import { uid, timeAgo } from './utils.js';
const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));

const VIEWS = { library: $('#library'), author: $('#author'), learn: $('#learn') };
let editingId = null;
let currentLearnId = null;
let stateIndex = [];

function saveIndex(){ localStorage.setItem('pc_capsules_index', JSON.stringify(stateIndex)); }
function loadIndex(){ try{ stateIndex = JSON.parse(localStorage.getItem('pc_capsules_index')||'[]') }catch(e){ stateIndex=[] } }

function saveCapsule(obj){
  if(!obj.id) obj.id = uid();
  obj.updatedAt = new Date().toISOString();
  localStorage.setItem('pc_capsule_'+obj.id, JSON.stringify(obj));
  const found = stateIndex.find(i=>i.id===obj.id);
  const meta = {id:obj.id,title:obj.meta.title,subject:obj.meta.subject,level:obj.meta.level,updatedAt:obj.updatedAt};
  if(found) Object.assign(found,meta); else stateIndex.unshift(meta);
  saveIndex();
  renderLibrary();
}

function loadCapsule(id){
  try{return JSON.parse(localStorage.getItem('pc_capsule_'+id))}catch(e){return null}
}

function deleteCapsule(id){
  localStorage.removeItem('pc_capsule_'+id);
  stateIndex = stateIndex.filter(i=>i.id!==id);
  saveIndex(); renderLibrary();
}

function exportCapsule(id){
  const c = loadCapsule(id);
  if(!c) return alert('Capsule not found');
  const blob = new Blob([JSON.stringify(Object.assign({schema:'pocket-classroom/v1'},c),null,2)],{type:'application/json'});
  const a = document.createElement('a'); a.href=URL.createObjectURL(blob); a.download = (c.meta.title||'capsule')+'.json'; a.click();
}

function importJSON(file){
  const fr = new FileReader();
  fr.onload = e=>{
    try{
      const parsed = JSON.parse(e.target.result);
      if(parsed.schema!=='pocket-classroom/v1') return alert('Invalid schema');
      // assign new id
      parsed.id = uid();
      saveCapsule(parsed);
      alert('Imported '+parsed.meta.title);
    }catch(err){alert('Invalid JSON file')}
  };
  fr.readAsText(file);
}

/* UI Rendering */
function renderLibrary(){
  const grid = $('#capsules-grid'); grid.innerHTML='';
  if(stateIndex.length===0){ $('#empty-library').style.display='block'; return;} else $('#empty-library').style.display='none';
  stateIndex.forEach(meta=>{
    const div = document.createElement('div'); div.className='col-md-6';
    div.innerHTML = `<div class="card p-3">
      <div class="d-flex justify-content-between">
        <div>
          <h5 class="mb-1">${escapeHtml(meta.title)}</h5>
          <div class="small-muted">${escapeHtml(meta.subject)} • <span class="badge bg-secondary">${meta.level||''}</span></div>
        </div>
        <div class="text-end">
          <div class="small text-muted">${timeAgo(meta.updatedAt)}</div>
          <div class="btn-group mt-2">
            <button class="btn btn-sm btn-outline-light btn-learn" data-id="${meta.id}">Learn</button>
            <button class="btn btn-sm btn-outline-light btn-edit" data-id="${meta.id}">Edit</button>
            <button class="btn btn-sm btn-outline-light btn-export" data-id="${meta.id}">Export</button>
            <button class="btn btn-sm btn-danger btn-delete" data-id="${meta.id}">Delete</button>
          </div>
        </div>
      </div>
    </div>`;
    grid.appendChild(div);
  });
  // attach events (delegation)
  $$('.btn-learn').forEach(b=>b.onclick=()=>{ showView('learn'); selectLearn(b.dataset.id); });
  $$('.btn-edit').forEach(b=>b.onclick=()=>{ editCapsule(b.dataset.id); });
  $$('.btn-export').forEach(b=>b.onclick=()=>exportCapsule(b.dataset.id));
  $$('.btn-delete').forEach(b=>b.onclick=()=>{ if(confirm('Delete?')) deleteCapsule(b.dataset.id) });
  populateLearnSelector();
}

function populateLearnSelector(){
  const sel = $('#learn-selector'); sel.innerHTML='';
  stateIndex.forEach(m=>{
    const opt = document.createElement('option'); opt.value=m.id; opt.textContent = m.title; sel.appendChild(opt);
  });
  if(stateIndex.length>0){ sel.value = currentLearnId || stateIndex[0].id; selectLearn(sel.value); }
}

function showView(name){
  Object.values(VIEWS).forEach(v=>v.style.display='none');
  VIEWS[name].style.display='block';
  $$('#nav-library, #nav-author, #nav-learn').forEach(b=>b.classList.remove('active'));
  $(`#nav-${name}`).classList.add('active');
}

function editCapsule(id){
  showView('author');
  editingId = id;
  const c = loadCapsule(id);
  if(!c) return alert('Capsule missing');
  $('#meta-title').value = c.meta.title||'';
  $('#meta-subject').value = c.meta.subject||'';
  $('#meta-level').value = c.meta.level||'Beginner';
  $('#meta-desc').value = c.meta.description||'';
  $('#notes').value = (c.notes||[]).join('\n');
  renderFlashcardsEditor(c.flashcards||[]);
  renderQuizEditor(c.quiz||[]);
}

function clearAuthor(){
  editingId = null;
  $('#author-form').reset();
  $('#notes').value='';
  renderFlashcardsEditor([]);
  renderQuizEditor([]);
}

function renderFlashcardsEditor(arr){
  const el = $('#flashcards-list'); el.innerHTML='';
  arr.forEach((f,i)=>{
    const row = document.createElement('div'); row.className='mb-2 d-flex gap-2';
    row.innerHTML = `<input class="form-control f-front" placeholder="Front" value="${escapeAttr(f.front||'')}">
                     <input class="form-control f-back" placeholder="Back" value="${escapeAttr(f.back||'')}">
                     <button class="btn btn-danger btn-sm btn-rem">X</button>`;
    row.querySelector('.btn-rem').onclick = ()=>{ row.remove(); };
    el.appendChild(row);
  });
  // if empty show a hint
  if(arr.length===0){
    el.innerHTML = '<div class="text-muted mb-2">No flashcards yet</div>';
  }
}

function renderQuizEditor(arr){
  const el = $('#quiz-list'); el.innerHTML='';
  arr.forEach((q,i)=>{
    const block = document.createElement('div'); block.className='mb-3 p-2 border rounded';
    block.innerHTML = `<input class="form-control q-text mb-1" value="${escapeAttr(q.q||'')}" placeholder="Question">
      <div class="d-flex gap-1 mb-1">
        <input class="form-control q-a" placeholder="A" value="${escapeAttr(q.choices[0]||'')}">
        <input class="form-control q-b" placeholder="B" value="${escapeAttr(q.choices[1]||'')}">
      </div>
      <div class="d-flex gap-1 mb-1">
        <input class="form-control q-c" placeholder="C" value="${escapeAttr(q.choices[2]||'')}">
        <input class="form-control q-d" placeholder="D" value="${escapeAttr(q.choices[3]||'')}">
      </div>
      <div class="d-flex justify-content-between">
        <select class="form-select form-select-sm q-correct" style="width:120px">
          <option value="0">A</option><option value="1">B</option><option value="2">C</option><option value="3">D</option>
        </select>
        <button class="btn btn-danger btn-sm btn-rem">Remove</button>
      </div>`;
    block.querySelector('.q-correct').value = q.correct||0;
    block.querySelector('.btn-rem').onclick = ()=> block.remove();
    el.appendChild(block);
  });
  if(arr.length===0) el.innerHTML = '<div class="text-muted mb-2">No quiz questions yet</div>';
}

/* Author interactions */
$('#add-fcard').onclick = e=>{ e.preventDefault(); const list = $('#flashcards-list'); const row = document.createElement('div'); row.className='mb-2 d-flex gap-2'; row.innerHTML = `<input class="form-control f-front" placeholder="Front"><input class="form-control f-back" placeholder="Back"><button class="btn btn-danger btn-sm btn-rem">X</button>`; row.querySelector('.btn-rem').onclick=()=>row.remove(); list.appendChild(row); }
$('#add-q').onclick = e=>{ e.preventDefault(); const list = $('#quiz-list'); const block = document.createElement('div'); block.className='mb-3 p-2 border rounded'; block.innerHTML = `<input class="form-control q-text mb-1" placeholder="Question"><div class="d-flex gap-1 mb-1"><input class="form-control q-a" placeholder="A"><input class="form-control q-b" placeholder="B"></div><div class="d-flex gap-1 mb-1"><input class="form-control q-c" placeholder="C"><input class="form-control q-d" placeholder="D"></div><div class="d-flex justify-content-between"><select class="form-select form-select-sm q-correct" style="width:120px"><option value="0">A</option><option value="1">B</option><option value="2">C</option><option value="3">D</option></select><button class="btn btn-danger btn-sm btn-rem">Remove</button></div>`; block.querySelector('.btn-rem').onclick=()=>block.remove(); list.appendChild(block); }

$('#save-capsule').onclick = e=>{
  e.preventDefault();
  const meta = {title:$('#meta-title').value.trim(),subject:$('#meta-subject').value,level:$('#meta-level').value,description:$('#meta-desc').value};
  if(!meta.title) return alert('Title required');
  const notes = ($('#notes').value||'').split('\n').map(s=>s.trim()).filter(Boolean);
  const flashcards = Array.from($('#flashcards-list .f-front')||[]).map((el,i)=>({front:el.value.trim(),back:el.parentElement.querySelector('.f-back').value.trim()})).filter(f=>f.front||f.back);
  const quiz = Array.from($('#quiz-list .q-text')||[]).map((el,i)=>({
    q: el.value.trim(),
    choices: [
      el.parentElement.querySelector('.q-a')?.value||'',
      el.parentElement.querySelector('.q-b')?.value||'',
      el.parentElement.querySelector('.q-c')?.value||'',
      el.parentElement.querySelector('.q-d')?.value||'',
    ],
    correct: Number(el.parentElement.querySelector('.q-correct')?.value||0)
  })).filter(q=>q.q);
  if(notes.length===0 && flashcards.length===0 && quiz.length===0) return alert('Add at least notes, flashcards, or quiz');
  const capsule = { id: editingId, meta, notes, flashcards, quiz };
  saveCapsule(capsule);
  clearAuthor(); showView('library');
}

$('#cancel-edit').onclick = e=>{ e.preventDefault(); clearAuthor(); showView('library'); }

/* Learn mode */
function selectLearn(id){
  currentLearnId = id;
  const c = loadCapsule(id);
  if(!c) return;
  $('#learn-meta').innerHTML = `<strong>${escapeHtml(c.meta.title)}</strong> — ${escapeHtml(c.meta.subject)} <span class="badge bg-secondary">${c.meta.level}</span>`;
  // populate tabs
  const active = $('#learn-tabs .active').dataset.tab;
  renderLearnContent(active, c);
}

$$('#learn-tabs .nav-link').forEach(a=>a.onclick = e=>{ e.preventDefault(); $$('#learn-tabs .nav-link').forEach(n=>n.classList.remove('active')); a.classList.add('active'); const c = loadCapsule(currentLearnId); renderLearnContent(a.dataset.tab, c); });

function renderLearnContent(tab, c){
  const cont = $('#learn-content'); cont.innerHTML='';
  if(!c) return;
  if(tab==='notes'){
    const ol = document.createElement('ol');
    (c.notes||[]).forEach(n=>{ const li=document.createElement('li'); li.textContent = n; ol.appendChild(li); });
    cont.appendChild(ol);
  }else if(tab==='flashcards'){
    if(!(c.flashcards||[]).length){ cont.innerHTML='<div class="text-muted">No flashcards</div>'; return; }
    let idx=0;
    const fcWrap = document.createElement('div'); fcWrap.className='flashcard';
    const flip = document.createElement('div'); flip.className='flip-card';
    const front = document.createElement('div'); front.className='side front'; front.textContent = c.flashcards[0].front||'';
    const back = document.createElement('div'); back.className='side back'; back.textContent = c.flashcards[0].back||'';
    flip.appendChild(front); flip.appendChild(back);
    flip.onclick = ()=> flip.classList.toggle('flipped');
    const prev = document.createElement('button'); prev.className='btn btn-sm btn-outline-light me-2'; prev.textContent='Prev';
    const next = document.createElement('button'); next.className='btn btn-sm btn-outline-light'; next.textContent='Next';
    const nav = document.createElement('div'); nav.className='mt-3'; nav.appendChild(prev); nav.appendChild(next);
    prev.onclick = ()=>{ idx = (idx-1 + c.flashcards.length)%c.flashcards.length; front.textContent=c.flashcards[idx].front; back.textContent=c.flashcards[idx].back; flip.classList.remove('flipped'); }
    next.onclick = ()=>{ idx = (idx+1)%c.flashcards.length; front.textContent=c.flashcards[idx].front; back.textContent=c.flashcards[idx].back; flip.classList.remove('flipped'); }
    fcWrap.appendChild(flip); fcWrap.appendChild(nav); cont.appendChild(fcWrap);
  }else if(tab==='quiz'){
    if(!(c.quiz||[]).length){ cont.innerHTML='<div class="text-muted">No quiz questions</div>'; return; }
    let qidx=0, score=0;
    const qCard = document.createElement('div');
    function showQuestion(){
      qCard.innerHTML='';
      const q = c.quiz[qidx];
      const h = document.createElement('h5'); h.textContent = q.q; qCard.appendChild(h);
      q.choices.forEach((ch,i)=>{ const btn = document.createElement('button'); btn.className='btn btn-outline-light d-block my-1'; btn.textContent = ch||'(empty)'; btn.onclick = ()=>{ if(i===q.correct){ score++; alert('Correct'); } else alert('Wrong'); qidx++; if(qidx>=c.quiz.length){ finish(); } else showQuestion(); } ; qCard.appendChild(btn); });
    }
    function finish(){
      qCard.innerHTML = `<div class="p-3">Score: ${score} / ${c.quiz.length} (${Math.round(score/c.quiz.length*100)}%)</div>`;
    }
    showQuestion();
    cont.appendChild(qCard);
  }
}

/* Utilities */
function escapeHtml(s){ if(!s) return ''; return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;') }
function escapeAttr(s){ return (s||'').replaceAll('"','&quot;') }

$('#new-capsule').onclick = ()=>{ clearAuthor(); showView('author'); }
$('#nav-library').onclick = ()=> showView('library');
$('#nav-author').onclick = ()=> showView('author');
$('#nav-learn').onclick = ()=> showView('learn');

$('#import-btn').onclick = ()=> $('#import-file').click();
$('#import-file').onchange = e=>{ const f = e.target.files[0]; if(f) importJSON(f); e.target.value=''; }

$('#export-learn').onclick = ()=>{ if(!currentLearnId) return alert('Select a capsule'); exportCapsule(currentLearnId); }
$('#learn-selector').onchange = e=> selectLearn(e.target.value);

/* Init */
loadIndex();
renderLibrary();
showView('library');
