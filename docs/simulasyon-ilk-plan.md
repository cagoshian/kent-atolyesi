# Kent Atölyesi • Trafik simülasyonu
**Önerilen v3.0 kapsamı | Başlangıç sürümü v2.7.1 | Tasarım kararı için taslak**

## Hedef

Aynı araç talebiyle iki kavşak tasarımını çalıştırıp hangi kolda, hangi hareket yüzünden kuyruk oluştuğunu gör. İlk hedef, Roblox şehri için tasarımları tutarlı biçimde karşılaştırmak. Gerçek trafik sayımı veya oyun içi araç davranışlarıyla kalibre edilene kadar bütün sonuçları senaryo tahmini olarak etiketle.

## Mevcut altyapı ve keşif

v2.7.1 dosyası Chromium'da çevrimdışı incelendi. Belgede veya uygulamada değişiklik yapılmadı. Aşağıdaki ölçümler geçici test verisiyle alındı.

| Deneme | Gözlem | Tasarım kararı |
|---|---|---|
| Ada kenti | 49 yol, 68 ikili bağlantı kaydı, iki göbek, ölçek tanımsız. Her yolun ortasına geçici durak koyunca 2.352 yönlü çiftin 1.168'inde mevcut otobüs motoru rota buldu. | Hataya karar vermeden önce erişilemeyen bölgeleri ve kopuk uçları göster. Yol ortası göbeğe denk gelirse test noktasını kol üzerine taşı. |
| Kurtuluş kavşak denemesi | Üç kolun dış kısımlarındaki üç nokta arasında altı yönün tamamında rota bulundu. Dikey yolun tam ortası göbeğe denk geliyor. | Bir yolu birkaç sürüş bölümüne ayır. Kavşak içine araç üretme. |
| Göbek girişi ve Y ayrımı | Beş yolun orta noktaları arasındaki 20 yönlü eşleşmenin tamamında otobüs rotası bulundu. | Şerit bağlantısının doğru olduğunu ayrıca doğrula. Tek yönlü iki kolu ve bağlı adayı sınama örneği yap. |

Bu testler uygulamanın yerleşik örneklerine aittir. Kullanıcının kaydettiği son şehir projesinin erişilebilirliğini veya kapasitesini ölçmez.

## Kullanıcı akışı

1. **Simülasyon** sekmesinde **Seçili kavşak** veya **Harita** seç. Kavşak modunda sınırlar göbeği, yakın birleşimleri ve dönüş ceplerini kapsasın. Kısa yaklaşımda ölçülemeyen kuyruk için uyarı ver.
2. **Ağı denetle** ile dönüşleri renkli oklarla incele. Turuncu oku seçip izin ver, yasakla veya hedef şeridi değiştir. Geçersiz rota varsa yalnızca o akışı durdur. Harita çizimini kendiliğinden değiştirme.
3. **Ölçek** metre olarak tanımlıysa kullan. Stud kullanılıyorsa projeye özgü stud/metre oranı iste. Ölçek yoksa örnek şerit genişliğiyle yaklaşık önizleme ver. Ölçek doğrulanana kadar fiziksel ölçüleri tahmini göster.
4. **Talep** için hızlı denemede düşük, orta veya yoğun profil seç. Gelişmiş ayarda giriş başına araç/saat ve çıkış payı gir. Paylar toplamı %100 olmalı. Şehirde iki yönlü kapılar veya yol üstü başlangıç ve hedefler seçilebilsin. Bağlı olmayan hedefleri bildir.
5. **Başlat, duraklat, tek adım, 1×, 2×, 5×, sıfırla** kontrollerini sun. Duraklatıp araca tıklayınca hedefi, şeridi, planlanan dönüşü ve bekleme sebebini göster.
6. **A olarak sakla**, çizimi değiştir, **B'yi çalıştır**. Aynı giriş takvimi ve aynı hedeflerle karşılaştır. Girişler değiştiyse eşleştirme iste. Çalışan simülasyonda ağ düzenlenirse sonuçları eskimiş olarak işaretle ve yeniden başlat.

## Simülasyon motoru

### 1. Yol çiziminden sürülebilir ağ üretme

