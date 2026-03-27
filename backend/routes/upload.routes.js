import express from 'express';
import { upload } from '../middlewares/upload.middleware.js';
import { uploadImage, uploadMultipleImages } from '../controllers/upload.controller.js';
import multer from 'multer';
const router = express.Router();

// Error handler cho multer
const handleMulterError = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                message: 'File quá lớn. Kích thước tối đa 5MB'
            });
        }
        if (err.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({
                success: false,
                message: 'Vượt quá số lượng file cho phép'
            });
        }
    }
    
    if (err) {
        return res.status(400).json({
            success: false,
            message: err.message
        });
    }
    
    next();
};

router.post('/image', upload.single('image'), handleMulterError, uploadImage);
router.post('/images', upload.array('images', 5), handleMulterError, uploadMultipleImages);

export default router;