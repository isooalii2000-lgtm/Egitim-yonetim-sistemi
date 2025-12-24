# Öğrenme Yönetim Sistemi (LMS) - Çalıştırma Kılavuzu

## Proje Hakkında

Bu proje, öğretmen, öğrenci ve yönetici rollerine sahip tam kapsamlı bir **Öğrenme Yönetim Sistemi (LMS)** uygulamasıdır.

**Teknolojiler:**
- **Frontend:** React + TypeScript + Tailwind CSS (Port: 3000)
- **Backend:** Node.js + Express + SQLite (Port: 3001)
- **Database:** SQLite

---

## Gereksinimler

Başlamadan önce bilgisayarınızda aşağıdakiler yüklü olmalıdır:

- **Node.js** (v16 veya üstü) - https://nodejs.org/
- **npm** (Node.js ile birlikte gelir)

### Kurulu olup olmadığını kontrol edin:
```bash
node --version
npm --version
```

---

##  Kurulum ve Çalıştırma

### **1. Proje Klasörüne Girin**
```bash
cd "User Management System"
```
### **2. Frontend Bağımlılıklarını Yükleyin**
```bash
npm install
```
### **3. Backend Klasörüne Girin ve Bağımlılıkları Yükleyin**
```bash
cd backend
npm install
```
### **4. Veritabanını İlkleyin**
```bash
npm run init-db
```

**Çıktısı şöyle görünmeli:**
```
 -LMS Veritabanı Başlatılıyor...
 -Şema başarıyla oluşturuldu
 -Başlangıç verileri başarıyla eklendi
 -Demo Hesapları:
   Yönetici: admin@lms.com / password123
   Öğretmen: teacher@lms.com / password123
   Öğrenci:  student@lms.com / password123
```

---

## Uygulamayı Çalıştırma

### **Seçenek 1: İki Ayrı Terminal Penceresinde (Önerilen)**

#### Terminal 1: Backend Sunucusu
```bash
cd backend
npm start
```

**Beklenen çıktı:**
```
 Sunucu çalışıyor: http://localhost:3001
 Ortam: development
```

#### Terminal 2: Frontend Sunucusu
```bash
cd ..
npm run dev
```

**Beklenen çıktı:**
```
VITE v... ready in ... ms

➜  Local:   http://localhost:3000/
```

---

## Giriş Yapma

Uygulama **http://localhost:3000** adresinde açılır.

### Demo Hesapları:

####  Admin (Yönetici)
- **Email:** `admin@lms.com`
- **Şifre:** `password123`
- **Yetkiler:** Tüm sisteme tam erişim

#### Öğretmen
- **Email:** `teacher@lms.com`
- **Şifre:** `password123`
- **Yetkiler:** Ders oluştur, ödev ver, not gir

#### Öğrenci
- **Email:** `student@lms.com`
- **Şifre:** `password123`
- **Yetkiler:** Dersler görüntüle, ödev gönder, notları kontrol et

---

## Temel Özellikler

### Admin Panel
- Kullanıcı yönetimi (oluştur, düzenle, sil)
- Ders yönetimi
- Öğrenci kayıtları
- Sistem istatistikleri

### Öğretmen Paneli
- Ders oluştur ve düzenle
- Ders içeriği yükleme (video, PDF, duyuru)
- Ödev oluştur ve puanla
- Sınav oluştur ve yönet
- Öğrenci notlarını gir

### Öğrenci Paneli
- Kayıtlı dersleri görüntüle
- Ders içeriğini erişim
- Ödev gönder
- Sınav katıl
- Notları kontrol et

---

## Sorun Giderme

### "Backend sunucusuna bağlanılamıyor"

**Çözüm 1:** Backend çalışıyor mu kontrol edin
```bash
netstat -ano | findstr :3001
```

Eğer sonuç boşsa, backend çalışmıyor demektir. Terminal 1'de backend başlatın.

**Çözüm 2:** Port 3001 başka bir programa tarafından kullanılıyor olabilir
```bash
# Tüm Node işlemlerini sonlandırın
taskkill /F /IM node.exe
```

Sonra tekrar başlatın.

### Giriş yapamıyorum (Geçersiz email veya şifre)

**Çözüm:** Veritabanı ilklendirilmemiş olabilir
```bash
cd backend
npm run init-db
npm start
```

### "Port 3000 zaten kullanılıyor"

```bash
taskkill /F /IM node.exe
```

### npm install hata veriyor

```bash
npm cache clean --force
npm install
```

---

## Proje Yapısı

```
User Management System/
├── backend/
│   ├── src/
│   │   ├── database/          # Veritabanı bağlantısı ve şema
│   │   ├── middleware/        # Kimlik doğrulama ve doğrulama
│   │   ├── routes/            # API uç noktaları
│   │   └── sunucu.js          # Ana sunucu dosyası
│   ├── package.json
│   └── README.md
├── src/
│   ├── components/            # React bileşenleri
│   ├── services/              # API servis katmanı
│   ├── context/               # Durum yönetimi (Context)
│   ├── Uygulama.tsx           # Ana uygulama bileşeni
│   └── ana.tsx                # Giriş noktası
├── package.json
├── vite.config.ts
└── tsconfig.json
```

---

## API Uç Noktaları

### Kimlik Doğrulama (`/api/auth`)
- `POST /login` - Giriş yap
- `GET /me` - Mevcut kullanıcı bilgisi
- `PUT /profile` - Profil güncelle

### Kullanıcılar (`/api/users`) - Admin Paneli
- `GET /` - Tüm kullanıcıları listele
- `POST /` - Yeni kullanıcı oluştur
- `PUT /:id` - Kullanıcı güncelle
- `DELETE /:id` - Kullanıcı sil

### Dersler (`/api/courses`)
- `GET /` - Dersleri listele
- `POST /` - Ders oluştur
- `PUT /:id` - Ders güncelle
- `DELETE /:id` - Ders sil

### Kayıtlar (`/api/enrollments`)
- `GET /` - Kayıtları listele
- `POST /` - Öğrenci kayıt et
- `DELETE /:id` - Kayıt sil

### Ödevler (`/api/assignments`)
- `GET /` - Ödevleri listele
- `POST /` - Ödev oluştur
- `POST /:id/submit` - Ödev gönder
- `POST /:id/grade` - Ödev puanla

---

## Veritabanı Tabloları

- **users** - Kullanıcılar (admin, öğretmen, öğrenci)
- **courses** - Dersler
- **enrollments** - Öğrenci-ders ilişkileri
- **course_content** - Ders materyalleri
- **assignments** - Ödevler
- **assignment_submissions** - Ödev gönderişleri
- **exams** - Sınavlar
- **exam_results** - Sınav sonuçları
- **grades** - Notlar

---

## Yardım ve Destek

### Terminal'de hata mesajı aldığınızda:

1. **Tam hata mesajını kopyalayın**
2. **Backend loglarını kontrol edin**
3. **Veritabanını yeniden oluşturun:**
   ```bash
   cd backend
   npm run init-db
   ```
