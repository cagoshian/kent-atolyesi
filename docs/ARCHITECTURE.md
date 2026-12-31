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

### Otobüslerin haritada gösterimi

`showBusLines` yalnızca çizim ve seçim için kullanılan `visible` listesini süzer. `rebuildTransit` seferleri ve aktarmaları tüm hatlardan kurmaya devam eder. Durak boyutu yalnızca `busStop.iconPct` içinde saklanır. Yeni duraklarda başlangıç değeri 100’dür. `readServiceIds` eski kayıtlarda geçerli bir nesne değeri yoksa projedeki `busStopPct` değerini bir defa uygular. Yüzde 10–200 arasına sınırlanır. Sonraki kayıtlarda genel ayar bulunmaz. `symbolWidth` çizim ve işaretçi yakalama boyutunu hesaplar. Durak bağlantısında kullanılan `w`, `rid`, `side` ve `at` bu ayarlardan bağımsızdır.

## Trafik

- `sim.js` yönlü şeritleri, manevraları ve kavşakları hesaplayan temel simülasyon kapsamıdır.
- `curves.js` ve `flared.js` asfalt alanına göre araç hareket geometrisini oluşturur.
- `rules6.js` levhalar, şerit okları ve geçiş önceliği kurallarını uygular.
- `routes.js` ve `district.js` hedefleri, bölgesel/şehir trafiğini, izinleri, araç üretimini ve ilerlemeyi yönetir.
- `fleet.js`, `behaviour.js`, `pace.js`, `diversion.js` araç profillerini, takip mesafesini, hareket ve geçiş davranışını kapsar.
- `junctions.js` manevra çiftlerinin çakışma aralıklarını, bekleme noktalarını, bağlantı gruplarını ve DUR denetimini hesaplar.
- `locks.js` bekleme ilişkilerini ve kilitlenme çözümünü işler. Geçici izinler, fiziksel çarpışma kontrolüyle birlikte değerlendirilir.
- `parkingflow.js` park alanı seçimi, yer işgali ve park hareketleri içindir. `parking/aisles.js` iç yol ağını kurar. `simulation/lottraffic.js` bu ağda geçiş sırasını ve kapıları yönetir.
- `operations.js`, `ridership.js` ve `ridereport.js` otobüs/metro seferleri, yolcu tercihleri ve istatistiklerini işler.
- `trafficui.js` ile `regionui.js` simülasyonun kontrol ve raporlama arayüzünü oluşturur.

## Kavşak izinleri

Ağ derlenirken `laneSweep` her manevrada yönlendirilmiş gövde örnekleri üretir. `connectMovements`, aynı çakışma için iki manevranın da kendi başlangıcına göre metre cinsinden giriş ve çıkış uzaklığını kaydeder. Yaklaşım ve çıkış taramasında görülen ek çakışmalarda izin ihtiyatlı biçimde sürer.

`groupGates`, araç boyu ve takip payıyla sığılmayan bağlantıları aynı gruba alır. `regionalPermits` her adımda önce mevcut izinleri ve yaklaşan ana yol araçlarını toplar. Daha sonra grubun tamamını kontrol eder ve son çıkışta yer varsa geçişi birlikte ayırır. `controlLimit` sonraki DUR levhasını kendi konumunda uygular.

`dynLine` araca aittir. Paylaşılan rotanın çizgisi değişmez. Sınırlı izin, yalnızca güvenli bekleme noktasına kadar olan kesimi tutar. Bağlı kavşaklarda bu nokta ilk kolun korunaklı bölümünde kalır. Tek kavşak simülasyonu aynı güvenli aralık hesabını kullanır. Son hareket önerileri her iki modda da `preventContact` denetiminden geçer.

`stageConnections` bağlı geçişler hesaplanmadan önce her güzergâhta ilk kavşaktan sonra beklenebilecek bir konum arar. Önceki manevranın çıkışını araç boyunun yarısı ve güvenlik payı kadar geçmiş olmak gerekir. Gövde her iki kavşaktaki kesişen hareketlerle sınanır. Çizgisi taşınamayan DUR, sinyal, servis bağlantısı veya dar geçitlerde bu adım uygulanmaz. İlk izin verildiğinde sıradaki bekleme noktasına kadar olan bölüm de ayrılır. Arkadaki araç bu konum için öndekini geçemez.

