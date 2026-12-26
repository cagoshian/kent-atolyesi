# Geliştirme akışı

## Başlangıç

1. Ana depo klonlanır ve `main` güncellenir.
2. Bir özellik veya hata için kısa bir dal açılır.
3. Kaynak modülünde değişiklik yapılır. Yerel sunucuda denenir.
4. Yeni hata örneği mümkünse otomatik regresyon testine eklenir.
5. `npm test` çalıştırılır. Değişiklik commit edilir ve GitHub'a gönderilir.
6. Pull request üzerinden değişiklikler ve test sonuçları incelenir, ardından ana dala birleştirilir.

```bash
git switch main
git pull --ff-only
git switch -c feature/yeni-ozellik
npm run dev
# Değişiklik ve testlerden sonra
git add src tests
git commit -m "feat: yeni özellik"
git push -u origin feature/yeni-ozellik
```

- Üretilen HTML, geçici ekran görüntüleri ve yerel proje kayıtlarını Git'e ekleme. Örnek proje ve regresyon fixture'ları bilinçli olarak eklenebilir.
- Mevcut modüllerin kod biçimini koru. Tüm projeyi yeniden biçimlendiren değişiklikleri işlevsel değişikliklerden ayır.
- Yeni kaynak modülü eklersen `scripts/manifest.json` dosyasına uygun sırada ekle.
- Karşılaştırılabilir simülasyon sonuçları için aynı talep, tohum (seed), sürüş modu ve test süresini kullan.
- Sürüm çıkarırken `package.json` sürümünü, uygulama başlıklarını ve değişiklik kaydını güncelle. Testleri çalıştır ve sürüm etiketi oluştur.
- Gerçek kullanıcı verisi veya erişim anahtarlarını kaynak koduna koyma.

Başlangıç etiketi `v3.0-beta.6.5`. Önceki bağımsız HTML sürümleri tarihsel dağıtımlardır.
