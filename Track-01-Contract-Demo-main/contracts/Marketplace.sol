// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./AccessControl.sol";
import "./ProductStructs.sol";
import "./CategoryManager.sol";
import "./ProductManager.sol";
import "./TraceabilityManager.sol";

/**
 * @title Marketplace
 * @dev Hợp đồng chính - Điểm truy cập cho mobile app
 * @notice ✅ ĐÃ SỬA: Interface validation, pagination cho search
 */
contract Marketplace is AccessControl {
    using ProductStructs for *;
    
    CategoryManager public categoryManager;
    ProductManager public productManager;
    TraceabilityManager public traceabilityManager;
    
    string public platformName;
    string public platformVersion;
    bool public isInitialized;
    
    // Rate limiting cho scan QR
    mapping(address => uint256) private _lastScanTime;
    uint256 public constant SCAN_COOLDOWN = 3 seconds;
    
    event PlatformInitialized(
        address categoryManager, 
        address productManager, 
        address traceabilityManager
    );
    event QRCodeScanned(
        address indexed scanner, 
        uint256 indexed productId, 
        string qrCode, 
        uint256 timestamp
    );
    event SearchPerformed(address indexed user, string keyword, uint256 resultCount);
    
    constructor(string memory _platformName, string memory _platformVersion) {
        require(bytes(_platformName).length > 0, "Invalid platform name");
        require(bytes(_platformVersion).length > 0, "Invalid version");
        
        platformName = _platformName;
        platformVersion = _platformVersion;
        isInitialized = false;
    }
    
    /**
     * @dev ✅ ĐÃ SỬA: Validate contract interfaces
     */
    function initializeContracts(
        address _categoryManager,
        address _productManager,
        address _traceabilityManager
    ) external onlyOwner {
        require(!isInitialized, "Already initialized");
        require(_categoryManager != address(0), "Invalid category manager");
        require(_productManager != address(0), "Invalid product manager");
        require(_traceabilityManager != address(0), "Invalid traceability manager");
        
        // ✅ MỚI THÊM: Validate interfaces bằng cách gọi view function
        try CategoryManager(_categoryManager).getTotalCategories() returns (uint256) {
            categoryManager = CategoryManager(_categoryManager);
        } catch {
            revert("Invalid CategoryManager interface");
        }
        
        try ProductManager(_productManager).getTotalProducts() returns (uint256) {
            productManager = ProductManager(_productManager);
        } catch {
            revert("Invalid ProductManager interface");
        }
        
        try TraceabilityManager(_traceabilityManager).getTotalRecords() returns (uint256) {
            traceabilityManager = TraceabilityManager(_traceabilityManager);
        } catch {
            revert("Invalid TraceabilityManager interface");
        }
        
        isInitialized = true;
        
        emit PlatformInitialized(_categoryManager, _productManager, _traceabilityManager);
    }
    
    modifier onlyInitialized() {
        require(isInitialized, "Not initialized");
        _;
    }
    
    /**
     * @dev [MAIN API] Scan QR Code
     */
    function scanProductQRCode(string calldata _qrCode)
        external
        onlyInitialized
        whenNotPaused
        returns (
            ProductStructs.Product memory product,
            ProductStructs.TraceabilityRecord memory traceability,
            ProductStructs.SupplyChainCheckpoint[] memory checkpoints,
            bool hasTraceability
        )
    {
        // Rate limiting
        require(
            block.timestamp >= _lastScanTime[msg.sender] + SCAN_COOLDOWN,
            "Scan too frequent"
        );
        _lastScanTime[msg.sender] = block.timestamp;
        
        // Gọi scanProductQR trả về Product struct
        product = productManager.scanProductQR(_qrCode);
        
        // Kiểm tra traceability
        uint256 recordId = traceabilityManager.productToRecordId(product.productId);
        hasTraceability = (recordId > 0);
        
        if (hasTraceability) {
            traceability = traceabilityManager.getTraceabilityRecord(recordId);
            checkpoints = traceabilityManager.getAllCheckpoints(recordId);
        }
        
        emit QRCodeScanned(msg.sender, product.productId, _qrCode, block.timestamp);
        
        return (product, traceability, checkpoints, hasTraceability);
    }
    
    /**
     * @dev View-only function để xem product từ QR (không tăng scanCount)
     */
    function viewProductByQRCode(string calldata _qrCode)
        external
        view
        onlyInitialized
        returns (
            ProductStructs.Product memory product,
            ProductStructs.TraceabilityRecord memory traceability,
            ProductStructs.SupplyChainCheckpoint[] memory checkpoints,
            bool hasTraceability
        )
    {
        product = productManager.getProductByQRCode(_qrCode);
        
        uint256 recordId = traceabilityManager.productToRecordId(product.productId);
        hasTraceability = (recordId > 0);
        
        if (hasTraceability) {
            traceability = traceabilityManager.getTraceabilityRecord(recordId);
            checkpoints = traceabilityManager.getAllCheckpoints(recordId);
        }
        
        return (product, traceability, checkpoints, hasTraceability);
    }
    
    /**
     * @dev Lấy catalog cho trang chủ app
     */
    function getCatalog()
        external
        view
        onlyInitialized
        returns (
            ProductStructs.Category[] memory categories,
            ProductStructs.Product[] memory allProducts
        )
    {
        categories = categoryManager.getActiveCategories();
        allProducts = productManager.getAllProducts();
        return (categories, allProducts);
    }
    
    /**
     * @dev Lấy products theo category
     */
    function getProductsByCategory(uint256 _categoryId)
        external
        view
        onlyInitialized
        returns (
            ProductStructs.Category memory category,
            ProductStructs.Product[] memory products
        )
    {
        category = categoryManager.getCategory(_categoryId);
        products = productManager.getProductsByCategory(_categoryId);
        return (category, products);
    }
    
    /**
     * @dev Lấy chi tiết đầy đủ một sản phẩm
     */
    function getProductDetail(uint256 _productId)
        external
        view
        onlyInitialized
        returns (
            ProductStructs.Product memory product,
            ProductStructs.ProductVariant[] memory variants,
            ProductStructs.TraceabilityRecord memory traceability,
            ProductStructs.SupplyChainCheckpoint[] memory checkpoints,
            bool hasTraceability
        )
    {
        product = productManager.getProduct(_productId);
        variants = productManager.getProductVariants(_productId);
        
        uint256 recordId = traceabilityManager.productToRecordId(_productId);
        hasTraceability = (recordId > 0);
        
        if (hasTraceability) {
            traceability = traceabilityManager.getTraceabilityRecord(recordId);
            checkpoints = traceabilityManager.getAllCheckpoints(recordId);
        }
        
        return (product, variants, traceability, checkpoints, hasTraceability);
    }
    
    /**
     * @dev Dashboard stats cho admin
     */
    function getDashboardStats()
        external
        view
        onlyInitialized
        returns (
            uint256 totalCategories,
            uint256 activeCategories,
            uint256 totalProducts,
            uint256 totalVariants,
            uint256 totalTraceabilityRecords,
            uint256 verifiedRecords,
            uint256 totalCheckpoints
        )
    {
        totalCategories = categoryManager.getTotalCategories();
        activeCategories = categoryManager.getActiveCategoryCount();
        totalProducts = productManager.getTotalProducts();
        totalVariants = productManager.getTotalVariants();
        totalTraceabilityRecords = traceabilityManager.getTotalRecords();
        verifiedRecords = traceabilityManager.getVerifiedRecordCount();
        totalCheckpoints = traceabilityManager.getTotalCheckpoints();
        
        return (
            totalCategories,
            activeCategories,
            totalProducts,
            totalVariants,
            totalTraceabilityRecords,
            verifiedRecords,
            totalCheckpoints
        );
    }
    
    /**
     * @dev ✅ ĐÃ SỬA: Search với pagination
     */
    function searchProducts(
        string calldata _keyword,
        uint256 _offset,
        uint256 _limit
    ) external view onlyInitialized returns (
        ProductStructs.Product[] memory results,
        uint256 totalMatches,
        bool hasMore
    ) {
        require(bytes(_keyword).length >= 2, "Keyword too short");
        require(bytes(_keyword).length <= 100, "Keyword too long");
        require(_limit > 0 && _limit <= 50, "Invalid limit");
        
        ProductStructs.Product[] memory allProducts = productManager.getAllProducts();
        
        // Count total matches
        uint256 matchCount = 0;
        for (uint256 i = 0; i < allProducts.length; i++) {
            if (_matchesKeyword(allProducts[i], _keyword)) {
                matchCount++;
            }
        }
        
        // Calculate result size
        uint256 startIndex = _offset;
        uint256 endIndex = _offset + _limit;
        if (endIndex > matchCount) {
            endIndex = matchCount;
        }
        uint256 resultSize = endIndex > startIndex ? endIndex - startIndex : 0;
        
        results = new ProductStructs.Product[](resultSize);
        uint256 currentMatch = 0;
        uint256 resultIndex = 0;
        
        for (uint256 i = 0; i < allProducts.length && resultIndex < resultSize; i++) {
            if (_matchesKeyword(allProducts[i], _keyword)) {
                if (currentMatch >= startIndex) {
                    results[resultIndex] = allProducts[i];
                    resultIndex++;
                }
                currentMatch++;
            }
        }
        
        return (results, matchCount, endIndex < matchCount);
    }
    
    /**
     * @dev Helper function để check keyword match
     */
    function _matchesKeyword(
        ProductStructs.Product memory _product,
        string memory _keyword
    ) internal pure returns (bool) {
        return _contains(_product.name, _keyword) || 
               _contains(_product.sku, _keyword) ||
               _contains(_product.brand, _keyword) ||
               _contains(_product.description, _keyword);
    }
    
    /**
     * @dev Get verified products with traceability
     */
    function getVerifiedProducts()
        external
        view
        onlyInitialized
        returns (ProductStructs.Product[] memory)
    {
        ProductStructs.TraceabilityRecord[] memory records = 
            traceabilityManager.getVerifiedRecords();
        
        ProductStructs.Product[] memory results = new ProductStructs.Product[](records.length);
        
        for (uint256 i = 0; i < records.length; i++) {
            results[i] = productManager.getProduct(records[i].productId);
        }
        
        return results;
    }
    
    /**
     * @dev Get products by brand
     */
    function getProductsByBrand(string calldata _brand)
        external
        view
        onlyInitialized
        returns (ProductStructs.Product[] memory)
    {
        ProductStructs.Product[] memory allProducts = productManager.getAllProducts();
        
        uint256 matchCount = 0;
        for (uint256 i = 0; i < allProducts.length; i++) {
            if (_equals(allProducts[i].brand, _brand)) {
                matchCount++;
            }
        }
        
        ProductStructs.Product[] memory results = new ProductStructs.Product[](matchCount);
        uint256 index = 0;
        
        for (uint256 i = 0; i < allProducts.length; i++) {
            if (_equals(allProducts[i].brand, _brand)) {
                results[index] = allProducts[i];
                index++;
            }
        }
        
        return results;
    }
    
    function getPlatformInfo()
        external
        view
        returns (
            string memory name,
            string memory version,
            bool initialized,
            address categoryManagerAddr,
            address productManagerAddr,
            address traceabilityManagerAddr,
            address owner_
        )
    {
        return (
            platformName,
            platformVersion,
            isInitialized,
            address(categoryManager),
            address(productManager),
            address(traceabilityManager),
            owner
        );
    }
    
    // ========== HELPER FUNCTIONS ==========
    
    function _contains(string memory _str, string memory _substr) internal pure returns (bool) {
        bytes memory strBytes = bytes(_str);
        bytes memory substrBytes = bytes(_substr);
        
        if (substrBytes.length > strBytes.length) return false;
        if (substrBytes.length == 0) return false;
        
        for (uint256 i = 0; i <= strBytes.length - substrBytes.length; i++) {
            bool found = true;
            for (uint256 j = 0; j < substrBytes.length; j++) {
                if (_toLower(strBytes[i + j]) != _toLower(substrBytes[j])) {
                    found = false;
                    break;
                }
            }
            if (found) return true;
        }
        return false;
    }
    
    function _equals(string memory _str1, string memory _str2) internal pure returns (bool) {
        return keccak256(bytes(_str1)) == keccak256(bytes(_str2));
    }
    
    function _toLower(bytes1 _b) internal pure returns (bytes1) {
        if (_b >= 0x41 && _b <= 0x5A) {
            return bytes1(uint8(_b) + 32);
        }
        return _b;
    }
}