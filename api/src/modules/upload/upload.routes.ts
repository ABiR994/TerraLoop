import { v2 as cloudinary } from 'cloudinary';
import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { env } from '../../config/env.ts';
import { sendError } from '../../lib/http-error.ts';
import { requireAuth } from '../../middleware/auth.ts';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_FOLDERS = new Set(['categories', 'profiles', 'waste', 'proofs']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, WebP, and GIF images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function configureCloudinary() {
  if (!env.cloudinaryCloudName || !env.cloudinaryApiKey || !env.cloudinaryApiSecret) {
    return false;
  }
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
  return true;
}

export const uploadRouter = Router();

uploadRouter.post('/image', requireAuth, (req: Request, res: Response) => {
  upload.single('image')(req, res, async (err: unknown) => {
    if (err) {
      const msg =
        err instanceof Error ? err.message : 'Image upload validation failed.';
      sendError(res, 400, 'INVALID_FILE', msg);
      return;
    }

    if (!req.file) {
      sendError(res, 400, 'FILE_REQUIRED', 'Please choose an image file to upload.');
      return;
    }

    if (!configureCloudinary()) {
      sendError(
        res,
        503,
        'UPLOAD_UNAVAILABLE',
        'Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in api/.env.'
      );
      return;
    }

    const rawFolder = typeof req.body?.folder === 'string' ? req.body.folder : 'waste';
    const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'waste';

    try {
      const result = await new Promise<{ secure_url: string; public_id: string }>(
        (resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder: `terraloop/${folder}`,
              resource_type: 'image',
            },
            (uploadErr, uploadResult) => {
              if (uploadErr || !uploadResult) {
                reject(uploadErr ?? new Error('Upload failed.'));
                return;
              }
              resolve({
                secure_url: uploadResult.secure_url,
                public_id: uploadResult.public_id,
              });
            }
          );
          stream.end(req.file!.buffer);
        }
      );

      res.status(201).json({
        data: {
          url: result.secure_url,
          publicId: result.public_id,
        },
      });
    } catch (uploadError) {
      console.error('Cloudinary upload error:', uploadError);
      sendError(res, 502, 'UPLOAD_FAILED', 'Failed to upload image to Cloudinary.');
    }
  });
});
