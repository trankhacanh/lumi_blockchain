# Luminous - Supply Chain Traceability System (Hệ Thống Truy Xuất Chuỗi Cung Ứng Hàng Hóa)

**Luminous** là một dự án về hệ thống quản lý và truy xuất chuỗi cung ứng hàng hóa. Dự án tận dụng sức mạnh của công nghệ Blockchain (trên nền tảng Pione Zero Chain) nhằm tự động hoá, mang lại sự minh bạch, an toàn và đáng tin cậy.

## 🌟 Tổng Quan Dự Án (Project Overview)

Hệ thống được thiết kế với mục tiêu chống gian lận thông tin hàng hóa, giúp người tiêu dùng, nhà phân phối, nhà kiểm định và các bên liên quan dễ dàng theo dõi từ khâu sản xuất, lưu kho, đến khi phân phối ra thị trường. 

Kiến trúc toàn bộ hệ thống bao gồm 3 phân hệ (Repository) chính:

### 1. 📱 Frontend ([`Track-01-main`](./Track-01-main))
Ứng dụng di động (Mobile DApp) dành cho người dùng cuối (Nhà sản xuất, Nhà kiểm định, Người mua) phát triển bằng **React Native**.
- Sử dụng Ethers.js, Reown AppKit và WalletConnect để tương tác trực tiếp với Smart Contracts.
- Cho phép người dùng kết nối ví số để thực thi (ký) các giao dịch blockchain (cập nhật trạng thái lô hàng, cấp chứng chỉ,...).
- **Xem chi tiết tại**: [Frontend README](./Track-01-main/README.md)

### 2. ⛓️ Smart Contracts ([`Track-01-Contract-Demo-main`](./Track-01-Contract-Demo-main))
Thành phần blockchain cốt lõi xử lý logic nghiệp vụ, phát triển trên nền tảng **Hardhat**, viết bằng ngôn ngữ **Solidity**.
- Thực thi business logic cốt lõi: Đăng ký doanh nghiệp/cơ sở sản xuất, tạo thông tin lô hàng hóa (batches), cập nhật thay đổi trạng thái sản phẩm và lưu trữ các chứng chỉ chất lượng.
- Đặc tính Immutable: Mọi lịch sử di chuyển và thay đổi trạng thái đều là vĩnh viễn và không thể đảo ngược trên mạng blockchain, tạo tính răn đe chống gian lận cực cao.
- **Xem chi tiết tại**: [Smart Contracts README](./Track-01-Contract-Demo-main/README.md)

### 3. 🌐 Backend API ([`backend`](./backend))
Hệ thống máy chủ xử lý dữ liệu truyền thống bằng **Node.js, Express, MongoDB**.
- Đóng vai trò là off-chain database để lưu lại lịch sử transaction hash (Tx Hash) và các dữ liệu nặng (ảnh minh hoạ sản phẩm, mô tả dài).
- Cung cấp tốc độ truy vấn cao để show lịch sử sản phẩm cho app mà không cần đợi API của blockchain network (Explorer).
- Xử lý xác thực người dùng (Account Authentication JWT) và phân quyền cơ bản trên App di động.

---

## 🚀 Hướng Dẫn Cài Đặt Khởi Chạy (Local Development)

### Yêu Cầu Môi Trường
- **Node.js**: Phiên bản LTS >= 18.x hoặc 20.x
- **Yarn/NPM**: Trình quản lý gói.
- Môi trường Mobile: **React Native CLI**, **Android Studio** (Android), **Xcode** (iOS).

### Chạy Từng Phân Hệ

#### 1. Smart Contracts
Đi vào thư mục `Track-01-Contract-Demo-main` để làm việc với mã nguồn hợp đồng:
```bash
cd Track-01-Contract-Demo-main
npm install
npx hardhat compile # Biên dịch mã nguồn Solidity
npx hardhat test # Chạy các unit test kịch bản mô phỏng
```
Triển khai (Deploy) hợp đồng lên mạng bằng lệnh Ignition:
```bash
npx hardhat ignition deploy ./ignition/modules/Factory.js --network pioneZero
```

#### 2. Backend Server
Kích hoạt máy chủ Node.js:
```bash
cd backend
npm install
# Khởi tạo file .env với các biến môi trường kết nối MongoDB, Secret Key
npm run dev # Khởi chạy server API (Server sẽ lắng nghe trên cổng mặc định)
```

#### 3. Frontend Mobile App
Đi vào phân hệ React Native:
```bash
cd Track-01-main
yarn install

# Chạy thiết bị Android
yarn android

# Chạy trên iOS (yêu cầu máy Mac)
yarn ios
```

---

## 📐 Luồng Hoạt Động Kiến Trúc DApp (Cốt Lõi)

1. **Người dùng App (VD: Nhà sản xuất)**: Thực hiện thao tác cập nhật trạng thái (VD: Đóng gói sản phẩm) vào dApp React Native.
2. **Ký Giao Dịch Web3**: Frontend gọi Reown AppKit mở ví cài trên máy yêu cầu xác nhận và ký giao dịch.
3. **Thực thi On-Chain**: Giao dịch sau khi đã ký được Frontend đẩy lên mạng lưới Blockchain. Nền tảng ghi nhận giao dịch thành công và trả về mã Hash (TX Hash).
4. **Lưu trữ Off-Chain (Backend Sync)**: Nhận được TX Hash thành công, Frontend lập tức call API (`POST /transactions`) lên Backend để lưu Hash này vào database dùng cho việc truy xuất cực nhanh trên Frontend lần sau.
