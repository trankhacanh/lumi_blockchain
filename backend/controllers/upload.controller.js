import uploadOnCloudinary from '../config/Cloudinary.js';
import fs from 'fs';

export const uploadImage = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Không có file nào được upload'
            });
        }

        const result = await uploadOnCloudinary(req.file.path, 'products');

        return res.status(200).json({
            success: true,
            message: 'Upload thành công',
            url: result.url // Chỉ trả về URL
        });

    } catch (error) {
        if (req.file && req.file.path && fs.existsSync(req.file.path)) {
            try { fs.unlinkSync(req.file.path); } 
            catch (unlinkError) { console.error('Error deleting temp file:', unlinkError); }
        }

        console.error('Upload error:', error);
        return res.status(500).json({
            success: false,
            message: error.message || 'Lỗi khi upload ảnh'
        });
    }
};

export const uploadMultipleImages = async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Không có file nào được upload'
            });
        }

        const uploadPromises = req.files.map(file => uploadOnCloudinary(file.path, 'products'));
        const results = await Promise.all(uploadPromises);

        // Chỉ trả về mảng URL
        const urls = results.map(r => r.url);

        return res.status(200).json({
            success: true,
            message: `Upload thành công ${urls.length} ảnh`,
            urls
        });

    } catch (error) {
        if (req.files && req.files.length > 0) {
            req.files.forEach(file => {
                if (file.path && fs.existsSync(file.path)) {
                    try { fs.unlinkSync(file.path); } 
                    catch (unlinkError) { console.error('Error deleting temp file:', unlinkError); }
                }
            });
        }

        console.error('Upload error:', error);
        return res.status(500).json({
            success: false,
            message: error.message || 'Lỗi khi upload ảnh'
        });
    }
};
