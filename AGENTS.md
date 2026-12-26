# Kent Atölyesi geliştirme notları

- Başlangıçta README.md ve docs/ARCHITECTURE.md dosyasını oku.
- src/ kaynak gerçeğidir. dist/ çıktısını doğrudan düzenleme.
- scripts/manifest.json klasik betiğin yükleme sırasını ve simülasyon iç kapsamını tanımlar. Modülleri taşırken bu sözleşmeyi koru.
- Yol motorunda bağlantı topolojisi, asfalt çizimi ve simülasyon geometrisini birlikte değerlendir.
- Proje biçimindeki değişiklikler için parseDoc, kaydet/yükle, yol bölme ve geri alma akışlarını denetle.
- npm run check ile derleme ve sözdizimi, npm test ile tarayıcı regresyon testi yapılır. Hatanın kendi testini eklemek mümkünse tercih edilir.
- Test sonuçlarını gerçekten çalıştırılan senaryolarla sınırla. Simülasyonun gerçek dünya trafik kapasitesini ölçtüğünü varsayma.
- Kullanıcı istemedikçe kapsam dışı özellik, örnek şehir veya UI yeniden tasarımı ekleme.
