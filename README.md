# Kent Atölyesi

Geometrik şehir ve yol tasarımı, toplu taşıma planlama ve trafik simülasyonu. Roblox'taki Ada kenti için başlayan bağımsız tarayıcı uygulaması.

**Güncel sürüm** v3.0 (kararlı). Derleme çıktısı çevrimdışı açılabilen tek bir HTML dosyasıdır. Bu depo uygulamanın güncel düzenlenebilir kaynaklarını, gömülü örnek verilerini, fontlarını ve testlerini içerir.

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
- `dist/KentAtolyesi-v3.0.html` — dağıtılabilir sürüm dosyası.
- `dist/app.js` — sözdizimi denetimi ve hata ayıklama için birleştirilmiş JavaScript.

`dist/` yeniden üretilebilir ve Git tarafından izlenmez. Geliştirmeleri `src/` altında yap.

## Trafik sonuçlarını okuma

**Simülasyon → Tüm şehir veya Bölge → Canlı trafik → Sonuçlar** yolunu izle. Bir otomobile tıklayarak kalkış beklemesini ve yoldaki toplam duruşunu da görebilirsin.

- **Tamamlanan yolculuklar** bölümünde kalkış sırası, hareket ve duruş sürelerinin ortalamaları aynı otomobillere aittir. Gösterilen süreler ayrı ayrı yuvarlanır.
- **Kalkış kuyruğu** bölümünde hâlâ bekleyen en eski talep ve çıkış yapamayan noktalar ayrı tutulur. %95 sınırı, yola çıkmış otomobillerin en az %95’inin aşmadığı beklemedir. Üç dakika veya daha fazla bekleyenlerin sayısını da kontrol et.
- **Kavşak yaklaşımı** bölümünde en fazla duruş biriken on kavşak ve her birinde en fazla bekleme biriken yol çifti gösterilir. On otomobil onar saniye beklerse burada yüz saniye görünür. Birikme, ilerideki bir kuyruğun bu noktaya kadar uzanmasından da kaynaklanabilir.
- **Park manevraları** için giriş ve çıkış ayrı listelenir. Sonuçlar o ana kadar gözlenen duruşları içerir. Yola çıkmamış araçlar ve otobüsler bu toplamlara girmez.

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

### Harita ve park tercihleri

**Katmanlar** veya **Hatlar** panelinden otobüs hatlarını gösterebilir ya da gizleyebilirsin. Çizgiler kapalıyken güzergâh düzenleme önizlemesi ve seferler çalışır.

Durak boyutunu değiştirmek için haritadaki otobüs durağını seç ve **Simge boyutu** alanına %10–200 arasında bir değer gir. Yeni duraklar %100 ile başlar. Eski projeleri açtığında her durağın önceki görünümü korunur. Simge boyutu, durağın yol bağlantısını veya otobüs güzergâhını değiştirmez.

Şehir veya bölge simülasyonunda **Talep → Park yeri arayan araçlar (%)** alanına 0–100 arasında bir tam sayı gir. **Uygula ve sıfırla** yeni oranla başlatır. Varsayılan %25’tir. Otopark, park cebi ve yol kenarı birlikte değerlendirilir. Arama oranı, yer bulabilen araçların oranından yüksek olabilir.

### Şehir trafiği

Beta 7.6, farklı girişlerden aynı şeride katılan araçların sırasını korur. Durma konumunu araç gövdesiyle kontrol eder. Şehir sonuçlarında hiç başlayamayan, yarım kalan ve tamamlandığı halde yolu açamayan geri çekilmeleri ayrı izleyebilirsin.

Saatlik talebi 0 bırakırsan motor, erişilebilir rotalarda beklenen şerit ve kavşak yüklerine göre bir başlangıç değeri seçer. Sayı girdiğinde o hedef aynen kullanılır. Karşılaştırmalı testte sürüş modunu, tohumu, park tercihini, talep süresini ve saatlik talebi sabit tut.