- Yol kimliği, yön, şerit sırası ve yol boyunca konumla her şeridi tanımla. Şerit sırası refüjden dışa doğru artsın. Yolun A ve B uçları çizim yönüdür. Trafik yönü ayrı saklansın.
- Mevcut roadLinks, laneMid, laneEdge, refüj kesintileri, şerit geçişleri ve Y geometrisini yeniden kullan. Otobüs ağındaki güzergâh aramasını örnek al. Araçlar için şerit düzeyinde yeni bağlantılar kur.
- Bir fiziksel kavşağa ait yakın temasları grupla. Farklı seviyelerdeki kesişimleri bağlama. Gerçek köprü ve tünel girişlerinde devam eden uçları koru. Sadece asfalt dolgusuyla birleşen yollar için görsel uyarı göster.
- Giriş ve çıkış şeritleri arasında teğet eğriler üret. Araç gövdesinin dönüş boyunca taradığı alanı asfalt sınırı, serbest adalar ve açık veya kapalı refüjlerle sınayarak taşan dönüşleri işaretle. Taralı alanın geçilebilirliği kullanıcı ayarı olsun.
- Yolların çizim yönünü değiştirme veya bölme işlemlerinde kuralların bağlı olduğu kolu koru. Eşleşmeyen kuralları sessizce başka kavşağa aktarma.

### 2. Geçiş kuralları

| Veri | İlk davranış |
|---|---|
| Tek yön, köprü seviyesi, kapanan şerit, fiziksel ada | Bağlantı üretiminde zorunlu kısıt |
| Kesintisiz refüj | Refüjü kesen dönüşleri engelle |
| Refüj açıklığı | Geometrik geçiş adayı oluştur. U dönüşü için cep veya açık izin ara. |
| U dönüş cebi | Açıklığı ve sığma koşulunu kontrol et. Karşı yöndeki uygun boşluğu beklet. |
| Otomatik şerit oku | Görsel işaret olarak kalsın |
| Manuel ok, DUR, YOL VER, hız, dönüş yasağı | Yaklaşım ve yön eşleşmesiyle kural öner. Belirsiz veya çelişkili eşleşmeyi kullanıcıya göster. |
| Orta refüjdeki levha direği | Her levhayı kendi türüne göre yorumla. Baktığı yönü ve yaklaşan akımı birlikte incele. İki yöne birden kural uygulama. |
| Göbek | Kullanıcıya dönel kavşak veya ana yol öncelikli adalı kavşak seçtir. Aynı ada şekli farklı kurallarla işletilebilsin. |
| Park ve minibüs cepleri | Normal akışa kapalı tut. Sonraki aşamada durma ve çıkış manevrası ekle. |

İzin verilen hareketlerde açık kullanıcı kuralı, onaylanmış işaretten ve varsayımdan önce gelsin. Fiziksel olarak mümkün olmayan bir dönüşe izin istendiğinde geometriyi işaretle. Levha veya ok katmanını gizlemek kuralları değiştirmesin.

### 3. Araç hareketi ve kavşaklar

- Her araç için uzunluk, genişlik, hız, istenen hız, takip aralığı, şerit üzerindeki mesafe, hedef ve rota tut. İlk sürümde tek otomobil sınıfı yeterli.
- Sabit 0,1 saniyelik adımla başla. Aynı adımın başındaki durumdan bütün kararları hesapla, çakışmaları çöz, sonra konumları birlikte güncelle. Fren mesafesi, ön araç, viraj, hız kuralı ve durma çizgisini birlikte değerlendir. Çizim kare hızı sonuçları değiştirmesin.
- En kısa tahmini süreye göre rota bul. Dönüşe veya şerit sonuna yaklaşırken ön ve arka boşluğu kontrol ederek gerekli şeride geç. Yeterli boşluk yoksa bekle. Birleşen kuyruklarda dönüşümlü geçişi test et.
- Çakışan dönüşleri önceden hesapla. Aynı alanı eşzamanlı kullanacak araçlardan birine geçiş ver. Uyumlu hareketleri birlikte geçir. Çıkışta araç boyu ve takip boşluğu yoksa kavşağa sokma.
- DUR için tam duruş, YOL VER için yeterli zaman boşluğu uygula. Eşit öncelikte bekleme sırası ve sabit kimlik ile kararlı karar ver. Uzun kilitlenmeyi raporla. Araç silerek veya ışınlayarak çözme.
- Giriş doluysa talebi harita dışında sıraya al. Araçlar sadece hedef çıkışında akıştan ayrılsın. Her adımda talep sayısını dışarıda bekleyen, içerideki, tamamlayan ve geçersiz rotalı araçların toplamıyla karşılaştır.

