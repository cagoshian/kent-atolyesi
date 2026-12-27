# Kent Atölyesi mimarisi

## Derleme

Uygulama Vanilla JavaScript, SVG, Canvas, CSS ve HTML kullanır. Kaynaklar özelliklerine göre dosyalara ayrılmıştır. Tarayıcıda tek klasik JavaScript betiği olarak çalışırlar. Birçok modül şu anda aynı uygulama durumunu paylaşır. Bu düzen, Beta 6.5 davranışını değiştirmeden kaynakların Git'e alınmasını mümkün kılar.

`scripts/manifest.json` yükleme sırasının tek kaynağıdır. `scripts/build.mjs` HTML şablonuna stilleri, yerel fontları, şehir ve örnek verilerini ve JavaScript'i gömer. Simülasyonun iç fonksiyonları `sim.js` içindeki `/*fleet*/` işaretine eklenir. Bu fonksiyonlar aynı simülasyon kapsamını kullanır. Bir modülü başka klasöre taşırken manifesti de düzenle.

## Veri ve çizim

1. `model.js` proje JSON biçimini, varsayılan değerleri ve nesne kimliklerini yönetir.
2. `network.js` ve `nodes.js` yol bölme, bağlantı ve sabitleme işlemlerini gerçekleştirir.
3. `geometry.js` dünya koordinatlarındaki yol geometrisini yeniden hesaplar. `junction.js`, `topology.js`, `fork.js`, `taper.js`, `mouths.js`, `ringway.js`, `corners.js` ve refüj modülleri ortak ağdan gereken biçimleri çıkarır.
4. `city2.js` ve `render.js` asfaltı, kenarları, kaldırım ve işaretleme katmanlarını çizer. `shapeui.js` aynı köşe geometrisini düzenleme aracıyla gösterir.
5. `events.js`, `panel.js` ve `io.js` kullanıcı etkileşimlerini, düzenleme geçmişini, projelerin yüklenmesini ve kayıtlarını yürütür.

Proje JSON'u kullanıcı kararlarını saklar. Çizim önbellekleri, yol bağlantısı ve simülasyon grafiği yeniden hesaplanır. Bir özellik eklendiğinde kayıt/yükleme, geri alma, yol bölme ve bağlantı taşıma işlemlerini birlikte düşün.

## Trafik

- `sim.js` yönlü şeritleri, manevraları ve kavşakları hesaplayan temel simülasyon kapsamıdır.
- `curves.js` ve `flared.js` asfalt alanına göre araç hareket geometrisini oluşturur.
- `rules6.js` levhalar, şerit okları ve geçiş önceliği kurallarını uygular.
- `routes.js` ve `district.js` hedefleri, bölgesel/şehir trafiğini, izinleri, araç üretimini ve ilerlemeyi yönetir.
- `fleet.js`, `behaviour.js`, `pace.js`, `diversion.js` araç profillerini, takip mesafesini, hareket ve geçiş davranışını kapsar.
- `junctions.js` manevra çiftlerinin çakışma aralıklarını, bekleme noktalarını, bağlantı gruplarını ve DUR denetimini hesaplar.
- `locks.js` bekleme ilişkilerini ve kilitlenme çözümünü işler. Geçici izinler, fiziksel çarpışma kontrolüyle birlikte değerlendirilir.
- `parkingflow.js` park alanı seçimi, yer işgali ve park hareketleri içindir.
- `operations.js`, `ridership.js` ve `ridereport.js` otobüs/metro seferleri, yolcu tercihleri ve istatistiklerini işler.
- `trafficui.js` ile `regionui.js` simülasyonun kontrol ve raporlama arayüzünü oluşturur.

## Kavşak izinleri

Ağ derlenirken `laneSweep` her manevrada yönlendirilmiş gövde örnekleri üretir. `connectMovements`, aynı çakışma için iki manevranın da kendi başlangıcına göre metre cinsinden giriş ve çıkış uzaklığını kaydeder. Yaklaşım ve çıkış taramasında görülen ek çakışmalarda izin ihtiyatlı biçimde sürer.

`groupGates`, araç boyu ve takip payıyla sığılmayan bağlantıları aynı gruba alır. `regionalPermits` her adımda önce mevcut izinleri ve yaklaşan ana yol araçlarını toplar. Daha sonra grubun tamamını kontrol eder ve son çıkışta yer varsa geçişi birlikte ayırır. `controlLimit` sonraki DUR levhasını kendi konumunda uygular.

`dynLine` araca aittir. Paylaşılan rotanın çizgisi değişmez. Sınırlı izin, yalnızca güvenli bekleme noktasına kadar olan kesimi tutar. Bağlı kavşaklarda bu nokta ilk kolun korunaklı bölümünde kalır. Tek kavşak simülasyonu aynı güvenli aralık hesabını kullanır. Son hareket önerileri her iki modda da `preventContact` denetiminden geçer.

## İlerideki bakım

Mevcut modül sınırlarını koruyarak test kapsamı artırılabilir. Paylaşılan küresel durumun açık fonksiyon girdilerine dönüştürülmesi ve ES modüllerine geçiş, ayrı ve kademeli bir çalışma olarak ele alınmalı. Uygulamanın tek HTML dağıtım biçimi korunabilir.

`simulasyon-ilk-plan.md` trafik simülasyonunun ilk tasarım planıdır; tarihsel bağlam sağlar. Güncel davranışın asıl kaynağı uygulama kodu ve testlerdir.
