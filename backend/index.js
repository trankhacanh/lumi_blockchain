import express from "express";
import dotenv from "dotenv";
import connectDB from "./config/DB.js";
import uploadRoutes from "./routes/upload.routes.js";
import cors from "cors";
import uploadRoutesAI from "./routes/upload.routes.ai.js";
import authRouter from "./routes/auth.routes.js";

dotenv.config();

const app = express();

// 1️⃣ CORS - Đặt đầu tiên
app.use(cors({
    origin: true, // Cho phép tất cả origins trong development
    credentials: true
}));

// 2️⃣ Body parsers - ĐẶT TRƯỚC TẤT CẢ ROUTES
// Phải đặt ở đây để parse JSON cho /api/auth
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 3️⃣ Logging middleware (optional - để debug)
app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    if (req.method === 'POST' || req.method === 'PUT') {
        console.log('Body:', req.body);
    }
    next();
});

// 4️⃣ Routes - Đặt SAU middleware
// Auth routes - Cần JSON parser
app.use('/api/auth', authRouter);

// Upload routes - Multer sẽ xử lý multipart/form-data
app.use("/api/upload", uploadRoutes);
app.use("/api/upload", uploadRoutesAI);

// 5️⃣ Health check route
app.get('/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Server is running',
        timestamp: new Date().toISOString()
    });
});

// 6️⃣ 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found',
        path: req.url
    });
});

// 7️⃣ Global error handler
app.use((err, req, res, next) => {
    console.error('❌ Global error:', err);
    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal server error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

const PORT = process.env.PORT || 8000;

// Kết nối database trước khi start server
connectDB()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`✅ Server is running on port ${PORT}`);
            console.log(`📍 Auth API: http://localhost:${PORT}/api/auth`);
            console.log(`📍 Upload API: http://localhost:${PORT}/api/upload`);
        });
    })
    .catch((error) => {
        console.error('❌ Failed to connect to database:', error);
        process.exit(1);
    });

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    console.error('❌ Unhandled Rejection:', err);
    process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
    console.error('❌ Uncaught Exception:', err);
    process.exit(1);
});