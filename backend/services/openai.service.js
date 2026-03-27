import OpenAI from "openai";
import fs from "fs";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function analyzeCertificateImage(imagePath) {
  try {
    console.log("📖 Reading image file:", imagePath);
    
    if (!fs.existsSync(imagePath)) {
      throw new Error("Image file not found at: " + imagePath);
    }

    const base64Image = fs.readFileSync(imagePath, { encoding: "base64" });
    console.log("📊 Image size (base64):", base64Image.length, "characters");

    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not set in environment variables");
    }

    console.log("🚀 Sending request to OpenAI...");
    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `
Bạn là chuyên gia kiểm định giấy chứng nhận.

NHIỆM VỤ:
Phân tích nội dung giấy chứng nhận trong hình ảnh và TRÍCH XUẤT THÔNG TIN
CHỈ DỰA TRÊN NHỮNG GÌ NHÌN THẤY RÕ RÀNG TRONG HÌNH ẢNH.

QUY TẮC BẮT BUỘC (RẤT QUAN TRỌNG):
- TUYỆT ĐỐI KHÔNG suy đoán, không nội suy, không giả định bất kỳ thông tin nào
- KHÔNG sử dụng kiến thức bên ngoài, không dựa vào tiêu chuẩn, thông lệ hay kinh nghiệm ngành
- KHÔNG tự cộng năm để suy ra ngày hết hạn
- CHỈ điền thông tin nếu nội dung đó xuất hiện RÕ RÀNG và CÓ THỂ ĐỌC ĐƯỢC trong hình ảnh
- Nếu thông tin không thấy, thấy mờ, hoặc không chắc chắn → để giá trị là chuỗi rỗng ""
- KHÔNG được tự kết luận còn hạn hay hết hạn nếu không có ngày hết hạn rõ ràng
- Không đưa ra bất kỳ khẳng định pháp lý nào

ĐỊNH DẠNG:
- CHỈ TRẢ VỀ JSON THUẦN
- KHÔNG markdown
- KHÔNG giải thích
- KHÔNG ký tự thừa
- KHÔNG xuống dòng ngoài JSON

YÊU CẦU RIÊNG:
- Ngày tháng giữ nguyên đúng định dạng xuất hiện trên giấy (ví dụ: dd/mm/yyyy)
- Trường "da_het_han":
  + true  → chỉ khi thấy rõ ngày hết hạn và ngày đó đã qua so với hiện tại
  + false → chỉ khi thấy rõ ngày hết hạn và ngày đó chưa qua
  + null  → khi KHÔNG thấy hoặc KHÔNG xác định được ngày hết hạn
ĐỐI VỚI "độ tin cậy":
- Đánh giá CHỈ dựa trên chất lượng hình ảnh
- Không dựa trên kiến thức ngành, tổ chức cấp hay pháp lý
- Nếu hình ảnh rõ, đầy đủ thông tin → "cao"
- Nếu hình ảnh rõ một phần → "trung_binh"
- Nếu hình ảnh mờ, thiếu nhiều thông tin → "thap"
- "ly_do" phải mô tả ngắn gọn lý do đánh giá dựa trên hình ảnh
JSON SCHEMA (TIẾNG VIỆT):
{
  "thong_tin": {
    "ten_don_vi": "",
    "san_pham": "",
    "tieu_chuan": "",
    "so_chung_nhan": "",
    "ngay_cap": "",
    "ngay_het_han": ""
  },
  "tinh_trang": {
    "da_het_han": null,
    "ghi_chu": ""
  },
  "do_tin_cay": {
    "muc_do": "cao | trung_binh | thap",
    "ly_do": ""
  }
}

`
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`
              }
            }
          ]
        }
      ],
      max_tokens: 1000
    });

    console.log("✅ OpenAI response received");
    const content = response.choices[0].message.content;
    console.log("📝 Raw response:", content);
    
    return content;
    
  } catch (error) {
    console.error("❌ OpenAI Service Error:");
    console.error("   Message:", error.message);
    console.error("   Stack:", error.stack);
    if (error.response) {
      console.error("   API Response:", error.response.data);
    }
    throw error;
  }
}
