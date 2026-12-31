const modal=$('dialog'),DRAFT='kent-atolyesi.v2.last';
let draftSaved=false,priorDraft=null,exporting=false;
function openDialog(title,body){
 modal.innerHTML='<div class="heading"><h2>'+esc(title)+'</h2>'+ib('close','close','Kapat')+'</div><div class="body">'+body+'</div>';
 if(!modal.open)modal.showModal()
}
function closeDialog(){modal.close();modal.innerHTML='';if(tool==='scale'&&pts.length===2){pts=[];cursor=null;preview()}}
modal.oncancel=e=>{e.preventDefault();closeDialog()};
function entry(act,ico,name,note){return '<button data-act="'+act+'" class="entry">'+icon(ico)+'<span><b>'+esc(name)+'</b><small>'+esc(note)+'</small></span></button>'}
function fileDialog(){
 let last=null;try{last=localStorage.getItem(DRAFT)}catch{}
 openDialog('Proje',entry('load','folder','JSON projesi aç','Kent Atölyesi 1, 2 ve 3.0 projeleri')+entry('bg','image','Görsel ekle veya değiştir','PNG, JPG veya WebP • Cihazından yükle')+(last?entry('restore','undo','Yerel taslağı aç','Bu tarayıcıdaki son otomatik kayıt'):'')+(priorDraft&&priorDraft!==last?entry('prior','undo','Önceki oturumu aç','Uygulamayı açtığındaki yerel kayıt'):'')+entry('rename','text','Adı değiştir',doc.name)+entry('new','plus','Boş plan oluştur','Çalışma alanının boyutlarını belirle')+entry('home','map','Ada kentine dön','Kuşbakışı görsel ve 49 yol parçası')+entry('opsDemo','lines','Sahil ringi ve metro','12R • Şeritte duruş, sollama ve durak cebi')+entry('lanesDemo','sign','İki şerit, iki öncelik','DUR, YOL VER ve bağlayıcı şerit okları')+entry('signedDemo','sign','Kurtuluş’a iki rota','Bağlı POI ve yönlendirme tabelasının etkisi')+entry('changeDemo','lines','Aktarma örneği','Sahil’den kampüse • 12A → M1 → 8K')+entry('flareDemo','drive','Geniş kavşak girişi','Tek şerit • Agresif modda iki farklı dönüş')+entry('gateDemo','lot','Çok kapılı otopark','Kıyı Caddesi • Ayrı giriş ve çıkış yolları')+entry('parkDemo','lot','Otopark örneği','Yol kenarı, park cepleri ve iki açık otopark')+entry('shapeDemo','shapeEdit','Kurtuluş kavşak örneği','Asfalt düzenleme, bordür, çoklu levha ve U dönüşü')+entry('splitDemo','join','Y ayrımı ve refüj örneği','İki tek yönlü kol arasındaki adayı refüje bağla')+entry('streetDemo','medEdit','Trafik ve refüj örneğini aç','Levhalar, kasisler ve iki farklı refüj birleşimi')+entry('rideDemo','lines','Hat örneğini aç','M1 metrosu ve 12A otobüs hattını düzenle')+entry('demo','demo','Örnek kavşağı aç','Cepler, bisiklet yolu ve refüjlerle çalış')+tip('Yerel taslak tarayıcıya bağlıdır. Kalıcı kopya için Kaydet ile JSON dosyanı indir.'))
}
function helpDialog(){openDialog('Kent Atölyesi • Kısa rehber',
 '<h3>3.0 · Kararlı sürüm</h3><p>Dar sokakta geçiş izni alan otomobil, park manevrası ve bekleme cebi yaklaşımında yeniden yavaşlar. Uzaktaki yoğunluk sürerken boş kalan yerel kollardan kontrollü kalkış yapılabilir.</p>'+
 '<h3>3.0 · RC2</h3><p>Haritada bir otobüs durağı seçip Simge boyutu alanını %10–200 arasında ayarla. Yeni duraklar %100 boyutunda oluşturulur. Eski projelerdeki duraklar mevcut boyutlarını korur.</p>'+
 '<h3>3.0 · RC1</h3><p>Simülasyonda Canlı trafik bölümünden Sonuçlar’ı aç. Tamamlanan yolculuklarda kalkış sırasını, hareketi ve duruşu ayrı inceleyebilirsin. Kalkış kuyruğundaki %95 sınırı, yola çıkan her yüz otomobilden en az 95’inin aşmadığı bekleme süresidir. Kavşak ve park başlıklarını açarak toplam duruşun nerede biriktiğini ve en sık görülen nedeni bulabilirsin.</p>'+
 '<h3>3.0 · Beta 7.7</h3><p>Katmanlar veya Hatlar panelinden otobüs hatlarını gösterebilir veya gizleyebilirsin. Şehir veya bölge simülasyonunda Talep bölümünden park yeri arayacak araçların yüzdesini seç.</p>'+
 '<h3>3.0 · Beta 7.6</h3><p>Farklı kollardan aynı şeride katılan araçlar sırayla geçer. Motor, durma konumunda diğer araçlara yer kalıp kalmadığını kontrol eder. Geri manevra yarıda kalırsa veya çevrede yer açılırsa tekrar denenebilir.</p>'+
 '<h3>3.0 · Beta 7.5</h3><p>Talebi 0 bırakırsan motor, yolculukların hangi şeritlerde ve kavşaklarda toplandığına göre saatlik bir hedef hesaplar. Otomobiller yoğun kolları başka bir yasal güzergâhtan geçebilir. Birbirine bağlı kuyruklar büyüdüğünde dışarıdan girişler kısa süreli bekletilir. Uzun süre bekleyen servis çıkışları da ilk uygun boşluk için sıraya girebilir.</p>'+
 '<h3>3.0 · Beta 7.4</h3><p>Kavşak girişinden önce kesişen dönüşler de geçiş hesabına katılır. Dar sokakta uzun süredir çıkamayan araç, ilk güvenli boşluk için sıraya girer. Sıranın başındaki araç bir dönüşü bekliyorsa farklı yöne giden araçlar sınırlı sayıda öne geçebilir.</p>'+
 '<h3>3.0 · Beta 7.3</h3><p>Otopark çıkışlarında öndeki aracın dönüş alanı korunur. Koridorlarda sıkışan araçlar, arkalarında yer varsa sırayla geri çekilip diğer araca yol verebilir.</p>'+
 '<h3>3.0 · Beta 7.2</h3><p>Bağlı kavşaklarda araçlar aynı alanı farklı zamanlarda kullanabiliyor. Durma çizgisinde uzun süre bekleyen araca çakışan yeni talepler karşısında sıra veriliyor. Agresif modda, asfalt yeterince genişse farklı yöne giden bir araç kuyruğun boş tarafından geçebiliyor.</p>'+
 '<h3>3.0 · Beta 7.1</h3><p>Yakın kavşaklarda araçlar, gövdelerinin sığdığı güvenli ara noktalarda sıra bekleyebilir. Otopark koridorları çizdiğin alanın içinde otomatik oluşur. Aynı anda farklı sıralarda park edilebilir. Bir park yerinin ayrılması giriş kapısını kapatmaz.</p>'+
 '<h3>3.0 · Beta 7</h3><p>Kavşaklarda araçlar dönüş yollarının kesiştiği alanları sırayla kullanır. Uzun bir kolda güvenli yer varsa ilk çakışmaya kadar yaklaşabilirler. İki kavşak arasına araç sığmıyorsa birlikte geçiş izni beklerler. DUR levhası kendi kolunda geçerlidir. Yeşil ışıkta bile çıkış doluysa araç bekler.</p>'+
 '<h3>3.0 · Beta 6.9</h3><p>Kavşak girişlerinde durma çizgisinin geri çekilme mesafesi sınırlandı.</p><h3>3.0 · Beta 6.8.4</h3><p>Otoparklarda araçlar artık içerideki başka bir aracın park etmesini kapıda beklemeden aynı anda girip gezebilir ve park edebilir. Kapıda yalnızca öndeki aracın giriş ağzını boşaltması beklenir. Servis çıkışı bağlı 3 kollu kavşaklarda ana yol düz geçişi kesintisiz akar.</p><h3>3.0 · Beta 6.8.3</h3><p>Araç yolculuklarının yaklaşık dörtte biri varışta park yeri arar; erişimde otopark veya park cebi varsa önce bunları kullanır, ikisi de yoksa yol kenarı park yerine bakar. Diğer araçlar hedefte sağa yanaşıp yolculuğu bitirir.</p><h3>3.0 · Beta 6.8.2</h3><p>Birden fazla kapısı olan otoparklarda araçlar içerideki ortak geçidin boşalmasını kavşaktan önce bekler. Ana kolları korunan kavşakta yeni bağlantı eklendiğinde trafik ışığı açık kalır.</p><p><b>Park ve durak cepleri</b> için cebi yol ucuna kadar uzat. Komşu yol boşsa ilgili uçtan devam ettir. Aynı kenardaki eş genişlikteki cepler kendiliğinden birleşir. İstersen cep ayarından bu özelliği kapatabilirsin.</p><p><b>Asfalt ve ada</b> ile iki yol arasını doldururken düz kenarın iki ucunu seçmen yeterli. Kavisli tarafta yol kenarını izleyen noktalar ekle.</p>'+
 '<p><b>İki ayrı taşıt yolu</b> arasına refüj çizerken “Refüj ortası” işaretini izle. Alt tuşuyla serbest çizebilirsin.</p>'+
 '<p><b>Karşıya geçiş</b> için açıklığın iki yanında mevcut bağlantı noktalarını kısa bir yolla birleştir. İki yönde geçiş için 1+1 şerit seç. Asfalt alanı tek başına trafik bağlantısı oluşturmaz.</p>'+
 '<p><b>Yol kenarında park</b> ederken dönüş alanları çakışıyorsa arkadaki araç öndekinin yer açmasını bekler. Kilitlenme olursa uygun boşlukta sırayla geri çekilebilirler.</p><p><b>Açılı yan yollar</b> ana yola bağlandığında iki kenar ayrı ayrı hesaplanır. Asfalt düzenle (E) ile turuncu köşeyi sürükle. Sağ tıkla otomatik kavise dön.</p><p><b>Bağlantılar</b> • Refüj açıklığında şeridi, bölünmüş yolun ucunda ortak ekseni yakala. Zeminle tünel veya köprü uç uca birleştiğinde refüj devam eder. Dönel kavşakta mavi halka şeridi gösterir. Asfalt düzenle ile kolun iki köşesini bağımsız olarak düzenle. Alt ile serbest çiz.</p><p><b>Şerit kuralları</b> • Aynı yaklaşımın soluna DUR, sağına YOL VER koy. İki levhayı da aynı akışa çevir. Yalnız bir tarafta levha varsa tüm şeritler ona uyar. Tek sayıda şeridin ortasında daha kısıtlayıcı öncelik geçerlidir. Simülasyonda giriş önceliğini Otomatik bırak.</p><p><b>Yön okları</b> • Yol özelliklerindeki Şerit yön okları bölümünden bir yön seç veya Manuel ile şeride ok yerleştir. Seçtiğin yönler sıradaki kavşakta bağlayıcıdır. Otomatik · serbest seçeneği dönüşleri kısıtlamaz. Normal modda araçlar DUR önünde durur. Agresif modda yol boşsa yavaşlayarak geçebilirler.</p><p><b>Seferleri izle</b> • Simülasyon → Örnekler → Sahil ringi ve metro ile başla. Otobüsler şeritte durduğunda güvenli boşluk bulan otomobiller yan şeritten geçebilir. Uygun bir otobüs cebi varsa araç cebe yanaşır. Şehir ve bölge simülasyonunda Talep menüsünden araçları ve yolcuların toplu taşıma tercihini ayrı ayrı yönetebilirsin.</p><p><b>Geniş kavşak girişleri</b> • Asfalt düzenle ile tek şeritli girişe yaklaşırken yolu genişlet. Agresif modda yeterli alan varsa farklı yönlere dönen araçlar yan yana ilerler. Kavşakta Trafik sekmesinden araç yollarını açıp bir çıkışı kapatarak deneyebilirsin.</p><p><b>Otobüs ve metro</b> • Tüm şehir veya seçili bölgede Talep bölümünden aktarma sayısını ve yürüme sınırını belirle. Hat istatistiklerinden bir hat seçerek duraklardaki hareketi, aktarma yönlerini ve kesimlerin tahmini yoğunluğunu incele. CSV ile tüm sayıları dışa aktar.</p><p><b>Otopark (Shift + G)</b> ile yol yanında bir alan çiz. Enter ile bitir. Aynı kenara birden fazla yol bağlayabilirsin. Otoparka yönelen tek yönlü yol ucu giriş, uzaklaşan uç çıkış olur. Çift yönlü bağlantı ikisine de izin verir.</p><p>Otoparkı seçip <b>Kapı ekle</b> ile yola tıkla. Yolun yanından giriş ve çıkışta araçlar o şeridin yönüne uyar. Haritadaki K işaretini sürükleyerek konumu ayarla. Hedef simgesi kapıyı başka yola bağlar. <b>Otomatik</b> elle yaptığın ayarları silip kapıları tekrar bulur. Proje menüsündeki <b>Çok kapılı otopark</b> örneğini deneyebilirsin. Gerçek boyutlar için proje ölçeğini ayarla.</p><p>Alan ve şehir trafiğinde araçlar hedef yakınındaki park yerlerini kullanır. Bir aracı izleyerek park edeceği yeri görebilirsin.</p><p>Üst çubuktaki ay veya güneş simgesi arayüz temasını değiştirir. Tercihin bu tarayıcıda saklanır.</p><p><b>Shift + S</b> ile trafik simülasyonuna gir. Haritadan <b>Bölge çiz</b> ile sınırı işaretleyip Enter’a bas veya <b>Tüm şehir</b> ile bütün ağı seç. POI ekle ile yolculuk noktası oluştur. Normal ve Agresif modlarını aynı taleple deneyebilirsin. Tek kavşağı incelemek için numarasını seç. Talep ve öncelik ile her girişi ayarla. Tek araç sekmesinde mavi girişten yeşil çıkışa sürükleyerek bağlantı düzenle. Denetim listesinde kopuk uçlara ve engellere tıklayabilirsin. Esc ile plana dön. Kurallar Kaydet ile JSON dosyana eklenir.</p>'+
 '<p><b>Toplu taşıma</b> bölge ve şehir simülasyonunda varsayılan olarak açık. Hatlar bölümünden durakları bağla ve sefer aralığını ayarla. Bir çıkış ve varış seçerek uygun hatları incele. Talep bölümünden aynı senaryoyu toplu taşıma kapalıyken de deneyebilirsin.</p>'+
 '<h3>Mahalle trafiği</h3><p><b>Bina (Shift + B)</b> ile en az üç köşe seçip Enter’a bas. <b>İlgi noktası (Shift + N)</b> ile bina içine bir hedef koyarsan en yakın duvar erişim cephesi olur. Bina ve POI ağırlıkları yolculuk sıklığını etkiler. Ulaşılabilir en az iki farklı adres gerekir. Bölge çiz, şehir genelinde oluşan yolculukları bölge içinde gösterir. Transit sayacı bölge dışında başlayıp biten rotaların geçişini sayar.</p>'+
 '<p><b>İç yol (Shift + Y)</b> evlere, otoparklara ve tesislere 15 km/sa temel hızla erişim sağlar. Seçili yolda <b>Yol kullanımı → Yol kenarı parkı</b> ile kenarı ve doluluğu seç. Park eden araçlar mevcut asfaltı paylaşır. Dönüşler ve karşılaşmalar için boşluk bırakılır. Geçişe yer kalmazsa park üretilmez. Ölçeği ayarlamak dar yollarda özellikle önemlidir.</p>'+
 '<p>Yol üzerindeki noktalarda <b>Yolu böl (B)</b> aracını kullan. Alt tuşu basılıyken serbest böl. Yakın ve birbirine bağlanan kesişimler simülasyonda birleşik kavşak olarak gösterilir. Plandaki yol parçaları ayrı ayrı düzenlenebilir.</p>'+
 '<h3>Asfalt ve kaldırım</h3><p><b>Asfalt düzenle (E)</b> ile bir kenarı tutup dışarı veya içeri sürükle. Kaydırma miktarını ve geçiş boyunu düzenle. Shift ile boyuna konumu sabitle. Aynala, aynı profili karşı kenara kopyalar. Sağ tıkla tek noktayı kaldır.</p>'+
 '<p>Kavşaktaki turuncu baklavayı sürükle. İki mavi tutamaçla köşenin iki kolunu ayrı ayrı ayarla, sonra pah veya kavis seç. Bir yolda <b>Kaldırım</b> açılınca kenarı izler. Sol ve sağ, A ucundan B ucuna göre belirlenir. Eski planlarda yolun beyaz dış konturunu Kenarlar ve görünüm bölümünden kapatabilirsin.</p>'+
 '<p><b>Asfalt ve ada (Shift + A)</b> ile asfalt dolgu, çim veya beton ada ve taralı alan çiz. Enter ile kapat. Dolgu otobüs hatlarına yeni bağlantı eklemez. <b>Dönüş cebi</b> içinde U dönüşünü seçersen çift yönlü yolun refüjünde cebe bağlı bir açıklık oluşur.</p>'+
 '<p><b>Y ayrımında refüj</b> için ana yola orta refüj ekle. Ana yolu veya kollarından birini seçip <b>Refüjü adaya bağla</b> düğmesine bas. Shift + R ile açıklık modunda iki kolun arasındaki + ve − simgeleri de aynı işlemi yapar. Her ucu bağımsız düzenleyebilirsin.</p>'+
 '<h3>Levha direği</h3><p><b>Shift + T</b> ile yol kenarına veya orta refüje tıkla. Dar refüjlerde <b>Orta refüj</b> seçip yola tıklayabilirsin. Mevcut direği refüje sürükle veya Yerleşim bölümünden taşı. Refüj açıklıklarına direk eklenmez. İlk levhayı katalogdan seçip <b>Levha ekle</b> ile aynı direğe başka levhalar tak. Katalogdan Esc ile çıkarsan direk boş kalır. Listeden levhayı seçerek boyutunu ve ek plakalarını değiştir. Oklarla sırala. Mevcut tek levhayı seçerek aynı direğe yeni levhalar ekleyebilirsin.</p>'+
 '<h3>Trafik ve çevre</h3><p><b>Trafik levhası (L)</b> ile Levha seç düğmesini aç. Katalogdan bir işaret bulup yola tıkla. Sol ve sağ yolun A ucundan B ucuna bakarken belirlenir. Yönü otomatik seçebilir veya turuncu noktayı sürükleyebilirsin. Shift ile 15° adımlarla döndür. Üçgen, levhanın ön yüzüne işaret eder.</p>'+
 '<p><b>Yönlendirme tabelası (Shift + L)</b> en fazla altı panodan oluşur. Her panonun adını, rengini ve okunu ayrı seç. Bağlı POI ile Mahalle veya Banliyö dahil bir hedef belirle. Tabelanın gösterdiği ilk kavşak yönü o hedefe giden yasal rotaların seçiminde ağırlık kazanır. Trafik levhalarına da ek plakalar takabilirsin. <b>Kasis (Shift + K)</b> seçerek örneğe tıkla, sonra yolu seç.</p>'+
 '<h3>Refüjler</h3><p>Çift yönlü yolda orta refüj seç veya R ile bağımsız refüj çiz. İlk noktaya dönüp tıklarsan refüjün içi dolar. Enter açık çizgiyi bitirir. Aynı kotta birbirine bağlanan refüjler kendiliğinden birleşir. <b>Refüj düzenle (Shift + R)</b> ile Açıklık modunda refüje tıkla. Turuncu noktayı taşı, uçlardan boyunu değiştir. Sağ tıklayarak açıklığı kapat. Geometri modunda bir nokta ekle ve yanlara taşı. Mavi tutamaç genişliği ayarlar.</p>'+
 '<h3>Toplu taşıma</h3><p><b>Hatlar (Shift + H)</b> ile hatlarını aç. Hat numarasını, adını ve sefer aralığını dakika cinsinden düzenle.</p>'+
 '<p><b>Metro (U)</b> ile hattı çiz ve Enter’a bas. İstasyon ekle ile hattın üzerine tıkla. Mevcut bir istasyonu seçerek bağlı olduğu hattı değiştirebilirsin.</p>'+
 '<p><b>Otobüs durağı (Shift + D)</b> ile yol kenarına veya cebe durakları kendin yerleştir. Enter ile bitir. <b>Otobüs hattı (Shift + O)</b> ile ilk durağı, izlenecek yol kesimlerini ve sonraki durağı sırayla seç. İstersen bağlantıların otomatik tamamlanmasını Yalnızca seçtiğim yollar ile kapat. Ring için ilk durağı yeniden seç. Enter ile hattı oluştur. Hattı seçip Güzergâhı düzenle ile sırayı değiştirebilirsin.</p>'+
 '<h3>Yol ağı ve bağlantılar</h3><p><b>Yol (Y)</b> ile çizimi bitirdiğinde aynı seviyedeki kesişimler otomatik bölünür. Refüjlü yolun iki yönü birlikte çizilir. Yönleri ve refüjü bağımsız düzenlemek için <b>Yolu ayrı parçalara böl</b> seçeneğini işaretle. Şerit merkezleri mavi, taşıt yolunun ekseni turuncu görünür. Yakınlaştırarak hassas seçim yap. Seçilen şerit önceliklidir. Levhalar ve diğer geçerli dönüşler korunur.</p>'+
 '<p><b>Bağlantılar (N)</b> ile ortak noktayı taşırsan bütün kollar gelir. <b>Seç ve düzenle (V)</b> ile yolu seçip ucunu sürüklediğinde tek kol ayrılır. Alt yakalamayı geçici kapatır. Farklı seviyelerdeki yollar, kesiştikleri yerde bağlanmaz.</p>'+
 '<p>Eski planlarda otomatik bölme yol numaralarını değiştirebilir. Özel refüj geçişlerini, kavşak ayarlarını ve şerit geçişlerini koruyan eski bölünmüş yollarda iki yönü seçili yolun panelinden ayırabilirsin. Eski projenin bir kopyasını sakla.</p>'+
 '<p>Yol aracını seç. Şeritleri ayarlayıp güzergâha tıkla. Enter veya çift tık çizimi bitirir. A ilk nokta, B son noktadır. Tek yön için A → B veya B → A seç. Bir caddeyi parça parça düzenlemek için Yolu böl aracını kullan. Mevcut yolun özelliklerindeki A’dan uzat ve B’den uzat seçenekleriyle yeni noktalar ekle.</p>'+
 '<p><b>Yolları birleştir (J)</b> ile uç uca bağlı iki yola sırayla tıkla. İkinci yolu turuncu çizgilerden seç. İki yol aynı türde ve aynı kotta olmalı. Aradaki noktada üçüncü bir kol varsa bağlantıyı korumak için parçalar ayrı kalır. Ayarlar farklıysa ilk yolun ayarlarını uygulamak için onay istenir. Ctrl + Z ile parçaları geri ayırabilirsin.</p>'+
 '<p><b>Şeritler ve oklar</b> • Seçili yolda Şerit çizgileri kutusunu kapatarak iç çizgileri gizle. Manuel modda ok seçip bir şeride tıkla. Oku sürükleyerek taşı, sağ tıklayarak sil. Otomatik moda dönersen manuel oklar saklanır.</p>'+
 '<p><b>Yol ayrımı</b> • İki tek yönlü kolu ana yolun ortak ucuna veya kendi şeritlerinin hizasına bağla. Aynı kotta toplam şerit sayısı korunuyorsa ayrım ve birleşim kendiliğinden yumuşar.</p>'+
 '<p><b>Otomatik şerit geçişi</b> • Aynı seviyedeki iki asfalt yolu uç uca bağladığında aralarında bir şerit fark varsa geniş yol otomatik daralır. Dar yolu üstten bağlarsan alt kenar, alttan bağlarsan üst kenar içeri gelir. Ortada iki kenar eşit daralır. Yakalama açıkken yol ucundaki üç noktadan birini seçebilirsin.</p>'+
 '<p><b>Şerit geçişi (D)</b> • Yeşil noktayı seç ve uzunluğu gir veya turuncu noktayı sürükle. Yeşil noktayı enine sürükleyerek dar yolun bağlantısını taşı. Sağ tık geçişi kaldırır. Beyaz noktaya tıklayarak yeniden ekle. Tek yolda Böl ve daralt ile bir şerit eksiltebilirsin.</p>'+
 '<p><b>Asfalt düzenle (E veya K)</b> ile turuncu baklavayı seçip yarıçapı ayarla. İki köşe kolunu ayrı ayrı sürükleyebilirsin. Sağ tıkla geri al. Adanın çevre çizgisi bağlanan yollarda kendiliğinden kesilir.</p>'+
 '<p><b>Park ve otobüs cepleri</b> • Asfalt yolun istediğin kenarına tıkla. Uzunluk, genişlik ve iki uçtaki geçiş mesafesi bağımsızdır. Turuncu noktadan taşı, mavi noktadan genişlet, beyaz uçlardan uzat. Aynı kenardaki cepler üst üste gelemez. A → B, yolun çizim yönüdür.</p>'+
 '<p>Dönüş cebi için yaklaşım yönünü ve dönüş tarafını seç, ardından cebin biteceği noktaya tıkla. Geçiş uzunluğu toplamın içindedir. Turuncu noktayı sürükleyerek yeri değiştir. Konum, yol uzunluğuna oranla saklanır.</p>'+
 '<p>Çift yönlü yolda refüj, yolun ortasından ilerler. Refüjü açık çizgi veya kapalı alan olarak çizebilirsin. Aynı kotta kesişen yolların çizgileri kesilir. Yakalama, istasyonları hatta ve yeni yol uçlarını yakındaki yola hizalar. Bağlı istasyonlar hatla birlikte hareket eder.</p>'+
 '<p>Yeni çizimler piksel cinsindedir. Katmanlar bölümünden iki referans noktasıyla stud veya metre ölçeği tanımlayabilirsin. Ölçek, uzunluk ve alan ölçümlerine uygulanır.</p>'+
 '<h3>Kısayollar</h3><dl><dt>V · Y · T · C</dt><dd>Seç, yol, tarla yolu, cep</dd><dt>Shift + P / M</dt><dd>Park cebi, otobüs cebi</dd><dt>N · E · D</dt><dd>Bağlantılar, asfalt ve köşeler, şerit geçişi</dd><dt>Çift tık</dt><dd>Seçili çizgiye nokta ekle</dd><dt>Delete</dt><dd>Seçili noktayı veya nesneyi sil</dd><dt>Boşluk + sürükle</dt><dd>Gezin</dd><dt>Tekerlek · F</dt><dd>Yakınlaş veya sığdır</dd><dt>Shift + F</dt><dd>Seçimi yakından göster</dd><dt>Shift · Alt</dt><dd>45° aralıkla çiz veya yakalamayı geçici olarak kapat</dd><dt>G · S · M</dt><dd>Izgara, yakalama, ölçüm</dd><dt>Ctrl + Z / Y</dt><dd>Geri al veya yinele</dd><dt>Ctrl + D</dt><dd>Seçimi çoğalt</dd><dt>Ctrl + S / O</dt><dd>JSON kaydet veya aç</dd></dl>'+
 note('İlk harita ekran görüntüsünden çizilmiş bir taslaktır. Genişlikler, şerit sayıları ve kotlar yaklaşık veya varsayılandır. Tek araç denemesinde kendi planının ölçeğini kullanabilirsin.')+
 btn('close','Anladım','check','primary full'))}
