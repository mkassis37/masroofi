#!/usr/bin/env node
import QRCode from "qrcode";

const url = process.argv[2];

if (!url) {
  console.error('Usage: node scripts/generate_qr.mjs "manusmyfinancetracker://..."');
  process.exit(1);
}

await QRCode.toFile("masroofi-qr-code.png", url, { width: 512 });
console.log(`✅ QR code saved to masroofi-qr-code.png`);
