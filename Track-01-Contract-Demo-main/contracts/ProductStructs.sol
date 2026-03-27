// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title ProductStructs
 * @dev Định nghĩa các struct cho toàn hệ thống
 * @notice ✅ ĐÃ SỬA: Đổi string dates thành timestamps
 */
library ProductStructs {
    
    enum ProductStatus {
        Active,
        Inactive,
        OutOfStock,
        Discontinued
    }
    
    enum ProductType {
        FreshFood,
        ProcessedFood,
        Beverage,
        Pharmaceutical,
        Cosmetic,
        Electronics,
        Fashion,
        Other
    }
    
    struct Category {
        uint256 categoryId;
        string name;
        string description;
        string imageUrl;
        uint256 productCount;
        bool isActive;
        uint256 createdAt;
    }
    
    struct Product {
        uint256 productId;
        string sku;
        string name;
        string description;
        uint256 categoryId;
        ProductType productType;
        string brand;
        string manufacturer;
        string[] imageUrls;
        string thumbnailUrl;
        uint256 basePrice;
        uint256 currentPrice;
        uint256 stock;
        uint256 minOrderQty;
        uint256 maxOrderQty;
        uint256 weight;
        string dimensions;
        string unit;
        string[] tags;
        ProductStatus status;
        string qrCodeData;
        address createdBy;
        uint256 createdAt;
        uint256 updatedAt;
        uint256 viewCount;
        uint256 scanCount;
    }
    
    struct ProductVariant {
        uint256 variantId;
        uint256 productId;
        string variantSku;
        string name;
        string size;
        string color;
        string[] customAttributes;
        uint256 price;
        uint256 stock;
        uint256 weight;
        string[] imageUrls;
        string qrCodeData;
        bool isActive;
        uint256 createdAt;
    }
    
    struct TraceabilityRecord {
        uint256 recordId;
        uint256 productId;
        string batchNumber;
        string origin;
        string farmName;
        string farmAddress;
        string farmCertificates;
        string manufacturer;
        uint256 manufacturingTimestamp;  // ✅ ĐÃ SỬA: Đổi từ string sang uint256
        uint256 expiryTimestamp;         // ✅ ĐÃ SỬA: Đổi từ string sang uint256
        string lotNumber;
        string[] certifications;
        string certificateUrls;
        string[] supplyChainSteps;
        uint256 checkpointCount;
        bool isVerified;
        address verifiedBy;
        uint256 verifiedAt;
        string notes;
        address createdBy;
        uint256 createdAt;
        uint256 updatedAt;
    }
    
    struct SupplyChainCheckpoint {
        uint256 checkpointId;
        uint256 recordId;
        string location;
        string gpsCoordinates;
        string checkpointType;
        string description;
        string handler;
        string handlerContact;
        string temperature;
        string humidity;
        string storageConditions;
        string[] documentUrls;
        string[] documentTypes;
        string documentHash;
        address verifiedBy;
        uint256 timestamp;
        bool qualityCheckPassed;
        string qualityNotes;
        string notes;
    }
    
    // ✅ MỚI THÊM: Verification History
    struct VerificationLog {
        address verifier;
        uint256 timestamp;
        string notes;
    }
}