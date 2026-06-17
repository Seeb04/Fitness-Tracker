function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerText = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'fadeOutToast 0.3s forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

const getLocalDateString = (date = new Date()) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const today = getLocalDateString();

function populateDateSelectors() {
    const selectors = ['weightDateSelect', 'mealDate', 'workoutDate'];
    selectors.forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;
        select.innerHTML = '';
        for (let i = 0; i < 7; i++) {
            const d = new Date(); d.setDate(d.getDate() - i);
            const ds = getLocalDateString(d);
            const opt = document.createElement('option'); opt.value = ds;
            opt.innerText = i === 0 ? "Today" : i === 1 ? "Yesterday" : formatFullDate(ds);
            select.appendChild(opt);
        }
    });
}

const setupCustomDateListener = (inputId, selectId, reloadFn = null) => {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener('change', (e) => {
        const val = e.target.value; if (!val) return;
        const select = document.getElementById(selectId);
        let exists = Array.from(select.options).some(o => o.value === val);
        if (!exists) {
            const opt = document.createElement('option'); opt.value = val; opt.innerText = formatFullDate(val);
            select.insertBefore(opt, select.firstChild);
        }
        select.value = val;
        if (reloadFn) reloadFn(val);
    });
};

setupCustomDateListener('weightDateCustom', 'weightDateSelect');
setupCustomDateListener('mealDateCustom', 'mealDate', (val) => loadMeals(val));
setupCustomDateListener('workoutDateCustom', 'workoutDate', (val) => {
    selectedDate = val;
    loadWorkouts();
});

function quickLogWeightPrompt() {
    const weight = prompt(`Enter your weight for today (${formatFullDate(today)}):`);
    if (weight && !isNaN(weight)) {
        fetch('/api/weight', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: currentUserId, date: today, weight: parseFloat(weight) }) })
            .then(res => res.json())
            .then(data => {
                if (data.status === "success") {
                    showToast("Weight logged!");
                    loadDashboardData();
                } else {
                    showToast(data.message || "Failed to log weight", "error");
                }
            })
            .catch(err => {
                console.error("Error logging weight:", err);
                showToast("Connection error", "error");
            });
    }
}

let currentUserId = parseInt(localStorage.getItem('selectedUserId')) || null;

let userStats = { bmr: 0, target: 0, goal: 'Maintain', current: {} };
let dailyTotals = { consumed: 0, burned: 0, pro: 0, carb: 0, fat: 0 };
let selectedDate = today;

let workoutHistory = [];
let activeRoutine = null;

let masterExercises = [];
let routineDayCount = 0;
let customRecipes = [];
let masterUserList = [];

let macroChartInstance = null;
let weightChartInstance = null;
let weeklyCalsChartInstance = null;
Chart.defaults.color = '#d4d4d8';
Chart.defaults.font.family = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

const routineTemplates = {
    'ppl': { name: "Classic PPL Split", days: [{ name: "Push Day", exercises: [{ name: "Barbell Bench Press", sets: 3, reps: "8-12" }, { name: "Incline Dumbbell Press", sets: 3, reps: "8-12" }, { name: "Overhead Press", sets: 3, reps: "10-12" }, { name: "Tricep Extensions", sets: 3, reps: "12-15" }] }, { name: "Pull Day", exercises: [{ name: "Barbell Row", sets: 3, reps: "8-10" }, { name: "Lat Pulldown", sets: 3, reps: "10-12" }, { name: "Bicep Curls", sets: 3, reps: "12-15" }] }, { name: "Leg Day", exercises: [{ name: "Barbell Squat", sets: 3, reps: "6-8" }, { name: "Romanian Deadlift", sets: 3, reps: "8-10" }, { name: "Lateral Raises", sets: 3, reps: "15-20" }] }] },
    'upper_lower': { name: "Upper / Lower Protocol", days: [{ name: "Upper Body", exercises: [{ name: "Barbell Bench Press", sets: 4, reps: "6-8" }, { name: "Barbell Row", sets: 4, reps: "6-8" }, { name: "Overhead Press", sets: 3, reps: "8-10" }, { name: "Lat Pulldown", sets: 3, reps: "10-12" }] }, { name: "Lower Body", exercises: [{ name: "Barbell Squat", sets: 4, reps: "5-8" }, { name: "Romanian Deadlift", sets: 3, reps: "8-10" }, { name: "Bicep Curls", sets: 3, reps: "10-12" }, { name: "Tricep Extensions", sets: 3, reps: "10-12" }] }] },
    'full_body': { name: "Full Body Foundation", days: [{ name: "Full Body A", exercises: [{ name: "Barbell Squat", sets: 3, reps: "8-10" }, { name: "Barbell Bench Press", sets: 3, reps: "8-10" }, { name: "Barbell Row", sets: 3, reps: "8-10" }, { name: "Overhead Press", sets: 3, reps: "10-12" }] }] }
};

