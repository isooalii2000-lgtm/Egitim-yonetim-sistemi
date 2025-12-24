require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./baglanti');

console.log('🚀 LMS Veritabanı Başlatılıyor...\n');

// Şemayı koku ve çalıştır
const schemaPath = path.join(__dirname, 'sema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');

try {
  db.exec(schema);
  console.log('✅ Şema başarıyla oluşturuldu');
} catch (error) {
  console.error('❌ Şema oluşturma hatası:', error.message);
  process.exit(1);
}

// Başlangıç verileri için uygun bcrypt hashlerini oluştur
const password = 'password123';
const salt = bcrypt.genSaltSync(10);
const hash = bcrypt.hashSync(password, salt);

console.log(`\n📝 "password123" için şifre hashi oluşturuldu: ${hash}\n`);

// Başlangıç verilerini oku ve yer tutucu hashi gerçek hash ile değiştir
const seedPath = path.join(__dirname, 'veriler.sql');
let seedData = fs.readFileSync(seedPath, 'utf8');

// Yer tutucu hashi gerçek bcrypt hashi ile değiştir
seedData = seedData.replace(/\$2a\$10\$YH\/2Q5VxJQYoHxTv1TfCNuXiIBVqKMJWNM4Qnzj5\.VZH5aFWqC4Ky/g, hash);

try {
  db.exec(seedData);
  console.log('✅ Başlangıç verileri başarıyla eklendi');
} catch (error) {
  console.error('❌ Başlangıç verisi ekleme hatası:', error.message);
  process.exit(1);
}

// Verileri doğrula
const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
const courseCount = db.prepare('SELECT COUNT(*) as count FROM courses').get();
const enrollmentCount = db.prepare('SELECT COUNT(*) as count FROM enrollments').get();

console.log('\n📊 Veritabanı İstatistikleri:');
console.log(`   Kullanıcılar: ${userCount.count}`);
console.log(`   Dersler: ${courseCount.count}`);
console.log(`   Kayıtlar: ${enrollmentCount.count}`);

console.log('\n✨ Veritabanı başarıyla başlatıldı!');
console.log('\n📧 Demo Hesapları:');
console.log('   Yönetici: admin@lms.com / password123');
console.log('   Öğretmen: teacher@lms.com / password123');
console.log('   Öğrenci:  student@lms.com / password123');

db.close();