`signalHold`, bağlı kavşaklarda ikinci veya daha sonraki ışığın yeşil süresini denetler. Hız tahminine ara DUR beklemelerini ekler. Araç çizgiye yetişemeyecekse ilk izin ertelenir. Çok uzun geçişlerde aracın her çevrimde reddedilmemesi için yeni yeşilin başlangıcında tekrar izin istenebilir. Hareket sırasında her ışığın kendi çizgisinde kırmızı kontrolü sürer. İlk çizgisini henüz geçmemiş araçta kırmızıya dönen ışık, kullanılmamış izni düşürür.

`sweepConflicts` iki güzergâhta gövdelerin çakıştığı mesafe aralıklarını çıkarır. `clearsBefore`, hareket hâlindeki aracın bu alandan tahmini çıkışını diğer aracın azami ivmeyle ulaşabileceği en erken zamanla karşılaştırır. Önde bekleyen, takipte yavaşlayan veya ileride izinsiz bir geçişe takılabilecek araca serbest akış varsayılmaz. `requestOrder` önce öncelik ve bekleme süresinden hesaplanan sırayı, ardından istek zamanını ve araç kimliğini kullanır.

### Bağlı kavşaklarda zaman ve sıra

`linkedWindow` kesişen iki gövde taramasının ortak alanını kullanır. Önce izni olan aracın alanı zamanında boşaltıp boşaltamayacağını sınar. Çakışma izinli aracın ilerideki bir kavşağındaysa yeni talebin daha önce tamamlanması da denenebilir. Boşaltma tahminine 0,85 saniye eklenir. Diğer aracın azami ivmeyle en erken varışından önce bitmeyen geçiş reddedilir. Durmuş bir araç için kendiliğinden kalkacağı varsayılmaz. Tahminin yeterli olmadığı durumlarda mevcut izin sırası korunur.

`turnDue` çizgide bekleyen ve geçiş istemeye hazır ilk aracı seçer. Bölgesel simülasyonda koruma bağlı geçişlerde 10 saniye, bağımsız geçişlerde 18 saniye sonra devreye girebilir. Tek kavşak görünümünde bu süre 11 saniyedir. Bu eşikler geçiş süresini garanti etmez. `protectTurn` ve `protectedTurn` her adımda çakışan yeni talepleri tekrar karşılaştırır. İzni verilmiş araçlar ve bekleyenin yolunu açması gerekenler sırada geriye alınmaz. Sayaçlardan `stats.windows` zaman hesabıyla verilen izinleri, `stats.yields` sıra koruması nedeniyle ertelenen istekleri sayar. Aynı araç birden fazla adımda ertelenebilir.

### Birleşme izni ve durma çizgisi

`sharedOutlet`, giriş düğümleri farklıyken çıkış şeridi düğümü aynı olan iki hareketi tanır. Birleştikleri yolun kimliği tek başına yeterli değildir. `regionalPermits` etkin bir çakışmayı saptadıktan sonra ortak şeritteki izni zaman tahminiyle aşamaz. Aracın arkası çıkıştan kurtulana kadar önceki hareketin kaydı korunur. Tek kavşak simülasyonunda `fitsGap` aynı kuralı uygular.

`regionNetwork` yaklaşım geometrisini ilk taramada saklar. `refineStop`, kesişen hareketlerin ortak sınırı belirlendikten sonra aracın duracağı konumda gövdeyi 0,32 m payla tekrar sınar. Gerekirse yaklaşımın taranabilen kısmında 0,10 m adımlarla geriye gider. Ayrılan bir şeritten önceki ortak yol ve park alanına kadar olan tarama sınırı korunur. Bu işlem ağ hazırlanırken çalışır.

### Girişten önce başlayan ortak alan