function formatFullDate(dateStr) {
    if (!dateStr) return "---";
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const weekday = date.toLocaleDateString('en-GB', { weekday: 'long' });
    const month = date.toLocaleDateString('en-GB', { month: 'long' });
    return `${weekday}, ${d}, ${month}, ${y}`;
}

function switchTab(tabId, el) {
    const section = el.closest('.card');
    section.querySelectorAll('.tab-link').forEach(l => l.classList.remove('active'));
    section.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    el.classList.add('active');
    document.getElementById(tabId).classList.add('active');
}

function switchView(viewId, el) {
    document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const activeView = document.getElementById(viewId);
    activeView.classList.add('active');
    const cards = activeView.querySelectorAll('.animate-in');
    cards.forEach(card => { card.style.animation = 'none'; card.offsetHeight; card.style.animation = null; });
    el.classList.add('active');
    if (viewId === 'meals') loadMeals(selectedDate);
}

function updateNetDeficit() {
    const remaining = userStats.target - dailyTotals.consumed + dailyTotals.burned;
    const display = document.getElementById('netDeficitDisplay');
    const label = document.getElementById('netStatusLabel');
    const progressBar = document.getElementById('netDeficitProgressBar');
    const mathLabel = document.getElementById('netMathLabel');

    display.innerText = `${Math.abs(remaining)} kcal`;

    if (mathLabel) {
        mathLabel.innerText = `${userStats.target || 0} - ${dailyTotals.consumed || 0} + ${dailyTotals.burned || 0} = ${remaining}`;
    }

    let pct = 0;
    if (userStats.target > 0) {
        const netConsumed = dailyTotals.consumed - dailyTotals.burned;
        pct = (netConsumed / userStats.target) * 100;
        if (pct < 0) pct = 0;
        if (pct > 100) pct = 100;
    }
    if (progressBar) progressBar.style.width = `${pct}%`;

    if (remaining >= 0) {
        display.style.webkitTextFillColor = 'var(--success)';
        label.innerText = 'Budget Remaining';
        if (progressBar) progressBar.style.background = 'var(--success)';
    } else {
        display.style.webkitTextFillColor = 'var(--danger)';
        label.innerText = 'Over Daily Target';
        if (progressBar) progressBar.style.background = 'var(--danger)';
    }
}

