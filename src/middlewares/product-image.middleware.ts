import multer from 'multer';
import { ApiError } from '../utils/ApiError';

const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export const productImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    // Vercel Functions have a 4.5 MB request body limit. Keep enough headroom for multipart overhead.
    fileSize: 4 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      callback(new ApiError(400, 'Only JPEG, PNG, WebP and AVIF product images are allowed'));
      return;
    }
    callback(null, true);
  },
}).single('image');
