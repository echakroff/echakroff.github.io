// Makes an upload web-sized. Redrawing the photo also drops its camera and location details, because the repository is public.
const LONGEST = 2400;

export async function photoFile(file: File): Promise<Blob> {
  let photo: ImageBitmap;
  try { photo = await createImageBitmap(file); } catch {
    throw new Error(`This browser can't open ${file.name}. Export it as a JPG and add that instead.`);
  }
  const scale = Math.min(1, LONGEST / Math.max(photo.width, photo.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(photo.width * scale); canvas.height = Math.round(photo.height * scale);
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); // JPG has no see-through areas
  c.imageSmoothingQuality = 'high';
  c.drawImage(photo, 0, 0, canvas.width, canvas.height);
  photo.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88));
  if (!blob) throw new Error(`${file.name} couldn't be prepared. Try a smaller copy.`);
  return blob;
}
