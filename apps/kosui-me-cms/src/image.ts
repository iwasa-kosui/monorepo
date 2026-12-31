const MAX_BYTES = 1_900_000;

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** 記事に載せる大きさまで縮める。描き直すので、写真に入っている撮影場所などの情報も消える */
export const prepareImage = async (file: Blob): Promise<Blob> => {
  // 描き直すとアニメーションが止まる
  if (file.type === 'image/gif') {
    if (file.size > MAX_BYTES) throw new Error('GIF は 1.9 MB までです');
    return file;
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('この画像は読み込めません');
  });
  for (const [size, quality] of [[1600, 0.85], [1600, 0.7], [1200, 0.7], [900, 0.6]] as const) {
    const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) break;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const webp = await encode(canvas, 'image/webp', quality);
    if (webp?.type === 'image/webp' && webp.size <= MAX_BYTES) return webp;
    // Safari は WebP で書き出せず、PNG を返す。透過があるかもしれないので、小さければ PNG のまま使う
    if (webp && webp.type === 'image/png' && webp.size <= MAX_BYTES / 2) return webp;
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const jpeg = await encode(canvas, 'image/jpeg', quality);
    if (jpeg && jpeg.size <= MAX_BYTES) return jpeg;
  }
  throw new Error('画像を小さくできませんでした');
};

/** 記事の中のパスを、編集画面で表示できる URL にする */
export const displayUrl = (src: string): string => {
  const uploaded = /^\/images\/uploads\/([\w.-]+)$/.exec(src);
  if (uploaded) return `/api/images/${uploaded[1]}`;
  return src.startsWith('/') ? `https://kosui.me${src}` : src;
};
