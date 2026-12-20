# Görünmeyen Kimlikler: RF Parmak İzi

Kaydırmalı (scrollytelling) sunum. Vite + Three.js + GSAP ScrollTrigger, bilimsel paneller Canvas 2D.

## Sunum günü (internet gerekmez)

`dist/index.html` dosyasına **çift tıklayın**. Tek dosyadır; JS, CSS ve fontlar içine gömülüdür. Chrome veya Edge önerilir.

Yeniden derlemek gerekirse:

```
npm install      # yalnızca ilk kurulumda, internet gerekir
npm run build    # dist/index.html üretir
```

Geliştirme sunucusu: `npm run dev`

## Tuşlar

| Tuş | İşlev |
|---|---|
| ↓ / boşluk / PageDown | sonraki sahne |
| ↑ / PageUp | önceki sahne |
| Home / End | ilk / son sahne |
| N | konuşmacı notlarını aç/kapat (varsayılan kapalı) |
| F | tam ekran |
| Enter / R | sahnenin animasyonunu yeniden oynat |

Sağdaki noktalara tıklayarak sahneye atlanabilir. Doğrudan açmak için: `index.html#9` (9. bölüm).

Not: Açılıştaki "tık" sesi tarayıcı kuralı gereği ancak bir tuşa basıldıktan sonra çalar. Ses istiyorsanız bir tuşa basıp Enter ile açılışı yeniden oynatın.

## Dosyalar

- `src/content.js`: sahne başlıkları ve kısa cümleler
- `src/notes.json`: konuşmacı notları (N tuşu)
- `src/world.js`: 3D oda, akıllı kilit, cihazlar, E/B dalgası, kamera yolu
- `src/panels/`: 2D bilimsel paneller (sahne 5–12)
- `screenshots/1280x720/`: her sahnenin ekran görüntüsü

## Test

```
npm run build
node scripts/shots.mjs --views=1280x720   # ekran görüntüleri ve otomatik çakışma denetimi
node scripts/nav-test.mjs                 # klavye geçiş testi
```
