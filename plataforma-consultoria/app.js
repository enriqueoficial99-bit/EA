// --- DATA STORE ---
const Store = {
    // DATABASE SIMULATION (LocalStorage)
    getData: (key) => JSON.parse(localStorage.getItem(key)) || [],
    setData: (key, data) => localStorage.setItem(key, JSON.stringify(data)),

    // Users
    getUsers: () => Store.getData('app_users'),
    setUsers: (users) => Store.setData('app_users', users),

    // Workouts
    getWorkouts: () => Store.getData('app_workouts'),
    setWorkouts: (data) => Store.setData('app_workouts', data),

    // Feedbacks
    getFeedbacks: () => Store.getData('app_feedbacks'),
    setFeedbacks: (data) => Store.setData('app_feedbacks', data),

    // NEW: Exercise Library
    getLibrary: () => Store.getData('app_library'),
    setLibrary: (data) => Store.setData('app_library', data),

    // NEW: Monthly Plans (Advanced Structure)
    getPlans: () => Store.getData('app_plans_v2'),
    setPlans: (data) => Store.setData('app_plans_v2', data),

    // NEW: Assessments (PDF/Images)
    getAssessments: () => Store.getData('app_assessments'),
    setAssessments: (data) => Store.setData('app_assessments', data),
    
    init: () => {
        if (!localStorage.getItem('app_users')) {
            const admin = { id: 'admin', name: 'Enrique Araújo', user: 'admin', pass: 'admin123', role: 'admin' };
            Store.setUsers([admin]);
        }
    }
};

Store.init();

// --- STATE ---
let currentUser = null;
let currentStudentId = null;
let currentAdminDay = 'segunda';
let currentFile = null;

// --- DOM ELEMENTS ---
const screens = {
    login: document.getElementById('login-screen'),
    admin: document.getElementById('admin-dashboard'),
    client: document.getElementById('client-app')
};

// --- AUTHENTICATION ---
document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('login-user').value;
    const pass = document.getElementById('login-pass').value;
    
    const users = Store.getUsers();
    const found = users.find(u => u.user === user && u.pass === pass);
    
    if (found) {
        if (found.blocked) return showToast('Acesso bloqueado.', 'error');
        login(found);
    } else {
        showToast('Credenciais inválidas', 'error');
    }
});

function login(user) {
    currentUser = user;
    screens.login.classList.remove('active-screen');
    screens.login.classList.add('hidden');
    
    if (user.role === 'admin') {
        screens.admin.classList.remove('hidden-screen');
        screens.admin.classList.add('active-screen');
        showAdminView('list-students');
    } else {
        screens.client.classList.remove('hidden-screen');
        screens.client.classList.add('active-screen');
        document.getElementById('client-name-display').textContent = user.name;
        loadClientCalendar();
        loadClientExtras();
    }
}

function logout() {
    location.reload();
}

// --- ADMIN NAVIGATION ---
function showAdminView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden-view'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active-view'));
    document.getElementById(`view-${viewId}`).classList.remove('hidden-view');
    document.getElementById(`view-${viewId}`).classList.add('active-view');
    
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    
    if(viewId === 'list-students') {
        loadStudentList();
        document.querySelector('.nav-btn:nth-child(1)').classList.add('active');
    }
    if(viewId === 'library') {
        renderLibraryAdmin();
        document.querySelector('.nav-btn:nth-child(2)').classList.add('active');
    }
}

// --- STUDENT MANAGEMENT ---
document.getElementById('create-student-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('new-student-name').value;
    const user = document.getElementById('new-student-user').value;
    const pass = document.getElementById('new-student-pass').value;
    
    const users = Store.getUsers();
    if(users.find(u => u.user === user)) return showToast('Usuário já existe', 'error');
    
    users.push({ id: 'std_'+Date.now(), name, user, pass, role: 'student', blocked: false });
    Store.setUsers(users);
    showToast('Aluno cadastrado!');
    e.target.reset();
    showAdminView('list-students');
});

function loadStudentList() {
    const list = document.getElementById('admin-student-list');
    const students = Store.getUsers().filter(u => u.role === 'student');
    list.innerHTML = '';
    
    students.forEach(s => {
        const card = document.createElement('div');
        card.className = `student-card ${s.blocked ? 'blocked' : ''}`;
        card.innerHTML = `
            <h3>${s.name}</h3>
            <p><i class="fas fa-user"></i> ${s.user}</p>
            ${s.blocked ? '<small style="color:var(--danger)">BLOQUEADO</small>' : ''}
            <button class="btn-edit-student" onclick="openStudentEditor('${s.id}')"><i class="fas fa-pen"></i></button>
        `;
        list.appendChild(card);
    });
}

