# ahmetaltun.cumhuriyet.edu.tr

Vite + TypeScript ile yazılmış statik kişisel site. PHP yok.

## Komutlar

```bash
npm run dev      # yerel geliştirme (http://localhost:5173)
npm run deploy   # derle ve FTP ile sunucuya yükle
```

FTP bilgileri `.deploy.env` dosyasında (git'e girmez). Sunucu TLS desteklemiyor, bağlantı düz FTP.

## İçeriği değiştirme

- **Hakkımda / iletişim bağlantıları:** `public/data/site.json`
- **Projeler listesi:** `public/data/projects.json`
- **Proje sayfaları:** `public/projeler/<proje-adi>/` klasörü, `https://ahmetaltun.cumhuriyet.edu.tr/projeler/<proje-adi>/` adresinde yayınlanır.

Yeni proje eklemek için:

1. Projenin derlenmiş dosyalarını `public/projeler/<proje-adi>/` içine koyun.
2. `projects.json`'a bir kayıt ekleyin:

```json
{
  "slug": "proje-adi",
  "title": "Proje başlığı",
  "summary": "Listede görünen tek cümlelik özet.",
  "description": "Ayrıntı penceresinde görünen uzun açıklama.",
  "year": "2026",
  "status": "Yayında",
  "tags": ["Web"],
  "url": "/projeler/proje-adi/",
  "repo": "https://github.com/..."
}
```

`"hidden": true` eklenen kayıt listede görünmez. Etiket filtreleri `tags` alanından otomatik oluşur.

### Sunumlar

Claude'da hazırlanan sunumlar `https://ahmetaltun.cumhuriyet.edu.tr/sunumlar/<sunum-adi>/` adresinde, Claude'a bağlanmadan çalışır.

- **Liste, başlıklar, etkinlik, tarih, etiketler:** `presentations-src/presentations.json`. `"featured": true` olanlar ana sayfadaki kayan şeritte görünür. `"cover_slide": 2` kapak görselini başka bir slayttan alır.
- **Slayt kaynakları:** `presentations-src/<sunum-adi>/` (deck.json, deck.css, slides/*.html). Görsel ve videolar `public/sunumlar/_media/` içinde.
- **Oynatıcı:** `public/sunumlar/_player/` (ok tuşları, boşluk, F tam ekran, N konuşmacı notları, `#5` ile slayta gitme).
- Web sayfası olarak hazırlanmış sunumlar (`"kind": "web"`) `public/sunumlar/<sunum-adi>/` içine olduğu gibi kopyalanır.

Bir slaytı ya da başlığı değiştirdikten sonra:

```bash
python3 scripts/build_presentations.py build
```

Kapak görsellerini yeniden üretmek için (Google Chrome gerekir; sunum adı vermezseniz hepsi):

```bash
python3 scripts/build_presentations.py covers <sunum-adi>
```

Claude'dan yeni bir sunum eklemek için dosyalarını bir klasöre indirip `presentations.json`'a kaydını ekleyin, sonra `import <klasör>`, `build` ve `covers` komutlarını çalıştırın.

## Diğer

- `scripts/brand_assets.py`: logo ve sosyal medya görsellerini yeniden çizer.
- `server-backup-2026-12-02/`: sunucudan silinen eski .NET/PHP dosyalarının yedeği.