### 4. Çalışma ve kayıt

Mevcut SVG planını sabit tut. Araçları ve yoğunlukları ayrı bir Canvas katmanında çiz. Kaydırma ve yakınlaştırmada aynı kamera dönüşümünü kullan. Statik ağı sadece ilgili düzenlemeden sonra güncelle. Şerit başına sıralı araç listesi ve kavşak başına yerel çatışma tablosu kullan. Önce 50, 200 ve 500 araçla ölç. Hedef 1× hızda 0,1 saniyelik hesabın 95. yüzdelikte 100 ms altında kalması ve arayüzün akıcı olması. Bu sayılar performans taahhüdü değildir.

Tek HTML ve çevrimdışı çalışma korunsun. Gerekirse hesaplamayı ayrı tarayıcı iş parçacığına al ve mevcut dosya güvenlik ayarlarını kontrol et. Eski JSON dosyalarında isteğe bağlı simülasyon alanı yoksa varsayılan ayarlarla aç. Kurallar, girişler, talep, rastgelelik tohumu ve senaryo özeti kaydedilsin. Her karedeki araç konumlarını veya türetilmiş şerit ağını kalıcı dosyaya yazma.

## İlk deney ve ölçüm

Kurtuluş örneğinde sağ koldan gelen akımın yarısının kuzeye, yarısının güneye döndüğü bir deneme kur. Örnek talep kuzey ve güneyde 450'şer, sağ kolda 300 araç/saat. Diğer iki kolda %80 düz, %20 sağdaki kola gidiş seç. Bunlar deneme değerleridir. 5 dakika ısınma ve 15 dakika ölçümle başla. Isınma sonunda kuyrukları silme.

- **A** mevcut geometri ve belirlenmiş öncelikler.
- **B** yalnızca sağ koldaki dönüş şeridi düzeni değişsin. Aynı araç listesi, aynı öncelik ve aynı ölçüm süresi kullanılsın.
- Her kolda en uzun kuyruk, ortalama ve 95. yüzdelik bekleme, tamamlanan araç, dışarıda bekleyen talep ve dönem sonunda içeride kalan araçları raporla. Durmuş araç için başlangıç eşiği 1 km/sa altı olsun. Bekleme ölçümünü duruş eşiğiyle açıkla. Kuyruk uzunluğunu stop çizgisinden son kuyruk aracına kadar şerit boyunca ölç.
- Sadece tamamlayanların ortalamasını kullanarak sonuç seçme. Kuyruğun başka kola taşınıp taşınmadığını göster. Aynı denemeyi birkaç farklı tohumla eşleştirerek tekrarla.

## Aşamalı teslim

| Aşama | Çıktı | Geçiş koşulu |
|---|---|---|
| 3.0 önizleme 1 | Şerit ve dönüş denetleyicisi, seçili kavşakta tek araç | Kurtuluş'taki altı kol hareketi tek tek doğrulanır. Y ayrımında ters yön ve ada ihlali olmaz. |
| 3.0 önizleme 2 | Çoklu otomobil, talep, kuyruklar ve geçiş önceliği | Durma, yol verme, dolu çıkış, 2→1 birleşme ve U dönüş testleri geçer. Çakışmalar görünür biçimde raporlanır. |
| 3.0 | Bağlı şehir bölgeleri, senaryo kaydı, A/B ve yoğunluk görünümü | Aynı tohumla 1× ve 5× sonuçları eşleşir. Eski JSON'lar açılır. Talep sayımı tutar. |
| 3.1 önerisi | Fazlı trafik ışıkları, yeşil süreleri ve koridor koordinasyonu | Çakışan hareketlere aynı anda yeşil verilmez. |
| 3.2 önerisi | Mevcut hat ve sefer sıklığından otobüs üretimi, durak ve cep davranışı | Durak tarafı doğru seçilir. Cepli ve cepsiz duruşun trafiğe etkisi karşılaştırılabilir. |

Yaya akışı, park manevrası, yolcu talebi, metro aktarmalarının otomobil talebine etkisi ve Roblox'a canlı veri bağlantısı ayrı çalışmalardır. İlk sürümün önceliği kavşak davranışının izlenebilir ve tekrarlanabilir olmasıdır.
