// Okulun öğrenci/personel bilgi sistemini taklit eden örnek kullanıcılar.
// Gerçek kurulumda bu veri okulun LDAP/SSO servisinden gelir.
module.exports = [
  { username: '20210001', password: 'demo123', fullName: 'Ayşe Yılmaz', email: 'ayse.yilmaz@ogr.universite.edu.tr', role: 'student', department: 'Yazılım Mühendisliği', unitCode: null },
  { username: '20210002', password: 'demo123', fullName: 'Mehmet Kaya', email: 'mehmet.kaya@ogr.universite.edu.tr', role: 'student', department: 'Elektrik-Elektronik Mühendisliği', unitCode: null },
  { username: 'p1001', password: 'demo123', fullName: 'Dr. Zeynep Arslan', email: 'zeynep.arslan@universite.edu.tr', role: 'staff', department: 'Bilgisayar Mühendisliği', unitCode: null },
  { username: 'ogrisl.sorumlu', password: 'demo123', fullName: 'Fatma Demir', email: 'fatma.demir@universite.edu.tr', role: 'unit_manager', department: 'Öğrenci İşleri', unitCode: 'OGRISL' },
  { username: 'bilgiislem.sorumlu', password: 'demo123', fullName: 'Can Öztürk', email: 'can.ozturk@universite.edu.tr', role: 'unit_manager', department: 'Bilgi İşlem', unitCode: 'BILISL' },
  { username: 'yonetici', password: 'demo123', fullName: 'Sistem Yöneticisi', email: 'yonetici@universite.edu.tr', role: 'admin', department: 'Rektörlük', unitCode: null },
];
