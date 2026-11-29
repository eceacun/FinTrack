// =========================================================
// 0. SUPABASE BAĞLANTISI VE OTURUM KONTROLÜ
// =========================================================
const SUPABASE_URL = 'https://qzvfnoldukqxmispvmeu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_5BFWTBTKC9nrRYDbSiRn3g_cgQkElhm';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null;
let transactions = [];
let currentFilter = 'all';
let searchQuery = '';
let categoryChart = null;
let barChart = null;

// =========================================================
// 1. DOM ELEMANLARINI SEÇME
// =========================================================
const transactionForm = document.getElementById('transaction-form');
const transactionList = document.getElementById('transaction-list');
const netBalanceEl = document.getElementById('net-balance');
const totalIncomeEl = document.getElementById('total-income');
const totalExpenseEl = document.getElementById('total-expense');
const monthlySubsEl = document.getElementById('monthly-subs');
const remainingInstallmentsEl = document.getElementById('remaining-installments');
const currentDateEl = document.getElementById('current-date');
const themeToggleBtn = document.getElementById('theme-toggle');
const searchInput = document.getElementById('search-input');
const filterBtns = document.querySelectorAll('.filter-btn');
const exportCsvBtn = document.getElementById('export-csv-btn');
const navBtns = document.querySelectorAll('.nav-btn');
const tabContents = document.querySelectorAll('.tab-content');
const typeSelect = document.getElementById('type');
const installmentGroup = document.getElementById('installment-group');

// =========================================================
// 2. BULUTTAN VERİ ÇEKME (FETCH)
// =========================================================
async function loadTransactions() {
    const { data, error } = await supabaseClient
        .from('transactions')
        .select('*')
        .order('date', { ascending: false });

    if (error) {
        console.error('Veri çekme hatası:', error);
        return;
    }

    transactions = data.map(item => ({
        id: item.id,
        title: item.title,
        amount: parseFloat(item.amount),
        type: item.type,
        category: item.category,
        date: item.date,
        isRecurring: item.is_recurring,
        installmentInfo: item.installment_info,
        groupId: item.group_id
    }));

    renderUI();
}

// =========================================================
// 3. ARAYÜZÜ GÜNCELLEME VE HESAPLAMA MOTORU
// =========================================================
function renderUI() {
    let income = 0;
    let expense = 0;
    let recurringSubs = 0;
    let remainingInstallmentDebt = 0;

    const now = new Date();
    const endOfCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    transactions.forEach(item => {
        const itemDate = new Date(item.date);

        if (item.type === 'income') {
            income += item.amount;
        } else {
            if (item.installmentInfo && itemDate > endOfCurrentMonth) {
                remainingInstallmentDebt += item.amount;
            } else {
                expense += item.amount;
                if (item.isRecurring) {
                    recurringSubs += item.amount;
                }
            }
        }
    });

    const balance = income - expense;

    netBalanceEl.textContent = formatCurrency(balance);
    totalIncomeEl.textContent = `+${formatCurrency(income)}`;
    totalExpenseEl.textContent = `-${formatCurrency(expense)}`;
    monthlySubsEl.textContent = formatCurrency(recurringSubs);
    if (remainingInstallmentsEl) {
        remainingInstallmentsEl.textContent = formatCurrency(remainingInstallmentDebt);
    }

    renderTable();
    updateChart();
    renderSubscriptions();
    updateBarChart();
    if (typeof updateBudgetProgressBar === 'function') updateBudgetProgressBar();
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('tr-TR', {
        style: 'currency',
        currency: 'TRY'
    }).format(amount);
}

