# 💰 FinTrack — Kişisel Finans, Abonelik ve Taksit Yönetim Uygulaması

**FinTrack**, kullanıcıların gelir-gider akışlarını, düzenli aylık aboneliklerini ve taksitli borç planlarını tek bir merkezden takip edebilmelerini sağlayan modern, bulut senkronizasyonlu bir kişisel finans yönetim web uygulamasıdır.

🌐 **Canlı Uygulama (GitHub Pages):** [FinTrack'i Görüntüle](https://eceacun.github.io/FinTrack/)

---

## ✨ Öne Çıkan Özellikler

* **📊 Gerçek Zamanlı Finansal Özet (KPI Kartları):** Toplam bakiye, aylık gelir, aylık gider ve net tasarruf durumunun anlık hesaplanması.
* **📈 Dinamik Veri Görselleştirme (Chart.js):** Harcama kategorilerinin dağılımını gösteren halka (Doughnut) grafik ve aylık gelir-gider karşılaştırması sunan sütun (Bar) grafik.
* **🔄 Tekrarlayan Gelir & Abonelik Takibi:** Aylık sabit gelirlerin ve düzenli abonelik ödemelerinin otomatik döngüyle yönetilmesi.
* **💳 Taksitli Borç Yönetimi:** Taksit sayısı, aylık ödeme tutarı ve kalan toplam borç miktarının otomatik hesaplanması.
* **🔐 Güvenli Kimlik Doğrulama & Çoklu Cihaz Senkronizasyonu:** Supabase Auth entegrasyonu ile e-posta doğrulamalı kayıt/giriş sistemi ve cihazlar arası anlık veri senkronizasyonu.
* **🔍 Gelişmiş Arama, Filtreleme & CSV Dışa Aktarma:** İşlemler arasında kategori/tarih bazlı hızlı filtreleme ve finansal verileri `.csv` formatında bilgisayara indirme desteği.
* **🌓 Koyu / Açık Tema (Dark & Light Mode):** Kullanıcı tercihine göre tek tıkla değişebilen modern arayüz teması.

---

## 🛠️ Kullanılan Teknolojiler

* **Frontend:** HTML5, CSS3 (Custom Properties / Responsive Tasarım), Vanilla JavaScript (ES6+)
* **Veri Görselleştirme:** Chart.js
* **Backend & Veritabanı:** Supabase (PostgreSQL, Row Level Security - RLS Politikaları, Authentication)
* **E-posta & Bildirim Altyapısı:** SMTP Entegrasyonu (Resend / Brevo)
* **Yayınlama & Versiyon Kontrolü:** Git, GitHub, GitHub Pages

---

## 📂 Proje Yapısı

* `index.html` — Ana kontrol paneli ve arayüz iskeleti
* `login.html` — Kullanıcı giriş ve kayıt sayfası
* `style.css` — Koyu/Açık tema değişkenleri ve responsive stiller
* `app.js` — Finansal hesaplamalar, Chart.js grafikleri ve Supabase işlemleri
* `README.md` — Proje dokümantasyonu

---

## 🚀 Kurulum ve Çalıştırma

1. Repoyu klonlayın:
   `git clone https://github.com/eceacun/FinTrack.git`
2. Proje klasörüne gidin ve `index.html` dosyasını tarayıcınızda açın (veya VS Code **Live Server** eklentisi ile başlatın).

---

## 👩‍💻 Geliştirici

**Ece Acun**
* GitHub: [@eceacun](https://github.com/eceacun)
* E-posta: eceacun05@gmail.com