Bir geçişin ilk gövde örneği zaten ortak alandaysa `sharedStart` yaklaşımı durma çizgisine kadar geri tarar. Yarım metre aralıklı örneklerde 0,32 m güvenlik payıyla her noktanın diğer araç tarafından en son hangi konumda işgal edildiği saklanır. `differentWindows` ve `linkedWindow` izin isterken iki aracın o anki konumuna göre bu aralığı daraltır. Önbellek güzergâh, geçiş ve tarama sonuna bağlıdır. Geçici sollama eğrileri önbelleğe girmez.

### Kalkış sırası ve dar sokaklar

`regionArrivals` bekleme süresini talebin oluştuğu adımdan sayar. 15 saniyeyi geçen kalkış kuyrukları kendi aralarında en eski talebe göre sıralanır. Sıranın başı 8 saniye sonra hâlâ kalkamıyorsa saniyede bir kez ilk sekiz talep arasında farklı bir ilk hareket aranır. Başta bekleyen aynı araç en çok iki kez geçilebilir. Park yerinden çıkışlar bağımsız rezervasyonlarını korur.

`originTurn` park sırası nedeniyle daralan yolun başında bekleyen araca bir sonraki güvenli aralıkta öncelik verebilir. Önceden alınmış izinleri, durmak için yeterli mesafesi olmayan sürücüyü veya dolu bir çıkışı geçersiz kılamaz. Yarışmalı kalkıştan sonra sıradaki geçiş yol trafiğine bırakılır. Sadece uzun son kesimde, her iki araç için de çıkışta yer varsa hareketli bir lideri tek araç izleyebilir. Ara bekleme ceplerinde ve tek şeritli servis yollarında bu istisna uygulanmaz.

`pressure` her saniye kavşağa yakın bekleyen araçları sayar. Beş veya daha fazla bekleyen varsa kalkış sınırlaması sürer. Daha küçük bir kuyruk uzun bir duruş nedeniyle kavşağı meşgul gösteriyorsa `departurePressure` en az 30 saniyedir bekleyenlere kavşak başına 30 saniyede bir kalkış hakkı tanıyabilir. Yakındaki dolu girişler ve bağlı geçişler ayrıca kontrol edilir. Ek kalkışın güzergâhında dar bir geçit varsa, o geçitteki sıra için en az 15 saniyedir duran başka araç varken ek kalkış ertelenir. Diğer geçitlerdeki hareketler ve olağan geçiş sırası bu kısıtlamadan etkilenmez. Sayaçlar yalnızca başarılı kalkışta güncellenir.

Dar bir sokaktan kalkış için bir dakika bekleyen araçta ek bir kontrol yapılır. İlk dar kesim en fazla 7 metre ileride başlamalı ve ilk kavşağın bekleme çizgisi beş araç aralığından uzakta olmalıdır. Aynı yönde dar kesimde veya hemen girişinde araç varsa ya da ilk kavşağın aynı kolunda başka bir araç varsa ek hak verilmez. Uzak kuyruğun bağlı olduğu her kavşaktaki 30 saniyelik sayaç da açık olmalıdır. Bu kontrol yalnızca yoğunluk nedeniyle beklemeyi kaldırır. Park yeri, giriş açıklığı, karşı yön, fiziksel mesafe ve mevcut rezervasyon denetimleri çalışmayı sürdürür.

`desiredV` dar kesimdeki hız tavanını aracın elindeki geçiş izninin kapsadığı park sırasına göre hesaplar. Otomobil park yerinden çıktıysa, karşılaşma manevrası yoksa ve hem kesim sonuna hem de park girişine bir araç aralığından fazla mesafe kaldıysa tavan 3,7 m/sn’den 4,95 m/sn’ye çıkar. Yolun kendi hız sınırı, virajlar, öndeki araç ve fren mesafesi bu tavanı düşürebilir.

### Geniş asfalt üzerinde taraf seçimi