// =========================================================
// 4. TABLO OLUŞTURMA VE FİLTRELEME
// =========================================================
function renderTable() {
    transactionList.innerHTML = '';

    const now = new Date();
    const endOfCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const filteredData = transactions.filter(item => {
        const itemDate = new Date(item.date);

        // Henüz çekilmemiş gelecek taksitleri gizle
        if (item.installmentInfo && itemDate > endOfCurrentMonth) {
            return false;
        }

        const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.category.toLowerCase().includes(searchQuery.toLowerCase());

        if (currentFilter === 'all') return matchesSearch;
        if (currentFilter === 'subscription') return matchesSearch && item.isRecurring && item.type === 'expense';
        return matchesSearch && item.type === currentFilter;
    });

    if (filteredData.length === 0) {
        transactionList.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 30px; color: var(--text-muted);">
                    Kriterlere uygun işlem bulunamadı.
                </td>
            </tr>
        `;
        return;
    }

    filteredData.forEach(item => {
        const tr = document.createElement('tr');
        const isIncome = item.type === 'income';
        const sign = isIncome ? '+' : '-';
        const amountClass = isIncome ? 'text-income' : 'text-expense';

        const subBadge = item.isRecurring
            ? (isIncome
                ? `<span class="badge" style="background: var(--income-bg); color: var(--income); margin-left: 6px;">Düzenli Gelir</span>`
                : `<span class="badge sub-badge">Aylık Abonelik</span>`)
            : '';

        const installmentBadge = item.installmentInfo
            ? `<span class="badge" style="background: rgba(245, 158, 11, 0.15); color: #f59e0b; margin-left: 6px;">Taksitli</span>`
            : '';

        tr.innerHTML = `
            <td>
                <strong>${item.title}</strong>
                ${subBadge}
                ${installmentBadge}
            </td>
            <td><span class="badge">${item.category}</span></td>
            <td>${new Date(item.date).toLocaleDateString('tr-TR')}</td>
            <td class="${amountClass}" style="font-weight: 600;">${sign}${formatCurrency(item.amount)}</td>
            <td>
                <button class="btn-delete" onclick="deleteTransaction(${item.id})" title="Sil">
                    <i class='bx bx-trash'></i>
                </button>
            </td>
        `;
        transactionList.appendChild(tr);
    });
}

// =========================================================
// 5. KULLANICI ETKİLEŞİMLERİ (BULUTA KAYIT VE SİLME)
// =========================================================
if (typeSelect && installmentGroup) {
    typeSelect.addEventListener('change', () => {
        installmentGroup.style.display = typeSelect.value === 'expense' ? 'block' : 'none';
    });
}

transactionForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = document.getElementById('title').value.trim();
    const totalAmount = parseFloat(document.getElementById('amount').value);
    const type = document.getElementById('type').value;
    const category = document.getElementById('category').value;
    const baseDate = new Date(document.getElementById('date').value);
    const isRecurring = document.getElementById('is-recurring').checked;
    const installments = (type === 'expense' && document.getElementById('installments'))
        ? parseInt(document.getElementById('installments').value)
        : 1;

    const monthlyAmount = totalAmount / installments;
    const groupId = installments > 1 ? Date.now() : null;
    const rowsToInsert = [];

    for (let i = 0; i < installments; i++) {
        const installmentDate = new Date(baseDate);
        installmentDate.setMonth(baseDate.getMonth() + i);

        rowsToInsert.push({
            user_id: currentUser.id,
            title: installments > 1 ? `${title} (${i + 1}/${installments} Taksit)` : title,
            amount: monthlyAmount,
            type: type,
            category: category,
            date: installmentDate.toISOString().split('T')[0],
            is_recurring: installments > 1 ? false : isRecurring,
            installment_info: installments > 1 ? `${i + 1}/${installments}` : null,
            group_id: groupId
        });
    }

    const { error } = await supabaseClient.from('transactions').insert(rowsToInsert);
    if (error) {
        alert('Kayıt hatası: ' + error.message);
        return;
    }

    transactionForm.reset();
    if (installmentGroup) installmentGroup.style.display = 'block';
    document.getElementById('date').valueAsDate = new Date();
    await loadTransactions();
});

window.deleteTransaction = async function (id) {
    const targetItem = transactions.find(item => item.id === id);
    if (!targetItem) return;

    if (targetItem.groupId && confirm("Bu taksitli bir alışveriş. Gelecek aylardaki tüm taksitleri de silmek istiyor musunuz?")) {
        await supabaseClient.from('transactions').delete().eq('group_id', targetItem.groupId);
    } else {
        await supabaseClient.from('transactions').delete().eq('id', id);
    }

    await loadTransactions();
};

themeToggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark-theme');
    const isDark = document.body.classList.contains('dark-theme');

    themeToggleBtn.innerHTML = isDark
        ? `<i class='bx bx-sun'></i> <span>Aydınlık Mod</span>`
        : `<i class='bx bx-moon'></i> <span>Karanlık Mod</span>`;

    localStorage.setItem('fintrack_theme', isDark ? 'dark' : 'light');
    updateBarChart();
});

searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderTable();
});

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        renderTable();
    });
});

// =========================================================
// 6. CSV DIŞA AKTARMA & SPA SEKMELERİ
// =========================================================
exportCsvBtn.addEventListener('click', () => {
    if (transactions.length === 0) {
        alert('Dışa aktarılacak veri bulunamadı!');
        return;
    }

    let csvContent = "\uFEFFBaşlık;Tür;Kategori;Tarih;Tutar (TL);Abonelik mi?\n";
    transactions.forEach(t => {
        const typeText = t.type === 'income' ? 'Gelir' : 'Gider';
        const subText = t.isRecurring ? 'Evet' : 'Hayır';
        csvContent += `"${t.title}";"${typeText}";"${t.category}";"${t.date}";"${t.amount}";"${subText}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `FinTrack_Rapor_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
});

navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        navBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const targetTab = `tab-${btn.dataset.tab}`;
        tabContents.forEach(content => {
            content.style.display = content.id === targetTab ? 'block' : 'none';
        });
    });
});

// =========================================================
// 7. ABONELİK TAKVİMİ VE GRAFİKLER
// =========================================================
function renderSubscriptions() {
    const subsGrid = document.getElementById('subscription-cards-grid');
    const yearlyCostEl = document.getElementById('yearly-sub-cost');

    const subs = transactions.filter(t => t.isRecurring && t.type === 'expense');
    const totalMonthly = subs.reduce((sum, item) => sum + item.amount, 0);

    yearlyCostEl.textContent = `Yıllık Tahmini Maliyet: ${formatCurrency(totalMonthly * 12)}`;
    subsGrid.innerHTML = '';

    if (subs.length === 0) {
        subsGrid.innerHTML = `<p style="color: var(--text-muted);">Kayıtlı düzenli aboneliğiniz bulunmuyor.</p>`;
        return;
    }

    subs.forEach(sub => {
        const dayOfMonth = new Date(sub.date).getDate();
        const card = document.createElement('div');
        card.className = 'kpi-card';
        card.style.flexDirection = 'column';
        card.style.alignItems = 'flex-start';

        card.innerHTML = `
            <div style="display: flex; justify-content: space-between; width: 100%; align-items: center;">
                <strong>${sub.title}</strong>
                <span class="badge sub-badge">Her ayın ${dayOfMonth}. günü</span>
            </div>
            <h3 class="text-expense" style="margin: 8px 0;">${formatCurrency(sub.amount)} / ay</h3>
            <small style="color: var(--text-muted);">Yıllık etki: ${formatCurrency(sub.amount * 12)}</small>
        `;
        subsGrid.appendChild(card);
    });
}

function updateChart() {
    const ctx = document.getElementById('category-chart').getContext('2d');
    const now = new Date();
    const endOfCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const expenses = transactions.filter(t =>
        t.type === 'expense' && (!t.installmentInfo || new Date(t.date) <= endOfCurrentMonth)
    );
    const totalsByCategory = {};

    expenses.forEach(item => {
        totalsByCategory[item.category] = (totalsByCategory[item.category] || 0) + item.amount;
    });

    if (categoryChart) categoryChart.destroy();

    categoryChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(totalsByCategory),
            datasets: [{
                data: Object.values(totalsByCategory),
                backgroundColor: ['#3b82f6', '#8b5cf6', '#ef4444', '#f59e0b', '#10b981', '#64748b'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            cutout: '70%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#94a3b8', padding: 15, font: { size: 12 } }
                }
            }
        }
    });
}

