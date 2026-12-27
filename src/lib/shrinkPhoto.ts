// Client-side helper for uploading photos which are over the file size limit (common for phone photos).

const MAX_DIMENSION = 1600; // Pixels. Well above the largest size photos are displayed at, including on high-resolution screens
const JPEG_QUALITY = 0.9;

// Returns a smaller JPEG copy of a photo, or null if the browser can't open it (e.g. it isn't an image, or HEIC outside of Safari)
export async function shrinkPhoto(file: File): Promise<File | null> {
    const url = URL.createObjectURL(file);
    try {
        // Rotated the right way up by the browser, as phones save the rotation separately
        const image = new Image();
        image.src = url;
        await image.decode();

        const scale = Math.min(1, MAX_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

        const context = canvas.getContext('2d');
        if (context === null) return null;
        context.fillStyle = 'white'; // JPEGs can't be transparent, so see-through areas would otherwise turn black
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
        return blob === null ? null : new File([blob], 'photo.jpg', { type: 'image/jpeg' });
    } catch {
        return null;
    } finally {
        URL.revokeObjectURL(url);
    }
}
