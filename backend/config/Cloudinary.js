import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

// Cấu hình Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**
 * Upload file lên Cloudinary
 * @param {string} filePath - Đường dẫn file tạm
 * @param {string} folder - Thư mục trên Cloudinary (optional)
 * @returns {Promise<Object>} - Object chứa URL và public_id
 */
const uploadOnCloudinary = async (filePath, folder = 'products') => {
    try {
        if (!filePath) {
            throw new Error('File path is required');
        }

        // Kiểm tra file tồn tại
        if (!fs.existsSync(filePath)) {
            throw new Error('File không tồn tại');
        }

        // Upload file lên Cloudinary
        const result = await cloudinary.uploader.upload(filePath, {
            resource_type: 'auto',
            folder: folder,
            transformation: [
                { width: 1000, height: 1000, crop: 'limit' },
                { quality: 'auto' },
                { fetch_format: 'auto' }
            ]
        });

        // Xóa file tạm sau khi upload thành công
        fs.unlinkSync(filePath);

        console.log('✅ Upload successful:', result.secure_url);
        
        return {
            url: result.secure_url,
            public_id: result.public_id,
            width: result.width,
            height: result.height,
            format: result.format
        };
        
    } catch (error) {
        // Xóa file tạm nếu upload thất bại
        if (filePath && fs.existsSync(filePath)) {
            try {
                fs.unlinkSync(filePath);
            } catch (unlinkError) {
                console.error("❌ Error deleting temp file:", unlinkError);
            }
        }
        console.error("❌ Cloudinary upload error:", error);
        throw new Error(`Upload failed: ${error.message}`);
    }
};

/**
 * Xóa ảnh trên Cloudinary
 * @param {string} publicId - Public ID của ảnh trên Cloudinary
 */
const deleteFromCloudinary = async (publicId) => {
    try {
        if (!publicId) {
            throw new Error('Public ID is required');
        }
        
        const result = await cloudinary.uploader.destroy(publicId);
        
        if (result.result === 'ok') {
            console.log('✅ Delete successful:', publicId);
            return { success: true, result };
        } else {
            console.log('⚠️ Delete result:', result);
            return { success: false, result };
        }
    } catch (error) {
        console.error("❌ Cloudinary delete error:", error);
        throw new Error(`Delete failed: ${error.message}`);
    }
};

export { uploadOnCloudinary, deleteFromCloudinary };
export default uploadOnCloudinary;