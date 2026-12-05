import type { JourneyPhoto } from '@baybridge/shared';

/** 按文件内容识别；JPEG可包含EOI之后的相机/编辑器附加数据。 */
function isJpeg(bytes: Buffer): boolean {
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  let hasFrame = false;
  for (let at = 2; at + 1 < bytes.length;) {
    if (bytes[at++] !== 0xff) return false;
    while (bytes[at] === 0xff) at++;
    const marker = bytes[at++];
    if (marker === undefined || marker === 0xd9 || marker === 0x00 || marker === 0xd8) return false;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (at + 2 > bytes.length) return false;
    const length = bytes.readUInt16BE(at);
    if (length < 2 || at + length > bytes.length) return false;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) hasFrame = length >= 8;
    if (marker === 0xda) {
      // SOS后是压缩扫描数据，FF00为转义；必须存在真实的EOI才接受。
      return hasFrame && bytes.indexOf(Buffer.from([0xff, 0xd9]), at + length) >= 0;
    }
    at += length;
  }
  return false;
}

export function photoMimeOf(bytes: Buffer): JourneyPhoto['mimeType'] | null {
  if (isJpeg(bytes)) return 'image/jpeg';
  if (bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && bytes.subarray(12, 16).toString() === 'IHDR' && bytes.subarray(-8, -4).toString() === 'IEND') return 'image/png';
  if (bytes.length >= 20 && bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP' && ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.subarray(12, 16).toString()) && bytes.readUInt32LE(4) + 8 === bytes.length) return 'image/webp';
  return null;
}

export function matchesPhotoMime(declared: string, detected: JourneyPhoto['mimeType']): boolean {
  const mime = declared.split(';')[0]!.trim().toLowerCase();
  // 空/通用MIME由内容判定，不能仅凭扩展名认作照片。
  if (!mime || mime === 'application/octet-stream') return true;
  // 分享软件可能把PNG/WebP改名成.jpg并声明image/jpeg；已确认的真实格式为准。
  // 仍拒绝HTML/SVG等非照片声明，下载响应始终使用detected的标准MIME。
  return ['image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/x-png', 'image/webp'].includes(mime)
    && ['image/jpeg', 'image/png', 'image/webp'].includes(detected);
}