function updateBarChart() {
    const ctx = document.getElementById('bar-comparison-chart').getContext('2d');
    const isDark = document.body.classList.contains('dark-theme');
    const textColor = isDark ? '#e2e8f0' : '#64748b';

    const now = new Date();
    const endOfCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const totalIncome = transactions.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
    const currentExpense = transactions
        .filter(t => t.type === 'expense' && (!t.installmentInfo || new Date(t.date) <= endOfCurrentMonth))
        .reduce((acc, t) => acc + t.amount, 0);
    const remainingDebt = transactions
        .filter(t => t.type === 'expense' && t.installmentInfo && new Date(t.date) > endOfCurrentMonth)
        .reduce((acc, t) => acc + t.amount, 0);

    if (barChart) barChart.destroy();

    barChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Toplam Gelir', 'Toplam Gider', 'Net Tasarruf', 'Kalan Taksit Borcu'],
            datasets: [{
                label: 'Tutar (₺)',
                data: [totalIncome, currentExpense, Math.max(0, totalIncome - currentExpense), remainingDebt],
                backgroundColor: ['#10b981', '#ef4444', '#3b82f6', '#f59e0b'],
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, ticks: { color: textColor }, grid: { color: 'rgba(148, 163, 184, 0.1)' } },
                x: { ticks: { color: textColor, font: { weight: '600' } }, grid: { display: false } }
            }
        }
    });
}

// =========================================================
// 8. UYGULAMAYI BAŞLATMA (INITIALIZATION)
// =========================================================
async function init() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session) {
        window.location.href = 'auth.html';
        return;
    }

    currentUser = session.user;
    document.getElementById('active-user-name').textContent =
        currentUser.user_metadata?.full_name || currentUser.email;

    document.getElementById('logout-btn').addEventListener('click', async () => {
        await supabaseClient.auth.signOut();
        window.location.href = 'auth.html';
    });

    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    currentDateEl.textContent = new Date().toLocaleDateString('tr-TR', options);
    document.getElementById('date').valueAsDate = new Date();

    if (localStorage.getItem('fintrack_theme') === 'dark') {
        document.body.classList.add('dark-theme');
        themeToggleBtn.innerHTML = `<i class='bx bx-sun'></i> <span>Aydınlık Mod</span>`;
    }

    await loadTransactions();
}

init();

// =========================================================
// 9. PROFİL YÖNETİMİ, AVATAR YÜKLEME VE BÜTÇE LİMİTİ
// =========================================================
const openProfileBtn = document.getElementById('open-profile-btn');
const closeProfileBtn = document.getElementById('close-profile-btn');
const profileModal = document.getElementById('profile-modal');
const profileForm = document.getElementById('profile-form');
const avatarUploadInput = document.getElementById('avatar-upload');
const modalAvatarPreview = document.getElementById('modal-avatar-preview');
const modalDefaultIcon = document.getElementById('modal-default-icon');
const sidebarAvatar = document.getElementById('sidebar-avatar');
const sidebarDefaultIcon = document.getElementById('sidebar-default-icon');
const resetAllDataBtn = document.getElementById('reset-all-data-btn');
const removeAvatarBtn = document.getElementById('remove-avatar-btn');
const removeBudgetBtn = document.getElementById('remove-budget-btn');

let selectedAvatarFile = null;
let isAvatarRemoved = false;
let userBudgetLimit = 0;

