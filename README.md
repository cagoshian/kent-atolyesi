# Kent Atölyesi

Geometrik şehir ve yol tasarımı, toplu taşıma planlama ve trafik simülasyonu. Roblox'taki Ada kenti için başlayan bağımsız tarayıcı uygulaması.

**Güncel sürüm** v3.0 Beta 7.4. Derleme çıktısı çevrimdışı açılabilen tek bir HTML dosyasıdır. Bu depo uygulamanın güncel düzenlenebilir kaynaklarını, gömülü örnek verilerini, fontlarını ve testlerini içerir.

## Başlangıç

Node.js 20 veya üzeri, npm ve Git gerekir. Uygulamanın çalışması için sunucu, veritabanı veya harici JavaScript kütüphanesi gerekmez.

```bash
npm ci
npm run dev
```

Tarayıcıda [http://127.0.0.1:5173](http://127.0.0.1:5173) adresini aç. Bir kaynak dosyayı kaydettikten sonra sayfayı yenile. Geliştirme sunucusu her istekte kaynakları yeniden birleştirir. Yenilemeden önce haritadaki çalışmanı JSON olarak kaydetmen önerilir.

```bash
npm run build
npm run check
```

- `dist/index.html` — tek dosyalık çalışan uygulama.
- `dist/KentAtolyesi-v3.0-Beta-7.4.html` — dağıtılabilir sürüm dosyası.
- `dist/app.js` — sözdizimi denetimi ve hata ayıklama için birleştirilmiş JavaScript.

`dist/` yeniden üretilebilir ve Git tarafından izlenmez. Geliştirmeleri `src/` altında yap.

## Kaynakların konumu

| Dizin | Görev |
|---|---|
| `src/core/` | Proje modeli, varsayılan özellikler, veri doğrulama |
| `src/geometry/` | Yol parçaları, bağlantı grafiği, köşeler, refüjler, döner kavşaklar ve daralmalar |
| `src/render/` | Harita ve SVG çizimi, yol çizgileri ve oklar |
| `src/parking/` | Park cepleri, kenar parkları, otopark erişimleri |
| `src/street/` | Levhalar, direkler, kasisler, yaya geçitleri |
| `src/transit/` | Otobüs ve metro hatları |
| `src/simulation/` | Rotalama, sürüş, öncelik, kilitlenme çözümü, seferler ve istatistikler |
| `src/ui/` | Editör araçları, fare/klavye olayları, paneller, proje dosyaları |
| `src/styles/` | Temel görünüm, simülasyon ve koyu tema |
| `assets/` | Gömülü şehir, örnek JSON projeleri, fontlar |
| `scripts/` | Derleyici, geliştirme sunucusu, test çalıştırıcı |
| `tests/` | Tarayıcı regresyon testleri, test haritaları, simülasyon tanılama araçları |

Daha ayrıntılı akış için [mimari belgesi](docs/ARCHITECTURE.md) ve [katkı rehberi](CONTRIBUTING.md).

## Testler

Python 3.10+ gerekir. İlk kurulum:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
```

Windows'ta sanal ortamı PowerShell ile `.venv\Scripts\Activate.ps1` komutuyla etkinleştirebilirsin. Playwright'ın tarayıcı sistem bağımlılıkları işletim sistemine göre ayrıca gerekebilir.

```bash
npm test
npm test -- oblique
npm test -- traffic_lights
npm test -- parking_deadlock
```

İsteğe bağlı `CHROMIUM_PATH` ile mevcut Chromium çalıştırılabilir dosyasını, `PYTHON` ile Python yorumlayıcısını seçebilirsin. Testler uygulamanın gerçek derlenmiş HTML dosyasını çevrimdışı bir tarayıcıda açar. Ekran görüntüleri `test-results/` altında oluşur.

Ek tanılama örneği (agresif mod, park yok, yoğun trafik):

```bash
python tests/diagnose.py run '["clear",42,3600,5000,2000,8,0]'
```

Bu araçlar JSON sonuç döndüren deney senaryolarıdır. Bazı senaryolar önceden yüklenmiş harita veya açık simülasyon gerektirir.

### Kavşak ve kalkış testleri

`npm test -- junction_preentry fair_departures` yerleşik Ada kentindeki çift izin vakasını ve kalkış sırası kurallarını doğrular.

### Otopark stres testi

`npm test -- lot_recovery` kaydedilmiş yerel güzergâhlarda kapı dönüşünü, karşılıklı trafiği ve üçlü kilidi tekrarlar. Özel proje dosyası gerektirmez.

Aşağıdaki uzun test için önce `npm run build` çalıştır. Harita dosyasının konumunu kendi yerel yolunla değiştir.

```bash
python tests/parking_matrix.py "harita.json" --jobs 2 > sonuclar.jsonl
python tests/parking_matrix.py --neighbourhood --seeds 1 42 --rates 7200 --park-share 100 --minutes 90
```

Harita verilmezse yerleşik şehir kullanılır. Varsayılan tarama 10 tohum, 2 sürüş modu ve 4 talep düzeyinden oluşur. `--rates 0` otomatik talebi seçer. İlk 6.000 adımda yolculuk üretilir. Kuyruklar boşalınca veya `--minutes` ile verilen süre dolunca koşu biter. Varsayılan süre 30 dakikadır. `--park-share` belirtilmezse haritanın park oranı kullanılır.

`departures` yola çıkanların kalkış gecikmesini, `sources` her başlangıç noktasındaki kalkışları ve kalan kuyruğu gösterir. `p95` yola çıkanların yüzde 95’inin altında kaldığı gecikmedir. `samples` 10 dakikalık aralıklarla kuyrukları özetler. `stops60` ve `stops180` hareket başladıktan sonra en az 60 ve 180 saniye aralıksız duran araçları izler. Süreler simülasyon adımı cinsindendir. Bir adım 0,1 saniyedir. `pending` son kontrolde görülen bekleme döngülerini, `cycles` her döngünün gözlenen en uzun süresini, `stuck` en az 60 saniye hareketsiz kalan araçları bildirir. Kuyruk veya kısa bir duraklama tek başına kalıcı kilit kanıtı sayılmaz. Test konumları ve araç kimlikleri içerdiğinden sonuçları paylaşmadan önce gözden geçir.

## Dağıtım

Her değişiklikte CI derleme ve tarayıcı testlerini çalıştırır. Başarılı derlemenin HTML dosyaları ilgili GitHub Actions çalıştırmasından indirilebilir. Sürüm etiketleri stabil kaynak sürümlerini işaretler.

Simülasyon, tasarım seçeneklerinin göreli karşılaştırması için geliştirilmiştir. Ölçümler gerçek saha verisiyle kalibre edilmemiştir.

Inter fontlarının lisansı `assets/fonts/OFL.txt` dosyasındadır. Projenin özgün kaynak kodu için henüz bir kamuya açık lisans belirlenmedi.
