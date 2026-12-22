# Titanik Atölyesi

Tarayıcıda oynanan 3D gemi yapım oyunu. Titanik'i 269 metre boyunda, 530 parçayı vinçle hizalayıp cıvatalayarak kurarsın.

- **Tek başına** ya da **oda koduyla** en çok sekiz kişi
- Kurulum ve derleme yok: dosyalar olduğu gibi yayınlanır
- İlerleme oyuncunun tarayıcısında saklanır

## Birlikte oynama

Oda kuran beş harflik bir kod alır, arkadaşları **Koda katıl** ile girer. Oyuncular birbirine WebRTC ile bağlanır. Tanışma için ücretsiz [PeerJS](https://peerjs.com) sunucusu kullanılır.

## Bilgisayarda açma

`python3 -m http.server` çalıştırıp `http://localhost:8000` adresini aç.

## Kullanılan kaynaklar

- [three.js](https://threejs.org) r160 (MIT)
- [PeerJS](https://peerjs.com) 1.5.5 (MIT)
- League Gothic ve Libre Franklin yazı tipleri (SIL Open Font License 1.1)
