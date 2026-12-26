# Değişiklikler

## v3.0 Beta 6.6

- Yol kenarına ve park cebine girişte araçların dönüş boyunca kaplayacağı alan hesaplanır. Yolları çakışıyorsa arkadaki araç, öndekinin manevra alanı boşalana kadar bekler.
- Kilitlenme durumunda park yerini hâlâ elinde tutan araç, arkadaki kuyruk yer açınca kendi izinden geri çekilebilir. Park etmiş araçlar ve aynı adımda parkını tamamlayacak araçlar kontrol edilir.
- Mahalle haritasındaki normal ve agresif sürüş senaryoları için kilit önleme ve geri çekilme testleri eklendi.

## v3.0 Beta 6.5

- Açılı yan yol bağlantılarının kenarları bağımsız çözülür ve kavisle ana yola bağlanır.
- Asfalt Düzenle gerçek bağlantı köşelerini gösterir. Geometri asfalt, kaldırım, kenar çizgileri ve simülasyonda ortak kullanılır.
- Bölünmüş ana yol ve kısa bağlantı parçalarında köşe hesapları iyileştirildi.
- Git kaynak düzeni, taşınabilir derleyici, yerel geliştirme sunucusu, tarayıcı testleri ve CI eklendi. Bu taşıma uygulama davranışını değiştirmedi.