// --- STUDENT EDITOR ---
function openStudentEditor(studentId) {
    currentStudentId = studentId;
    const student = Store.getUsers().find(u => u.id === studentId);
    document.getElementById('editor-student-name').textContent = student.name;
    updateStatusUI(student.blocked);
    showAdminView('student-editor');
    loadAdminExercises();
    loadAdminFeedbacks();
    loadStudentExtras(studentId);
}

function updateStatusUI(isBlocked) {
    const badge = document.getElementById('student-status-badge');
    const btn = document.getElementById('btn-toggle-status');
    if(isBlocked) {
        badge.textContent = 'BLOQUEADO'; badge.classList.add('blocked');
        btn.textContent = 'Desbloquear'; btn.style.background = 'rgba(0,230,118,0.1)'; btn.style.color = 'var(--primary)';
    } else {
        badge.textContent = 'ATIVO'; badge.classList.remove('blocked');
        btn.textContent = 'Bloquear'; btn.style.background = 'rgba(255,71,87,0.1)'; btn.style.color = 'var(--danger)';
    }
}

function toggleStudentStatus() {
    const users = Store.getUsers();
    const idx = users.findIndex(u => u.id === currentStudentId);
    if(idx !== -1) {
        users[idx].blocked = !users[idx].blocked;
        Store.setUsers(users);
        updateStatusUI(users[idx].blocked);
    }
}

function deleteCurrentStudent() {
    if(!confirm('Excluir aluno permanentemente?')) return;
    let users = Store.getUsers().filter(u => u.id !== currentStudentId);
    Store.setUsers(users);
    showToast('Aluno excluído.');
    showAdminView('list-students');
}

function openEditorTab(tabName) {
    document.querySelectorAll('.tab-link').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.editor-tab-content').forEach(c => c.classList.add('hidden'));
    
    const tabs = ['treinos', 'planejamento', 'avaliacao', 'feedbacks'];
    const idx = tabs.indexOf(tabName);
    if(idx !== -1) document.querySelectorAll('.tab-link')[idx].classList.add('active');
    
    document.getElementById(`tab-${tabName}`).classList.remove('hidden');
    
    if(tabName === 'planejamento') renderAdminPlanningTable();
}

// --- PLANNING TABLE LOGIC ---
function renderAdminPlanningTable() {
    const plans = Store.getPlans();
    const studentPlan = plans.find(p => p.studentId === currentStudentId) || { weeks: {}, obs: '' };
    
    const tbody = document.getElementById('admin-planning-body');
    tbody.innerHTML = '';
    
    const days = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
    
    for(let w=1; w<=4; w++) {
        let row = `<tr><td>S${w}</td>`;
        days.forEach(day => {
            const key = `w${w}_${day}`;
            const val = studentPlan.weeks[key] || '';
            row += `<td><input type="text" data-key="${key}" value="${val}" placeholder="..."></td>`;
        });
        row += '</tr>';
        tbody.innerHTML += row;
    }
    
    document.getElementById('monthly-plan-obs').value = studentPlan.obs || '';
}

function saveMonthlyPlan() {
    const inputs = document.querySelectorAll('#admin-planning-body input');
    const weeks = {};
    inputs.forEach(input => {
        weeks[input.dataset.key] = input.value;
    });
    
    const obs = document.getElementById('monthly-plan-obs').value;
    
    let plans = Store.getPlans();
    plans = plans.filter(p => p.studentId !== currentStudentId);
    plans.push({ studentId: currentStudentId, weeks, obs });
    Store.setPlans(plans);
    
    showToast('Planejamento Salvo!');
}