Birbirine bağlı kuyrukların etkisini görmek için sonuçlardaki yoldaki araçlarla henüz kalkış yapamamış yolculukları birlikte değerlendir. Yoğunluk nedeniyle yapılan rota değişiklikleri toplam değişikliklerin içinde sayılır. Geri çekilme sayısı bir manevra sayacıdır. Bekleyen araç ilerleyemediyse sonuçlarda ayrıca gösterilir.

### Kavşak ve kalkış testleri

`npm test -- junction_k18 movement_clearance network_flow` birleşme, durma çizgisi ve geri çekilme kararlarını denetler. K18 testinde yerleşik Ada kenti kullanılır. Saatlik talep 7.200, park tercihi %25, yeni yolculuk üretimi 10 dakika ve toplam süre sınırı 30 dakikadır. Agresif modda 102, normal modda 117 tohumu kullanılır. Her iki koşuda da tüm yolculukların tamamlanması, kuyruğun boşalması ve temas ya da ihlal görülmemesi gerekir.

`npm test -- junction_preentry fair_departures network_flow dynamic_route` yerleşik Ada kentindeki çift izin vakasını, kalkış sırasını, kapalı kuyrukta boşluk bırakmayı, servis çıkışını ve yoldayken rota değiştirmeyi doğrular.

### Bağımsız trafik denetimi

`npm test -- traffic_audit tripstats` kasıtlı hatalar, ışıklı geçişler, DUR levhası, sürelerin toplamı ve yeniden başlatma için kısa denetimleri çalıştırır. Daha uzun bir koşuda gözlemciyi açmak için derlemeden sonra şu komutları kullan.

```bash
python tests/parking_matrix.py --audit --rates 7200 --modes aggressive --seeds 102
python tests/parking_matrix.py --audit --rates 7200 --modes normal --seeds 117
```

