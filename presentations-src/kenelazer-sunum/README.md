# KeneLazer proje sunumu (artefakt kaynak kodu)

Canlı sunum: https://claude.ai/artifact/6qZpy6Z1UuL78p3mMsDPdt (Slides artefaktı, 18 slayt, 1920×1080)

## Klasörler
- `project/deck.json` slayt sırası, bölümler ve yazı tipleri
- `project/deck.css` ortak renkler, tipografi ve animasyonlar
- `project/slides/*.html` her slaytın HTML'i
- `emb/*.html` slaytlara gömülü canlı canvas animasyonları (kapak lazer taraması, yakınlaşma, 68 ms zinciri, güvenlik halkaları)
- `gen.py` slaytları üreten Python betiği (`python3 gen.py` → project/ yeniden yazılır)
- `gorseller/` slaytlarda kullanılan görseller

## Görsellerin artefakttaki karşılığı
Slaytlar görselleri artefakt varlık kimliğiyle çağırır:
| Dosya | Varlık kimliği |
|---|---|
| model-genel.jpg | c927ab78a1338f2ee153f798d054e5f0 |
| model-parcalar2.jpg | 618bd52e5a7767152845892bb97b632d |
| model-kesit.jpg | f55e59c74def3919a6103a6648f880ca |
| mimari-sema.jpg | 2c2d1941c3e9e46360257580c88be92e |
| cihaz-paneli.jpg | 2e156631cb7c6b400117871f27fc6ede |
| simulasyon.jpg | f6591b96b813cf697e264ef3bff76dcc |
| kamera-atis.jpg | 3e8134a5af4e7dac48e2cde6affa36dc |
| cizim-1.jpg … cizim-4.jpg | b86ffc59…, 962e06df…, c144a872…, ee261324… |