// --- FILE UPLOAD HELPER ---
function getBase64(file) {
    return new Promise((resolve, reject) => {
        if(file.size > 3000000) {
            alert('Arquivo muito grande! Máximo 3MB.');
            reject('File too large'); return;
        }
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

// --- EXERCISE LIBRARY ---
function openLibraryModal() {
    document.getElementById('library-modal').classList.remove('hidden');
    currentFile = null;
}
function closeLibraryModal() {
    document.getElementById('library-modal').classList.add('hidden');
    document.getElementById('form-create-lib-item').reset();
}

document.getElementById('lib-file-upload').addEventListener('change', async (e) => {
    if(e.target.files[0]) currentFile = await getBase64(e.target.files[0]);
});

document.getElementById('form-create-lib-item').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('lib-name').value;
    const valencia = document.getElementById('lib-valencia').value;
    const link = document.getElementById('lib-video-link').value;
    
    const newItem = { id: 'lib_' + Date.now(), name, valencia, video: link, file: currentFile };
    
    const lib = Store.getLibrary();
    lib.push(newItem);
    Store.setLibrary(lib);
    
    showToast('Salvo na biblioteca!');
    closeLibraryModal();
    renderLibraryAdmin();
});

function renderLibraryAdmin() {
    const list = document.getElementById('admin-library-list');
    const search = document.getElementById('lib-search').value.toLowerCase();
    const lib = Store.getLibrary().filter(i => i.name.toLowerCase().includes(search));
    
    list.innerHTML = '';
    lib.forEach(item => {
        let preview = '<div style="width:100%;height:100%;background:#333"></div>';
        if(item.file) preview = `<img src="${item.file}">`;
        else if(item.video && item.video.includes('youtu')) {
            const id = item.video.split('v=')[1]?.split('&')[0];
            preview = `<img src="https://img.youtube.com/vi/${id}/0.jpg">`;
        }
        
        list.innerHTML += `
            <div class="library-card">
                <div class="library-preview">${preview}</div>
                <button class="btn-del-lib" onclick="deleteLibItem('${item.id}')">x</button>
                <h4>${item.name}</h4>
                <span>${item.valencia || 'Geral'}</span>
            </div>`;
    });
}

function deleteLibItem(id) {
    if(!confirm('Apagar da biblioteca?')) return;
    const lib = Store.getLibrary().filter(i => i.id !== id);
    Store.setLibrary(lib);
    renderLibraryAdmin();
}

// --- WORKOUT BUILDER ---
function selectAdminDay(day) {
    currentAdminDay = day;
    document.querySelectorAll('.day-btn').forEach(b => b.classList.remove('active'));
    event.target.classList.add('active');
    document.getElementById('current-day-label').textContent = day.toUpperCase();
    loadAdminExercises();
}

function openExerciseModal() {
    document.getElementById('exercise-modal').classList.remove('hidden');
    const select = document.getElementById('select-lib-exercise');
    select.innerHTML = '<option value="">Selecione um exercício...</option>';
    Store.getLibrary().forEach(item => {
        select.innerHTML += `<option value="${item.id}">${item.name}</option>`;
    });
    currentFile = null;
}
function closeExerciseModal() { document.getElementById('exercise-modal').classList.add('hidden'); }

function fillExerciseFromLib() {
    const id = document.getElementById('select-lib-exercise').value;
    if(!id) return;
    const item = Store.getLibrary().find(i => i.id === id);
    if(item) {
        document.getElementById('ex-name').value = item.name;
        document.getElementById('ex-video').value = item.video || '';
        document.getElementById('ex-name').dataset.file = item.file || '';
    }
}

document.getElementById('ex-file-upload').addEventListener('change', async (e) => {
    if(e.target.files[0]) currentFile = await getBase64(e.target.files[0]);
});

document.getElementById('form-add-exercise').addEventListener('submit', (e) => {
    e.preventDefault();
    let fileToSave = currentFile;
    const libFile = document.getElementById('ex-name').dataset.file;
    if(!fileToSave && libFile) fileToSave = libFile;

    const newEx = {
        id: 'ex_' + Date.now(),
        studentId: currentStudentId,
        day: currentAdminDay,
        name: document.getElementById('ex-name').value,
        sets: document.getElementById('ex-sets').value,
        reps: document.getElementById('ex-reps').value,
        video: document.getElementById('ex-video').value,
        file: fileToSave,
        obs: document.getElementById('ex-obs').value
    };
    
    const workouts = Store.getWorkouts();
    workouts.push(newEx);
    Store.setWorkouts(workouts);
    
    closeExerciseModal();
    loadAdminExercises();
    document.getElementById('form-add-exercise').reset();
    showToast('Exercício adicionado!');
});

function loadAdminExercises() {
    const list = document.getElementById('admin-day-exercises');
    const exercises = Store.getWorkouts().filter(w => w.studentId === currentStudentId && w.day === currentAdminDay);
    list.innerHTML = '';
    
    if(exercises.length === 0) list.innerHTML = '<p style="text-align:center;color:grey">Vazio.</p>';
    
    exercises.forEach(ex => {
        list.innerHTML += `
            <div class="exercise-item">
                <div class="ex-info"><h4>${ex.name}</h4><small>${ex.sets} x ${ex.reps}</small></div>
                <div class="ex-actions"><button class="btn-del" onclick="deleteExercise('${ex.id}')"><i class="fas fa-trash"></i></button></div>
            </div>`;
    });
}

function deleteExercise(id) {
    if(!confirm('Excluir?')) return;
    const w = Store.getWorkouts().filter(i => i.id !== id);
    Store.setWorkouts(w);
    loadAdminExercises();
}

// --- ASSESSMENTS ---
async function handleAssessmentUpload(input) {
    if(input.files[0]) {
        const base64 = await getBase64(input.files[0]);
        let assess = Store.getAssessments();
        assess = assess.filter(a => a.studentId !== currentStudentId);
        assess.push({ studentId: currentStudentId, file: base64, name: input.files[0].name });
        Store.setAssessments(assess);
        showToast('Avaliação Enviada!');
        loadStudentExtras(currentStudentId);
    }
}

function loadStudentExtras(studentId) {
    // Assessment only (Plan is loaded by tab click)
    const assess = Store.getAssessments();
    const item = assess.find(a => a.studentId === studentId);
    const view = document.getElementById('current-assessment-view');
    if(item) {
        if(item.file.startsWith('data:application/pdf')) {
            view.innerHTML = `<a href="${item.file}" download="Avaliacao.pdf" class="btn-primary" style="display:block;text-align:center">Baixar PDF Atual</a>`;
        } else {
            view.innerHTML = `<img src="${item.file}" style="max-width:100%; border-radius:10px;">`;
        }
        document.getElementById('assessment-label').textContent = "Arquivo atual: " + item.name;
    } else {
        view.innerHTML = '';
        document.getElementById('assessment-label').textContent = "Clique para enviar PDF ou Imagem";
    }
}

// --- FEEDBACKS ---
async function handleFileSelect(input) {
    if(input.files[0]) {
        currentFile = await getBase64(input.files[0]);
        document.getElementById('file-preview-name').textContent = '📎 ' + input.files[0].name;
    }
}

document.getElementById('form-feedback').addEventListener('submit', (e) => {
    e.preventDefault();
    createFeedback(currentStudentId, document.getElementById('feedback-msg').value, currentFile, 'admin');
    e.target.reset();
    currentFile = null;
});

function createFeedback(sid, msg, file, author) {
    const f = Store.getFeedbacks();
    f.push({ id: 'fb_'+Date.now(), studentId: sid, msg, file, date: new Date().toISOString(), author });
    Store.setFeedbacks(f);
    if(author === 'admin') loadAdminFeedbacks(); else loadClientFeedbacks();
    showToast('Enviado!');
}

function loadAdminFeedbacks() {
    const list = document.getElementById('feedback-list-admin');
    const all = Store.getFeedbacks().filter(f => f.studentId === currentStudentId).reverse();
    list.innerHTML = '';
    all.forEach(fb => {
        list.innerHTML += `<div class="feedback-card"><p><b>${fb.author==='admin'?'Você':'Aluno'}:</b> ${fb.msg}</p>${fb.file?`<img src="${fb.file}" class="feedback-img">`:''}</div>`;
    });
}

// --- CLIENT LOGIC ---
function showClientTab(tab) {
    document.querySelectorAll('.client-view').forEach(v => v.classList.add('hidden'));
    document.getElementById(`client-view-${tab}`).classList.remove('hidden');
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    
    const tabs = ['treinos', 'planejamento', 'feedbacks'];
    const idx = tabs.indexOf(tab);
    if(idx !== -1) document.querySelectorAll('.nav-item')[idx].classList.add('active');

    if(tab === 'treinos') loadClientCalendar();
}

function loadClientExtras() {
    // 1. Assessment
    const assess = Store.getAssessments().find(a => a.studentId === currentUser.id);
    const area = document.getElementById('client-assessment-area');
    if(assess) {
        if(assess.file.startsWith('data:application/pdf')) {
            area.innerHTML = `<a href="${assess.file}" download="MinhaAvaliacao.pdf" class="btn-primary" style="display:block;text-align:center;background:var(--primary);color:black"><i class="fas fa-file-pdf"></i> Baixar Avaliação Física</a>`;
        } else {
            area.innerHTML = `<img src="${assess.file}" style="width:100%;border-radius:10px">`;
        }
    } else {
        area.innerHTML = '<p style="color:grey">Nenhuma avaliação disponível.</p>';
    }

    // 2. Planning Table
    const plans = Store.getPlans();
    const myPlan = plans.find(p => p.studentId === currentUser.id);
    const tbody = document.getElementById('client-planning-body');
    tbody.innerHTML = '';
    document.getElementById('client-plan-obs').textContent = myPlan ? (myPlan.obs ? `Obs: ${myPlan.obs}` : '') : '';

    if(!myPlan) {
        tbody.innerHTML = '<tr><td colspan="8">Planejamento não disponível.</td></tr>';
        return;
    }

    const days = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
    // Simulation: Calculate current week based on month day (1-7=W1, 8-14=W2...)
    const currentDay = new Date().getDate();
    const currentWeek = Math.ceil(currentDay / 7); 

    for(let w=1; w<=4; w++) {
        let row = `<tr style="${w===currentWeek ? 'background:rgba(0,230,118,0.1); border:1px solid var(--primary)' : ''}">`;
        row += `<td>S${w}</td>`;
        days.forEach(day => {
            const key = `w${w}_${day}`;
            const val = myPlan.weeks[key] || '-';
            row += `<td>${val}</td>`;
        });
        row += '</tr>';
        tbody.innerHTML += row;
    }
}

function loadClientCalendar() {
    const days = ['segunda','terca','quarta','quinta','sexta','sabado','domingo'];
    const container = document.querySelector('.horizontal-calendar');
    container.innerHTML = '';
    days.forEach(d => {
        const div = document.createElement('div');
        div.className = 'cal-day';
        div.innerHTML = `<span>${d.substring(0,3).toUpperCase()}</span>`;
        div.onclick = () => {
            document.querySelectorAll('.cal-day').forEach(x => x.classList.remove('active'));
            div.classList.add('active');
            loadClientWorkout(d);
        };
        container.appendChild(div);
    });
}

function loadClientWorkout(day) {
    const list = document.getElementById('client-workout-list');
    const w = Store.getWorkouts().filter(x => x.studentId === currentUser.id && x.day === day);
    list.innerHTML = '';
    if(w.length === 0) { list.innerHTML = '<p style="color:grey;text-align:center">Descanso.</p>'; return; }
    
    w.forEach(ex => {
        let media = '';
        if(ex.file) {
            media = `<div class="video-preview"><img src="${ex.file}"></div>`;
        } else if(ex.video && ex.video.includes('youtu')) {
            const id = ex.video.split('v=')[1]?.split('&')[0];
            media = `<div class="video-preview"><iframe src="https://www.youtube.com/embed/${id}"></iframe></div>`;
        }
        
        list.innerHTML += `
            <div class="workout-card">
                ${media}
                <div class="card-body">
                    <h4>${ex.name}</h4>
                    <div class="card-meta"><span>${ex.sets} Séries</span><span>${ex.reps}</span></div>
                    ${ex.obs?`<div class="card-obs">📝 ${ex.obs}</div>`:''}
                </div>
            </div>`;
    });
}

document.getElementById('form-client-feedback').addEventListener('submit', (e) => {
    e.preventDefault();
    createFeedback(currentUser.id, document.getElementById('client-feedback-msg').value, null, 'student');
    e.target.reset();
});

function loadClientFeedbacks() {
    const list = document.getElementById('client-feedback-list');
    const all = Store.getFeedbacks().filter(f => f.studentId === currentUser.id).reverse();
    list.innerHTML = '';
    all.forEach(fb => {
        list.innerHTML += `<div class="feedback-card"><p><b>${fb.author==='admin'?'Treinador':'Você'}:</b> ${fb.msg}</p></div>`;
    });
}

function showToast(msg, type) {
    const box = document.createElement('div');
    box.style.cssText = `position:fixed; top:20px; right:20px; background:${type==='error'?'#ff4757':'#00e676'}; color:${type==='error'?'white':'black'}; padding:15px; border-radius:8px; z-index:9999;`;
    box.textContent = msg;
    document.body.appendChild(box);
    setTimeout(()=>box.remove(), 3000);
}

// EXPORTS
window.showAdminView = showAdminView;
window.selectAdminDay = selectAdminDay;
window.openExerciseModal = openExerciseModal;
window.closeExerciseModal = closeExerciseModal;
window.logout = logout;
window.openStudentEditor = openStudentEditor;
window.openEditorTab = openEditorTab;
window.deleteExercise = deleteExercise;
window.handleFileSelect = handleFileSelect;
window.showClientTab = showClientTab;
window.toggleStudentStatus = toggleStudentStatus;
window.deleteCurrentStudent = deleteCurrentStudent;
window.openLibraryModal = openLibraryModal;
window.closeLibraryModal = closeLibraryModal;
window.fillExerciseFromLib = fillExerciseFromLib;
window.renderLibraryAdmin = renderLibraryAdmin;
window.deleteLibItem = deleteLibItem;
window.saveMonthlyPlan = saveMonthlyPlan;
window.handleAssessmentUpload = handleAssessmentUpload;