`wideApproaches` agresif modda uygun girişlerin her iki tarafı için gövde taraması yapar. İkinci eğri yalnızca çakışma hesabına eklenir. `approachChoice` ve `flowChoice` ayrım öncesinde diğer tarafı, öndeki aracın dönüş yönünü ve bekleme çizgisine kadar olan yolu denetler. Araç bulunduğu konum ve yön korunarak aynı çıkışa devam eder. Şehirde `stats.switches`, tek kavşakta `switches` gerçekleşen değişimleri sayar. Bu davranışlar `tests/test_turn_windows.py` ile sınanır.

Geniş kola ayrılan yaklaşımda `regionNetwork`, karşı yönden çıkan araçlarla çakışmayı ayrımın öncesindeki ortak şerit boyunca da denetler. Bu nedenle bir bekleme çizgisi ayrımın gerisine taşınırsa o çizgi ile kavşak arasındaki ortak bölüm, yan kol kuyruklarının durma alanı hesaplanırken de dikkate alınır. Sınırlar ikinci taramadan önce bir kez alınır. Öncelik veya bekleme yeri, kolların hesaplama sırasına bağlı kalmaz. `tests/test_flare_clearance.py` yerleşik şehirde birbirini bekleyen iki farklı araç grubunu bu yaklaşımla sınar.

### Kavşaktan sonraki kısa bekleme alanı

`regionalExit` çıkışta kısa bir park daralması varsa ilk bekleme çizgisinin mesafesini araç boyu ve takip aralığıyla karşılaştırır. İkinci araca yer kalmayacaksa hızlı giden öncü araç da gövde kontrolüne katılır. Böylece öndeki henüz frenlemeden kavşak içine ikinci bir araç alınması önlenir. Daha uzun çıkışlarda aynı yönde ilerleyenlere tanınan akış korunur.

## Otopark iç trafiği

`shortLotReturn` her çıkıştan aynı otoparkın başka bir geçerli girişine giden kısa bağlantıları yönlü şerit ağı üzerinde arar. Arama sınırı on araç ve takip aralığı toplamıdır. Bağlantı bulunduğunda `canLeaveSlot` kapı ile ilk bekleme çizgisi arasındaki alana sığan araçlara ek olarak koridorda bir sürücünün kapıya yaklaşmasına izin verir. Kapı ağzından tümüyle ayrılmamış araçlar da bu sayıya girer. Kapasite dolduğunda yeni talep park yerinde bekler. Diğer çıkışlar kendi kapasitelerini kullanır. Bu kontrol koridor ve çarpışma denetimlerinden önce uygulanır.


`linkAisles`, tek kapılı alanlarda da koridorları park yerleri ve birleşim noktalarında böler. Her kapıdan erişilebilen park yerlerine giden yollar en kısa yol hesabıyla bulunur. Bu düğümler kentin yol ağına eklenmez. Rota otoparkı yalnızca başlangıç veya hedef olarak kullanır. Geniş geçitlerde iki yön sağa kaydırılır, dar bağlantılarda ortak eksen kullanılır.

`aisleTrip` kapı, koridor birleşimleri ve geri çıkma eğrisinde durulmaması gereken aralıkları hesaplar. `aisleConflicts` aynı iki araç yolunun farklı yerlerde kesişebileceğini hesaba katar. Önbellekte yalnızca güzergâh geometrisi bulunur. `parkingAccess` her adımda hareketleri yeniden toplar ve kesişen bölümleri sıraya koyar. `clearAisleCycle` döngüdeki bir aracı ancak bir sonraki bekleme noktasına kadar yol açıksa öne alır. Son gövde denetimi ve ana yola katılma kuralları geçerliliğini korur.

Park yerinin ayrılması kapıda öncelik oluşturmaz. `landingBlock` giriş sonrasında aracın yoldan tamamen çıkabileceği ilk bekleme alanını denetler. Giriş bağlantısı kısaysa bu denetim son kavşak iznine katılır. Çıkışta `canLeaveSlot` geri manevrayı ve ilk bekleme alanını kontrol eder. `vacating` geri manevra bitene kadar aynı park yerinin yeniden ayrılmasını önler. Aynı çıkışı kullanan sıralar arasından hareket edebilen en eski istek seçilir.

