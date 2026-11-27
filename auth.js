// Eğer kullanıcı zaten giriş yapmışsa direkt ana panele yönlendir
if (localStorage.getItem('fintrack_active_user')) {
    window.location.href = 'index.html';
}

const showLoginBtn = document.getElementById('show-login-btn');
const showRegisterBtn = document.getElementById('show-register-btn');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authSubtitle = document.getElementById('auth-subtitle');

// "Giriş Yap" sekmesine tıklandığında
if (showLoginBtn) {
    showLoginBtn.addEventListener('click', () => {
        showLoginBtn.classList.add('active');
        showRegisterBtn.classList.remove('active');
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
        authSubtitle.textContent = 'Finans yönetimin için giriş yap.';
    });
}

// "Kayıt Ol" sekmesine tıklandığında
if (showRegisterBtn) {
    showRegisterBtn.addEventListener('click', () => {
        showRegisterBtn.classList.add('active');
        showLoginBtn.classList.remove('active');
        registerForm.style.display = 'block';
        loginForm.style.display = 'none';
        authSubtitle.textContent = 'Yeni bir FinTrack hesabı oluştur.';
    });
}

// KAYIT OLMA İŞLEMİ
if (registerForm) {
    registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('reg-name').value.trim();
        const email = document.getElementById('reg-email').value.trim().toLowerCase();
        const password = document.getElementById('reg-password').value;
        const errorEl = document.getElementById('reg-error');

        const users = JSON.parse(localStorage.getItem('fintrack_users')) || [];

        if (users.some(u => u.email === email)) {
            errorEl.textContent = 'Bu e-posta adresi zaten kayıtlı!';
            return;
        }

        const newUser = { id: Date.now(), name, email, password };
        users.push(newUser);
        localStorage.setItem('fintrack_users', JSON.stringify(users));

        // Kayıt olduktan sonra otomatik giriş yap ve ana sayfaya yönlendir
        localStorage.setItem('fintrack_active_user', JSON.stringify(newUser));
        window.location.href = 'index.html';
    });
}

// GİRİŞ YAPMA İŞLEMİ
if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value.trim().toLowerCase();
        const password = document.getElementById('login-password').value;
        const errorEl = document.getElementById('login-error');

        const users = JSON.parse(localStorage.getItem('fintrack_users')) || [];
        const foundUser = users.find(u => u.email === email && u.password === password);

        if (!foundUser) {
            errorEl.textContent = 'E-posta veya şifre hatalı! Önce Kayıt Ol sekmesinden hesap oluşturun.';
            return;
        }

        localStorage.setItem('fintrack_active_user', JSON.stringify(foundUser));
        window.location.href = 'index.html';
    });
}