// Sayfa açıldığında kullanıcı profil bilgilerini ve avatarını yükle
async function loadUserProfileUI() {
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) return;

    const meta = user.user_metadata || {};
    const fullName = meta.full_name || user.email.split('@')[0];
    userBudgetLimit = Number(meta.budget_limit) || 0;

    document.getElementById('active-user-name').textContent = fullName;
    document.getElementById('profile-name').value = fullName;
    document.getElementById('profile-email').value = user.email;
    document.getElementById('profile-budget-limit').value = userBudgetLimit > 0 ? userBudgetLimit : '';

    if (meta.avatar_url) {
        sidebarAvatar.src = meta.avatar_url;
        sidebarAvatar.style.display = 'block';
        sidebarDefaultIcon.style.display = 'none';

        modalAvatarPreview.src = meta.avatar_url;
        modalAvatarPreview.style.display = 'block';
        modalDefaultIcon.style.display = 'none';
        if (removeAvatarBtn) removeAvatarBtn.style.display = 'inline-flex';
    } else {
        sidebarAvatar.style.display = 'none';
        sidebarDefaultIcon.style.display = 'block';

        modalAvatarPreview.style.display = 'none';
        modalDefaultIcon.style.display = 'block';
        if (removeAvatarBtn) removeAvatarBtn.style.display = 'none';
    }

    if (removeBudgetBtn) {
        removeBudgetBtn.style.display = userBudgetLimit > 0 ? 'inline-block' : 'none';
    }

    renderUI();
}

// Aylık Bütçe Limiti İlerleme Çubuğunu Güncelle
function updateBudgetProgressBar() {
    const container = document.getElementById('budget-progress-container');
    if (!container || userBudgetLimit <= 0) {
        if (container) container.style.display = 'none';
        return;
    }

    const expenseText = document.getElementById('total-expense')?.textContent || '0';
    const numericExpense = Math.abs(parseFloat(
        expenseText.replace(/[^0-9,-]+/g, '').replace(/\./g, '').replace(',', '.')
    )) || 0;

    const rawPercentage = Math.round((numericExpense / userBudgetLimit) * 100);
    const barWidth = Math.min(rawPercentage, 100);
    const bar = document.getElementById('budget-progress-bar');
    const text = document.getElementById('budget-progress-text');

    container.style.display = 'block';
    if (bar) {
        bar.style.width = `${barWidth}%`;
        if (numericExpense >= userBudgetLimit) {
            bar.style.backgroundColor = '#ef4444';
        } else if (barWidth >= 80) {
            bar.style.backgroundColor = '#f59e0b';
        } else {
            bar.style.backgroundColor = '#10b981';
        }
    }

    if (text) {
        text.textContent = `₺${numericExpense.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} / ₺${userBudgetLimit.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} (%${rawPercentage})`;
    }
}

// Modalı Aç / Kapat
if (openProfileBtn) {
    openProfileBtn.addEventListener('click', () => {
        selectedAvatarFile = null;
        isAvatarRemoved = false;
        document.getElementById('profile-new-password').value = '';
        document.getElementById('profile-status-msg').textContent = '';
        profileModal.style.display = 'flex';
    });
}

if (closeProfileBtn) {
    closeProfileBtn.addEventListener('click', () => {
        profileModal.style.display = 'none';
    });
}

if (profileModal) {
    profileModal.addEventListener('click', (e) => {
        if (e.target === profileModal) profileModal.style.display = 'none';
    });
}

// Fotoğraf seçildiğinde anında önizleme göster
if (avatarUploadInput) {
    avatarUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 10 * 1024 * 1024) {
            alert('Lütfen 10MB boyutundan küçük bir görsel seçin.');
            avatarUploadInput.value = '';
            return;
        }

        selectedAvatarFile = file;
        isAvatarRemoved = false;
        const reader = new FileReader();
        reader.onload = (ev) => {
            modalAvatarPreview.src = ev.target.result;
            modalAvatarPreview.style.display = 'block';
            modalDefaultIcon.style.display = 'none';
            if (removeAvatarBtn) removeAvatarBtn.style.display = 'inline-flex';
        };
        reader.readAsDataURL(file);
    });
}

