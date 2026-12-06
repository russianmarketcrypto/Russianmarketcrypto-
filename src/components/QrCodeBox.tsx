import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeBoxProps {
  value: string;
  customImage?: string;
  label: string;
  sizeClass?: string;
}

export const QrCodeBox: React.FC<QrCodeBoxProps> = ({
  value,
  customImage,
  label,
  sizeClass = 'h-44 w-44',
}) => {
  const [generatedUrl, setGeneratedUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    if (customImage) {
      setGeneratedUrl('');
      return;
    }
    if (!value) {
      setGeneratedUrl('');
      return;
    }
    QRCode.toDataURL(value, {
      width: 280,
      margin: 1,
      color: { dark: '#0B0E11', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setGeneratedUrl(url);
      })
      .catch(() => {
        if (active) setGeneratedUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, customImage]);

  const src = customImage || generatedUrl;

  return (
    <div className="flex flex-col items-center">
      <div
        className={`flex ${sizeClass} items-center justify-center overflow-hidden rounded-xl border-2 border-[#FCD535]/50 bg-white p-2 shadow-[0_0_24px_rgba(252,213,53,0.12)]`}
      >
        {src ? (
          <img
            src={src}
            alt={label}
            referrerPolicy="no-referrer"
            className="h-full w-full rounded object-contain"
          />
        ) : (
          <span className="font-mono-num text-[10px] text-[#848E9C]">Generating QR...</span>
        )}
      </div>
      <span className="mt-2 font-mono-num text-[10px] font-semibold tracking-wider text-[#848E9C] uppercase">
        {customImage ? `${label} (Admin Uploaded)` : `${label} (Verified QR)`}
      </span>
    </div>
  );
};

export async function compressQrImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read QR image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid QR image format.'));
    el.src = dataUrl;
  });

  const maxDim = 420;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(120, Math.round(img.width * scale));
  const h = Math.max(120, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const compressed = canvas.toDataURL('image/jpeg', 0.85);
  if (compressed.length > 380000) {
    return canvas.toDataURL('image/jpeg', 0.65);
  }
  return compressed;
}