function newDialog(){openDialog('Yeni plan',field('Proje adı','<input id="newname" type="text" maxlength="72" value="Yeni plan">')+flex(number('blankW','Genişlik',1600,32,20000,1),number('blankH','Yükseklik',1000,32,20000,1))+btn('makeBlank','Oluştur','plus','full primary'))}
function renameDialog(){openDialog('Proje adı','<input id="newname" type="text" maxlength="72" value="'+esc(doc.name)+'">'+btn('setName','Uygula','check','full primary'));$('newname').select()}
function scaleDialog(){
 let d=dist(pts[0],pts[1]);openDialog('Harita ölçeği',tip('Seçilen iki nokta arası '+fnum(d)+' px. Bu mesafenin oyundaki karşılığını gir.')+field('Bilinen mesafe','<input type="number" id="known" min="0.001" step="any" placeholder="Örn. 500">')+field('Birim','<select id="unit"><option value="stud">Roblox stud</option><option value="m" '+(doc.unit==='m'?'selected':'')+'>Metre</option></select>')+btn('calibrate','Ölçeği uygula','measure','primary full'));$('known').focus()
}
function calibrate(){
 const d=dist(pts[0],pts[1]),unit=$('unit').value,v=+$('known').value;
 if(!Number.isFinite(v)||v<=0||v/d>1e8){$('known').setCustomValidity('Pozitif bir mesafe yaz.');$('known').reportValidity();$('known').oninput=()=>$('known').setCustomValidity('');return}
 closeDialog();historyPush();doc.scale=v/d;doc.unit=unit;changed();setTool(modeAfterScale);
 if(tool==='select'){tab='layers';inspector()}ruler();toast('Ölçek ayarlandı. '+valLen(100)+' = 100 px')
}
function saveDraft(){
 clearTimeout(draftTimer);try{
  localStorage.setItem(DRAFT,JSON.stringify(doc));draftSaved=true;if(dirty)setStatus('Yerel taslak',false)
 }catch{draftSaved=false;if(dirty)setStatus('JSON kaydet',true)}
}
function scheduleDraft(){draftSaved=false;clearTimeout(draftTimer);draftTimer=setTimeout(saveDraft,600)}
function confirmReplace(){
 return !(dirty||pts.length)||confirm('Geçerli çalışmanın yerine başka bir plan açılacak. İndirmediğin değişiklikleri kaybedebilirsin. Devam edilsin mi?')
}
function loadDoc(d,restore=false){
 gatePick=null;
 if(inSim)sim.exit(false);
 medPick=null;medParent=0;editingBus=targetMetro=lastBusStop=0;waitingLine=null;
 clearTimeout(draftTimer);clearTimeout(toastTimer);$('feedback').textContent='';closeDialog();doc=d;undoList=[];redoList=[];dirty=false;draftSaved=false;
 extend=null;selected=0;tool='select';vertex=pocketIndex=-1;photoMode=false;cursor=null;pts=[];tab='layers';drag=null;prevTap=null;space=false;pickedMeasure=false;
 main.classList.remove('showleft','showright');v.style.cursor='default';
 setStatus(restore?'Taslak açıldı':'Cihazda açık');fit();redraw()
}
async function validateImg(src){let im=new Image;im.src=src;await im.decode();return im}
async function loadJson(text){
 try{
  let j=JSON.parse(text),d=parseDoc(j);
  if(d.src)await validateImg(d.src);
  if(!confirmReplace())return;
  loadDoc(d,true);
  if(!d.network){importNetwork();render();inspector();preview()}
  toast(j.version===1?'Eski proje açıldı. Yön ve şerit bilgisi olmayan yollar 1+1 olarak gösteriliyor.':'Proje açıldı.')
 }catch(e){alert('Proje açılamadı. '+e.message)}
}
async function readFile(file){
 if(!file)return;
 if(/\.json$/i.test(file.name)||file.type==='application/json')return loadJson(await file.text());
 if(!/^image\/(png|jpeg|webp)$/.test(file.type)){alert('PNG, JPG, WebP veya Kent Atölyesi JSON dosyası seç.');return}
 try{
  const src=await new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});
  const im=await validateImg(src);let w=im.naturalWidth,h=im.naturalHeight;
  if(Math.max(w,h)>100000)throw Error();
  openDialog('Görseli yerleştir',tip(esc(file.name)+' · '+w+' × '+h+' px')+entry('replaceBg','image','Mevcut planın altına koy','Çizimler korunur, görsel '+doc.W+' × '+doc.H+' px alana sığacak şekilde esnetilir.')+entry('freshBg','plus','Görsel ile yeni plan aç','Boş plan, görselin kendi ölçüleriyle açılır.'));
  modal.querySelector('[data-act="replaceBg"]').onclick=()=>{closeDialog();photoMode=false;tab='layers';edit(()=>{doc.src=src;doc.fileName=file.name;doc.opacity=60;doc.layers.image.vis=true;doc.city=src===BASE.src&&doc.W===BASE.W&&doc.H===BASE.H});toast('Görsel değişti. Gerekirse ölçeği yeniden ayarla.')};
  modal.querySelector('[data-act="freshBg"]').onclick=()=>{if(!confirmReplace())return;let d=newDoc(w,h,file.name.replace(/\.[^.]+$/,'').slice(0,72));Object.assign(d,{src,fileName:file.name});loadDoc(d);changed()}
 }catch{alert('Görsel okunamadı. Başka bir PNG, JPG veya WebP dosyası dene.')}
}
function download(name,blob){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
const safeName=()=>doc.name.replace(/[^a-zA-Z0-9ığüşöçİĞÜŞÖÇ.-]+/g,'-')||'Kent';
function saveProject(){
 if(tool==='bus'&&(pts.length||editingBus)){finishBus();if(tool==='bus')return}
 if(pts.length&&!['measure','scale'].includes(tool)){if(pts.length<(closedArea(tool)?3:2)){toast('Önce çizimi bitir veya Esc ile iptal et.');return}finish()}
 download(safeName()+'.json',new Blob([JSON.stringify(doc)],{type:'application/json'}));saveDraft();dirty=false;setStatus('JSON indirildi');toast('Proje ve altlık JSON dosyasına kaydedildi.')
}
function exportDialog(){
 if((pts.length||tool==='bus'&&editingBus)&&!['measure','scale'].includes(tool)){toast('Önce çizdiğin şekli bitir veya Esc ile iptal et.');return}
 openDialog('Dışa aktar',tip('Plan görünümündeki açık katmanlar dışa aktarılır. Izgara ve seçim işaretleri dahil edilmez.')+
 (doc.src&&canSee('image')?'<label class="check">Kuşbakışı görüntüyü ekle<input type="checkbox" id="exportImage" checked></label>':'')+
 field('PNG çözünürlüğü','<select id="factor">'+[1,2,4].map(x=>'<option value="'+x+'" '+(x===2?'selected':'')+'>'+x+'× · '+doc.W*x+' × '+doc.H*x+' px</option>').join('')+'</select>')+
 entry('svg','layers','Katmanlı SVG','Inkscape ile düzenlenebilir vektör çizimi')+entry('png','image','PNG görüntüsü','Tüm planı resim olarak indir')+tip('Çizime devam etmek için Kaydet düğmesiyle JSON dosyasını da al.'))
}
async function svgString(withImage){
 let n=0;
 const layer=(name,s)=>s?'<g inkscape:groupmode="layer" inkscape:label="'+esc(name)+'" id="layer'+(++n)+'">'+s+'</g>\n':'';
 const {W,H}=doc;let bg=layer('Zemin','<rect width="'+W+'" height="'+H+'" fill="'+bgColor()+'"/>'+landMap());
 let draw=drawingLayers().map(([k,s])=>layer(k,s)).join('')+layer('Yer adları ve notlar',annotations());
 if(withImage&&doc.src&&doc.opacity){
  let b=doc.src,alpha=doc.opacity/100;
  if(b.startsWith('data:image/webp;')){
   let im=await validateImg(b),c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
   c.getContext('2d').drawImage(im,0,0);b=c.toDataURL();if(b==='data:,')throw Error('Görsel çok büyük.')
  }
  bg+=layer('Kuşbakışı görüntü','<image width="'+W+'" height="'+H+'" preserveAspectRatio="none" opacity="'+alpha+'" xlink:href="'+b+'"/>')
 }
 return '<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"><defs>'+defs+'</defs>\n'+bg+draw+'</svg>'
}
async function exportPlan(fmt){
 if(exporting)return;exporting=true;
 const withImage=!!$('exportImage')?.checked,m=+$('factor').value,name=safeName(),w=doc.W*m,h=doc.H*m;
 try{
  if(fmt==='png'&&(w*h>50000000||w>16384||h>16384))throw Error('PNG boyutu çok büyük. Daha küçük çözünürlük veya SVG seç.');
  let source=await svgString(withImage),blob=new Blob([source],{type:'image/svg+xml;charset=utf-8'});
  if(fmt==='png'){
   const url=URL.createObjectURL(blob);try{
    const img=await validateImg(url),c=document.createElement('canvas');c.width=w;c.height=h;
    c.getContext('2d').drawImage(img,0,0,w,h);blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
    if(!blob)throw Error('Bu çözünürlük kullanılamıyor.')
   }finally{URL.revokeObjectURL(url)}
  }
  download(name+'.'+fmt,blob);closeDialog();toast(fmt.toUpperCase()+' indirildi.')
 }catch(e){alert('Çıktı alınamadı. '+e.message)}finally{exporting=false}
}