Tek araç genişliğindeki bağlantılar için `streetPlan` iç yol ile servis yolunu kapıda ayırır. Aracın arka kısmı kapıyı geçene kadar ortak yolun izni korunur. `streetBlock` çıkış izninden önce, kapının hemen yanında park eden bir aracın çıkışla kesişen dönüşünün tamamlanmasını bekler. Uzak bir kavşağın yoğunluğu tek başına kapıyı kapatmaz. Yoğun bir rotaya doğru aynı çıkıştan ilerleyen araç varsa, sonraki araç yerinde bekleyebilir.

Bir otopark ağzı kavşak çıkışına yakınsa `regionalExit` öndeki araç durduğunda kalan mesafeyi de sınar. Aynı çıkışı kullanacak takipçinin arkası kavşağı boşaltamıyorsa izin ertelenir. Öndeki aracın kavşak izni sona erdiğinde, giriş çizgisine yaklaşan gövde hızından bağımsız olarak çıkış taramasında kalır.

### Dönüş alanı ve koridor kilitleri

Aynı kapıya ilerleyen iki aracın arasındaki mesafe kıvrılan bir çıkışta yanıltıcı olabilir. `turnLimit` kapının hemen önündeki takipçiyi, öndeki araç doğrulurken arka köşesinin tarayacağı alanın dışında tutar. Hesap, güzergâh boyunca 12,5 cm aralıklarla önbelleğe alınan yönlü gövde konumlarını kullanır. Konumlar güzergâha aittir. Bir aracın konumu, sıra hakkı ya da hareket izni bu önbelleğe yazılmaz.

Aynı güzergâh geri döndüğünde araçlar bir kolda birbirini takip ederken öbür kolda karşı karşıya gelebilir. `aisleConflicts` iki örneğin aynı ortak kesitte birbirine yakın olması şartını arar. Park yerinden ayrılmadan önce uzun bir ortak geçide girmiş araca yer kalıp kalmadığı denetlenir. `blockedLanding` karşıdaki araç üçüncü bir aracı beklese de geçidin sonundaki doluluğu dikkate alır.

`waitCycles` hem genel simülasyonda hem otopark grubunda kullanılır. Bir aracın son fren sebebi ile aynı anda bulunduğu noktada geçerli olan koridor engeli iki ayrı bağlantı olabilir. İlerideki bir bekleme çizgisi, kırmızı ışık ya da DUR beklemesi tek başına karşılıklı kilit oluşturmaz. Döngü içinde önce önündeki bağlı kesimi tamamen boşaltabilecek araç aranır. `aisleLanding` birbiriyle örtüşen çakışma aralıklarını ve durulmayacak bölümleri birleştirir. `aisleObstruction` buraya kadar gövdeyi 12 cm adımlarla sınar. Özel geçiş hakkı yalnızca o grupta ve sınırlı süreyle geçerlidir.

`backPlan` kilitlenmiş bir aracın gerisinde en fazla beş araçlık bir sıra için yer arar. Otopark içindeki geri çekilme, yolculuğa başlarken park yerinden geri çıkma hareketinden ayrıdır. Plan park yerinden kalkış eğrisine dönemez, kapıdan geriye geçemez ve farklı bir otoparka uzanamaz. Varışta park yeri ayrılmış kalır. Bekleyen aracın yolu, planlanan son konumlara göre açılmıyorsa plan reddedilir. En arkadaki araçtan başlanır. Her adımda park edilmiş gövdeler ve hareket eden araçlar yeniden denetlenir. Ana yol izinleri ile `preventContact` yürürlükte kalır.

### Şerit birleşimi ve varışta yanaşma

Aynı yolda iki farklı kesit aynı şerit düğümünde bitiyorsa `regionalMotion` sıralamayı çıkışa kalan mesafeyle yapar. Eşitlikte küçük araç kimliği öne geçer. Eğri yolun daha uzun olması yüzünden o anki doğrultuya göre yapılan ikinci bir karşılaştırma, iki araca da birbirini beklemesini söyleyebilirdi. Takipçi, çıkışa kalan mesafenin yanı sıra öndekinin arka köşesinin kaplayacağı alanı da kontrol eder. Farklı düğümlere giden şeritler için `weaveLimit` ve `mergingFollowLimit` her iki yönde de kullanılmaya devam eder.