function deleteEntry(id, type) {
    if (!confirm(`Are you sure you want to delete this ${type}?`)) return;
    fetch('/api/delete_entry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: currentUserId, entry_id: id, type: type }) })
        .then(() => {
            showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} removed`);
            if (type === 'meal') loadMeals(selectedDate);
            loadDashboardData();
        });
}

function togglePasscode(id) {
    const input = document.getElementById(id);
    const btn = input.nextElementSibling;
    if (input.type === "password") {
        input.type = "text";
        btn.innerText = "Hide";
    } else {
        input.type = "password";
        btn.innerText = "Show";
    }
}

function toggleAuthView(view) {
    document.getElementById('loginView').style.display = view === 'login' ? 'block' : 'none';
    document.getElementById('signupView').style.display = view === 'signup' ? 'block' : 'none';
}

function login() {
    const usernameInput = document.getElementById('authUsername').value.trim();
    const passcode = document.getElementById('authPasscode').value;
    if (!usernameInput || !passcode) return showToast("Enter username and passcode", "error");

    const matchedUser = masterUserList.find(u => u.Username.toLowerCase() === usernameInput.toLowerCase());
    if (!matchedUser) {
        return showToast(`Profile "${usernameInput}" not found.`, "error");
    }

    fetch('/api/users?action=login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: matchedUser.UserID, passcode: passcode })
    })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                currentUserId = data.data.UserID;
                localStorage.setItem('selectedUserId', currentUserId);
                document.getElementById('authOverlay').style.display = 'none';
                document.getElementById('headerUsername').innerText = data.data.Username;
                showToast("Welcome back, " + data.data.Username);
                loadDashboardData();
            } else {
                showToast(data.message, "error");
            }
        })
        .catch(err => {
            console.error("Login Error:", err);
            showToast("Connection error", "error");
        });
}

function signup() {
    const username = document.getElementById('signupUsername').value.trim();
    const passcode = document.getElementById('signupPasscode').value;
    if (!username || passcode.length !== 4) return showToast("Enter username and 4-digit passcode", "error");

    const p = { username: username, age: 25, weight: 70, height: 175, gender: 'M', goal: 'Maintain', bmr: 1700, target_calories: 2000, passcode: passcode };
    fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(p)
    })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                showToast("Profile created! Please login.");
                toggleAuthView('login');
                loadUserList(); // Refresh list after signup
            } else {
                showToast(data.message || "Signup failed", "error");
            }
        });
}

function logout() {
    currentUserId = null;
    localStorage.removeItem('selectedUserId');
    document.getElementById('authOverlay').style.display = 'flex';
    document.getElementById('authPasscode').value = '';
    document.getElementById('authUsername').value = '';
    document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
    document.getElementById('home').classList.add('active');
    showToast("Logged out successfully");
}

function loadUserList() {
    return fetch('/api/users')
        .then(res => res.json())
        .then(data => {
            if (data.status !== "success") {
                console.error("API Error:", data.message);
                return;
            }
            masterUserList = data.data || [];

            if (currentUserId) {
                const u = masterUserList.find(user => user.UserID === currentUserId);
                if (u) document.getElementById('headerUsername').innerText = u.Username;
                document.getElementById('authOverlay').style.display = 'none';
                loadDashboardData();
            } else {
                document.getElementById('authOverlay').style.display = 'flex';
            }
        })
        .catch(err => {
            console.error("Network error fetching users:", err);
            showToast("Failed to connect to database", "error");
        });
}

document.getElementById('btnNewUser').addEventListener('click', () => {
    currentUserId = null; localStorage.removeItem('selectedUserId');
    document.getElementById('profileForm').reset(); switchView('profile', document.querySelector('.header-profile-btn'));
});

function renderMacroChart() {
    const ctx = document.getElementById('macroChart').getContext('2d');
    if (macroChartInstance) macroChartInstance.destroy();

    let dataArr = [dailyTotals.pro, dailyTotals.carb, dailyTotals.fat];
    let colors = ['#14b8a6', '#a1a1aa', '#f43f5e'];
    let isNoData = false;
    let borderColors = ['transparent', 'transparent', 'transparent'];
    let borderDash = [];
    let borderWidth = 0;

    if (dailyTotals.pro === 0 && dailyTotals.carb === 0 && dailyTotals.fat === 0) {
        isNoData = true;
        dataArr = [1, 1, 1];
        colors = ['transparent', 'transparent', 'transparent'];
        borderColors = ['rgba(255,255,255,0.15)', 'rgba(255,255,255,0.15)', 'rgba(255,255,255,0.15)'];
        borderWidth = 2;
        borderDash = [5, 5];
    }

    const btnContainer = document.getElementById('macroEmptyBtnContainer');
    if (btnContainer) {
        btnContainer.style.display = isNoData ? 'block' : 'none';
    }

    const targetCals = userStats.target || 2000;
    const tPro = Math.round((targetCals * 0.3) / 4);
    const tCarb = Math.round((targetCals * 0.4) / 4);
    const tFat = Math.round((targetCals * 0.3) / 9);

    macroChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: isNoData ? ['Protein (0g)', 'Carbs (0g)', 'Fats (0g)'] : [`Protein (${dailyTotals.pro}/${tPro}g)`, `Carbs (${dailyTotals.carb}/${tCarb}g)`, `Fats (${dailyTotals.fat}/${tFat}g)`],
            datasets: [{
                data: dataArr,
                backgroundColor: colors,
                borderColor: borderColors,
                borderWidth: borderWidth,
                borderDash: borderDash,
                hoverOffset: 4
            }]
        },
        options: { responsive: true, maintainAspectRatio: false, cutout: '75%', plugins: { legend: { position: 'bottom', labels: { padding: 20, usePointStyle: true, boxWidth: 8 } }, tooltip: { enabled: !isNoData } } }
    });
}

function renderWeightChart(dates, weights) {
    const ctx = document.getElementById('weightChart').getContext('2d');
    if (weightChartInstance) weightChartInstance.destroy();

    const dayLabels = dates.map(d => {
        const parts = d.split(', ');
        return parts[0].substring(0, 3);
    });

    const gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, 'rgba(20, 184, 166, 0.4)');
    gradient.addColorStop(1, 'rgba(20, 184, 166, 0)');

    weightChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dayLabels,
            datasets: [{ label: 'Weight (kg)', data: weights, borderColor: '#14b8a6', backgroundColor: gradient, borderWidth: 3, fill: true, tension: 0.4, pointRadius: 4, pointHoverRadius: 6 }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: (tooltipItems) => {
                            return dates[tooltipItems[0].dataIndex];
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        maxTicksLimit: 7
                    }
                },
                y: { grid: { color: 'rgba(255, 255, 255, 0.05)' } }
            }
        }
    });
}

function addCustomExercise() {
    const name = document.getElementById('newExName').value;
    const muscle = document.getElementById('newExMuscle').value;
    if (!name || !muscle) return showToast("Name and Muscle Group required", "error");

    fetch('/api/workouts?action=add_exercise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, muscle_group: muscle })
    })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                showToast("Exercise created!");
                document.getElementById('newExName').value = '';
                document.getElementById('newExMuscle').value = '';
                fetchMasterExercises();
            } else {
                showToast(data.message, "error");
            }
        });
}

function fetchMasterExercises() {
    fetch('/api/workouts?action=exercises')
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                masterExercises = data.data;
            }
        });
}

function addRoutineDay(defaultName = '') {
    routineDayCount++; const dayId = routineDayCount;
    const container = document.getElementById('routineDaysContainer');

    const emptyState = container.querySelector('.architect-empty-state');
    if (emptyState) emptyState.remove();

    const dayDiv = document.createElement('div'); dayDiv.className = 'builder-day';
    dayDiv.innerHTML = `<h3>Day ${dayId} <button type="button" class="btn-delete" onclick="this.parentElement.parentElement.remove(); checkArchitectEmptyState();">X</button></h3>
        <input type="text" class="day-name-input" placeholder="e.g., Push Day" value="${defaultName}" required style="width: 100%; margin-bottom: 0.5rem;">
        <div id="exercises-for-day-${dayId}"></div>
        <button type="button" onclick="addExerciseToDay(${dayId})" style="background: #09090b; color: var(--text-light); font-size: 0.8rem; padding: 0.4rem;">+ Add Exercise</button>`;
    container.appendChild(dayDiv); if (!defaultName) addExerciseToDay(dayId); return dayId;
}

function checkArchitectEmptyState() {
    const container = document.getElementById('routineDaysContainer');
    if (container.children.length === 0) {
        container.innerHTML = `
        <div class="architect-empty-state" style="padding: 3rem; text-align: center; border: 2px dashed rgba(255,255,255,0.05); border-radius: 12px; color: var(--text-muted);">
            <div style="font-size: 2rem; margin-bottom: 1rem; opacity: 0.3;">🏋️‍♂️</div>
            <p>No days added to this protocol yet.</p>
            <p style="font-size: 0.85rem;">Click <strong>+ Add Day</strong> below to start building your training split.</p>
        </div>`;
    }
}

function addExerciseToDay(dayId, exName = '', sets = '', reps = '') {
    const exContainer = document.getElementById(`exercises-for-day-${dayId}`);
    const exDiv = document.createElement('div'); exDiv.className = 'builder-exercise';

    const groups = {};
    masterExercises.forEach(ex => {
        if (!groups[ex.MuscleGroup]) groups[ex.MuscleGroup] = [];
        groups[ex.MuscleGroup].push(ex);
    });

    let options = '<option value="">Select Movement...</option>';
    let targetExId = '';

    Object.keys(groups).sort().forEach(group => {
        options += `<optgroup label="${group}">`;
        groups[group].sort((a, b) => a.Name.localeCompare(b.Name)).forEach(ex => {
            options += `<option value="${ex.ExerciseID}">${ex.Name}</option>`;
            if (ex.Name === exName) targetExId = ex.ExerciseID;
        });
        options += `</optgroup>`;
    });

    exDiv.innerHTML = `<select class="ex-id" required style="flex: 2; padding: 0.5rem;">${options}</select>
        <input type="number" min="0" class="ex-sets" placeholder="Sets" value="${sets}" required style="flex: 1; padding: 0.5rem;">
        <input type="text" class="ex-reps" placeholder="Reps" value="${reps}" required style="flex: 1; padding: 0.5rem;">
        <button type="button" class="btn-delete" style="padding: 0.5rem;" onclick="this.parentElement.remove()">X</button>`;
    exContainer.appendChild(exDiv); if (targetExId) exContainer.lastElementChild.querySelector('.ex-id').value = targetExId;
}

document.getElementById('routineTemplateSelector').addEventListener('change', function (e) {
    const val = e.target.value; const container = document.getElementById('routineDaysContainer'); const nameInput = document.getElementById('routineName');
    container.innerHTML = ''; routineDayCount = 0; if (val === 'custom') { nameInput.value = ''; checkArchitectEmptyState(); return; }
    const tpl = routineTemplates[val]; nameInput.value = tpl.name;
    tpl.days.forEach(day => { const dayId = addRoutineDay(day.name); day.exercises.forEach(ex => { addExerciseToDay(dayId, ex.name, ex.sets, ex.reps); }); });
    showToast("Template loaded");
});

document.getElementById('routineBuilderForm').addEventListener('submit', function (e) {
    e.preventDefault(); if (!currentUserId) return showToast("Select profile", "error");
    const name = document.getElementById('routineName').value; const days = [];
    document.querySelectorAll('.builder-day').forEach(dayEl => {
        const dayName = dayEl.querySelector('.day-name-input').value; const exercises = [];
        dayEl.querySelectorAll('.builder-exercise').forEach(exEl => {
            exercises.push({ exercise_id: parseInt(exEl.querySelector('.ex-id').value), sets: parseInt(exEl.querySelector('.ex-sets').value), reps: exEl.querySelector('.ex-reps').value });
        });
        if (exercises.length > 0) days.push({ day_name: dayName, exercises: exercises });
    });
    fetch('/api/routines', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: currentUserId, routine_name: name, days: days }) })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                showToast("Protocol activated!");
                loadDashboardWidget();
            } else {
                showToast(data.message || "Failed to save protocol", "error");
            }
        })
        .catch(err => showToast("Connection error", "error"));
});

function quickLogWorkout(dayName) {
    const p = { user_id: currentUserId, date: today, category: dayName, duration: 60, calories: 300 };
    fetch('/api/workouts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                showToast(`${dayName} logged!`);
                loadDashboardData();
            } else {
                showToast(data.message || "Failed to log workout", "error");
            }
        })
        .catch(err => showToast("Connection error", "error"));
}

function loadDashboardWidget() {
    if (!currentUserId) return;
    const workoutCatSelect = document.getElementById('workoutCategory');
    workoutCatSelect.innerHTML = '<option value="Rest Day">Rest Day</option>';
    fetch(`/api/routines?user_id=${currentUserId}`).then(res => res.json()).then(data => {
        if (data.status === "success" && data.data) {
            activeRoutine = data.data;
            const r = data.data; document.getElementById('routineWidgetTitle').innerText = `Active Protocol: ${r.RoutineName}`;
            r.days.forEach(day => { workoutCatSelect.innerHTML += `<option value="${day.DayName}">${day.DayName}</option>`; });

            document.getElementById('routineName').value = r.RoutineName;
            const container = document.getElementById('routineDaysContainer');
            container.innerHTML = '';
            routineDayCount = 0;
            r.days.forEach(day => {
                const dayId = addRoutineDay(day.DayName);
                day.exercises.forEach(ex => {
                    addExerciseToDay(dayId, ex.ExerciseName, ex.TargetSets, ex.TargetReps);
                });
            });

            let nextDayIndex = 0;
            if (workoutHistory.length > 0) {
                const lastRoutineWorkout = workoutHistory.find(w => r.days.some(d => d.DayName === w.WorkoutCategory));
                if (lastRoutineWorkout) {
                    const lastDayIndex = r.days.findIndex(d => d.DayName === lastRoutineWorkout.WorkoutCategory);
                    nextDayIndex = (lastDayIndex + 1) % r.days.length;
                }
            }

            if (r.days.length > 0) {
                const s = r.days[nextDayIndex];
                workoutCatSelect.value = s.DayName;
                workoutCatSelect.dispatchEvent(new Event('change'));

                let html = `<h3>${s.DayName}</h3>`;
                s.exercises.forEach(ex => { html += `<div class="routine-item"><strong>${ex.ExerciseName}</strong><br>${ex.TargetSets} x ${ex.TargetReps}</div>`; });
                html += `<button onclick="quickLogWorkout('${s.DayName}')" style="margin-top: 1rem; background: var(--primary); color: white;">Quick Log Session</button>`;
                document.getElementById('routineWidget').innerHTML = html;
            }
        }
    });
}

document.getElementById('workoutCategory').addEventListener('change', function (e) {
    const val = e.target.value;
    const container = document.getElementById('trainingExercises');
    container.innerHTML = '';
    container.style.display = 'none';
    if (activeRoutine && val !== 'Rest Day') {
        const day = activeRoutine.days.find(d => d.DayName === val);
        if (day) {
            let html = '<strong>Target Exercises:</strong><br><br>';
            day.exercises.forEach(ex => {
                html += `
                <div class="builder-exercise" style="margin-bottom: 0.5rem; opacity: 0.9;">
                    <input type="text" value="${ex.ExerciseName}" readonly style="flex: 2; background: transparent; border: var(--border-subtle); color: var(--text-light); padding: 0.5rem;">
                    <div style="display: flex; gap: 0.3rem; flex: 1;">
                        <input type="text" value="${ex.TargetSets} sets" readonly style="width: 100%; background: transparent; border: var(--border-subtle); color: var(--text-muted); padding: 0.5rem; text-align: center;">
                        <input type="text" value="${ex.TargetReps} reps" readonly style="width: 100%; background: transparent; border: var(--border-subtle); color: var(--text-muted); padding: 0.5rem; text-align: center;">
                    </div>
                </div>`;
            });
            container.innerHTML = html;
            container.style.display = 'block';
        }
    }
});

function loadRecipes() {
    if (!currentUserId) return;
    fetch(`/api/recipes?user_id=${currentUserId}`).then(res => res.json()).then(data => {
        if (data.status === "success") {
            customRecipes = data.data; const s = document.getElementById('savedRecipeSelector');
            s.innerHTML = '<option value="">Select a saved meal...</option>';
            customRecipes.forEach(r => { s.innerHTML += `<option value="${r.RecipeID}">${r.RecipeName} (${r.Calories} kcal)</option>`; });
        }
    });
}

document.getElementById('savedRecipeSelector').addEventListener('change', function (e) {
    const val = e.target.value;
    if (!val) return;

    if (val.startsWith('recent-')) {
        const opt = e.target.options[e.target.selectedIndex];
        const r = JSON.parse(opt.dataset.mealData);
        document.getElementById('foodItem').value = r.FoodItem;
        document.getElementById('mealCals').value = r.Calories;
        document.getElementById('mealProtein').value = r.ProteinGrams;
        document.getElementById('mealCarbs').value = r.CarbsGrams;
        document.getElementById('mealFats').value = r.FatsGrams;
        showToast("Previous meal loaded");
    } else {
        const r = customRecipes.find(rc => rc.RecipeID === parseInt(val));
        if (r) {
            document.getElementById('foodItem').value = r.RecipeName;
            document.getElementById('mealCals').value = r.Calories;
            document.getElementById('mealProtein').value = r.ProteinGrams;
            document.getElementById('mealCarbs').value = r.CarbsGrams;
            document.getElementById('mealFats').value = r.FatsGrams;
            showToast("Recipe loaded");
        }
    }
});

document.getElementById('btnSaveAsRecipe').addEventListener('click', function () {
    const name = document.getElementById('foodItem').value; const cals = document.getElementById('mealCals').value;
    if (!name || !cals) return showToast("Name and Calories required", "error");
    const payload = { user_id: currentUserId, recipe_name: name, calories: parseInt(cals), protein: parseInt(document.getElementById('mealProtein').value || 0), carbs: parseInt(document.getElementById('mealCarbs').value || 0), fats: parseInt(document.getElementById('mealFats').value || 0) };
    fetch('/api/recipes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                showToast("Recipe saved");
                loadRecipes();
            } else {
                showToast(data.message || "Failed to save recipe", "error");
            }
        })
        .catch(err => showToast("Connection error", "error"));
});

document.getElementById('weightForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const val = document.getElementById('logWeightVal').value;
    const date = document.getElementById('weightDateSelect').value;
    fetch('/api/weight', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: currentUserId, date: date, weight: parseFloat(val) }) })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                showToast("Weight logged");
                loadDashboardData();
            } else {
                showToast(data.message || "Failed to log weight", "error");
            }
        })
        .catch(err => showToast("Connection error", "error"));
});

function loadWeightHistory() {
    if (!currentUserId) return;
    const range = document.getElementById('weightRangeSelector').value;
    fetch(`/api/weight?user_id=${currentUserId}&days=${range}`).then(res => res.json()).then(data => {
        if (data.status === "success") {
            const labels = data.data.map(w => formatFullDate(w.LogDate)).reverse();
            const weights = data.data.map(w => w.WeightKG).reverse();
            renderWeightChart(labels, weights);
        }
    });
}

document.getElementById('profileForm').addEventListener('submit', function (e) {
    e.preventDefault(); const getVal = (id) => document.getElementById(id).value || document.getElementById(id).placeholder;
    const p = { user_id: currentUserId, username: getVal('username'), age: parseInt(getVal('userAge')), weight: parseFloat(getVal('userWeight')), height: parseFloat(getVal('userHeight')), gender: document.getElementById('userGender').value, goal: document.getElementById('userGoal').value, manualTarget: document.getElementById('manualTarget').value };
    fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) }).then(() => { showToast("Profile synced"); loadUserList(); });
});

document.getElementById('mealForm').addEventListener('submit', function (e) {
    e.preventDefault(); const p = { user_id: currentUserId, date: document.getElementById('mealDate').value, food: document.getElementById('foodItem').value, calories: parseInt(document.getElementById('mealCals').value || 0), protein: parseInt(document.getElementById('mealProtein').value || 0), carbs: parseInt(document.getElementById('mealCarbs').value || 0), fats: parseInt(document.getElementById('mealFats').value || 0) };
    fetch('/api/meals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                showToast("Nutrition logged");
                selectedDate = p.date;
                loadMeals(selectedDate);
                loadDashboardData();
            } else {
                showToast(data.message || "Failed to log nutrition", "error");
            }
        })
        .catch(err => showToast("Connection error", "error"));
});

document.getElementById('workoutForm').addEventListener('submit', function (e) {
    e.preventDefault(); const p = { user_id: currentUserId, date: document.getElementById('workoutDate').value, category: document.getElementById('workoutCategory').value, duration: parseInt(document.getElementById('workoutDuration').value || 0), calories: parseInt(document.getElementById('workoutCals').value || 0) };
    fetch('/api/workouts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) })
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                showToast("Activity logged");
                loadDashboardData();
            } else {
                showToast(data.message || "Failed to log activity", "error");
            }
        })
        .catch(err => showToast("Connection error", "error"));
});

function loadMeals(targetDate = null) {
    if (!currentUserId) return;
    selectedDate = targetDate || today;
    document.getElementById('intakeHeader').querySelector('span').innerText = selectedDate === today ? "Today's Intake" : `Intake for ${formatFullDate(selectedDate)}`;
    fetch(`/api/meals?user_id=${currentUserId}&days=30`).then(res => res.json()).then(data => {
        const tbody = document.getElementById('mealTableBody'); tbody.innerHTML = '';
        if (selectedDate === today) { dailyTotals.consumed = 0; dailyTotals.pro = 0; dailyTotals.carb = 0; dailyTotals.fat = 0; }
        if (data.status === "success" && data.data) {
            const meals = data.data;
            meals.filter(m => m.LogDate === selectedDate).forEach(m => {
                if (selectedDate === today) { dailyTotals.consumed += m.Calories; dailyTotals.pro += m.ProteinGrams; dailyTotals.carb += m.CarbsGrams; dailyTotals.fat += m.FatsGrams; }
                tbody.innerHTML += `<tr><td>${formatFullDate(m.LogDate)}</td><td>${m.FoodItem}</td><td>${m.Calories}</td><td>${m.ProteinGrams}p / ${m.CarbsGrams}c / ${m.FatsGrams}f</td><td><button class="btn-delete" onclick="deleteEntry(${m.MealID}, 'meal')">Delete</button></td></tr>`;
            });

            const selector = document.getElementById('savedRecipeSelector');
            let recentGroup = selector.querySelector('optgroup[label="Recently Logged"]');
            if (!recentGroup) {
                recentGroup = document.createElement('optgroup');
                recentGroup.label = "Recently Logged";
                selector.appendChild(recentGroup);
            }
            recentGroup.innerHTML = '';
            const uniqueMeals = [];
            const seen = new Set();
            meals.forEach(m => {
                if (!seen.has(m.FoodItem) && uniqueMeals.length < 5) {
                    seen.add(m.FoodItem);
                    uniqueMeals.push(m);
                    const opt = document.createElement('option');
                    opt.value = `recent-${m.MealID}`;
                    opt.dataset.mealData = JSON.stringify(m);
                    opt.innerText = `${m.FoodItem} (${m.Calories} kcal)`;
                    recentGroup.appendChild(opt);
                }
            });

            renderWeeklyChart(meals); renderLoggedDays(meals);
        }
        if (selectedDate === today) { updateNetDeficit(); renderMacroChart(); }
    });
}

function renderWeeklyChart(allMeals) {
    const ctx = document.getElementById('weeklyCalsChart').getContext('2d');
    const totals = {}; const last7 = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const ds = getLocalDateString(d); last7.push(ds); totals[ds] = 0;
    }
    allMeals.forEach(m => { if (totals[m.LogDate] !== undefined) totals[m.LogDate] += m.Calories; });
    if (weeklyCalsChartInstance) weeklyCalsChartInstance.destroy();

    const target = userStats.target || 2000;

    weeklyCalsChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: last7.map(d => { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day).toLocaleDateString('en-GB', { weekday: 'short' }); }),
            datasets: [
                { label: 'Calories', data: last7.map(d => totals[d]), backgroundColor: last7.map(d => d === today ? '#14b8a6' : 'rgba(20, 184, 166, 0.3)'), borderRadius: 6, order: 2 },
                { label: 'Daily Target', data: last7.map(() => target), type: 'line', borderColor: 'rgba(255, 255, 255, 0.2)', borderDash: [5, 5], borderWidth: 1, pointRadius: 0, fill: false, order: 1 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' } }
            },
            onClick: (e, el) => { if (el.length > 0) loadMeals(last7[el[0].index]); }
        }
    });
}

function toggleProfileDropdown(e) {
    e.stopPropagation();
    document.querySelector('.dropdown-content').classList.toggle('show');
}

document.getElementById('btnToggleHistory').addEventListener('click', (e) => { e.stopPropagation(); const d = document.getElementById('loggedDaysDropdown'); d.style.display = d.style.display === 'none' ? 'block' : 'none'; });
document.addEventListener('click', () => {
    const d = document.getElementById('loggedDaysDropdown'); if (d) d.style.display = 'none';
    const p = document.querySelector('.dropdown-content'); if (p) p.classList.remove('show');
});
document.getElementById('loggedDaysDropdown').addEventListener('click', (e) => e.stopPropagation());

function renderLoggedDays(allMeals) {
    const container = document.getElementById('loggedDaysList'); container.innerHTML = '';
    [...new Set(allMeals.map(m => m.LogDate))].sort().reverse().forEach(date => {
        const btn = document.createElement('div'); btn.className = 'nav-link'; btn.style.margin = '0'; btn.style.fontSize = '0.85rem';
        btn.innerText = formatFullDate(date); btn.onclick = () => { loadMeals(date); document.getElementById('loggedDaysDropdown').style.display = 'none'; };
        if (date === selectedDate) btn.style.color = 'var(--primary)'; container.appendChild(btn);
    });
}

function loadWorkouts(days = null) {
    const url = `/api/workouts?user_id=${currentUserId}${days ? `&days=${days}` : ''}`;
    return fetch(url).then(res => res.json()).then(data => {
        const tbody = document.getElementById('workoutTableBody'); tbody.innerHTML = ''; if (!days) dailyTotals.burned = 0;
        if (data.status === "success" && data.data) {
            if (!days) workoutHistory = data.data;
            data.data.forEach(w => {
                if (!days && w.LogDate === today) dailyTotals.burned += w.CaloriesBurned;
                tbody.innerHTML += `<tr><td>${formatFullDate(w.LogDate)}</td><td>${w.WorkoutCategory}</td><td>${w.DurationMinutes}m</td><td>${w.CaloriesBurned}</td><td><button class="btn-delete" onclick="deleteEntry(${w.WorkoutID}, 'workout')">Delete</button></td></tr>`;
            });
        }
        updateNetDeficit();
        return data;
    });
}

async function loadDashboardData() {
    if (!currentUserId) return;
    const res = await fetch(`/api/users?user_id=${currentUserId}`);
    const data = await res.json();
    if (data.status === "success") {
        const u = data.data; userStats.bmr = u.CalculatedBMR; userStats.target = u.TargetCalories; userStats.goal = u.FitnessGoal;
        document.getElementById('displayGoal').innerText = u.FitnessGoal || "---";
        document.getElementById('displayBMR').innerText = (u.CalculatedBMR || 0) + " kcal";
        document.getElementById('displayMaintenance').innerText = Math.round((u.CalculatedBMR || 0) * 1.2) + " kcal";
        document.getElementById('displayTarget').innerText = (u.TargetCalories || 0) + " kcal";
        document.getElementById('username').value = u.Username || ""; document.getElementById('userAge').value = u.Age || "";
        document.getElementById('userWeight').value = u.WeightKG || ""; document.getElementById('userHeight').value = u.HeightCM || "";
        document.getElementById('userGender').value = u.Gender || "M"; document.getElementById('userGoal').value = u.FitnessGoal || "Maintain";
        document.getElementById('manualTarget').value = u.ManualCalorieTarget || ""; document.getElementById('logWeightVal').value = u.WeightKG || "";
        if (u.WeightKG && u.HeightCM) {
            const bmi = (u.WeightKG / ((u.HeightCM / 100) ** 2)).toFixed(1); document.getElementById('displayBMIVal').innerText = bmi;
            let s = "Normal", c = "var(--success)"; if (bmi < 18.5) { s = "Underweight"; c = "var(--text-muted)"; } else if (bmi >= 25 && bmi < 29.9) { s = "Overweight"; c = "orange"; } else if (bmi >= 30) { s = "Obese"; c = "var(--danger)"; }
            document.getElementById('bmiTooltip').innerText = s; document.getElementById('bmiTooltip').style.color = c;
        }
        loadMeals(selectedDate);
        await loadWorkouts();
        loadWeightHistory();
        loadDashboardWidget();
        loadRecipes();
    }
}
window.onload = () => { fetchMasterExercises(); loadUserList(); populateDateSelectors(); };
