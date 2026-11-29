// Supabase bağlantı
const SUPABASE_URL = 'https://qzvfnoldukqxmispvmeu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_5BFWTBTKC9nrRYDbSiRn3g_cgQkElhm';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Kullanıcı zaten giriş yapmışsa (ve şifre sıfırlama modunda değilse) direkt ana panele gönder
if (!window.location.hash.includes('type=recovery')) {
    supabaseClient.auth.getSession().then(({ data: { session } }) => {
        if (session) {
            window.location.href = 'index.html';
        }
    });
}

const showLoginBtn = document.getElementById('show-login-btn');
const showRegisterBtn = document.getElementById('show-register-btn');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authSubtitle = document.getElementById('auth-subtitle');

// Sekme Değiştirme
showLoginBtn.addEventListener('click', () => {
    showLoginBtn.classList.add('active');
    showRegisterBtn.classList.remove('active');
    loginForm.style.display = 'block';
    registerForm.style.display = 'none';
    authSubtitle.textContent = 'Finansal özgürlüğünü yönetmek için giriş yap.';
});

showRegisterBtn.addEventListener('click', () => {
    showRegisterBtn.classList.add('active');
    showLoginBtn.classList.remove('active');
    registerForm.style.display = 'block';
    loginForm.style.display = 'none';
    authSubtitle.textContent = 'Yeni bir FinTrack hesabı oluştur.';
});

// BULUTTA HESAP OLUŞTURMA (SIGN UP + E-POSTA DOĞRULAMA)
registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = registerForm.querySelector('button[type="submit"]');
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const errorEl = document.getElementById('reg-error');
    errorEl.textContent = '';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Hesap Oluşturuluyor...';

    const { data, error } = await supabaseClient.auth.signUp({
        email: email,
        password: password,
        options: {
            data: { full_name: name },
            // Kullanıcı maildeki linke tıkladığında yönlendirilecek canlı adres:
            emailRedirectTo: 'https://eceacun.github.io/FinTrack/index.html'
        }
    });

    submitBtn.disabled = false;
    submitBtn.textContent = 'Hesap Oluştur';

    if (error) {
        errorEl.style.color = '#ef4444';
        errorEl.textContent = 'Kayıt hatası: ' + error.message;
        return;
    }

    // E-posta doğrulama beklendiği için kullanıcıya yeşil onay mesajı göster
    errorEl.style.color = '#10b981';
    errorEl.textContent = 'FinTrack doğrulama bağlantısı e-posta adresinize gönderildi! Lütfen gelen kutunuzu (veya spam klasörünü) onaylayın.';
    registerForm.reset();
});


// BULUTTAN GİRİŞ YAPMA (SIGN IN)
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error');
    errorEl.textContent = '';

    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {
        errorEl.textContent = 'E-posta veya şifre hatalı!';
        return;
    }

    window.location.href = 'index.html';
});

// ŞİFRE SIFIRLAMA
const forgotPasswordLink = document.getElementById('forgot-password-link');
const backToLoginLink = document.getElementById('back-to-login-link');
const forgotPasswordForm = document.getElementById('forgot-password-form');
const newPasswordForm = document.getElementById('new-password-form');

if (forgotPasswordLink) {
    forgotPasswordLink.addEventListener('click', (e) => {
        e.preventDefault();
        loginForm.style.display = 'none';
        registerForm.style.display = 'none';
        forgotPasswordForm.style.display = 'block';
        authSubtitle.textContent = 'Şifreni sıfırlamak için e-posta adresini gir.';
    });
}

if (backToLoginLink) {
    backToLoginLink.addEventListener('click', (e) => {
        e.preventDefault();
        forgotPasswordForm.style.display = 'none';
        loginForm.style.display = 'block';
        authSubtitle.textContent = 'Finans yönetimin için giriş yap.'
    });
}

if (forgotPasswordForm) {
    forgotPasswordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('reset-email').value.trim();
        const msgEl = document.getElementById('reset-msg');
        const submitBtn = forgotPasswordForm.querySelector('button[type="submit"]');

        msgEl.textContent = '';
        submitBtn.disabled = true;
        submitBtn.textContent = 'Gönderiliyor...';

        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: 'https://eceacun.github.io/FinTrack/auth.html'
        });

        submitBtn.disabled = false;
        submitBtn.textContent = 'Sıfırlama Bağlantısı Gönder';

        if (error) {
            msgEl.style.color = '#ef4444';
            msgEl.textContent = 'Hata: ' + error.message;
            return;
        }
        msgEl.style.color = '#10b981';
        msgEl.textContent = 'Şifre sıfırlama bağlantısı e-posta adresinize gönderildi! Lütfen gelen kutunuzu kontrol edin.';
        forgotPasswordForm.reset();
    });
}

//Yeni şifreyi Supabase'e kaydet
if (newPasswordForm) {
    newPasswordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newPassword = document.getElementById('new-password').value;
        const msgEl = document.getElementById('new-pass-msg');

        const { error } = await supabaseClient.auth.updateUser({
            password: newPassword
        });
        if (error) {
            msgEl.style.color = '#ef4444';
            msgEl.textContent = 'Şifre güncellenemedi: ' + error.message;
            return;
        }
        msgEl.style.color = '#10b981';
        msgEl.textContent = 'Şifreniz başarıyla güncellendi! Yönlendiriliyorsunuz...';
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1500);
    });
}