`approachCurb` yanaşma için kaydırdığı her parçanın eski doğrultudaki ilerlemesini kontrol eder. İlerleme önceki uzunluğun dörtte birinin altına inerse yanaşmayı o parçadan sonra başlatır. Yeterli uzunluk kalmazsa araç mevcut güzergâhını korur. `test_road_clearance.py` bu iki davranışı haritadan bağımsız sınar.

## Şehir trafiği ve bekleme halkaları

`networkflow.js` ağın sabit bilgilerini ve o koşudaki trafiği ayrı tutar. `estimateDemand` her başlangıç noktasının ağırlığını o noktadaki erişilebilir hedeflerin göreli ağırlıklarıyla çarpar. İlk rota üzerindeki her kontrollü manevra için giriş şeridi ve kavşak yükü birikir. Şerit başına 5,5 saniyelik varsayıma DUR için 2, YOL VER için 1 saniye eklenir. Kavşak başına ışıklı geçişlerde 4, diğerlerinde 2,8 saniye kullanılır. Hesap, ağ büyüklüğünden gelen eski tahmini en yoğun şeridin ve kavşağın bütçeleriyle sınırlar. Saatlik talep 50’lik adımlarla 300 ile 7.000 arasında kalır. Bu değerler simülasyon içi tahmindir. Pozitif kullanıcı talebi önceliklidir.

`circulationLoops` bir izin noktasının çıkışından sonraki kontrollü şeride kadar adresleri ve kesintisiz birleşimleri izler. Kullanılabilir uzunluktan duruş ve araç gövdesi paylarını düşer. Her bağlantı için yönlü bir geri dönüş arar. Hesap yerel kalır. En çok on giriş şeridi, bağlantı başına 155 metre ve toplam 3–68 araçlık tahmini alan taranır. Bu sınırlar tüm olası döngülerin bulunmasını garanti etmez.

`networkPressure` bir saniyede bir, içeri girmeye hak kazanmış araçları ilk durabilecekleri kola yazar. En az iki kolda kuyruk oluştuğunda ve tahmini alanın yaklaşık yüzde 78’i dolduğunda koruma başlar. `loopBlock` dışarıdan dolu kola yeni bir giriş isteğini en çok 16 saniye bekletebilir. İzinliler, ışıkla yönetilen kollar ve bekleme zincirinin açılması için gerekli araçlar bu beklemeden muaftır. `fillsCircuit` en çok 12 araçlık halkalarda yeni kalkışları ayrıca kontrol eder. Yola çıkmayan yolculuklar kuyrukta kalır.

`serviceOffers` geçişe hazır olup çizgide 18 saniye durmuş servis kollarını aynı çıkış düğümünde sıralar. Talep devam ederse 25 saniyelik koruma sonrasında beş saniye genel sıralama uygulanır. Araç izin alınca koruma kalkar. `indexLandings` aynı yaklaşımda verilmiş iznin önüne yeni bir araç yerleşmesini de önler.

`routeWeights` ve `divertTraffic` kuyruk maliyetlerini yönlü şeritlere uygular. İkinci kontrol en çok dört kavşak ilerisine bakar. Çizgiye 42 metreden az kalınca yeterli fren mesafesi varsa aynı girişten yeni bir kol aranabilir. Tahmini kazanç en az dokuz saniye ve yüzde 12 olmalıdır. Geçilmiş yol, varış noktası ve varsa park manevrası aynı kalır. Başarılı değişiklikten sonra yeni yoğunluk değerlendirmesi için 40 saniye beklenir.

`confirmRetreat` son çarpışma kontrolünden sonra kabul edilen hareketi kaydeder. `checkRecoveries` geçiş bekleyen aracı 20 saniye izler. Araç kavşağı geçer veya bir araç boyu ve izleme payı kadar ilerlerse kayıt silinir. Aksi durumda hedefe ulaşan, yarıda kalan ve hiç başlayamayan manevralar ayrı sayılır. Son iki durumda 60 saniyelik olağan tekrar aralığı sonrasında yol yeniden denetlenir.

