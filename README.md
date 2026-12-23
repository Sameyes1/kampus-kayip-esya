# Kampüs Kayıp Eşya Bildirim Sistemi

BMB315 Web Programlama · 2026–2027 Güz · Dönem ödevi

**Öğrenci:** Ada Uzunpınar · **Numara:** 1240606063

Kampüste kaybolan veya bulunan eşyaların ilan olarak yayınlandığı, aranabildiği ve yönetici onayıyla sahibine teslim edildiği bir web uygulaması.

| | |
|---|---|
| **Ön yüz** | React 19 (Vite), React Router |
| **Arka yüz** | Node.js, Express 5 |
| **Veritabanı** | PostgreSQL |
| **Ek özellik** | Server-Sent Events (SSE) ile canlı güncellenen yönetici panosu |

## İçindekiler

1. [Özellikler](#özellikler)
2. [Ekran görüntüleri](#ekran-görüntüleri)
3. [Kurulum ve çalıştırma](#kurulum-ve-çalıştırma)
4. [Örnek kullanıcılar](#örnek-kullanıcılar)
5. [Veritabanı](#veritabanı)
6. [REST API](#rest-api)
7. [Güvenlik önlemleri](#güvenlik-önlemleri)
8. [Canlı yönetici panosu (SSE)](#canlı-yönetici-panosu-sse)
9. [Testler](#testler)
10. [Proje yapısı](#proje-yapısı)
11. [Bilinen sınırlamalar](#bilinen-sınırlamalar)
12. [Yapay zekâ aracı kullanımı](#yapay-zekâ-aracı-kullanımı)

## Özellikler

- **Kullanıcılar:** kayıt ve giriş (şifreler bcrypt ile hash'lenir, JWT ile oturum). Kayıt, `.env` içinde tanımlı kampüs e-posta alan adıyla sınırlandırılabilir.
- **İki rol:** `user` (ilan ekler, kendi ilanını düzenler/siler) ve `admin` (tüm ilanları yönetir, teslim kaydı oluşturur, panoyu görür).
- **İlanlar:** "Kaybettim" veya "Buldum" türünde ilan ekleme, düzenleme, silme; kategori, konum, tarih ve açıklama.
- **Liste işlemleri:** başlık/açıklama/konumda arama, kategori, tür ve duruma göre filtreleme, sayfalama (adres çubuğunda tutulur, geri tuşu çalışır).
- **Teslim kaydı:** yönetici, eşyayı teslim alan kullanıcıyı seçer ve notla birlikte kaydeder. İlan "Teslim edildi" durumuna geçer.
- **Canlı yönetici panosu:** sayaçlar ve olay akışı, sayfa yenilenmeden SSE ile güncellenir.
- **Arayüz:** semantik HTML5, duyarlı (mobil → masaüstü) tasarım, klavye ile kullanılabilir formlar, açık/koyu tema geçişi.

**Ekranlar:** giriş / kayıt · ilan listesi · ilan detayı · ilan ekleme/düzenleme · yönetici panosu.

## Ekran görüntüleri

| | |
|---|---|
| ![Giriş ekranı](docs/screenshots/01-giris.png)<br>**Giriş** | ![İlan listesi](docs/screenshots/02-liste.png)<br>**İlan listesi** (arama, filtre, sayfalama) |
| ![İlan detayı](docs/screenshots/03-detay.png)<br>**İlan detayı** | ![Yönetici panosu](docs/screenshots/04-pano.png)<br>**Canlı yönetici panosu (SSE)** |
| ![Açık tema](docs/screenshots/05-acik-tema.png)<br>**Açık tema** | |

## Kurulum ve çalıştırma

### Gereksinimler

- Node.js 20 veya üzeri
- PostgreSQL 14 veya üzeri (varsayılan port 5432)

### 1. Veritabanını oluştur

```powershell
psql -U postgres -c "CREATE DATABASE kayip_esya;"
```

### 2. Sunucuyu hazırla

```powershell
cd server
Copy-Item .env.example .env      # Linux/macOS: cp .env.example .env
```

`server/.env` dosyasını aç ve en az şu iki değeri düzenle:

- `DATABASE_URL`: içindeki `SIFRENIZ` yerine kendi `postgres` şifreni yaz.
- `JWT_SECRET`: uzun, rastgele bir metin yaz.

```powershell
npm install
npm run migrate      # tabloları oluşturur (server/migrations/*.sql)
npm run seed         # kategorileri, örnek kullanıcıları ve örnek ilanları ekler
npm run dev          # API: http://localhost:4000
```

### 3. İstemciyi çalıştır (ikinci terminal)

```powershell
cd client
npm install
npm run dev          # Uygulama: http://localhost:5173
```

Vite, `/api` isteklerini otomatik olarak `localhost:4000`'deki sunucuya yönlendirir (`client/vite.config.js`).

### Ortam değişkenleri (`server/.env`)

| Değişken | Açıklama |
|---|---|
| `PORT` | API portu (varsayılan 4000) |
| `DATABASE_URL` | PostgreSQL bağlantı adresi |
| `JWT_SECRET` | JWT imzalama anahtarı (gizli tutulur, depoya girmez) |
| `JWT_EXPIRES_IN` | Oturum süresi (örn. `2h`) |
| `CLIENT_ORIGIN` | CORS için izin verilen istemci adresi |
| `ALLOWED_EMAIL_DOMAIN` | Kayıt için izin verilen e-posta alan adı; boş bırakılırsa kısıtlama yoktur |

### Komutlar

| Klasör | Komut | Ne yapar |
|---|---|---|
| `server` | `npm run dev` | Sunucuyu geliştirme modunda başlatır (nodemon) |
| `server` | `npm run migrate` | Bekleyen migration dosyalarını sırayla çalıştırır |
| `server` | `npm run seed` | Örnek veriyi ekler |
| `server` | `npm test` | Jest ile tüm testleri çalıştırır |
| `client` | `npm run dev` | İstemciyi geliştirme modunda başlatır |
| `client` | `npm run lint` | ESLint kontrolü |
| `client` | `npm run build` | Üretim derlemesi oluşturur |

## Örnek kullanıcılar

`npm run seed` komutuyla oluşturulur.

| Rol | E-posta | Şifre |
|---|---|---|
| Yönetici | `admin@kampus.edu.tr` | `Admin123!` |
| Kullanıcı | `ayse@kampus.edu.tr` | `Ogrenci123!` |

Yeni kayıtlar her zaman `user` rolüyle açılır. İstek gövdesinde `role` gönderilse bile yok sayılır.

## Veritabanı

Şema `server/migrations/001_init.sql` dosyasındadır. Veritabanının SQL metni olarak dökümü (şema + örnek veriler) `database/kayip_esya.sql` dosyasındadır. Veritabanını bu dosyayla da kurabilirsin:

```powershell
psql -U postgres -c "CREATE DATABASE kayip_esya;"
psql -U postgres -d kayip_esya -f database/kayip_esya.sql
```

Bu yol `npm run migrate` ve `npm run seed` komutlarının yerine geçer, ikisini birlikte çalıştırmana gerek yoktur.

`npm run migrate` komutu `server/migrations` klasöründeki `.sql` dosyalarını sırayla çalıştırır ve hangilerinin uygulandığını `schema_migrations` tablosunda tutar.

```
users ──< items >── categories
  │          │
  │          └──── handovers (item_id UNIQUE)
  └── handovers.receiver_id, handovers.admin_id
```

| Tablo | Önemli alanlar |
|---|---|
| `users` | `email` (benzersiz), `password_hash`, `role` (`admin` / `user`) |
| `categories` | `name` (benzersiz) |
| `items` | `user_id` → users, `category_id` → categories, `type` (`kayip` / `bulundu`), `status` (`acik` / `teslim_edildi`) |
| `handovers` | `item_id` → items (benzersiz: bir eşya bir kez teslim edilir), `receiver_id` → users, `admin_id` → users |

Bütünlük kuralları: kullanıcı silinirse ilanları da silinir (`CASCADE`); ilanı olan kategori ve teslim kaydı olan kullanıcı silinemez (`RESTRICT`). Tür, durum ve rol alanları `CHECK` kısıtlarıyla sınırlıdır. Liste sorguları için `items` üzerinde indeksler vardır.

## REST API

Tüm uç noktalar `/api` altındadır. Giriş gerektirenler `Authorization: Bearer <token>` başlığı bekler.

| Metot | Adres | Yetki | Durum kodları |
|---|---|---|---|
| POST | `/auth/register` | herkes | 201, 400 |
| POST | `/auth/login` | herkes | 200, 400, 401 |
| GET | `/auth/me` | giriş yapmış | 200, 401 |
| GET | `/categories` | giriş yapmış | 200, 401 |
| POST | `/categories` | admin | 201, 400, 401, 403 |
| DELETE | `/categories/:id` | admin | 204, 400, 401, 403, 404 |
| GET | `/items?q=&category=&type=&status=&page=&limit=` | giriş yapmış | 200, 400, 401 |
| GET | `/items/:id` | giriş yapmış | 200, 400, 401, 404 |
| POST | `/items` | giriş yapmış | 201, 400, 401 |
| PUT | `/items/:id` | ilan sahibi veya admin | 200, 400, 401, 403, 404 |
| DELETE | `/items/:id` | ilan sahibi veya admin | 204, 401, 403, 404 |
| POST | `/items/:id/handover` | admin | 201, 400, 401, 403, 404 |
| GET | `/admin/users?q=` | admin | 200, 401, 403 |
| GET | `/admin/stats` | admin | 200, 401, 403 |
| POST | `/admin/stream-token` | admin | 200, 401, 403 |
| GET | `/admin/stream?token=` | admin (akış anahtarı) | 200 (SSE), 401 |

Listeleme yanıtı: `{ data, page, limit, total, totalPages }`. Hata yanıtı: `{ error, details? }`.

## Güvenlik önlemleri

- **SQL Injection:** tüm sorgular parametrelidir (`$1, $2, …`); arama metnindeki `%` ve `_` karakterleri ayrıca etkisizleştirilir.
- **Girdi doğrulama (sunucu tarafı):** `express-validator` ile tür, uzunluk, biçim ve izin verilen değer kontrolleri; hatalı girdide `400`.
- **XSS:** React çıktıları otomatik kodlar; HTML hiçbir yerde `dangerouslySetInnerHTML` ile basılmaz. Sunucu da `helmet` ile güvenlik başlıkları ekler.
- **Şifreler:** bcrypt ile hash'lenir, 72 karakter sınırı uygulanır; hash'ler API yanıtlarında asla dönmez. Giriş hatasında e-posta veya şifrenin hangisinin yanlış olduğu belli edilmez.
- **Yetkilendirme:** rol kontrolü sunucudadır (`401` giriş yok, `403` yetki yok). Arayüzdeki gizlemeler yalnızca kolaylık içindir.
- **Rol yükseltme engeli:** kayıtta rol her zaman `user` atanır.
- **Gizli bilgiler:** `.env` dosyası `.gitignore` içindedir; depoda yalnızca `.env.example` bulunur.
- **İstek boyutu:** JSON gövdesi 100 KB ile sınırlıdır; liste `limit` değeri en fazla 50'dir.
- **SSE akış anahtarı:** canlı akış için normal oturum token'ı adres satırında taşınmaz. Yalnızca akışa özel, 60 saniye geçerli ayrı bir anahtar kullanılır; bu anahtar normal API oturumu olarak kabul edilmez.
- **Eşzamanlı teslim:** teslim işlemi bir transaction içindedir ve `SELECT … FOR UPDATE` ile kilitlenir; bir eşya iki kez teslim edilemez (`handovers.item_id` benzersizdir).

## Canlı yönetici panosu (SSE)

Ek özellik olarak yönetici panosu (`/admin`) Server-Sent Events ile sayfa yenilenmeden güncellenir.

- Sunucu, ilan oluşturma, güncelleme, silme ve teslim işlemlerinde bir olay yayınlar (`server/src/events.js`).
- Panonun bağlandığı `GET /api/admin/stream` uç noktası bu olayları bağlı tüm yöneticilere anında iletir.
- `EventSource` tarayıcıda `Authorization` başlığı gönderemediğinden, pano önce `POST /api/admin/stream-token` ile 60 saniyelik akış anahtarı alır ve bağlantıyı onunla kurar.
- Sunucu 10 saniyede bir `ping` olayı gönderir. Pano 25 saniye boyunca hiçbir şey duymazsa bağlantıyı ölü sayar, durum rozetini kırmızıya çevirir ve yeni anahtarla yeniden bağlanmayı dener.
- Bir olay geldiğinde sayaçlar `GET /api/admin/stats` ile yeniden okunur; ekrandaki rakamlar her zaman veritabanıyla tutarlıdır.

Panoyu denemek için yönetici hesabıyla giriş yapıp **Pano** sayfasını açın, ikinci bir pencerede normal kullanıcıyla ilan ekleyin, düzenleyin, silin veya yönetici hesabıyla bir ilanı teslim edin.

## Testler

```powershell
cd server
npm test
```

Jest ve Supertest ile yazılmış testler vardır (kimlik doğrulama, ilan listeleme/ekleme/düzenleme/silme, rol kontrolleri, teslim kaydı, kullanıcı arama, istatistikler, SSE akışı ve akış anahtarı). Testler PostgreSQL bağlantısını ve bcrypt'i sahte (mock) nesnelerle değiştirir. Bu sayede hızlı çalışır ve veritabanına dokunmaz; kapsamları yetkilendirme, doğrulama, durum kodları, olay akışı ve sorguların parametreli olmasıdır.

## Proje yapısı

```
.
├── client/                 React (Vite) istemcisi
│   └── src/
│       ├── api.js          tüm HTTP istekleri
│       ├── auth/           oturum yönetimi
│       ├── components/     Layout, ProtectedRoute, ItemCard, HandoverForm, ThemeToggle
│       └── pages/          Login, Register, ItemList, ItemDetail, ItemForm, AdminDashboard
└── server/                 Express API
    ├── migrations/         SQL şema dosyaları
    ├── src/
    │   ├── controllers/    iş mantığı
    │   ├── routes/         adresler ve doğrulama kuralları
    │   ├── middleware/     kimlik doğrulama, yetki, doğrulama, hata yönetimi
    │   ├── db/             bağlantı havuzu, migrate ve seed betikleri
    │   └── events.js       SSE için olay yayıncısı
    └── tests/              Jest testleri
```

## Bilinen sınırlamalar

- **Kayıt ekranı:** gerçek bir kampüs sisteminde hesaplar okul tarafından açılır ve giriş merkezi bir sistemle (SSO) yapılır. Bu ödevde böyle bir altyapı olmadığı için kayıt ekranı kullanılmıştır; kampüs alan adı kısıtı bunu kısmen dengeler. E-posta doğrulaması yoktur.
- **Token saklama:** JWT tarayıcıda `localStorage` içinde tutulur. Bu yöntem basittir, ancak bir XSS açığı olursa token çalınabilir; bunun için React'in çıktı kodlaması dışında HTML basılmaz.
- **Testler:** birim/entegrasyon testleri veritabanını sahte nesneyle değiştirir; gerçek veritabanıyla uçtan uca testler yazılmamıştır.
- **Dosya yükleme:** ilanlara fotoğraf eklenemez.

## Yapay zekâ aracı kullanımı

Bu projenin geliştirilmesinde Anthropic'in **Claude** yapay zekâ asistanından yararlandım. Kullanım şekli:

- Ödevi parçalara bölmek ve çalışma takvimi çıkarmak için,
- Veritabanı şemasını, API'yi, kimlik doğrulamayı, React ekranlarını, SSE panosunu ve testleri tasarlamak ve kodun büyük bölümünün taslağını yazmak için,
- Karşılaşılan hataları (örn. `psql` karakter kodlaması, testlerdeki zamanlama sorunu, SSE bağlantısının kopmasının algılanması) ayıklamak için.

Her adımı kendi bilgisayarımda çalıştırdım, tarayıcıda ve testlerle denedim, bulduğum sorunları asistana bildirerek düzelttirdim. Commit'leri kendi terminalimden, çalışmanın yapıldığı günlerde attım. Tasarım kararlarını açıklayabilecek durumdayım.
