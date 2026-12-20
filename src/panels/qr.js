// Sahne 13: kapanış — görsel bölgesinde büyük LinkedIn ve Instagram QR kodları
import qrLinkedin from '../assets/qr-linkedin.png';
import qrInstagram from '../assets/qr-instagram.png';

const ITEMS = [
  { src: qrLinkedin, label: 'LinkedIn' },
  { src: qrInstagram, label: 'Instagram' },
];

export function createQr(container) {
  const root = document.createElement('div');
  root.className = 'qrpanel';
  root.innerHTML = ITEMS.map((q) =>
    `<figure><img src="${q.src}" alt="${q.label} QR kodu"><figcaption>${q.label}</figcaption></figure>`).join('');
  container.append(root);
  return { root, update() {} };
}
