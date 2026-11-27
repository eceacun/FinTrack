// =========================================================
// 0. OTURUM KONTROLÜ VE KULLANICI VERİ İZOLASYONU
// =========================================================
const activeUser = JSON.parse(localStorage.getItem('fintrack_active_user'));
if (!activeUser) {
    window.location.href = 'auth.html';
}

// Her kullanıcı için ayrı veri anahtarı
const STORAGE_KEY = `fintrack_data_${activeUser.email}`;

// =========================================================
// 1. MERKEZİ DURUM (STATE) VE VERİ YÖNETİMİ
// =========================================================
let transactions = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [
    { id: 101, title: 'Yazılım Staj Maaşı', amount: 18500, type: 'income', category: 'Maaş', date: '2026-11-01', isRecurring: false },
    { id: 102, title: 'Netflix Ultra HD', amount: 229.99, type: 'expense', category: 'Abonelik', date: '2026-11-05', isRecurring: true },
    { id: 103, title: 'Spotify Duo', amount: 79.99, type: 'expense', category: 'Abonelik', date: '2026-11-10', isRecurring: true },
    { id: 104, title: 'Haftalık Market', amount: 1450, type: 'expense', category: 'Market', date: '2026-11-15', isRecurring: false }
];

let currentFilter = 'all';
let searchQuery = '';
let categoryChart = null;
let barChart = null;

// =========================================================
// 2. DOM ELEMANLARINI SEÇME
// =========================================================
const transactionForm = document.getElementById('transaction-form');
const transactionList = document.getElementById('transaction-list');
const netBalanceEl = document.getElementById('net-balance');
const totalIncomeEl = document.getElementById('total-income');
const totalExpenseEl = document.getElementById('total-expense');
const monthlySubsEl = document.getElementById('monthly-subs');
const currentDateEl = document.getElementById('current-date');
const themeToggleBtn = document.getElementById('theme-toggle');
const searchInput = document.getElementById('search-input');
const filterBtns = document.querySelectorAll('.filter-btn');
const exportCsvBtn = document.getElementById('export-csv-btn');
const navBtns = document.querySelectorAll('.nav-btn');
const tabContents = document.querySelectorAll('.tab-content');
const remainingInstallmentsEl = document.getElementById('remaining-installments');
const typeSelect = document.getElementById('type');
const installmentGroup = document.getElementById('installment-group');

// Tür "Gelir" seçilirse taksit kutusunu gizle, "Gider" ise göster
typeSelect.addEventListener('change', () => {
    installmentGroup.style.display = typeSelect.value === 'expense' ? 'block' : 'none';
});