// Fotoğrafı Kaldır butonuna tıklanınca
if (removeAvatarBtn) {
    removeAvatarBtn.addEventListener('click', () => {
        selectedAvatarFile = null;
        isAvatarRemoved = true;
        avatarUploadInput.value = '';
        modalAvatarPreview.src = '';
        modalAvatarPreview.style.display = 'none';
        modalDefaultIcon.style.display = 'block';
        removeAvatarBtn.style.display = 'none';
    });
}

// Limiti Kaldır butonuna tıklanınca
if (removeBudgetBtn) {
    removeBudgetBtn.addEventListener('click', () => {
        document.getElementById('profile-budget-limit').value = '';
        removeBudgetBtn.style.display = 'none';
    });
}

// Profil Değişikliklerini Supabase'e Kaydet
if (profileForm) {
    profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const saveBtn = document.getElementById('save-profile-btn');
        const statusMsg = document.getElementById('profile-status-msg');
        const newName = document.getElementById('profile-name').value.trim();
        const newBudget = parseFloat(document.getElementById('profile-budget-limit').value) || 0;
        const newPassword = document.getElementById('profile-new-password').value;

        saveBtn.disabled = true;
        saveBtn.innerHTML = "<i class='bx bx-loader-alt bx-spin'></i> Kaydediliyor...";
        statusMsg.textContent = '';

        const { data: { user } } = await supabaseClient.auth.getUser();
        let avatarUrl = isAvatarRemoved ? '' : (user.user_metadata?.avatar_url || '');

        if (selectedAvatarFile) {
            const fileExt = selectedAvatarFile.name.split('.').pop();
            const filePath = `${user.id}-${Date.now()}.${fileExt}`;

            const { error: uploadError } = await supabaseClient.storage
                .from('avatars')
                .upload(filePath, selectedAvatarFile, { upsert: true });

            if (uploadError) {
                statusMsg.style.color = '#ef4444';
                statusMsg.textContent = 'Fotoğraf yüklenemedi: ' + uploadError.message;
                saveBtn.disabled = false;
                saveBtn.innerHTML = "<i class='bx bx-check-circle'></i> Değişiklikleri Kaydet";
                return;
            }

            const { data: publicUrlData } = supabaseClient.storage
                .from('avatars')
                .getPublicUrl(filePath);

            avatarUrl = publicUrlData.publicUrl;
        }

        const updatePayload = {
            data: {
                full_name: newName,
                budget_limit: newBudget,
                currency: '₺',
                avatar_url: avatarUrl
            }
        };

        if (newPassword.length >= 6) {
            updatePayload.password = newPassword;
        }

        const { error: updateError } = await supabaseClient.auth.updateUser(updatePayload);

        saveBtn.disabled = false;
        saveBtn.innerHTML = "<i class='bx bx-check-circle'></i> Değişiklikleri Kaydet";

        if (updateError) {
            statusMsg.style.color = '#ef4444';
            statusMsg.textContent = 'Hata: ' + updateError.message;
            return;
        }

        statusMsg.style.color = '#10b981';
        statusMsg.textContent = 'Profil ve tercihler başarıyla güncellendi!';
        await loadUserProfileUI();

        setTimeout(() => {
            profileModal.style.display = 'none';
        }, 1000);
    });
}

// Tüm İşlem Geçmişini Sıfırla
if (resetAllDataBtn) {
    resetAllDataBtn.addEventListener('click', async () => {
        const confirmed = confirm('Tüm gelir, gider ve abonelik kayıtlarınız kalıcı olarak silinecek. Emin misiniz?');
        if (!confirmed) return;

        const { data: { user } } = await supabaseClient.auth.getUser();
        const { error } = await supabaseClient
            .from('transactions')
            .delete()
            .eq('user_id', user.id);

        if (error) {
            alert('Veriler silinirken hata oluştu: ' + error.message);
            return;
        }

        alert('Tüm işlem geçmişiniz temizlendi.');
        window.location.reload();
    });
}

// Sayfa yüklendiğinde profil bilgilerini başlat
loadUserProfileUI();