`sameRetreat` tamamlanıp geçişi açamayan manevrayı aynı koşullarda tekrar seçmez. Araçlardan biri başka bir geçişe ulaştığında, konumu en az 1 m değiştiğinde veya 12 m çevredeki aynı seviyede bulunan araçlar değiştiğinde bu engel kalkar. Çevredeki araçların en az 0,60 m yer değiştirmesi de yeterlidir. Yeni plan yine geri manevra ve temas kontrollerinden geçer. Otopark koridorları kendi geçiş doğrulamasını kullanır.

## İlerideki bakım

Mevcut modül sınırlarını koruyarak test kapsamı artırılabilir. Paylaşılan küresel durumun açık fonksiyon girdilerine dönüştürülmesi ve ES modüllerine geçiş, ayrı ve kademeli bir çalışma olarak ele alınmalı. Uygulamanın tek HTML dağıtım biçimi korunabilir.

`simulasyon-ilk-plan.md` trafik simülasyonunun ilk tasarım planıdır; tarihsel bağlam sağlar. Güncel davranışın asıl kaynağı uygulama kodu ve testlerdir.

### Yolculuk süreleri

`tripstats.js` durumunu her yeni bölge veya şehir koşusunda `d.times` altında oluşturur. Sayaçlar 0,1 saniyelik adımlar kullanır. Kalkış ancak aracın ağa alınması kesinleştiğinde sayılır. `born - created` gecikmesinin frekans tablosu %95 sınırını rapor açıldığında hesaplamak için kullanılır. Aynı isimli farklı kaynaklar birbirine eklenmez. Kuyrukta kalan talepler, yola çıkanlar ve biten seyahatler ayrı gruplardır.

Hareket uygulandıktan sonra 1 km/sa altındaki her adım otomobilin duruş sayacına eklenir. Park kesimleri ve otopark girişi beklemesi önceliklidir. Diğer duruşlar sıradaki kavşağın girişinden önce, geçiş izni alınmadan ve çizgiye en fazla 65 m kala ilgili kavşağa yazılır. Konum toplamları devam eden seyahatleri de içerir ve bütün duruşları kapsamaz. Konum veya adım sürekliliği değiştiğinde kesintisiz duruş baştan sayılır. Biten yolculukta hareket süresi araç ömründen duruş çıkarılarak bulunur. Bu veriler karar veya rastgele sayı üretiminde kullanılmaz ve proje dosyasına yazılmaz.

### Trafik denetimi

`tests/audit_harness.py` derlenmiş uygulamanın bellekteki test kopyasına `tests/traffic_audit.js` gözlemcisini bağlar. Bağlama noktalarından biri kaybolursa test durur. Her adımda temas çözümü sonrasındaki hareket, araçlar listeden çıkmadan önce gözlenir. Yönlü gövde dikdörtgenlerinin kesişimi ayrı bir izdüşüm hesabıyla sınanır. Aynı çıkışın eşzamanlı sahipleri, şerit yönü, hareket yasağı, ok, ışık ve normal sürüşte DUR geçişi izlenir. Park kapasitesi, yer tahsisi ve talep kimlikleri ayrıca sayılır. Bir saniye arayla her duran aracın kaydedilen tek engelleyicisi üzerinden bekleme halkaları aranır.

Denetim derlenmiş ağın yol, yön, kontrol çizgisi ve ışık planını kullanır. Kaynak geometrisinin veya levha eşlemesinin doğruluğunu kanıtlamaz. Temas kontrolü adım sonundaki aktif taşıtları kapsar. Adım arasındaki süpürülen alanı veya park edilmiş gövdeleri sınamaz. Agresif modda koşullu DUR geçişi ve tüm yol verme kararları için hakemlik yapmaz. Kısa döngüler çözülebilir. Biriken gecikmeyi, kalan kuyruğu ve tamamlanan seferleri birlikte değerlendir.