// =========================================================
// 3. ARAYÜZÜ GÜNCELLEME VE HESAPLAMA MOTORU
// =========================================================
function renderUI() {
    let income = 0;
    let expense = 0;
    let recurringSubs = 0;
    let remainingInstallmentDebt = 0;

    // Bugünün ay sonunu referans al (Bu ayki taksitler mevcut gidere, sonraki aylar kalan borca yazılır)
    const now = new Date();
    const endOfCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    transactions.forEach(item => {
        const itemDate = new Date(item.date);

        if (item.type === 'income') {
            income += item.amount;
        } else {
            // Eğer işlem gelecek aylara ait bir taksitse mevcut gidere değil "Kalan Taksit Borcu"na ekle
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
    remainingInstallmentsEl.textContent = formatCurrency(remainingInstallmentDebt);

    renderTable();
    updateChart();
    renderSubscriptions();
    updateBarChart();

    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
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

    // Mevcut ayın son gününü referans al (Gelecek aylardaki taksitleri gizlemek için)
    const now = new Date();
    const endOfCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const filteredData = transactions.filter(item => {
        const itemDate = new Date(item.date);

        // Eğer işlem gelecek aylara ait henüz çekilmemiş bir taksitse tabloda gösterme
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

        // 1. Düzenli Gelir veya Aylık Abonelik Rozeti
        const subBadge = item.isRecurring 
            ? (isIncome 
                ? `<span class="badge" style="background: var(--income-bg); color: var(--income); margin-left: 6px;">Düzenli Gelir</span>` 
                : `<span class="badge sub-badge">Aylık Abonelik</span>`)
            : '';

        // 2. Taksitli İşlem Rozeti (4. Adımdaki kod tam olarak buraya gelir)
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
// 5. KULLANICI ETKİLEŞİMLERİ (EVENT LISTENERS)
// =========================================================
transactionForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const title = document.getElementById('title').value.trim();
    const totalAmount = parseFloat(document.getElementById('amount').value);
    const type = document.getElementById('type').value;
    const category = document.getElementById('category').value;
    const baseDate = new Date(document.getElementById('date').value);
    const isRecurring = document.getElementById('is-recurring').checked;
    const installments = type === 'expense' ? parseInt(document.getElementById('installments').value) : 1;

    // Taksit sayısına göre tutarı böl ve her ay için ayrı kayıt oluştur
    const monthlyAmount = totalAmount / installments;
    const groupId = Date.now(); // Taksitleri birbirine bağlayan ortak ID

    for (let i = 0; i < installments; i++) {
        const installmentDate = new Date(baseDate);
        installmentDate.setMonth(baseDate.getMonth() + i); // Her taksit için 1 ay ileri at

        const newTransaction = {
            id: groupId + i,
            groupId: installments > 1 ? groupId : null,
            title: installments > 1 ? `${title} (${i + 1}/${installments} Taksit)` : title,
            amount: monthlyAmount,
            type: type,
            category: category,
            date: installmentDate.toISOString().split('T')[0],
            isRecurring: installments > 1 ? false : isRecurring,
            installmentInfo: installments > 1 ? `${i + 1}/${installments}` : null
        };

        transactions.unshift(newTransaction);
    }

    // Tarihe göre yeniden eskiye sırala
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    transactionForm.reset();
    installmentGroup.style.display = 'block';
    document.getElementById('date').valueAsDate = new Date();
    renderUI();
});


window.deleteTransaction = function(id) {
    // Önce silinmek istenen işlemi bul
    const targetItem = transactions.find(item => item.id === id);
    if (!targetItem) return;

    // Eğer işlem taksitli bir alışverişin parçasıysa (groupId varsa) tüm taksitleri sil
    if (targetItem.groupId) {
        if (confirm("Bu taksitli bir alışveriş. Gelecek aylardaki tüm taksitleri de silmek istiyor musunuz?")) {
            transactions = transactions.filter(item => item.groupId !== targetItem.groupId);
        } else {
            // Sadece bu ayki taksiti silmek isterse
            transactions = transactions.filter(item => item.id !== id);
        }
    } else {
        // Normal (tek çekim) işlemse doğrudan sil
        transactions = transactions.filter(item => item.id !== id);
    }

    renderUI();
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
// 6. VERİLERİ EXCEL / CSV OLARAK DIŞA AKTARMA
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

// =========================================================
// 7. SPA SEKME GEÇİŞLERİ (NAVIGATION)
// =========================================================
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
// 8. ABONELİK TAKVİMİ VE YILLIK MALİYET HESAPLAYICI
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

// =========================================================
// 9. DİNAMİK GRAFİK MOTORLARI (CHART.JS)
// =========================================================
function updateChart() {
    const ctx = document.getElementById('category-chart').getContext('2d');
    
    const now = new Date();
    const endOfCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    // Gelecek aylardaki taksitleri hariç tut
    const expenses = transactions.filter(t => 
        t.type === 'expense' && (!t.installmentInfo || new Date(t.date) <= endOfCurrentMonth)
    );
    const totalsByCategory = {};

    expenses.forEach(item => {
        totalsByCategory[item.category] = (totalsByCategory[item.category] || 0) + item.amount;
    });
    // ... fonksiyonun geri kalanı aynı kalacak


    if (categoryChart) {
        categoryChart.destroy();
    }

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
    
    // Sadece bu ay ve öncesine ait gerçekleşmiş giderler (13.459,98 TL)
    const currentExpense = transactions
        .filter(t => t.type === 'expense' && (!t.installmentInfo || new Date(t.date) <= endOfCurrentMonth))
        .reduce((acc, t) => acc + t.amount, 0);

    // Gelecek aylara ait kalan taksit borcu (25.000,00 TL)
    const remainingDebt = transactions
        .filter(t => t.type === 'expense' && t.installmentInfo && new Date(t.date) > endOfCurrentMonth)
        .reduce((acc, t) => acc + t.amount, 0);

    if (barChart) {
        barChart.destroy();
    }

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
                y: { 
                    beginAtZero: true, 
                    ticks: { color: textColor },
                    grid: { color: 'rgba(148, 163, 184, 0.1)' } 
                },
                x: { 
                    ticks: { color: textColor, font: { weight: '600' } },
                    grid: { display: false } 
                }
            }
        }
    });
}


// =========================================================
// 10. UYGULAMAYI BAŞLATMA (INITIALIZATION)
// =========================================================
function init() {
    // Kayıt olan kullanıcının adını ve soyadını sol alta yazdır
    document.getElementById('active-user-name').textContent = activeUser.name;

    // Çıkış Yap butonunu aktif et
    document.getElementById('logout-btn').addEventListener('click', () => {
        localStorage.removeItem('fintrack_active_user');
        window.location.href = 'auth.html';
    });

    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    currentDateEl.textContent = new Date().toLocaleDateString('tr-TR', options);

    document.getElementById('date').valueAsDate = new Date();

    if (localStorage.getItem('fintrack_theme') === 'dark') {
        document.body.classList.add('dark-theme');
        themeToggleBtn.innerHTML = `<i class='bx bx-sun'></i> <span>Aydınlık Mod</span>`;
    }

    renderUI();
}

init();
