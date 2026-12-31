# Değişiklikler

[3.0](#v30) · [3.0 RC2](#v30-rc2) · [3.0 RC1](#v30-rc1) · [3.0 betaları](#v30-beta-77) · [3.0 önizlemeleri](#v30-önizleme-2) · [2.x sürümleri](#v271) · [İlk çalışmalar](#ilk-çalışmalar)

Git öncesi sürüm notları arşivdeki HTML dosyaları, uygulama içi kılavuzlar ve kaynak kodu karşılaştırılarak hazırlandı. Her kayıt ilgili sürümdeki değişiklikleri anlatır.

## v3.0

- Dar sokaktan kalkmak için bir dakika bekleyen otomobil, ilk kavşağa kadar yeterli alan varsa uzaktaki kuyruğa rağmen kontrollü olarak çıkabilir. Aynı yöndeki dar kesimin ve kavşak kolunun boş olması gerekir. Mevcut geçiş izinleri, fren mesafesi ve kavşak başına 30 saniyelik aralık korunur.
- Yol kenarındaki park sırasını geçme izni alan otomobil için o kesimdeki hız sınırı uygun koşullarda 13,3 km/sa yerine 17,8 km/sa olur. Otobüsler, tek şeritli servis yolları, park manevraları ve bekleme ceplerine yaklaşan araçlar bu değişikliğin dışında kalır.
- Mahalle örneğinde normal sürüş, tohum 1, saatte 7.200 araç, %100 park arama ve 10 dakika talep ile 1.201 yolculuk tamamlandı. En uzun kalkış beklemesi RC2’deki 67 dk 38 sn’den 47 dk 37 sn’ye indi. Aşırı talepte uzun kuyruklar hâlâ oluşabilir.

## v3.0 RC2

- Otobüs durağının **Simge boyutu** yalnızca seçilen durağın özelliklerinden ayarlanır. Katmanlar, Hatlar ve durak ekleme panellerinden genel boyut ayarı kaldırıldı. Otobüs hatlarını gösterme seçeneği korundu.
- Eski haritalarda durağa özel boyut önceliklidir. Genel ayarı kullanan duraklar açılışta o boyutu devralır. Yeni durakların başlangıç değeri %100’dür.
- Kavşak çıkışından hemen sonra tek araçlık bekleme alanı varsa hareket hâlindeki öncü aracın kapladığı alan da hesaba katılır.
- Aynı otoparkın çıkışından girişine dönen kısa yol bağlantılarında, koridorun çıkış kuyruğuyla kapanmasını önlemek için park yerinden çıkışlar kullanılabilir alana göre düzenlenir.
- Dokuz harita, iki sürüş modu ve farklı park oranlarını kapsayan 200 senaryoluk trafik taraması ve kısa bağlantılar için otomatik testler eklendi.

## v3.0 RC1

- Yolculuk sonuçları, tamamlanan otomobil seyahatlerinin kalkış beklemesini, hareket süresini ve yoldaki duruşlarını ayrı gösterir. Son yolculuklar ve seçili otomobil görünümü de bu ayrımı kullanır.
- Yola çıkanların %95 bekleme sınırı, en uzun kalkış beklemesi, üç dakika ve üzeri bekleyenlerin sayısı ve henüz çıkamayan en eski talep görülebilir.
- En çok bekleme biriken kalkış noktaları, kavşak yaklaşımları ve park manevraları ayrıntılandırıldı. En yoğun yön, en sık kaydedilen neden ve en uzun kesintisiz duruş gösterilir. Çözülen halkaları da içeren müdahale sayacı açıklığa kavuşturuldu.
- Tarayıcı testlerinde isteğe bağlı bağımsız trafik denetimi ve süre tutarlılığı kontrolleri eklendi. Gözlemci dağıtılan HTML'e eklenmez.
- Proje dosya biçimi, talep üretimi ve trafik kararları Beta 7.7 ile aynı kaldı.

## v3.0 Beta 7.7

- Otobüs hattı çizgileri ve hat numaraları ilk açılışta gizlenir. Katmanlar ve Hatlar panellerindeki **Otobüs hatlarını göster** seçeneği haritayı ve dışa aktarılan çizimi birlikte kontrol eder. Duraklar, metro, güzergâh önizlemesi ve seferler bağımsız kalır.
- Durak simgesi ve adı harita genelinde veya tek bir durakta %10–200 arasında ölçeklenebilir. Yol bağlantısı ve biniş konumu korunur.
- Şehir ve bölge talep ayarlarında park yeri arayacak otomobillerin payı %0–100 arasında seçilebilir. Mevcut projelerin oranı korunur, değer bulunmadığında %25 kullanılır.
- Harita görünümü, simge boyutu ve park arama tercihleri proje dosyasına kaydedilir.

## v3.0 Beta 7.6

- Farklı kollardan aynı çıkış şeridine katılacak araçlar, ilk araç birleşme alanını boşaltana kadar bekliyor. Bağımsız hareketlerde eşzamanlı geçiş korunuyor.
- Motor, yaklaşım taramasından sonra duracak aracın gövdesini kesişen güzergâhlarla yeniden karşılaştırıyor. Çakışma sürüyorsa çizgiyi 10 cm adımlarla geri alıyor.
- Geri çekilmenin tamamlanması, son çarpışma kontrolünden sonra aracın ulaştığı konuma göre belirleniyor. Başlayamayan ve yarıda kalan manevralar ayrı sayılıyor. Bekleme süresi dolduğunda yeniden denenebiliyor.
- Tamamlanmasına rağmen geçişi açmayan bir manevra, çevrede yer açıldığında tekrar değerlendirilebiliyor.
- Yerleşik Ada kentindeki K18 için agresif 102 ve normal 117 koşuları kalıcı testlere eklendi. Çıkış şeridi, durma konumu ve geri manevra kararları ayrıca sınanıyor.

## v3.0 Beta 7.5

- Uzun süre bekleyen servis çıkışları aynı şeride katılacak araçlar arasında bir geçiş fırsatı alabiliyor. Dolu çıkış, geçerli izin, DUR ve ışık kontrolleri korunuyor.
- Motor yönlü şeritler üzerinde kısa kapalı güzergâhları buluyor. Birkaç kol birlikte dolduğunda dışarıdan gelenleri kısa süre bekletiyor. Halka içindeki bina çıkışları da yer kontrolüne katılıyor.
- Araçların verilmiş bir geçiş izninin önünde yola çıkıp çıkışı arkada kalan araçla paylaşmaya çalışması önlendi.
- Geri çekilmeden sonra bekleyen aracın ilerlemesi izleniyor. Aynı noktadaki sonuçsuz manevra tekrar seçilmiyor.
- Yoğun şeritler rota seçiminde hesaba katılıyor. Uygun bir otomobil kavşak öncesinde aynı hedefe daha hızlı ulaşabilecek başka bir yasal kola geçebiliyor. Park rezervasyonları ve otobüs hatları korunuyor.
- Otomatik talep, yolculuk ağırlıklarını ve şeritlerle kavşaklarda beklenen yükü kullanıyor. Elle girilen talep değişmiyor.
- Şehir sonuçlarında yoğunluk kaynaklı rota değişiklikleri ve ilerleme sağlamayan geri çekilmeler gösteriliyor. Uzun testlerde yeni yolculuk üretim süresi ayrı ayarlanabiliyor.

## v3.0 Beta 7.4

- Kavşaktan hemen sonra otopark girişi varsa, öndeki araç kapıda durduğunda kavşağı kapatacak takipçi girişte bekliyor.
- Kavşağa yaklaşırken araç gövdelerinin ortak alana giriş noktası hesaba katılıyor. Bağlı kavşaklar da aynı kontrolü kullanıyor. Güzergâh geometrisi tekrar kullanılabiliyor, her izin talebinde araçların güncel konumları denetleniyor.
- Dar sokaklarda uzun süredir bekleyen kalkışlara güvenli bir geçiş fırsatı veriliyor. Mevcut geçiş hakkı, fren mesafesi ve bekleme ceplerinin kapasitesi korunuyor.
- Kuyruk başı bir dönüşü beklerken farklı bir hareket için sınırlı sayıda kalkış yapılabiliyor. Uzak bir kavşaktaki bekleme uzarsa uygun araçlar aralıklarla yola çıkabiliyor.
- Yerleşik Ada kentinde tohum 12 ile görülen çift izin ve kalkış sırası için regresyon testleri eklendi. Stres testinde park oranı ile süre seçilebiliyor. Başlangıç noktalarındaki bekleme ve yoldaki duruşlar ayrı ölçülüyor.

## v3.0 Beta 7.3

- Otopark çıkışlarında takipçi, öndeki araç dönüşünü tamamlarken arka köşesine yer bırakıyor. Kendi üzerine dönen koridorlarda karşılıklı geçişler ayrı değerlendiriliyor.
- Koridor önceliği ile gövde güvenliği aynı bekleme döngüsünde inceleniyor. Bir aracın öne alınması için bağlı geçidin sonuna kadar yeterli alan aranıyor.
- Otopark içinde güvenli bir aralık açılabiliyorsa araçlar sıranın arkasından başlayarak geri çekilebiliyor. Kapı, park yeri ve çarpışma kontrolleri korunuyor.
- Agresif modda geniş girişin ikiye ayrıldığı noktanın gerisinde de karşı yönden gelen araçların kapladığı alan taranıyor. Dar açıyla birleşen yan kolların bekleme çizgileri, dönüşü tamamlayan aracın yolu boş kalacak şekilde hesaplanıyor.
- Aynı şeride birleşen iki aracın geçiş sırası, ortak çıkışa kalan yol uzunluğuna göre belirleniyor. Virajda sağa yanaşırken güzergâh kendi üzerine katlanırsa araç son güvenli kesimde yanaşıyor.
- Güzergâh üzerinde en yakın nokta araması hızlandırıldı. Kapı dönüşü, ters yönde karşılaşma, üçlü bekleme ve geri çekilme için testler ve yerel proje tarama aracı eklendi.

## v3.0 Beta 7.2

- Bağlı kavşaklarda araçların ortak alana varış ve alanı boşaltma süreleri iki geçiş sırası için de denetleniyor. Mevcut izinler korunuyor. DUR, ışık, çıkış ve araç gövdesi kontrolleri sürüyor.
- Durma çizgisinde uzun süre bekleyen kuyruk başına, çakışan yeni talepler karşısında öncelik tanınıyor. Bağımsız hareketler kendi sıralarında devam edebiliyor.
- Agresif modda tek şeritli geniş girişlerde araç, başka bir dönüşü bekleyen aracın yanından geçmek için ayrım öncesinde boş tarafı seçebiliyor. Tam gövde sığmalı ve aracın kendi çıkışına ulaşması mümkün olmalı. Dönüş izinleri, otopark hedefi ve proje kayıt biçimi değişmedi.
- Bağlı geçiş, sıra koruması ve geniş asfalt davranışı için tarayıcı testleri eklendi.

## v3.0 Beta 7.1

- Yakın kavşaklar arasında bir aracın tamamı güvenle bekleyebiliyorsa ilk kavşak bağımsız geçilebiliyor. Araç arkadaki kavşağı veya önündeki çapraz trafiği kapatacaksa bağlı geçiş izni korunuyor.
- Birbirine bağlı kavşaklarda araç, ilerideki durma çizgisine kalan yeşil sürede ulaşamayacaksa ilk kavşağın dışında bekliyor. Işık süreleri değişmedi.
- Kavşaklarda ve otopark koridorlarında araçların aynı alanı hangi aralıkta kullanacağı hesaplanıyor. Geçiş sırası belirlenirken bekleme süresi de hesaba katılıyor.
- Tek ve çok kapılı otoparkların sıraları ile geçitleri otomatik olarak iç yol ağına dönüştürülüyor. Yeterince geniş koridorlarda karşılıklı trafik, ayrı sıralarda eşzamanlı manevra mümkün.
- Park yeri ayırma, girişten içeriye sığma ve park yerinden geri çıkma ayrı ayrı denetleniyor. Ortak çıkışa giden araçlardan biri beklerken başka bir sıradaki araç yolu açıksa çıkabiliyor.
- Tek araç genişliğindeki servis yolu izni, kapının içindeki park sırasını gereksiz yere kapatmıyor. Kapı yakınında park eden bir aracın manevrası çıkışla kesişiyorsa karşı yöndeki araç bu bölümün boşalmasını bekliyor.
- Yol kenarına yanaşan araçların yanında şerit değiştiren araçlar, öndeki aracın arka köşesinin dönüş boyunca kaplayacağı alanı hesaba katıyor.
- Proje kayıt biçimi ve park tercih oranı değişmedi. Eski haritalarda koridorlar yeniden hesaplanıyor.

## v3.0 Beta 7

- Kesişen manevralar için araç gövdelerinin kapladığı alanlar ve bu alanların ne zaman boşaldığı hesaplanır. Uzun kollarda araç, başka bir akımın yolunu kapatmadan yaklaşabileceği noktaya kadar ilerleyebilir.
- İki kavşak arasında bekleme yeri yoksa araç, bağlı geçişlerin ve son çıkışın uygun olmasını bekler. DUR levhasının zorunlu duruşu kendi çizgisinde uygulanır.
- Üç kollu kavşakların öncelikli düz geçişlerinde çıkış doluluğu yeniden denetlenir. Servis yolu ve otopark çıkışları kesintisiz ana yol akışını hesaba katar.
- Kısa ve açılı bağlantılarda önceki dönüşün kapladığı alan da bekleme çizgisi hesabına katılır. Kilitlenme denetimi aynı anda beklenen birden çok aracı izler.
- Otoparka giren araçlar içeride kesişen veya karşı yönlü manevralar için yer açılmasını bekler. Bağımsız koridorlar aynı anda kullanılabilir.

## v3.0 Beta 6.9

- **`stopBack` sıkılaştırması:** Geriye çekme payı `.12 m` çakışma / `.35 m` tampon ve en fazla `lenCar * 1.15` (`~4.89 m`) ile sınırlandı.

## v3.0 Beta 6.8.4

- **Otoparklarda tam eşzamanlı hareket:** Otoparka giren bir araç giriş ağzını (`spacing`) boşalttıktan sonra içeride park ederken arkadaki araçlar artık kapıda bekletilmez; tüm araçlar içeride eşzamanlı hareket edip park edebilir.
- **Ana yol düz geçiş akışı:** 3 kollu `tee` kavşaklarında `service: true` tali kollar `DUR`/`YOL VER` ile katılırken öncelikli ana yol düz geçişleri kesintisiz (`continuous`) çalışır; `Çıkış dolu` ve servis çıkış rezervasyon gecikmeleri azaltıldı.

## v3.0 Beta 6.8.3

- Varsayılan olarak araç yolculuklarının %25'i varışta park yeri arar. Yürüme mesafesinde boş otopark veya park cebi varsa ikisi aynı öncelikle değerlendirilir; ikisi de yoksa yol kenarı park yeri kullanılır.
- Kalan %75 park yeri ayırmadan hedefte sağa yanaşır. Uygun park yeri bulamayan araçlar da aynı şekilde davranır; bu yüzden gerçekleşen park oranı %25'in altında kalabilir.
- Oran `parkShare` trafik ayarında (0–100) tutulur.

## v3.0 Beta 6.8.2

- Birden fazla kapılı otoparklarda, kısa bağlantı yoluna dönüş izni verilmeden önce içerideki ortak geçit kontrol edilir. Bekleme döngüsü denetimi, diğer kapıda geçidi tutan aracı da izler.
- Öndeki araç ortak geçidi boşalttığında sonraki aracın park yolu da kontrol edilir. Kalan manevralar çakışmıyorsa aynı giriş tekrar kullanılabilir. Giriş seçimi yolda olan araçları da hesaba katar.
- Yol bölündüğünde veya yeni kol eklendiğinde, eski ve yeni kolların çoğunluğu ve en az üç kol eşleşiyorsa trafik ışığı korunur. Değişen kavşaktaki dönüş payları yeniden hesaplanır.
- İki kavşak arasında bir araç için ayrılan kısa geçişe bina veya POI kaynaklı yeni araçlar geçiş boşaldığında katılır.
- İki yakın kavşak arasında geri dönecek araç, ilk kavşağa girmeden dönüş yönündeki çıkışta boşluk arar. Bu boşluğu manevraya kadar korur. Her iki kavşaktaki geçiş kuralları uygulanır.

## v3.0 Beta 6.8.1

- Aynı kenarda uç uca gelen, türü ve genişliği aynı park ve durak cepleri yol bölünse de kesintisiz çizilir. Karşı kenardaki yan yol cebi bölmez. Cep tarafına bağlanan yolun ağzı açık kalır.
- Cep ayarlarından komşu parçaya devam ettirilebilir veya otomatik birleşme kapatılabilir. Yol bölme aracı park ve durak ceplerinin içinden geçebilir.
- Dar, çizgisiz ve iki yönlü iç yollarda araçlar tek geçiş alanını sırayla kullanır. Binalar, sığan ve bağlantısı olan iç yola erişebilir.
- Araçlar aynı otopark girişindeki manevra tamamlanmadan içeri girmez. Kavşağın hemen yanındaki dolu girişler için araçlar kavşağa girmeden bekler. Çıkışta bekleyen araca yoğun trafikte katılma boşluğu bırakılır.

## v3.0 Beta 6.8

- Asfalt dolgusu iki yolun ortak köşelerine tutunduğunda her kenar kendi yönüne ve şekline göre eşleştirilir. Düz kenarın karşıdaki kavise yapışıp dolguyu yok etmesi düzeltildi.
- Otomatik hizalama sınırı kendi üzerine katlarsa, yönünü ters çevirirse veya alanın yarısından fazlasını kaybettirirse çizilen sınır korunur. Geçersiz eşleşmeler yol çizgilerini kesmez.
- Mevcut projelerdeki dolgular, kayıtlı kontrol noktaları değiştirilmeden yeniden hesaplanır. Harita, SVG çıktısı ve simülasyon aynı asfalt sınırını kullanır.

## v3.0 Beta 6.7

- Asfalt Düzenle, köşeleri aynı kottaki yol, dönel kavşak ve asfalt yüzeylerine göre ayıklar. Yüzeyin altında kalan eski düzenlemeler saklanır ve görünen köşelerin seçimini engellemez.
- Refüj çizerken ve noktalarını taşırken imleç karşı yönlü taşıt yollarının birbirine bakan asfalt kenarlarının ortasına tutunur. Alt tuşu yakalamayı geçici olarak kapatır.
- Ayrı taşıt yollarının fiziksel olarak ayrık uçları aynı bağlantı numarasını paylaşmışsa açıkça eşleşen kollar ayrıştırılır. Gerçek yan kol bulunan bir birleşimde yol birleştirme koruması devam eder.
- Bir kavşakta başlayıp aynı bağlantı noktasında biten çok kısa bölümler yapay giriş ve çıkış üretmez. Bölünmüş yollarda karşı yöne dönüş için iç şeritler eşleştirilir.
- Virajlı kollarda ilk dönüş eğrileri sığmazsa araç şerit izini takip ederek daha kısa bir geçiş arar. Tek yön, levha, şerit oku ve araç gövdesi kontrolleri geçerlidir.

## v3.0 Beta 6.6

- Yol kenarına ve park cebine girişte araçların dönüş boyunca kaplayacağı alan hesaplanır. Yolları çakışıyorsa arkadaki araç, öndekinin manevra alanı boşalana kadar bekler.
- Kilitlenme durumunda park yerini hâlâ elinde tutan araç, arkadaki kuyruk yer açınca kendi izinden geri çekilebilir. Park etmiş araçlar ve aynı adımda parkını tamamlayacak araçlar kontrol edilir.
- Mahalle haritasındaki normal ve agresif sürüş senaryoları için kilit önleme ve geri çekilme testleri eklendi.

## v3.0 Beta 6.5

- Açılı yan yol bağlantılarının kenarları bağımsız çözülür ve kavisle ana yola bağlanır.
- Asfalt Düzenle gerçek bağlantı köşelerini gösterir. Geometri asfalt, kaldırım, kenar çizgileri ve simülasyonda ortak kullanılır.
- Bölünmüş ana yol ve kısa bağlantı parçalarında köşe hesapları iyileştirildi.
- Git kaynak düzeni, taşınabilir derleyici, yerel geliştirme sunucusu, tarayıcı testleri ve CI eklendi. Bu taşıma uygulama davranışını değiştirmedi.

## v3.0 Beta 6.4

- Dönel kavşağın çevresi halka biçiminde bir yol olarak modellenir. Bağlanan kolun iki kenarı halka üzerinde ayrı ayrı kesilir. Asfalt Düzenle bu kesişimlerdeki köşeleri gösterir.
- Refüj açıklıklarında yol çizerken şerit merkezleri, tek parça bölünmüş yolların uçlarında ortak yol ekseni yakalanabilir.
- Zemin seviyesindeki yol tünel veya köprüyle uç uca birleştiğinde orta refüjde gereksiz boşluk oluşması giderildi.

## v3.0 Beta 6.3

- Dönel kavşağa yol bağlarken imleç halka üzerindeki şeritlerin merkezlerini de yakalar.
- Bağımsız refüj çizerken ilk noktaya tekrar tıklamak şekli kapatır ve içini doldurur. Enter ile bitirilen refüj açık çizgi olarak kalır.

## v3.0 Beta 6.2

- İki yönü ve orta refüjü tek parça olarak çizme yeniden varsayılan oldu. **Yolu ayrı parçalara böl** seçeneği iki tek yönlü yolu ve refüjü bağımsız düzenlemeye açar.
- Park edilmiş araçlarla daralan sokaklarda, karşılaşan araçların geçiş sırası ve bekleme boşluklarının kullanımı yeniden düzenlendi. Parktan çıkan araçların katılım alanı korunur.
- Yakın kavşaklarda birbirini tıkayabilecek hareketler birlikte değerlendirilir. Dolu kavşaklara yeni araçların yığılmasını azaltmak için girişler sınırlandırılır.
- Simülasyon birbirini bekleyen araçların oluşturduğu döngüleri algılar. Duruma göre geçiş iznini geri alır, başka bir yasal rota arar, sağdan geçişi dener veya kuyruktaki araçlara sırayla geri manevra yaptırır.

## v3.0 Beta 6.1

- Kavşaklara açılıp kapatılabilen trafik ışıkları eklendi. Giriş kolları sırayla 15 saniye yeşil alır. Sıradaki kol açılmadan önce tüm kollar 2 saniye kırmızıda kalır.
- Aynı ışık düzeni kavşak denemelerinde ve şehir trafiğinde kullanılır. Işık ayarı projeyle birlikte kaydedilir.

## v3.0 Beta 6

- Aynı yaklaşımın iki tarafında farklı öncelik levhaları varsa soldaki ve sağdaki şeritler kendi taraflarındaki levhaya uyar. Tek taraftaki levha yaklaşımın tamamına uygulanır.
- Şeritlere yerleştirilen yön okları sıradaki kavşakta izin verilen manevraları belirler. Otomatik serbest oklar ek kısıtlama getirmez.
- Otobüs hattı oluştururken durakların yanı sıra geçilecek yollar da sırayla seçilebilir. Küçük otobüsler trafiğe katılır, duraklarda bekler ve varsa durak cebine yanaşır. Uygun yan şeritte boşluk bulan araçlar duran otobüsü geçebilir.
- Ring seferleri turu sürdürür, diğer otobüsler son durakta seferi tamamlar. Metro araçları da haritada hareket eder.
- Mahalle ve banliyö türünde ilgi noktaları eklenebilir. Yönlendirme tabelaları bu hedeflere ve diğer ilgi noktalarına bağlanabilir. Tabelaya uyan rotanın seçilme olasılığı artar.
- Agresif sürüşte yaklaşım boşsa araç DUR levhasında yavaşlayıp geçebilir. Normal sürüşte tam duruş korunur.

## v3.0 Beta 5

- Agresif sürüşte, tek şeritli bir kavşak girişinde genişletilmiş asfalt iki araca yetiyorsa farklı yönlere dönecek araçlar yan yana ilerleyebilir.
- Otobüs ve metro hatları arasında aktarmalı yolculuklar eklendi. Aktarma sayısı ve duraklara yürüme sınırı ayarlanabilir.
- Hat raporları durak bazında biniş ve inişleri, aktarma yönlerini ve hat kesimlerindeki tahmini yoğunluğu gösterir. Veriler CSV olarak dışa aktarılabilir.
- Şehir içi toplu taşıma araçları ve durak cepleri için arayüzde otobüs adı benimsendi.

## v3.0 Beta 4.1

- Bir otoparkın aynı kenarında veya farklı kenarlarında birden fazla giriş ve çıkış tanımlanabilir. Kapılar eklenebilir, taşınabilir ve başka bir yola bağlanabilir.
- Tek yönlü yol ucunun yönü kapının giriş mi çıkış mı olacağını belirler. Çift yönlü bağlantılar her iki harekete de izin verebilir. Yol kenarı bağlantılarında şerit yönü ve levhalar dikkate alınır.
- Park sıraları ile kapılar arasındaki iç güzergâhlar hesaplanır. Araçlar erişebildikleri kapıları kullanır, ortak geçişlerde birbirlerine yol verir. Kapı bazında giriş ve çıkış sayıları izlenebilir.

## v3.0 Beta 4

- **Otopark** aracıyla kapalı alan çizme eklendi. Alanın şekli, ölçeği ve sıra yönüne göre park yerleri yerleştirilir ve kapasite hesaplanır. Giriş kenarı ve başlangıç doluluğu ayarlanabilir.
- Bölge ve şehir trafiğinde araçlar hedef yakınındaki yol kenarı parklarına, ceplere ve otoparklara yönelir. Ayrılan yer başka araca verilmez. Park eden araçlar daha sonra yeni yolculuklara çıkabilir.
- Uygun yer bulunamazsa araç yol kenarında durarak yolculuğunu tamamlar. Park yeri kullanımı ve araçların hedeflediği yerler simülasyonda izlenebilir.
- Asfalt kenarlarını ve yol üzerindeki cepleri sürüklerken kullanılan çizim önizlemeleri hızlandırıldı.

## v3.0 Beta 3

- Yol ağı, yol parçaları ve ortak bağlantı noktaları üzerinden yeniden kuruldu. Aynı seviyede kesişen yollar bağlantıda otomatik bölünür. Farklı kotlardan geçen yollar ayrı kalır.
- **Bağlantılar** aracıyla ortak noktayı taşımak tüm bağlı kolları hareket ettirir. Yolun kendi ucunu sürüklemek o kolu bağlantıdan ayırır.
- Bölünmüş yol çizimi iki bağımsız tek yönlü yol ve ayrı bir refüj üretir. Çizim sırasında taşıt yolu ekseni ve şerit merkezleri yakalanabilir. Hedeflenen şerit, diğer yasal manevraları kapatmadan öncelik kazanır.
- Serbest asfaltın köşeleri yol geometrisine bağlanabilir. Simülasyon, yol üzerindeki adaların iki yanından geçebilecek manevraları araştırır.
- Köşe biçimlendirme işlemleri **Asfalt Düzenle** aracında toplandı. Eski haritalardaki yol bağlantılarını yeni ağa aktarma desteği eklendi.

## v3.0 Beta 2.3

- Yolcular başlangıç ve hedef yakınında uygun duraklar varsa otomobil yerine otobüs veya metro seçebilir. Yürüme mesafesi ve sefer aralığı bu tercihi etkiler.
- Toplu taşımayı açıp kapatarak talep karşılaştırılabilir. İki nokta arasında uygun hatlar incelenebilir ve ulaşım türlerinin payları görülebilir.
- Açık ve koyu arayüz temaları eklendi. Tarayıcı son seçimi saklar.

## v3.0 Beta 2.2

- Aynı şeritlerin kesintisiz sürdüğü ve manevraların çakışmadığı yol birleşimleri normal yol devamı olarak tanınır. Bu noktalarda gereksiz kavşak beklemeleri ve frenlemeler azaltıldı.
- Karar verilirken şerit eşleşmeleri, araç gövdelerinin izleyeceği alanlar ve kullanıcı tarafından konulan kurallar denetlenir.

## v3.0 Beta 2.1

- Aynı başlangıç ve hedef için alternatif rotalar hesaplanabilir. Araçlar farklı güzergâhlar seçebilir, kullanıcı seçenekleri haritada karşılaştırabilir.
- Tek araç görünümünde levhayla yasaklanan manevralar kırmızı kesikli çizgi ve yasak açıklamasıyla gösterilir. Araç bu manevraları kullanamaz.
- Yaya geçitlerinde yavaşlama açılıp kapatılabilir. Kasislerdeki hız düşürme korunur.
- Yol parçaları arasında düz devam eden araçların takibi iyileştirildi. Kuyruklarda parça sınırından kaynaklanan boşluklar azaltıldı.

## v3.0 Beta 2

- **Bina** aracıyla haritaya çokgen yapılar çizilebilir. Binalar ve ilgi noktaları yolculuk üretir. Bina içindeki bir hedef için yakın duvarın yola erişimi dikkate alınır.
- Bölge trafiği tüm şehrin yol ağı üzerinden planlanır. Bölge dışında başlayıp biten yolculukların seçili sınırdan geçen kısmı da görünür. Araçlar varışta yavaşlayıp sağa yanaşır.
- **İç yol** türü eklendi. Konut, garaj ve tesis bağlantılarında daha dar bir kesit ve 15 km/sa temel hız kullanılır.
- Yolun soluna, sağına veya iki tarafına parklanma ve doluluk oranı tanımlanabilir. Park edilmiş araçlar mevcut yol genişliğini kullanır. Daralan kesimlerde araçlar yavaşlar ve boşluklarda birbirlerine yol verir.
- Sürücülerin hız, takip aralığı ve hızlanma davranışları çeşitlendirildi. Kasisler, yaya geçitleri, hız sınırları ve trafik levhaları sürüşe yansıtıldı.
- Yakın ve bağlantılı kesişimler simülasyonda tek kavşak olarak ele alınabilir. Ana yol önceliği, dönüş yasakları, dönel kavşakta eş zamanlı geçiş ve kısa yol parçalarındaki manevralar iyileştirildi.
- Yolu bölme aracı mevcut noktalara tutunur. Yol noktaları sürüklenirken daha hafif bir çizim önizlemesi kullanılır.

## v3.0 Beta 1

- Tek kavşağın yanında **Bölge çiz** ve **Tüm şehir** seçenekleriyle yol ağı üzerinde trafik üretme eklendi. İlgi noktaları, ana yollar ve bölge girişleri yolculuk planlamasında kullanılır.
- **Normal** ve **Agresif** sürüş seçenekleri eklendi. Agresif modda araçlar diğer manevralarla çakışmadan geçebilecekleri zaman aralıklarını değerlendirir.
- Dönüş güzergâhları hesaplanırken ek asfalt, genişletilmiş yol kenarları ve yuvarlatılmış köşeler hesaba katılır. Asfalt dolguların yol kenarlarıyla birleşimi iyileştirildi.

## v3.0 Önizleme 2

- Seçili kavşakta birden fazla aracın birlikte hareket ettiği trafik denemeleri eklendi. Giriş kollarına göre talep ve geçiş önceliği ayarlanabilir.
- Araçlar önlerindeki trafiği, kavşak içindeki çakışmaları ve çıkışta yeterli alan olup olmadığını kontrol eder. Geçişler ve beklemeler sonuç ekranından incelenebilir.
- Tarla yollarının yüzeyi ve izleri asfalt yollardan önce çizilir. Kesişimde taşıt yolunun üzerinde toprak renkli bir şerit kalması giderildi.

## v3.0 Önizleme 1

- İlk trafik simülasyonu eklendi. Kullanıcı kavşak üzerinde bir giriş ve çıkış şeridi seçerek manevrayı tek araçla deneyebilir, dönüş eğrisini düzenleyebilir ve bağlantıya izin verebilir veya bağlantıyı kapatabilir.
- Denetim ekranı kopuk uçları ve sorunlu manevraları haritada gösterir. Otomobil gövdesinin asfaltın dışına taşıp taşmadığı ve dönüşün ne kadar keskin olduğu güzergâh boyunca kontrol edilir.
- Denemeler duraklatılabilir, adım adım ilerletilebilir veya art arda oynatılabilir.

## v2.7.1

- Levha direkleri orta refüje yerleştirilebilir. Mevcut direkler yol kenarı ile refüj arasında taşınabilir.
- Dar refüjler için yerleşim seçeneği eklendi. Refüj açıklıklarına direk konması engellendi.

## v2.7

- **Asfalt Düzenle** ile yol kenarlarını yerel olarak genişletme, daraltma ve karşı kenara aynalama eklendi. Kavşak köşelerinin iki kolu ayrı ayarlanabilir, pah veya kavis seçilebilir.
- Kaldırım yolun iki tarafı için ayrı ayarlanabilir ve düzenlenen asfalt sınırını izler.
- **Asfalt ve ada** aracıyla serbest biçimli asfalt dolgular, çim veya beton adalar ve taralı alanlar çizilebilir.
- Y ayrımlarında orta refüj ile kollar arasındaki boşluğu birleştirme ve U dönüşü ceplerinde refüj açıklığı oluşturma eklendi.
- **Levha direği** ile aynı yol kenarı direğine birden fazla levha takılabilir.

## v2.6.2

- Ana yolun iki tek yönlü kola ayrıldığı veya iki kolun birleştiği yerlerde otomatik geçiş geometrisi eklendi. Aynı kotta toplam şerit sayısı korunduğunda asfalt kenarları, şerit çizgileri ve ayrım ucu birbirine uyarlanır.

## v2.6.1

- **Yolları birleştir** aracı eklendi. Aynı tür ve kottaki iki yol uç uca birleştirilebilir. Özellikler farklıysa ilk yolun ayarları uygulanmadan önce onay istenir.
- Birleştirme sırasında yol üzerindeki nesnelerin ve hat güzergâhlarının konumları yeniden hesaplanır. İşlem geri alınabilir.

## v2.6

- Trafik levhaları için aranabilir katalog, ek plakalar ve yön ayarı eklendi. Yönlendirme tabelalarında altı adede kadar panonun metni, rengi ve oku ayrı seçilebilir.
- Yola bağlı kasisler eklenebilir ve konumları sonradan değiştirilebilir.
- Aynı kotta buluşan refüjler otomatik birleşir. **Refüj düzenle** ile açıklık oluşturma, taşıma, kapatma ve refüj genişliğini noktalara göre değiştirme eklendi.

## v2.5

- Otobüs ve metro hatları için ortak **Hatlar** paneli eklendi. Hat numarası, adı ve sefer aralığı düzenlenebilir.
- Otobüs durakları yol kenarına veya cebe yerleştirilebilir. Sırayla seçilen duraklar arasındaki güzergâh yol bağlantıları ve tek yönler üzerinden hesaplanır.
- Metro istasyonları hatlara bağlanabilir ve başka bir hatta taşınabilir. Yol birleşimlerinde asfalt ve kenar çizimlerinin örtüşmesi iyileştirildi.

## v2.4

- Yol kenarına park cebi ve toplu taşıma durak cebi çizme eklendi. İlk sürümde durak cebi **Minibüs cebi** adıyla sunuldu.
- Ceplerin konumu, genişliği, uzunluğu ve iki uçtaki geçiş mesafeleri ayrı düzenlenebilir. Aynı kenardaki ceplerin çakışması önlenir.

## v2.3

- Aynı kotta uç uca bağlanan asfalt yollar arasında bir şerit fark varsa geniş yol otomatik olarak daralır. Daralmanın hangi kenardan yapılacağı bağlantı hizasına göre belirlenir.
- Bağlantı enine taşınabilir. Otomatik geçişin uzunluğu değiştirilebilir, geçiş kaldırılıp yeniden eklenebilir.

## v2.2

- **Şerit daralt** aracıyla bir şeridin sona erdiği geçişler çizilebilir. Daralma iki kenara dağıtılabilir veya tek kenardan yapılabilir.
- Geçiş uzunluğu tutamaçla ya da sayısal olarak ayarlanabilir. Daralan bölümde yol kenarları, şeritler ve refüj birlikte şekillenir.

## v2.1

- Şerit çizgilerini yol bazında gizleme ve yön oklarını otomatik ya da elle yerleştirme eklendi. Manuel oklar sürüklenebilir ve otomatik moda dönüldüğünde saklanır.
- **Köşe yumuşat** ile asfalt yolların kesiştiği köşelere ayrı yarıçap verilebilir. Kavşak adasının çevre çizgisi yol bağlantılarında kesilir.

## v2.0

- Kent Atölyesi adıyla şerit tabanlı yol editörü, özellik paneli ve katman yönetimi sunuldu. Yol yönü, iki yöndeki şerit sayıları, şerit genişliği ve orta refüj ayarlanabilir.
- Tarla yolu, dönüş cebi, yol bölme, bağımsız refüj, kavşak adası ve yeşil alan araçları eklendi. Aynı seviyedeki yol kesişimlerinde çizgiler kesilir.
- Yaya geçidi, dur ve yol ver çizgileri, trafik levhası, yazı, metro hattı ve istasyonlar plana eklenebilir.
- Ölçek belirleme, mesafe ölçme, önceki JSON projelerini açma, katmanlı SVG ve farklı çözünürlüklerde PNG dışa aktarma desteklenir.

## İlk çalışmalar

### Kent planı (`KentAtolyesi.html`)

- Yol Atölyesi, görsel altlığı ve çizilmiş yol eksenlerini içeren düzenlenebilir bir kent planıyla açılır.
- Yol ağı, belirsiz bağlantılar ve kıyı çizgileri ayrı ayrı gösterilebilir. **Aslını göster** ile çizim altlıkla karşılaştırılabilir.

### Yol Atölyesi (`YolAtolyesi.html`)

- İlk editörde görsel altlık veya boş plan üzerinde yollar, metro hatları, istasyonlar ve kavşak adaları çizilebilir.
- Yol genişliği, viraj yumuşatma, kesikli orta çizgi, ızgara ve yola ya da raya tutunma seçenekleri bulunur.
- Yakınlaştırma, kaydırma, geri alma, JSON proje kaydı ve SVG dışa aktarma desteklenir.
