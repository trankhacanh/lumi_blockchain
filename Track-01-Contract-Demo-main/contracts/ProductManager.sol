// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./AccessControl.sol";
import "./ProductStructs.sol";
import "./CategoryManager.sol";

/**
 * @title ProductManager
 * @dev Quản lý sản phẩm
 * @notice ✅ ĐÃ SỬA: Lưu trữ QR code tốt hơn
 */
contract ProductManager is AccessControl {
    using ProductStructs for *;
    
    CategoryManager public categoryManager;
    
    uint256 private _productIdCounter;
    uint256 private _variantIdCounter;
    
    uint256 public constant MIN_PRICE = 1000;
    uint256 public constant MAX_PRICE = 1000000000;
    
    mapping(uint256 => ProductStructs.Product) public products;
    mapping(string => uint256) private _skuToProductId;
    mapping(string => uint256) private _qrToProductId;
    mapping(uint256 => ProductStructs.ProductVariant[]) public productVariants;
    mapping(string => uint256) private _variantQrToProductId;
    mapping(string => uint256) private _variantQrToVariantIndex;
    
    // ✅ THÊM: Lưu trữ QR code cho mỗi product
    mapping(uint256 => string) public productQRCodes;
    // ✅ THÊM: Lưu trữ QR code cho mỗi variant
    mapping(uint256 => mapping(uint256 => string)) public variantQRCodes;
    
    uint256[] private _allProductIds;
    mapping(uint256 => uint256[]) private _categoryProducts;
    
    mapping(address => mapping(uint256 => uint256)) private _lastScanTime;
    uint256 public constant SCAN_COOLDOWN = 5 seconds;
    
    bytes16 private constant _HEX_SYMBOLS = "0123456789abcdef";
    
    event ProductCreated(uint256 indexed productId, string sku, string qrCode, address indexed creator);
    event ProductUpdated(uint256 indexed productId);
    event StockUpdated(uint256 indexed productId, uint256 oldStock, uint256 newStock);
    event ProductScanned(uint256 indexed productId, address indexed scanner, uint256 timestamp);
    event VariantCreated(uint256 indexed productId, uint256 variantId, string qrCode);
    event PriceUpdated(uint256 indexed productId, uint256 oldPrice, uint256 newPrice);
    
    constructor(address _categoryManagerAddress) {
        require(_categoryManagerAddress != address(0), "Invalid address");
        categoryManager = CategoryManager(_categoryManagerAddress);
    }
    
    function createProduct(
        string calldata _sku,
        string calldata _name,
        string calldata _description,
        uint256 _categoryId,
        ProductStructs.ProductType _productType,
        string calldata _brand,
        string calldata _manufacturer,
        string[] calldata _imageUrls,
        string calldata _thumbnailUrl,
        uint256 _basePrice,
        uint256 _stock,
        uint256 _minOrderQty,
        uint256 _maxOrderQty,
        uint256 _weight,
        string calldata _dimensions,
        string calldata _unit,
        string[] calldata _tags
    ) external onlyRole(PRODUCT_MANAGER_ROLE) whenNotPaused returns (uint256, string memory) {
        // Validation
        require(bytes(_sku).length > 0 && bytes(_sku).length <= 50, "Invalid SKU");
        require(bytes(_name).length > 0 && bytes(_name).length <= 200, "Invalid name");
        require(_skuToProductId[_sku] == 0, "SKU exists");
        require(categoryManager.categoryExists(_categoryId), "Invalid category");
        
        ProductStructs.Category memory category = categoryManager.getCategory(_categoryId);
        require(category.isActive, "Category not active");
        
        require(_basePrice >= MIN_PRICE && _basePrice <= MAX_PRICE, "Price out of range");
        require(_maxOrderQty == 0 || _maxOrderQty >= _minOrderQty, "Invalid order quantity");
        require(_imageUrls.length <= 10, "Too many images");
        require(_tags.length <= 20, "Too many tags");
        
        _productIdCounter++;
        uint256 productId = _productIdCounter;
        
        // Generate unique QR code
        string memory qrCode = string(abi.encodePacked(
            "PROD-",
            _uint2str(productId),
            "-",
            _sku,
            "-",
            _uint2str(block.timestamp),
            "-",
            _toHexString(uint160(msg.sender), 5)
        ));
        
        ProductStructs.Product storage product = products[productId];
        product.productId = productId;
        product.sku = _sku;
        product.name = _name;
        product.description = _description;
        product.categoryId = _categoryId;
        product.productType = _productType;
        product.brand = _brand;
        product.manufacturer = _manufacturer;
        product.imageUrls = _imageUrls;
        product.thumbnailUrl = _thumbnailUrl;
        product.basePrice = _basePrice;
        product.currentPrice = _basePrice;
        product.stock = _stock;
        product.minOrderQty = _minOrderQty;
        product.maxOrderQty = _maxOrderQty;
        product.weight = _weight;
        product.dimensions = _dimensions;
        product.unit = _unit;
        product.tags = _tags;
        product.status = _stock > 0 ? ProductStructs.ProductStatus.Active : ProductStructs.ProductStatus.OutOfStock;
        product.qrCodeData = qrCode;
        product.createdBy = msg.sender;
        product.createdAt = block.timestamp;
        product.updatedAt = block.timestamp;
        
        _skuToProductId[_sku] = productId;
        _qrToProductId[qrCode] = productId;
        
        // ✅ THÊM: Lưu QR code vào mapping riêng
        productQRCodes[productId] = qrCode;
        
        _allProductIds.push(productId);
        _categoryProducts[_categoryId].push(productId);
        
        categoryManager.incrementProductCount(_categoryId);
        
        emit ProductCreated(productId, _sku, qrCode, msg.sender);
        
        // ✅ SỬA: Return cả productId và qrCode
        return (productId, qrCode);
    }
    
    function updateStock(uint256 _productId, uint256 _newStock) 
        external 
        onlyRole(PRODUCT_MANAGER_ROLE) 
        whenNotPaused 
    {
        require(_productId > 0 && _productId <= _productIdCounter, "Invalid product");
        ProductStructs.Product storage product = products[_productId];
        require(product.productId > 0, "Product not exists");
        
        uint256 oldStock = product.stock;
        require(oldStock != _newStock, "Stock unchanged");
        
        product.stock = _newStock;
        product.updatedAt = block.timestamp;
        
        if (_newStock == 0 && product.status == ProductStructs.ProductStatus.Active) {
            product.status = ProductStructs.ProductStatus.OutOfStock;
        } else if (_newStock > 0 && product.status == ProductStructs.ProductStatus.OutOfStock) {
            product.status = ProductStructs.ProductStatus.Active;
        }
        
        emit StockUpdated(_productId, oldStock, _newStock);
    }
    
    function updatePrice(uint256 _productId, uint256 _newPrice)
        external
        onlyRole(PRODUCT_MANAGER_ROLE)
        whenNotPaused
    {
        require(_productId > 0 && _productId <= _productIdCounter, "Invalid product");
        require(_newPrice >= MIN_PRICE && _newPrice <= MAX_PRICE, "Price out of range");
        
        ProductStructs.Product storage product = products[_productId];
        require(product.productId > 0, "Product not exists");
        
        uint256 oldPrice = product.currentPrice;
        require(oldPrice != _newPrice, "Price unchanged");
        
        product.currentPrice = _newPrice;
        product.updatedAt = block.timestamp;
        
        emit PriceUpdated(_productId, oldPrice, _newPrice);
    }
    
    function createProductVariant(
        uint256 _productId,
        string calldata _variantSku,
        string calldata _name,
        string calldata _size,
        string calldata _color,
        string[] calldata _customAttributes,
        uint256 _price,
        uint256 _stock,
        uint256 _weight,
        string[] calldata _imageUrls
    ) external onlyRole(PRODUCT_MANAGER_ROLE) whenNotPaused returns (uint256, string memory) {
        require(_productId > 0 && _productId <= _productIdCounter, "Invalid product");
        require(bytes(_variantSku).length > 0 && bytes(_variantSku).length <= 50, "Invalid SKU");
        require(_price >= MIN_PRICE && _price <= MAX_PRICE, "Price out of range");
        require(_imageUrls.length <= 10, "Too many images");
        
        ProductStructs.Product storage product = products[_productId];
        require(product.productId > 0, "Product not exists");
        
        _variantIdCounter++;
        uint256 variantId = _variantIdCounter;
        
        string memory qrCode = string(abi.encodePacked(
            "VAR-",
            _uint2str(_productId),
            "-",
            _uint2str(variantId),
            "-",
            _variantSku,
            "-",
            _toHexString(uint160(msg.sender), 5)
        ));
        
        ProductStructs.ProductVariant memory variant = ProductStructs.ProductVariant({
            variantId: variantId,
            productId: _productId,
            variantSku: _variantSku,
            name: _name,
            size: _size,
            color: _color,
            customAttributes: _customAttributes,
            price: _price,
            stock: _stock,
            weight: _weight,
            imageUrls: _imageUrls,
            qrCodeData: qrCode,
            isActive: true,
            createdAt: block.timestamp
        });
        
        uint256 variantIndex = productVariants[_productId].length;
        productVariants[_productId].push(variant);
        
        _variantQrToProductId[qrCode] = _productId;
        _variantQrToVariantIndex[qrCode] = variantIndex;
        
        // ✅ THÊM: Lưu QR code variant vào mapping riêng
        variantQRCodes[_productId][variantId] = qrCode;
        
        emit VariantCreated(_productId, variantId, qrCode);
        
        // ✅ SỬA: Return cả variantId và qrCode
        return (variantId, qrCode);
    }
    
    // ✅ THÊM: Hàm để lấy QR code của product
    function getProductQRCode(uint256 _productId) 
        external 
        view 
        returns (string memory) 
    {
        require(_productId > 0 && _productId <= _productIdCounter, "Invalid product");
        require(products[_productId].productId > 0, "Product not exists");
        return productQRCodes[_productId];
    }
    
    // ✅ THÊM: Hàm để lấy QR code của variant
    function getVariantQRCode(uint256 _productId, uint256 _variantId) 
        external 
        view 
        returns (string memory) 
    {
        require(_productId > 0 && _productId <= _productIdCounter, "Invalid product");
        require(products[_productId].productId > 0, "Product not exists");
        return variantQRCodes[_productId][_variantId];
    }
    
    function getProductByQRCode(string calldata _qrCode) 
        external 
        view 
        returns (ProductStructs.Product memory) 
    {
        uint256 productId = _getProductIdByQR(_qrCode);
        require(productId > 0, "Product not found");
        return products[productId];
    }
    
    function scanProductQR(string calldata _qrCode) 
        external 
        whenNotPaused 
        returns (ProductStructs.Product memory) 
    {
        uint256 productId = _getProductIdByQR(_qrCode);
        require(productId > 0, "Product not found");
        
        require(
            block.timestamp >= _lastScanTime[msg.sender][productId] + SCAN_COOLDOWN,
            "Scan too frequent"
        );
        
        _lastScanTime[msg.sender][productId] = block.timestamp;
        products[productId].scanCount++;
        
        emit ProductScanned(productId, msg.sender, block.timestamp);
        return products[productId];
    }
    
    function _getProductIdByQR(string memory _qrCode) internal view returns (uint256) {
        if (_startsWith(_qrCode, "PROD-")) {
            return _qrToProductId[_qrCode];
        } else if (_startsWith(_qrCode, "VAR-")) {
            return _variantQrToProductId[_qrCode];
        }
        return 0;
    }
    
    function getProduct(uint256 _productId) external view returns (ProductStructs.Product memory) {
        require(_productId > 0 && _productId <= _productIdCounter, "Invalid product");
        ProductStructs.Product memory product = products[_productId];
        require(product.productId > 0, "Product not exists");
        return product;
    }
    
    function getProductVariants(uint256 _productId) 
        external 
        view 
        returns (ProductStructs.ProductVariant[] memory) 
    {
        require(_productId > 0 && _productId <= _productIdCounter, "Invalid product");
        return productVariants[_productId];
    }
    
    function getProductsByCategory(uint256 _categoryId) 
        external 
        view 
        returns (ProductStructs.Product[] memory) 
    {
        uint256[] memory productIds = _categoryProducts[_categoryId];
        ProductStructs.Product[] memory result = new ProductStructs.Product[](productIds.length);
        
        for (uint256 i = 0; i < productIds.length; i++) {
            result[i] = products[productIds[i]];
        }
        return result;
    }
    
    function getAllProducts() external view returns (ProductStructs.Product[] memory) {
        ProductStructs.Product[] memory result = new ProductStructs.Product[](_allProductIds.length);
        for (uint256 i = 0; i < _allProductIds.length; i++) {
            result[i] = products[_allProductIds[i]];
        }
        return result;
    }
    
    function getProductsBySKU(string calldata _sku) external view returns (ProductStructs.Product memory) {
        uint256 productId = _skuToProductId[_sku];
        require(productId > 0, "Product not found");
        return products[productId];
    }
    
    function getTotalProducts() external view returns (uint256) {
        return _productIdCounter;
    }
    
    function getTotalVariants() external view returns (uint256) {
        return _variantIdCounter;
    }
    
    // ========== HELPER FUNCTIONS ==========
    
    function _uint2str(uint256 _i) internal pure returns (string memory) {
        if (_i == 0) return "0";
        
        uint256 j = _i;
        uint256 len;
        while (j != 0) {
            len++;
            j /= 10;
        }
        
        bytes memory bstr = new bytes(len);
        uint256 k = len;
        while (_i != 0) {
            k = k - 1;
            uint8 temp = (48 + uint8(_i - _i / 10 * 10));
            bstr[k] = bytes1(temp);
            _i /= 10;
        }
        return string(bstr);
    }
    
    function _toHexString(uint256 value, uint256 length) 
        internal 
        pure 
        returns (string memory) 
    {
        bytes memory buffer = new bytes(2 * length);
        for (uint256 i = 2 * length; i > 0; --i) {
            buffer[i - 1] = _HEX_SYMBOLS[value & 0xf];
            value >>= 4;
        }
        return string(buffer);
    }
    
    function _startsWith(string memory _str, string memory _prefix) internal pure returns (bool) {
        bytes memory strBytes = bytes(_str);
        bytes memory prefixBytes = bytes(_prefix);
        
        if (strBytes.length < prefixBytes.length) return false;
        
        for (uint256 i = 0; i < prefixBytes.length; i++) {
            if (strBytes[i] != prefixBytes[i]) return false;
        }
        return true;
    }
}