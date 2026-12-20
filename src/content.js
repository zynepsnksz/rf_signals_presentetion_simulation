export const QUESTION =
  'Bir cihazın gönderdiği radyo sinyalinden hangi cihaz olduğunu anlayabilir miyiz?';

// Her bölüm: bir başlık ve en fazla bir kısa cümle.
// 11 ve 12. sahneler ikişer adımdan oluşur (A / B).
export const SECTIONS = [
  { id: 'acilis', num: '01', kicker: 'Görünmeyen Kimlikler · RF Parmak İzi', title: QUESTION, big: true, textDelay: 2.6 },
  { id: 'konusma', num: '02', title: 'Görünmeyen konuşma', text: 'Bu, şu an cebinizde de oluyor.' },
  { id: 'iceri', num: '03', title: 'İçeri giriş', text: 'Kristal, çipin saatidir. Birazdan ona geri döneceğiz.' },
  { id: 'dalga', num: '04', title: 'Dalgayı takip', text: 'Elektrik ve manyetik alan birbirine dik, aynı fazda ilerler.' },
  { id: 'lab', num: '05', title: 'Dalga laboratuvarı', text: 'Frekans arttıkça dalga boyu kısalır.' },
  { id: 'mod', num: '06', title: 'Veri dalgaya biner', text: 'Bilgi genliğe, frekansa ya da faza yazılır.' },
  { id: 'imza', num: '07', title: 'Aynı model, farklı imza', text: 'Mesajın içeriği aynı; vericinin fiziksel imzası farklı.' },
  { id: 'sdr', num: '08', title: 'Yazılım tanımlı radyo', text: 'SDR: donanım dalgayı yakalar, gerisini yazılım yapar.' },
  { id: 'takim', num: '09', title: 'Takımyıldız laboratuvarı', text: 'Bu bozulmaların birleşimi, cihazın parmak izidir.' },
  { id: 'kimlik', num: '10', title: 'İzden kimliğe', text: 'Her cihaz kendi kümesini oluşturur; uymayan sinyal bilinmeyendir.' },
  { id: 'replay', num: '11', sub: 'A', title: 'Mesaj ve kimlik farkı', text: 'Mesaj geçerli, ama gönderen kayıtlı telefon değil.' },
  { id: 'sinir', num: '11', sub: 'B', title: 'Bilimsel uyarı', text: 'Parmak izi şifrelemenin yerine geçmez; onu destekler.' },
  { id: 'kullanim', num: '12', sub: 'A', title: 'Nerelerde kullanılıyor?', text: 'Radyoyla konuşan her cihaz bir iz bırakır.' },
  { id: 'proje', num: '12', sub: 'B', title: 'Kim? ve nereden?', text: 'HackRF One ile parmak izi, KrakenSDR ile geliş açısı.' },
  {
    id: 'kapanis', num: '13', kicker: QUESTION, title: 'Çoğu zaman evet.',
    text: 'Ama tek başına değil, güvenliğin bir katmanı olarak.',
    footer: 'Zeynep Öksüz · @zeynep.devv · Sorular?',
  },
];