`audit.checks` gözlem sayısını, `audit.counts` kural başına bulgu sayısını, `audit.failures` ilk 12 bulguyu verir. Hiç gözlenmemiş bir kuralın sayacı yoktur. Eski `violations` alanı tek başına yeterli değildir. Denetim bulgu varsa veya sürenin sonunda bekleyen yolculuk ya da aktif sefer kaldıysa hata koduyla çıkar. Süre sınırını aşan koşunun nedenini incele. Kapsam ve sınırlar için [mimari notlara](docs/ARCHITECTURE.md#trafik-denetimi) bak.

### 3.0 sürüm testi

Aşağıdaki komutlar dokuz yerleşik haritada 200 ayrı koşuyu çalıştırır. Kısa test paketinden bağımsızdır. Yalnızca belirli haritaları taramak için ikinci komutu kullanabilirsin.

```bash
python tests/release_matrix.py --jobs 4 > release.jsonl
python tests/release_matrix.py --jobs 2 --maps Mahalle Kapilar > dar-yollar.jsonl
```

İki sürüş modu, farklı tohumlar ve sabit talepler kullanılır. Mahalle ve otoparklarda park arama oranı da değiştirilir. Senaryolar için süreler ve girdiler `tests/release_matrix.py` içindeki `CASES` tablosundadır. Her koşu temiz bir yol ağıyla başlar. Hatalar kalan koşuları durdurmaz. Test sadece talep oluşmuşsa, yolculuk ve seferler tamamlanmışsa, kuyruk boşalmışsa ve denetleyici temas, ihlal veya kapanmamış bekleme halkası bulmamışsa geçer.

**Geniş Giriş** ve **Kapılar** koşularında toplam simülasyon süre sınırları sırasıyla 40 ve 75 dakikadır. İki haritada da yeni talep altıncı dakikada kesilir. Ölçülen kalkış beklemeleri ve ara kuyruklar sonuç dosyasına dahildir. Bir koşunun geçmesi düşük bekleme süresi garantisi vermez.

### Otopark stres testi

`npm test -- lot_recovery` kaydedilmiş yerel güzergâhlarda kapı dönüşünü, karşılıklı trafiği ve üçlü kilidi tekrarlar. Özel proje dosyası gerektirmez.

Aşağıdaki uzun test için önce `npm run build` çalıştır. Harita dosyasının konumunu kendi yerel yolunla değiştir.

```bash
python tests/parking_matrix.py "harita.json" --jobs 2 > sonuclar.jsonl
python tests/parking_matrix.py "harita.json" --seeds 42 --rates 0 4900 7000 --modes aggressive --demand-minutes 30 --minutes 60
python tests/parking_matrix.py --neighbourhood --seeds 1 42 --rates 7200 --park-share 100 --minutes 90
```

Harita verilmezse yerleşik şehir kullanılır. Varsayılan tarama 10 tohum, 2 sürüş modu ve 4 talep düzeyinden oluşur. `--rates 0` otomatik talebi seçer. Varsayılan olarak ilk 6.000 adımda yolculuk üretilir. `--demand-minutes` bu süreyi dakika olarak değiştirir. Talep kesildikten sonra sıradaki araçlar yola çıkmaya devam eder. Kuyruklar boşalınca veya `--minutes` ile verilen süre dolunca koşu biter. Varsayılan süre 30 dakikadır. `--park-share` belirtilmezse haritanın park oranı kullanılır.

`departures` yola çıkanların kalkış gecikmesini, `sources` her başlangıç noktasındaki kalkışları ve kalan kuyruğu gösterir. `p95` yola çıkanların yüzde 95’inin altında kaldığı gecikmedir. `samples` 10 dakikalık aralıklarla ve talebin kesildiği anda kuyrukları özetler. `stops60` ve `stops180` hareket başladıktan sonra en az 60 ve 180 saniye aralıksız duran araçları izler. Süreler simülasyon adımı cinsindendir. Bir adım 0,1 saniyedir. `pending` son kontrolde görülen bekleme döngülerini, `cycles` her döngünün gözlenen en uzun süresini, `stuck` en az 60 saniye hareketsiz kalan araçları bildirir. Kuyruk veya kısa bir duraklama tek başına kalıcı kilit kanıtı sayılmaz. Test konumları ve araç kimlikleri içerdiğinden sonuçları paylaşmadan önce gözden geçir.

## Sürüm planı

- **3.0 RC1** ölçüm ve denetim sürümüdür. Beta 7.7 kalkış, öncelik ve park kuralları korunur.
- **3.0 RC2** durak boyutunu nesneye taşır. Dar sokak ve yakın otopark kapılarındaki bekleme halkaları için yeni kontroller ve 200 koşuluk sürüm testi içerir.
- **3.0 kararlı sürüm** dar sokaklardaki kalkış kuyruklarını ve güvenli takip mesafesini birlikte ele alır.
- **3.1** için planlanan OpenStreetMap içe aktarma, gerçek şehirlerin yollarını, binalarını ve ilgi noktalarını düzenlenebilir bir projeye taşımayı hedefler. Ölçek, yol yönleri, köprü ve tünel seviyeleri, bağlantılar ve eksik etiketler simülasyondan önce gözden geçirilecek. Trafik talebi ve saha kalibrasyonu ayrı işlerdir.

## Dağıtım

Her değişiklikte CI derleme ve tarayıcı testlerini çalıştırır. Başarılı derlemenin HTML dosyaları ilgili GitHub Actions çalıştırmasından indirilebilir. Sürüm etiketleri stabil kaynak sürümlerini işaretler.

Simülasyon, tasarım seçeneklerinin göreli karşılaştırması için geliştirilmiştir. Ölçümler gerçek saha verisiyle kalibre edilmemiştir.

Inter fontlarının lisansı `assets/fonts/OFL.txt` dosyasındadır. Projenin özgün kaynak kodu için henüz bir kamuya açık lisans belirlenmedi.
