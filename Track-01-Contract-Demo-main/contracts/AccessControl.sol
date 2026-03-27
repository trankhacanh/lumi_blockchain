// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title AccessControl
 * @dev Quản lý vai trò trong hệ thống truy xuất nguồn gốc
 * @notice ✅ ĐÃ SỬA: Thêm two-step ownership transfer
 */
contract AccessControl {
    // Định nghĩa các vai trò
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant PRODUCT_MANAGER_ROLE = keccak256("PRODUCT_MANAGER_ROLE");
    bytes32 public constant QUALITY_INSPECTOR_ROLE = keccak256("QUALITY_INSPECTOR_ROLE");
    bytes32 public constant SUPPLIER_ROLE = keccak256("SUPPLIER_ROLE");
    
    // Mapping: role => account => hasRole
    mapping(bytes32 => mapping(address => bool)) private _roles;
    
    // Contract owner
    address public owner;
    address public pendingOwner; // ✅ MỚI THÊM: Two-step transfer
    
    // Emergency pause
    bool public paused;
    
    // Events
    event RoleGranted(bytes32 indexed role, address indexed account, address indexed sender);
    event RoleRevoked(bytes32 indexed role, address indexed account, address indexed sender);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferInitiated(address indexed previousOwner, address indexed newOwner); // ✅ MỚI
    event Paused(address account);
    event Unpaused(address account);
    
    // Modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }
    
    modifier onlyRole(bytes32 role) {
        require(hasRole(role, msg.sender), "Access denied");
        _;
    }
    
    modifier whenNotPaused() {
        require(!paused, "Contract paused");
        _;
    }
    
    modifier whenPaused() {
        require(paused, "Contract not paused");
        _;
    }
    
    constructor() {
        owner = msg.sender;
        
        // Owner mặc định có tất cả roles
        _grantRole(ADMIN_ROLE, msg.sender);
        _grantRole(PRODUCT_MANAGER_ROLE, msg.sender);
        _grantRole(QUALITY_INSPECTOR_ROLE, msg.sender);
        _grantRole(SUPPLIER_ROLE, msg.sender);
    }
    
    /**
     * @dev Kiểm tra account có role hay không
     */
    function hasRole(bytes32 role, address account) public view returns (bool) {
        return _roles[role][account];
    }
    
    /**
     * @dev Kiểm tra account có ít nhất 1 trong các roles
     */
    function hasAnyRole(bytes32[] calldata roles, address account) public view returns (bool) {
        for (uint256 i = 0; i < roles.length; i++) {
            if (_roles[roles[i]][account]) {
                return true;
            }
        }
        return false;
    }
    
    /**
     * @dev Grant role cho account
     */
    function grantRole(bytes32 role, address account) external onlyOwner {
        require(account != address(0), "Invalid address");
        require(account != address(this), "Cannot grant to contract");
        _grantRole(role, account);
    }
    
    /**
     * @dev Batch grant roles
     */
    function grantRoleBatch(bytes32 role, address[] calldata accounts) external onlyOwner {
        require(accounts.length > 0, "Empty array");
        require(accounts.length <= 50, "Too many accounts");
        
        for (uint256 i = 0; i < accounts.length; i++) {
            require(accounts[i] != address(0), "Invalid address");
            require(accounts[i] != address(this), "Cannot grant to contract");
            _grantRole(role, accounts[i]);
        }
    }
    
    /**
     * @dev Revoke role
     */
    function revokeRole(bytes32 role, address account) external onlyOwner {
        require(account != owner, "Cannot revoke owner roles");
        _revokeRole(role, account);
    }
    
    /**
     * @dev Batch revoke roles
     */
    function revokeRoleBatch(bytes32 role, address[] calldata accounts) external onlyOwner {
        require(accounts.length > 0, "Empty array");
        require(accounts.length <= 50, "Too many accounts");
        
        for (uint256 i = 0; i < accounts.length; i++) {
            require(accounts[i] != owner, "Cannot revoke owner roles");
            _revokeRole(role, accounts[i]);
        }
    }
    
    /**
     * @dev Renounce role (tự bỏ role)
     */
    function renounceRole(bytes32 role) external {
        require(msg.sender != owner || role != ADMIN_ROLE, "Owner cannot renounce admin");
        _revokeRole(role, msg.sender);
    }
    
    /**
     * @dev ✅ ĐÃ SỬA: Two-step ownership transfer
     */
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Invalid address");
        require(newOwner != address(this), "Cannot transfer to contract");
        require(newOwner != owner, "Already owner");
        
        pendingOwner = newOwner;
        emit OwnershipTransferInitiated(owner, newOwner);
    }
    
    /**
     * @dev ✅ MỚI THÊM: Accept ownership
     */
    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "Not pending owner");
        
        address oldOwner = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        
        // Grant all roles to new owner
        _grantRole(ADMIN_ROLE, owner);
        _grantRole(PRODUCT_MANAGER_ROLE, owner);
        _grantRole(QUALITY_INSPECTOR_ROLE, owner);
        _grantRole(SUPPLIER_ROLE, owner);
        
        emit OwnershipTransferred(oldOwner, owner);
    }
    
    /**
     * @dev ✅ MỚI THÊM: Cancel pending ownership transfer
     */
    function cancelOwnershipTransfer() external onlyOwner {
        require(pendingOwner != address(0), "No pending transfer");
        pendingOwner = address(0);
    }
    
    /**
     * @dev Pause contract
     */
    function pause() external onlyOwner whenNotPaused {
        paused = true;
        emit Paused(msg.sender);
    }
    
    /**
     * @dev Unpause contract
     */
    function unpause() external onlyOwner whenPaused {
        paused = false;
        emit Unpaused(msg.sender);
    }
    
    /**
     * @dev Internal grant role
     */
    function _grantRole(bytes32 role, address account) internal {
        if (!_roles[role][account]) {
            _roles[role][account] = true;
            emit RoleGranted(role, account, msg.sender);
        }
    }
    
    /**
     * @dev Internal revoke role
     */
    function _revokeRole(bytes32 role, address account) internal {
        if (_roles[role][account]) {
            _roles[role][account] = false;
            emit RoleRevoked(role, account, msg.sender);
        }
    }
}