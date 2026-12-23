# Titanik Atölyesi

Tarayıcıda oynanan 3D gemi yapım oyunu. Titanik'i 269 metre boyunda, 530 parçayı vinçle yuvasına sürüp asılıyken cıvatalayarak kurarsın.

- **Tek başına** ya da **oda koduyla** en çok sekiz kişi
- Yük, gemi ve sepet katı: hiçbir parça ötekinin içinden geçmez
- Dört köprülü vinç, her birinin kendi kumandası
- Parçalar sac atölyesinden konveyörle, kamyonla ve blok taşıyıcıyla gelir
- El sallama, dans, horon, zeybek gibi hareketler
- Alet duvarı, alet kemeri, yevmiye, yükseltme ve yetenekler
- Kurulum ve derleme yok: dosyalar olduğu gibi yayınlanır
- İlerleme oyuncunun tarayıcısında saklanır

## Birlikte oynama

Oda kuran beş harflik bir kod alır, arkadaşları **Koda katıl** ile girer. Oyuncular doğrudan bağlanmaz. Durumları, oda kodundan türetilen anahtarla şifrelenip herkese açık ücretsiz MQTT sunucularından (shiftr.io, EMQX, HiveMQ, Mosquitto) geçer.

## Bilgisayarda açma

`python3 -m http.server` çalıştırıp `http://localhost:8000` adresini aç.

## Kullanılan kaynaklar

- [three.js](https://threejs.org) r160 (MIT)
- League Gothic ve Libre Franklin yazı tipleri (SIL Open Font License 1.1)
