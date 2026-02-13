import { diskStorage } from 'multer';
import { mkdirSync } from 'fs';
import { extname, join } from 'path';

export const uploadsDir = join(process.cwd(), 'uploads');

export const allowedImageMimeTypes = ['image/png', 'image/jpeg', 'image/webp'] as const;

export const uploadsMulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, callback) => {
      mkdirSync(uploadsDir, { recursive: true });
      callback(null, uploadsDir);
    },
    filename: (_req, file, callback) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      callback(null, `${uniqueSuffix}${extname(file.originalname)}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
};
