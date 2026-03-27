// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./AccessControl.sol";
import "./ProductStructs.sol";

/**
 * @title CategoryManager
 * @dev Quản lý danh mục sản phẩm
 * @notice ✅ ĐÃ SỬA: Strict access control cho increment/decrement, optimize getActiveCategories
 */
contract CategoryManager is AccessControl {
    using ProductStructs for *;
    
    uint256 private _categoryIdCounter;
    
    mapping(uint256 => ProductStructs.Category) public categories;
    mapping(string => bool) private _categoryNameExists;
    mapping(string => uint256) private _nameToId;
    uint256[] private _allCategoryIds;
    uint256[] private _activeCategoryIds; // ✅ MỚI THÊM: Track active categories
    
    // ✅ ĐÃ SỬA: Chỉ ProductManager contract được phép gọi
    address public productManagerContract;
    
    // Rate limiting
    mapping(address => uint256) private _lastActionTime;
    uint256 public constant ACTION_COOLDOWN = 3 seconds;
    
    event CategoryCreated(uint256 indexed categoryId, string name, address indexed creator);
    event CategoryUpdated(uint256 indexed categoryId, string name);
    event CategoryStatusChanged(uint256 indexed categoryId, bool isActive);
    event ProductCountUpdated(uint256 indexed categoryId, uint256 newCount);
    event ProductManagerSet(address indexed productManager); // ✅ MỚI
    
    modifier rateLimited() {
        require(
            block.timestamp >= _lastActionTime[msg.sender] + ACTION_COOLDOWN,
            "Action too frequent"
        );
        _lastActionTime[msg.sender] = block.timestamp;
        _;
    }
    
    // ✅ ĐÃ SỬA: Chỉ ProductManager contract
    modifier onlyProductManager() {
        require(
            msg.sender == productManagerContract || msg.sender == owner,
            "Only ProductManager"
        );
        _;
    }
    
    /**
     * @dev ✅ MỚI THÊM: Set ProductManager contract address
     */
    function setProductManagerContract(address _productManager) 
        external 
        onlyOwner 
    {
        require(_productManager != address(0), "Invalid address");
        productManagerContract = _productManager;
        emit ProductManagerSet(_productManager);
    }
    
    function createCategory(
        string calldata _name,
        string calldata _description,
        string calldata _imageUrl
    ) external onlyRole(PRODUCT_MANAGER_ROLE) whenNotPaused rateLimited returns (uint256) {
        require(bytes(_name).length > 0 && bytes(_name).length <= 100, "Invalid name length");
        require(bytes(_description).length <= 500, "Description too long");
        require(!_categoryNameExists[_name], "Category exists");
        
        _categoryIdCounter++;
        uint256 categoryId = _categoryIdCounter;
        
        ProductStructs.Category storage category = categories[categoryId];
        category.categoryId = categoryId;
        category.name = _name;
        category.description = _description;
        category.imageUrl = _imageUrl;
        category.productCount = 0;
        category.isActive = true;
        category.createdAt = block.timestamp;
        
        _categoryNameExists[_name] = true;
        _nameToId[_name] = categoryId;
        _allCategoryIds.push(categoryId);
        _activeCategoryIds.push(categoryId); // ✅ MỚI THÊM
        
        emit CategoryCreated(categoryId, _name, msg.sender);
        return categoryId;
    }
    
    function updateCategory(
        uint256 _categoryId,
        string calldata _name,
        string calldata _description,
        string calldata _imageUrl
    ) external onlyRole(PRODUCT_MANAGER_ROLE) whenNotPaused {
        require(_categoryId > 0 && _categoryId <= _categoryIdCounter, "Invalid category");
        require(bytes(_name).length > 0 && bytes(_name).length <= 100, "Invalid name length");
        require(bytes(_description).length <= 500, "Description too long");
        
        ProductStructs.Category storage category = categories[_categoryId];
        require(category.categoryId > 0, "Category not exists");
        
        if (keccak256(bytes(category.name)) != keccak256(bytes(_name))) {
            require(!_categoryNameExists[_name], "Name exists");
            delete _categoryNameExists[category.name];
            delete _nameToId[category.name];
            _categoryNameExists[_name] = true;
            _nameToId[_name] = _categoryId;
        }
        
        category.name = _name;
        category.description = _description;
        category.imageUrl = _imageUrl;
        
        emit CategoryUpdated(_categoryId, _name);
    }
    
    /**
     * @dev ✅ ĐÃ SỬA: Update active array khi change status
     */
    function setCategoryStatus(uint256 _categoryId, bool _isActive) 
        external 
        onlyRole(PRODUCT_MANAGER_ROLE) 
        whenNotPaused 
    {
        require(_categoryId > 0 && _categoryId <= _categoryIdCounter, "Invalid category");
        ProductStructs.Category storage category = categories[_categoryId];
        require(category.categoryId > 0, "Category not exists");
        require(category.isActive != _isActive, "Status unchanged");
        
        category.isActive = _isActive;
        
        // ✅ MỚI THÊM: Update active array
        if (_isActive) {
            _activeCategoryIds.push(_categoryId);
        } else {
            // Remove from active array
            for (uint256 i = 0; i < _activeCategoryIds.length; i++) {
                if (_activeCategoryIds[i] == _categoryId) {
                    _activeCategoryIds[i] = _activeCategoryIds[_activeCategoryIds.length - 1];
                    _activeCategoryIds.pop();
                    break;
                }
            }
        }
        
        emit CategoryStatusChanged(_categoryId, _isActive);
    }
    
    /**
     * @dev ✅ ĐÃ SỬA: Chỉ ProductManager contract mới gọi được
     */
    function incrementProductCount(uint256 _categoryId) external onlyProductManager {
        require(_categoryId > 0 && _categoryId <= _categoryIdCounter, "Invalid category");
        ProductStructs.Category storage category = categories[_categoryId];
        require(category.categoryId > 0, "Category not exists");
        require(category.isActive, "Category inactive"); // ✅ THÊM check
        
        category.productCount++;
        emit ProductCountUpdated(_categoryId, category.productCount);
    }
    
    /**
     * @dev ✅ ĐÃ SỬA: Chỉ ProductManager contract mới gọi được
     */
    function decrementProductCount(uint256 _categoryId) external onlyProductManager {
        require(_categoryId > 0 && _categoryId <= _categoryIdCounter, "Invalid category");
        ProductStructs.Category storage category = categories[_categoryId];
        require(category.categoryId > 0, "Category not exists");
        
        if (category.productCount > 0) {
            category.productCount--;
            emit ProductCountUpdated(_categoryId, category.productCount);
        }
    }
    
    function getCategory(uint256 _categoryId) external view returns (ProductStructs.Category memory) {
        require(_categoryId > 0 && _categoryId <= _categoryIdCounter, "Invalid category");
        ProductStructs.Category memory category = categories[_categoryId];
        require(category.categoryId > 0, "Category not exists");
        return category;
    }
    
    function getCategoryByName(string calldata _name) external view returns (ProductStructs.Category memory) {
        uint256 categoryId = _nameToId[_name];
        require(categoryId > 0, "Category not found");
        return categories[categoryId];
    }
    
    /**
     * @dev ✅ ĐÃ TỐI ƯU: Dùng _activeCategoryIds thay vì loop
     */
    function getActiveCategories() external view returns (ProductStructs.Category[] memory) {
        ProductStructs.Category[] memory result = new ProductStructs.Category[](_activeCategoryIds.length);
        
        for (uint256 i = 0; i < _activeCategoryIds.length; i++) {
            result[i] = categories[_activeCategoryIds[i]];
        }
        
        return result;
    }
    
    function getAllCategories() external view returns (ProductStructs.Category[] memory) {
        ProductStructs.Category[] memory result = new ProductStructs.Category[](_allCategoryIds.length);
        for (uint256 i = 0; i < _allCategoryIds.length; i++) {
            result[i] = categories[_allCategoryIds[i]];
        }
        return result;
    }
    
    function categoryExists(uint256 _categoryId) external view returns (bool) {
        return _categoryId > 0 && _categoryId <= _categoryIdCounter && categories[_categoryId].categoryId > 0;
    }
    
    function getTotalCategories() external view returns (uint256) {
        return _categoryIdCounter;
    }
    
    /**
     * @dev ✅ ĐÃ TỐI ƯU: Trả về length của _activeCategoryIds
     */
    function getActiveCategoryCount() external view returns (uint256) {
        return _activeCategoryIds.length;
    }
}