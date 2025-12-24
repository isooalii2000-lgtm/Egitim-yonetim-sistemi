
# Öğrenme Yönetim Sistemi (LMS)

React (TypeScript) frontend ve Node.js/Express backend ile SQLite veritabanı kullanılarak oluşturulmuş tam kapsamlı bir Öğrenme Yönetim Sistemi.

## 📋 İçindekiler

1. [Proje Özeti](#proje-ozeti)
2. [Teknoloji Yığını](#teknoloji-yigini)
3. [Proje Yapısı](#proje-yapisi)
4. [Veritabanı Tasarımı](#veritabani-tasarimi)
5. [API Uç Noktaları](#api-uc-noktalari)
6. [Frontend Bileşenleri](#frontend-bilesenleri)
7. [Kimlik Doğrulama & Yetkilendirme](#kimlik-dogrulama--yetkilendirme)
8. [Nasıl Çalıştırılır](#nasil-calistirilir)
9. [Kullanıcı Rollerine Göre Özellikler](#kullanici-rollerine-gore-ozellikler)
10. [Kod Açıklaması](#kod-aciklamasi)

---

## 🎯 Proje Özeti

Bu Öğrenme Yönetim Sistemi (LMS), aşağıdakilere olanak tanıyan bir web uygulamasıdır:
- **Yöneticiler (Admin)**: Kullanıcıları, dersleri, kayıtları yönetebilir ve sistem istatistiklerini görebilir.
- **Öğretmenler**: Dersler, ödevler, sınavlar oluşturabilir ve ders içeriğini yönetebilir.
- **Öğrenciler**: Derslere kayıt olabilir, içeriği görüntüleyebilir, ödev gönderebilir ve notlarını takip edebilir.

Uygulama şu mimariyi izler:
- **Frontend** (React): Kullanıcı arayüzünü ve etkileşimleri yönetir.
- **Backend** (Express.js): RESTful API uç noktaları sağlar.
- **Veritabanı** (SQLite): Tüm uygulama verilerini saklar.

---

## 🛠 Teknoloji Yığını

### Frontend
| Teknoloji | Amaç |
|-----------|------|
| React 18 | UI Çatısı |
| TypeScript | Tip güvenli JavaScript |
| Tailwind CSS | Tasarım ve responsive yapı |
| React Router | İstemci tarafı yönlendirme |
| Vite | Derleme aracı ve geliştirme sunucusu |
| Lucide React | İkonlar |

### Backend
| Teknoloji | Amaç |
|-----------|------|
| Node.js | Çalışma zamanı ortamı |
| Express.js | Web çatısı |
| SQLite3 | Veritabanı |
| bcryptjs | Şifre hashleme |
| jsonwebtoken | JWT kimlik doğrulama |
| cors | Cross-origin kaynak paylaşımı |
| helmet | Güvenlik başlıkları |
| dotenv | Ortam yapılandırması |

---

## 📁 Proje Yapısı

```
User Management System/
├── src/                          # Frontend kaynak kodu
│   ├── components/               # React bileşenleri
│   │   ├── Giris.tsx            # Giriş sayfası
│   │   ├── KontrolPaneli.tsx    # Kenar çubuklu ana düzen
│   │   ├── GenelBakis.tsx       # İstatistikli kontrol paneli
│   │   ├── KullaniciYonetimi.tsx # Kullanıcı CRUD işlemleri
│   │   ├── DersYonetimi.tsx     # Ders CRUD işlemleri
│   │   ├── KayitYonetimi.tsx    # Öğrenci kayıtları
│   │   ├── DersIcerigi.tsx      # Ders materyalleri (videolar, PDFler)
│   │   ├── Odevler.tsx          # Ödev yönetimi
│   │   ├── Sinavlar.tsx         # Sınav yönetimi
│   │   ├── Notlar.tsx           # Not takibi
│   │   ├── Profil.tsx           # Kullanıcı profil ayarları
│   │   ├── UstBilgi.tsx         # Üst navigasyon çubuğu
│   │   └── KenarCubugu.tsx      # Yan menü
│   ├── context/
│   │   └── KimlikDogrulamaBaglami.tsx # Kimlik doğrulama durumu yönetimi
│   ├── services/
│   │   └── api-servisi.ts       # API servis katmanı
│   ├── Uygulama.tsx             # Yönlendirme içeren ana uygulama
│   ├── ana.tsx                  # Giriş noktası
│   └── index.css                # Global stiller
│
├── backend/                      # Backend kaynak kodu
│   ├── src/
│   │   ├── database/
│   │   │   ├── baglanti.js      # SQLite bağlantısı
│   │   │   ├── baslat.js        # Veritabanı ilklendirme
│   │   │   ├── sema.sql         # Tablo tanımları
│   │   │   └── veriler.sql      # Başlangıç demo verileri
│   │   ├── middleware/
│   │   │   ├── kimlik-dogrulama.ortakatman.js # JWT kimlik doğrulama ortakatmanı
│   │   │   └── dogrulama.ortakatman.js        # Girdi doğrulama
│   │   ├── routes/
│   │   │   ├── kimlik-dogrulama.js # Kimlik doğrulama uç noktaları
│   │   │   ├── kullanicilar.js     # Kullanıcı yönetimi uç noktaları
│   │   │   ├── dersler.js          # Ders uç noktaları
│   │   │   ├── kayitlar.js         # Kayıt uç noktaları
│   │   │   ├── icerik.js           # Ders içeriği uç noktaları
│   │   │   ├── odevler.js          # Ödev uç noktaları
│   │   │   ├── sinavlar.js         # Sınav uç noktaları
│   │   │   ├── notlar.js           # Not uç noktaları
│   │   │   └── genel-bakis.js      # Dashboard istatistikleri
│   │   └── sunucu.js            # Express sunucu kurulumu
│   ├── database/
│   │   └── lms.db               # SQLite veritabanı dosyası
│   ├── .env                     # Ortam değişkenleri
│   └── package.json             # Backend bağımlılıkları
│
├── package.json                  # Frontend bağımlılıkları
├── vite.config.ts               # Vite yapılandırması
├── tailwind.config.js           # Tailwind CSS yapılandırması
└── README.md                    # Bu dosya
```

---

## 🗄 Veritabanı Tasarımı

### Varlık İlişki Diyagramı (ERD)

```
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│    users     │       │   courses    │       │ enrollments  │
├──────────────┤       ├──────────────┤       ├──────────────┤
│ id (PK)      │       │ id (PK)      │       │ id (PK)      │
│ name         │◄──────│ teacher_id   │       │ student_id   │───►users
│ email        │       │ title        │◄──────│ course_id    │
│ password     │       │ description  │       │ enrolled_at  │
│ role         │       │ duration     │       │ status       │
│ status       │       │ status       │       └──────────────┘
│ created_at   │       │ created_at   │
└──────────────┘       └──────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│course_content│       │ assignments  │       │    exams     │
├──────────────┤       ├──────────────┤       ├──────────────┤
│ id (PK)      │       │ id (PK)      │       │ id (PK)      │
│ course_id    │       │ course_id    │       │ course_id    │
│ title        │       │ title        │       │ title        │
│ type         │       │ description  │       │ description  │
│ content      │       │ due_date     │       │ exam_date    │
│ created_by   │       │ total_points │       │ expiration_  │
│ created_at   │       │ created_at   │       │   date       │
└──────────────┘       └──────────────┘       │ duration     │
                                              │ total_points │
                                              └──────────────┘
                                              │                     │
                              ▼                     ▼
                       ┌──────────────┐       ┌──────────────┐
                       │ assignment_  │       │ exam_results │
                       │ submissions  │       ├──────────────┤
                       ├──────────────┤       │ id (PK)      │
                       │ id (PK)      │       │ exam_id      │
                       │ assignment_id│       │ student_id   │
                       │ student_id   │       │ score        │
                       │ submission_  │       │ submitted_at │
                       │   url        │       │ feedback     │
                       │ submitted_at │       └──────────────┘
                       │ grade        │
                       │ feedback     │
                       └──────────────┘

                       ┌──────────────┐
                       │    grades    │
                       ├──────────────┤
                       │ id (PK)      │
                       │ student_id   │
                       │ course_id    │
                       │ type         │
                       │ title        │
                       │ score        │
                       │ max_score    │
                       │ graded_date  │
                       └──────────────┘
```

### Veritabanı Tabloları

| Tablo | Açıklama |
|-------|----------|
| `users` | Tüm kullanıcı hesapları (admin, öğretmen, öğrenci) |
| `courses` | Öğretmen atamasıyla birlikte ders bilgileri |
| `enrollments` | Öğrencileri kayıtlı oldukları derslere bağlar |
| `course_content` | Ders materyalleri (videolar, PDF'ler, duyurular) |
| `assignments` | Son teslim tarihli ödev tanımları |
| `assignment_submissions` | Öğrenci ödev gönderimleri |
| `exams` | Sınav planlaması ve yapılandırması |
| `exam_results` | Öğrenci sınav puanları ve geri bildirimleri |
| `grades` | Tüm değerlendirmeler için birleşik not takibi |

---

## 🔌 API Uç Noktaları

### Kimlik Doğrulama (`/api/auth`)

| Metot | Uç Nokta | Açıklama | Yetki Gerekli |
|-------|----------|----------|---------------|
| POST | `/login` | Kullanıcı girişi, JWT token döner | Hayır |
| POST | `/logout` | Kullanıcı çıkışı | Evet |
| GET | `/me` | Mevcut kullanıcı profilini getir | Evet |
| PUT | `/profile` | Kullanıcı profilini güncelle | Evet |

### Kullanıcılar (`/api/users`)

| Metot | Uç Nokta | Açıklama | Yetki Gerekli |
|-------|----------|----------|---------------|
| GET | `/` | Tüm kullanıcıları listele | Admin |
| GET | `/:id` | ID'ye göre kullanıcı getir | Admin |
| POST | `/` | Yeni kullanıcı oluştur | Admin |
| PUT | `/:id` | Kullanıcı güncelle | Admin |
| DELETE | `/:id` | Kullanıcı sil | Admin |
| PATCH | `/:id/reset-password` | Kullanıcı şifresini sıfırla | Admin |

### Dersler (`/api/courses`)

| Metot | Uç Nokta | Açıklama | Yetki Gerekli |
|-------|----------|----------|---------------|
| GET | `/` | Tüm dersleri listele | Evet |
| GET | `/:id` | ID'ye göre ders getir | Evet |
| POST | `/` | Yeni ders oluştur | Admin/Öğretmen |
| PUT | `/:id` | Ders güncelle | Admin/Öğretmen |
| DELETE | `/:id` | Ders sil | Admin |

### Kayıtlar (`/api/enrollments`)

| Metot | Uç Nokta | Açıklama | Yetki Gerekli |
|-------|----------|----------|---------------|
| GET | `/` | Tüm kayıtları listele | Evet |
| POST | `/` | Kayıt oluştur | Admin |
| DELETE | `/:id` | Kaydı sil | Admin |

### Ders İçeriği (`/api/content`)

| Metot | Uç Nokta | Açıklama | Yetki Gerekli |
|-------|----------|----------|---------------|
| GET | `/` | Tüm içeriği listele | Evet |
| POST | `/` | Yeni içerik ekle | Admin/Öğretmen |
| DELETE | `/:id` | İçerik sil | Admin/Öğretmen |

### Ödevler (`/api/assignments`)

| Metot | Uç Nokta | Açıklama | Yetki Gerekli |
|-------|----------|----------|---------------|
| GET | `/` | Tüm ödevleri listele | Evet |
| POST | `/` | Ödev oluştur | Admin/Öğretmen |
| POST | `/:id/submit` | Ödev gönder | Öğrenci |
| DELETE | `/:id` | Ödev sil | Admin/Öğretmen |

### Sınavlar (`/api/exams`)

| Metot | Uç Nokta | Açıklama | Yetki Gerekli |
|-------|----------|----------|---------------|
| GET | `/` | Tüm sınavları listele | Evet |
| POST | `/` | Sınav oluştur | Admin/Öğretmen |
| DELETE | `/:id` | Sınav sil | Admin/Öğretmen |

### Notlar (`/api/grades`)

| Metot | Uç Nokta | Açıklama | Yetki Gerekli |
|-------|----------|----------|---------------|
| GET | `/` | Tüm notları listele | Evet |

### Genel Bakış (`/api/overview`)

| Metot | Uç Nokta | Açıklama | Yetki Gerekli |
|-------|----------|----------|---------------|
| GET | `/stats` | Kontrol paneli istatistiklerini getir | Evet |

---

## 🚀 Nasıl Çalıştırılır

Lütfen `NASIL_CALISTIRILIR.md` dosyasına bakın.

## 👥 Kullanıcı Rollerine Göre Özellikler

### Admin Özellikleri
1. **Kontrol Paneli** - Sistem geneli istatistikleri görüntüle
2. **Kullanıcı Yönetimi** - Kullanıcı oluştur, düzenle, sil; şifre sıfırla
3. **Ders Yönetimi** - Tüm dersler üzerinde tam kontrol
4. **Kayıt Yönetimi** - Tüm öğrenci kayıtlarını yönet
5. **İçerik Yönetimi** - Tüm ders içeriğine eriş
6. **Ödevler** - Tüm ödevleri görüntüle ve yönet
7. **Sınavlar** - Tüm sınavları yönet
8. **Notlar** - Tüm notları görüntüle
9. **Profil** - Kendi profilini güncelle

### Öğretmen Özellikleri
1. **Kontrol Paneli** - Kendi dersleri için istatistikleri görüntüle
2. **Ders Yönetimi** - Atanan dersleri yönet
3. **İçerik Yönetimi** - Kendi derslerine içerik ekle
4. **Ödevler** - Ödev oluştur
5. **Sınavlar** - Sınav oluştur
6. **Notlar** - Kendi öğrencileri için notları gör
7. **Profil** - Kendi profilini güncelle

### Öğrenci Özellikleri
1. **Kontrol Paneli** - Kişisel istatistikleri görüntüle
2. **Ders İçeriği** - Kayıtlı ders materyallerine eriş
3. **Ödevler** - Ödevleri görüntüle ve gönder
4. **Sınavlar** - Yaklaşan sınavları görüntüle
5. **Notlar** - Kendi notlarını görüntüle
6. **Profil** - Kendi profilini güncelle