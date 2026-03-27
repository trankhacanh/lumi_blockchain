# Luminous - Smart Contracts

Đây là phân hệ Smart Contracts (Hợp đồng thông minh) của dự án hệ thống truy xuất chuỗi cung ứng hàng hóa **Luminous**. Phân hệ này được thiết kế nhằm mang lại sự minh bạch, bảo mật và tính toàn vẹn thông tin cho toàn bộ vòng đời của hàng hóa.

Dự án sử dụng nền tảng **Hardhat** framework với các cấu trúc chuẩn để phát triển, quản lý, kiểm thử (testing) và triển khai (deployment).

## 🌍 Tổng Quan Tính Năng

- **Đăng ký doanh nghiệp (Company Management):** Lưu trữ định danh và quản lý các công ty/cơ sở sản xuất/nhà kiểm định tham gia vào mạng lưới chuỗi cung ứng.
- **Khởi tạo và Quản lý Chuỗi Cung Ứng (Supply Chain Data):** Mỗi công ty có thể tạo thông tin về các lô hàng cụ thể.
- **Cập nhật trạng thái/Track sản phẩm:** Ghi nhận sự thay đổi trạng thái như: sản xuất, chế biến, lưu kho, vận chuyển, lên kệ.
- **Minh bạch & An ninh:** Áp dụng các phương pháp luận bảo mật nâng cao từ thư viện `OpenZeppelin` kết hợp tính năng bất biến của Blockchain nhằm chống lại việc giả mạo giấy phép hay xuất xứ.

## 🛠 Technology Stack

- **Solidity**: Ngôn ngữ lập trình tạo lập Smart Contracts.
- **Hardhat**: Môi trường phát triển Smart Contract mạnh mẽ (Compile, Deploy, Test, Debug).
- **OpenZeppelin**: Các smart contract chuẩn (Libraries) giúp bảo mật vững chắc chống Re-entrancy và các tấn công phổ biến.
- **Ethers.js / Node.js**: Tương tác và test với Blockchain.

## 📂 Cấu Trúc Thư Mục

- `contracts/` - Chứa mã nguồn các Smart Contracts cốt lõi.
  - `DemoFarmTraceabilityFactory.sol` - Hợp đồng Factory khởi tạo và quản lý kiến trúc chuỗi cung ứng (Lưu ý: contract được giữ tên từ base source).
  - `DemoAgricultureSupplyChain.sol` - Hợp đồng đảm nhận quy trình cung ứng của từng lô thông tin sản phẩm.
- `test/` - Nơi chứa các ca kiểm thử bảo mật và logic tự động dành cho hợp đồng.
- `ignition/modules/` - Chứa code triển khai Hardhat Ignition (phương thức deploy hiện đại của hardhat).
- `scripts/` - Script phục vụ triển khai chạy thử trên mạng cục bộ hoặc testnet.
- `hardhat.config.js` - Chứa thiết lập kết nối RPC mạng (vd: `Pione Zero Chain`), private keys v.v...

## 🚀 Hướng Dẫn Cài Đặt (Getting Started)

Cài đặt các thư viện lõi (Hardhat, OpenZeppelin):
```shell
npm install
```

Thiết lập biến môi trường:
Tạo file `.env` theo `hardhat.config.js` để nhúng `PRIVATE_KEY` cho việc deploy và `RPC_URL` (nếu cần tương tác network thật).

## ⚙️ Hướng Dẫn Sử Dụng Lệnh

### Chạy Kiểm Thử (Unit Tests)
Đảm bảo mọi functions đều chạy chính xác trước khi deploy bằng cách run:
```shell
npx hardhat test
```

### Khởi Chạy Local Blockchain Instance (Mạng Cục Bộ)
Khởi động node Hardhat network tạm thời để làm bản nháp:
```shell
npx hardhat node
```

### Triển Khai (Deployment) Lên Mạng

**Cách 1: Sử Dụng Hardhat Ignition (Khuyên Dùng)**
```shell
npx hardhat ignition deploy ./ignition/modules/Factory.js --network pioneZero
```

**Cách 2: Sử Dụng Script Gốc**
```shell
npx hardhat run scripts/deploy-factory.js --network pioneZero
```

### Các Lệnh Tiện Ích
```shell
npx hardhat compile   # Biên dịch lại files solidity
npx hardhat clean     # Xóa files tạm và cache sau build error
npx hardhat help      # Liệt kê các lệnh hardhat cli
```
