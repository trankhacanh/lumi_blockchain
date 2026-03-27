import express from "express";
import multer from "multer";
import fs from "fs";
import { analyzeCertificateImage } from "../services/openai.service.js";

const router = express.Router();

const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.post("/certificate", upload.single("image"), async (req, res) => {
  console.log("📥 Received upload request");
  console.log("📂 File:", req.file);
  
  try {
    if (!req.file) {
      console.log("❌ No file uploaded");
      return res.status(400).json({
        success: false,
        message: "No image uploaded",
      });
    }

    console.log("🤖 Calling OpenAI API...");
    const result = await analyzeCertificateImage(req.file.path);
    console.log("✅ OpenAI raw response:", result);

    // Xóa file sau khi xử lý
    fs.unlinkSync(req.file.path);

    // Xử lý response có thể có markdown
    let cleanResult = result.trim();
    
    // Loại bỏ markdown code block nếu có
    if (cleanResult.startsWith("```json")) {
      cleanResult = cleanResult.replace(/```json\n?/g, "").replace(/```\n?/g, "");
    } else if (cleanResult.startsWith("```")) {
      cleanResult = cleanResult.replace(/```\n?/g, "");
    }

    console.log("🧹 Cleaned response:", cleanResult);

    let parsedData;
    try {
      parsedData = JSON.parse(cleanResult);
    } catch (parseError) {
      console.error("❌ JSON parse error:", parseError.message);
      console.error("   Trying to parse:", cleanResult.substring(0, 200));
      throw new Error("Invalid JSON response from AI: " + parseError.message);
    }

    console.log("✅ Successfully parsed JSON");
    return res.status(200).json({
      success: true,
      data: parsedData,
    });
    
  } catch (error) {
    console.error("❌ Error in route handler:");
    console.error("   Message:", error.message);
    console.error("   Stack:", error.stack);
    
    // Xóa file nếu có lỗi
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
});

export default router;