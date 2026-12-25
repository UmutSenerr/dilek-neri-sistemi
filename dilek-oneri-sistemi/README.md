# Üniversite Dilek ve Öneri Sistemi

Üniversite öğrenci ve personelinin okul yönetimine **talep, şikayet veya önerilerini** iletebildiği bir web platformu.
Kimlik doğrulama ve kullanıcı bilgileri okulun kimlik servisinden alınır; böylece sahte veya doğrulanmamış hesaplar
sisteme giremez ve her başvuru **ilgili birime otomatik** ulaşır.

> Bu depo bir portfolyo/örnek projedir. Okulun gerçek LDAP/SSO servisi yerine, aynı sözleşmeyi taklit eden küçük bir
> **sahte kimlik servisi** (`backend/src/mock-identity`) kullanılır.

## Özellikler

- **Okul hesabıyla giriş.** Kayıt (sign-up) yoktur. Hesap yalnızca okul servisi kullanıcıyı doğruladığında oluşur; ad, birim ve rol bilgisi her girişte okul servisinden güncellenir.
- **Sahte giriş koruması.** Başarısız girişler kullanıcı adı ve IP bazında sayılır, eşik aşılırsa geçici kilit (429) uygulanır. Hata mesajı, kullanıcının var olup olmadığını sızdırmaz.
- **Anonim başvuru, izlenebilirlik ile.** "Kimliğimi gizle" seçilirse birim sorumlusu adı görmez (geçmiş kayıtları dahil), ancak başvuru doğrulanmış hesaba bağlı kalır; yalnızca sistem yöneticisi kötüye kullanım incelemesinde görebilir.
- **Otomatik yönlendirme.** Her kategori bir birime bağlıdır; başvuru oluşturulunca ilgili birime atanır ve birime e-posta bildirimi gider. Yanlış yönlendirmeyi sistem yöneticisi düzeltebilir (geçmişe işlenir).
- **Rol bazlı erişim.** Öğrenci/personel yalnızca kendi başvurusunu, birim sorumlusu yalnızca kendi birimini, yönetici hepsini görür. Yetkisiz erişimde başvurunun varlığı bile belli edilmez (404).
- **Durum takibi.** Beklemede → İşlemde → Çözüldü / Reddedildi. Geçişler kurallıdır, reddetmek için gerekçe zorunludur, her değişiklik zaman çizelgesine yazılır ve başvuru sahibine e-posta gider.
- **Geri bildirim.** Çözülen başvuru için 1-5 puan ve yorum; birim bazında ortalama memnuniyet.

## Mimari

```
 React (Vite)  ──►  Express API  ──►  SQLite
                      │
                      └─►  Okul kimlik servisi (HTTP)   ← demoda: mock-identity
```

| Katman | Teknoloji |
|---|---|
| Arayüz | React, React Router, Vite |
| API | Node.js, Express 5, Joi, JWT, Helmet, Nodemailer |
| Veritabanı | SQLite (better-sqlite3) |
| Test | Jest, Supertest |

Kimlik servisi çağrıları `services/identityService.js` arkasında tutulur. LDAP/SSO'ya geçmek için yalnızca bu istemcinin değiştirilmesi yeterlidir.

## Çalıştırma

Gereksinim: Node.js 20+

```bash
npm run install:all
cp backend/.env.example backend/.env

# iki ayrı terminalde
npm run dev:api     # API :3001 + sahte okul servisi :4000
npm run dev:web     # arayüz :5173
```

Tarayıcıda http://localhost:5173 adresini açın.

### Demo hesapları (şifre: `demo123`)

| Kullanıcı adı | Rol |
|---|---|
| `20210001` | Öğrenci |
| `20210002` | Öğrenci |
| `p1001` | Personel |
| `bilgiislem.sorumlu` | Birim sorumlusu (Bilgi İşlem) |
| `ogrisl.sorumlu` | Birim sorumlusu (Öğrenci İşleri) |
| `yonetici` | Sistem yöneticisi |

İyi bir deneme akışı: öğrenciyle "İnternet ve Wi-Fi" konulu, kimliği gizli bir başvuru gönderin → `bilgiislem.sorumlu` ile girip işleme alın ve çözün (kimliğin gizli göründüğüne bakın) → öğrenciyle geri bildirim verin → `yonetici` ile birim değiştirmeyi deneyin.

## Testler

```bash
npm test
```

17 API testi; giriş ve kilitlenme, kayıt uç noktasının olmaması, rol/birim yetkileri, kimlik gizleme (geçmiş dahil), durum geçişleri, geri bildirim kuralları ve kimlik servisi kesintisi senaryolarını kapsar.

## API özeti

| Yöntem | Uç nokta | Açıklama |
|---|---|---|
| POST | `/api/auth/login` | Okul hesabıyla giriş, JWT döner |
| GET | `/api/auth/me` | Oturumdaki kullanıcı |
| GET | `/api/requests/meta` | Kategoriler ve birimler |
| POST | `/api/requests` | Başvuru oluştur (birime otomatik atanır) |
| GET | `/api/requests/mine` | Kendi başvurularım (sayfalı, durum filtreli) |
| GET | `/api/requests/:id` | Ayrıntı, geçmiş, geri bildirim, yetkiler |
| POST | `/api/requests/:id/feedback` | Çözülen başvuruyu puanla |
| GET | `/api/manage/requests` | Birimin/tüm başvurular (arama, filtre, sayfalama) |
| GET | `/api/manage/stats` | Durum sayıları ve memnuniyet ortalaması |
| PATCH | `/api/manage/requests/:id/status` | Durum güncelle (not ile) |
| PATCH | `/api/manage/requests/:id/unit` | Başka birime aktar (yalnızca yönetici) |

## Bilinen sınırlamalar ve yol haritası

- Kimlik servisi sahtedir; gerçek LDAP/SSO entegrasyonu yapılmamıştır.
- Giriş kilitleme sayaçları bellektedir; çok sunuculu kurulumda Redis gibi paylaşımlı bir depo gerekir.
- Bildirimler SMTP ayarlanmazsa konsola yazılır; kuyruk/yeniden deneme yoktur.
- Dosya eki, çok dillilik ve raporlama ekranları yoktur.
- Üretimde `JWT_SECRET` mutlaka değiştirilmeli ve HTTPS arkasında çalıştırılmalıdır.

## Lisans

MIT
