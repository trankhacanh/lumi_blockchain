// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./AccessControl.sol";
import "./ProductStructs.sol";

/**
 * @title TraceabilityManager
 * @dev Quản lý truy xuất nguồn gốc
 * @notice ✅ ĐÃ SỬA: Timestamps thay vì strings, verification history, date validation
 */
contract TraceabilityManager is AccessControl {
    using ProductStructs for *;
    
    uint256 private _recordIdCounter;
    uint256 private _checkpointIdCounter;
    
    mapping(uint256 => ProductStructs.TraceabilityRecord) public traceabilityRecords;
    mapping(uint256 => uint256) public productToRecordId;
    mapping(string => uint256) public batchNumberToRecordId;
    mapping(uint256 => ProductStructs.SupplyChainCheckpoint[]) public recordCheckpoints;
    mapping(uint256 => ProductStructs.VerificationLog[]) public verificationHistory; // ✅ MỚI THÊM
    
    uint256[] private _allRecordIds;
    mapping(address => uint256[]) private _creatorRecords;
    
    event TraceabilityRecordCreated(
        uint256 indexed recordId, 
        uint256 indexed productId, 
        string batchNumber, 
        address indexed creator
    );
    event TraceabilityRecordUpdated(uint256 indexed recordId, address indexed updater);
    event TraceabilityRecordVerified(
        uint256 indexed recordId, 
        address indexed verifier, 
        uint256 timestamp
    );
    event CheckpointAdded(
        uint256 indexed recordId, 
        uint256 indexed checkpointId, 
        string checkpointType,
        string location, 
        address indexed handler
    );
    event RecordNotesUpdated(uint256 indexed recordId, string notes);
    
    function createTraceabilityRecord(
        uint256 _productId,
        string calldata _batchNumber,
        string calldata _origin,
        string calldata _farmName,
        string calldata _farmAddress,
        string calldata _farmCertificates,
        string calldata _manufacturer,
        uint256 _manufacturingTimestamp,  // ✅ ĐÃ SỬA: Đổi từ string sang uint256
        uint256 _expiryTimestamp,         // ✅ ĐÃ SỬA: Đổi từ string sang uint256
        string calldata _lotNumber,
        string[] calldata _certifications,
        string calldata _certificateUrls,
        string calldata _notes
    ) external onlyRole(QUALITY_INSPECTOR_ROLE) whenNotPaused returns (uint256) {
        // Validation
        require(_productId > 0, "Invalid product ID");
        require(bytes(_batchNumber).length > 0 && bytes(_batchNumber).length <= 50, "Invalid batch number");
        require(productToRecordId[_productId] == 0, "Record exists for product");
        require(batchNumberToRecordId[_batchNumber] == 0, "Batch number exists");
        require(bytes(_origin).length <= 100, "Origin too long");
        require(bytes(_farmName).length <= 200, "Farm name too long");
        require(_certifications.length <= 20, "Too many certifications");
        
        // ✅ MỚI THÊM: Validate timestamps
        require(_manufacturingTimestamp > 0, "Invalid manufacturing date");
        require(_expiryTimestamp > _manufacturingTimestamp, "Expiry must be after manufacturing");
        require(_expiryTimestamp <= block.timestamp + 10 * 365 days, "Expiry too far in future");
        
        _recordIdCounter++;
        uint256 recordId = _recordIdCounter;
        
        ProductStructs.TraceabilityRecord storage record = traceabilityRecords[recordId];
        record.recordId = recordId;
        record.productId = _productId;
        record.batchNumber = _batchNumber;
        record.origin = _origin;
        record.farmName = _farmName;
        record.farmAddress = _farmAddress;
        record.farmCertificates = _farmCertificates;
        record.manufacturer = _manufacturer;
        record.manufacturingTimestamp = _manufacturingTimestamp; // ✅ ĐÃ SỬA
        record.expiryTimestamp = _expiryTimestamp;               // ✅ ĐÃ SỬA
        record.lotNumber = _lotNumber;
        record.certifications = _certifications;
        record.certificateUrls = _certificateUrls;
        record.checkpointCount = 0;
        record.isVerified = false;
        record.notes = _notes;
        record.createdBy = msg.sender;
        record.createdAt = block.timestamp;
        record.updatedAt = block.timestamp;
        
        productToRecordId[_productId] = recordId;
        batchNumberToRecordId[_batchNumber] = recordId;
        _allRecordIds.push(recordId);
        _creatorRecords[msg.sender].push(recordId);
        
        emit TraceabilityRecordCreated(recordId, _productId, _batchNumber, msg.sender);
        return recordId;
    }
    
    function updateTraceabilityRecord(
        uint256 _recordId,
        string calldata _notes,
        string calldata _certificateUrls
    ) external onlyRole(QUALITY_INSPECTOR_ROLE) whenNotPaused {
        require(_recordId > 0 && _recordId <= _recordIdCounter, "Invalid record");
        
        ProductStructs.TraceabilityRecord storage record = traceabilityRecords[_recordId];
        require(record.recordId > 0, "Record not exists");
        require(!record.isVerified, "Cannot update verified record");
        
        record.notes = _notes;
        record.certificateUrls = _certificateUrls;
        record.updatedAt = block.timestamp;
        
        emit TraceabilityRecordUpdated(_recordId, msg.sender);
    }
    
    function addSupplyChainCheckpoint(
        uint256 _recordId,
        string calldata _location,
        string calldata _gpsCoordinates,
        string calldata _checkpointType,
        string calldata _description,
        string calldata _handler,
        string calldata _handlerContact,
        string calldata _temperature,
        string calldata _humidity,
        string calldata _storageConditions,
        string[] calldata _documentUrls,
        string[] calldata _documentTypes,
        string calldata _documentHash,
        bool _qualityCheckPassed,
        string calldata _qualityNotes,
        string calldata _notes
    ) external onlyRole(QUALITY_INSPECTOR_ROLE) whenNotPaused returns (uint256) {
        require(_recordId > 0 && _recordId <= _recordIdCounter, "Invalid record");
        require(bytes(_location).length > 0 && bytes(_location).length <= 200, "Invalid location");
        require(bytes(_checkpointType).length > 0, "Type required");
        require(_documentUrls.length == _documentTypes.length, "Documents mismatch");
        require(_documentUrls.length <= 10, "Too many documents");
        
        ProductStructs.TraceabilityRecord storage record = traceabilityRecords[_recordId];
        require(record.recordId > 0, "Record not exists");
        
        _checkpointIdCounter++;
        uint256 checkpointId = _checkpointIdCounter;
        
        ProductStructs.SupplyChainCheckpoint memory checkpoint = ProductStructs.SupplyChainCheckpoint({
            checkpointId: checkpointId,
            recordId: _recordId,
            location: _location,
            gpsCoordinates: _gpsCoordinates,
            checkpointType: _checkpointType,
            description: _description,
            handler: _handler,
            handlerContact: _handlerContact,
            temperature: _temperature,
            humidity: _humidity,
            storageConditions: _storageConditions,
            documentUrls: _documentUrls,
            documentTypes: _documentTypes,
            documentHash: _documentHash,
            verifiedBy: msg.sender,
            timestamp: block.timestamp,
            qualityCheckPassed: _qualityCheckPassed,
            qualityNotes: _qualityNotes,
            notes: _notes
        });
        
        recordCheckpoints[_recordId].push(checkpoint);
        
        record.checkpointCount++;
        record.supplyChainSteps.push(_location);
        record.updatedAt = block.timestamp;
        
        emit CheckpointAdded(_recordId, checkpointId, _checkpointType, _location, msg.sender);
        return checkpointId;
    }
    
    /**
     * @dev ✅ ĐÃ SỬA: Thêm verification history với notes
     */
    function verifyTraceabilityRecord(uint256 _recordId, string calldata _notes) 
        external 
        onlyRole(QUALITY_INSPECTOR_ROLE) 
        whenNotPaused 
    {
        require(_recordId > 0 && _recordId <= _recordIdCounter, "Invalid record");
        
        ProductStructs.TraceabilityRecord storage record = traceabilityRecords[_recordId];
        require(record.recordId > 0, "Record not exists");
        require(record.checkpointCount > 0, "No checkpoints to verify");
        
        // ✅ Cập nhật verification status (lần đầu)
        if (!record.isVerified) {
            record.isVerified = true;
            record.verifiedBy = msg.sender;
            record.verifiedAt = block.timestamp;
        }
        
        // ✅ MỚI THÊM: Lưu vào history
        verificationHistory[_recordId].push(ProductStructs.VerificationLog({
            verifier: msg.sender,
            timestamp: block.timestamp,
            notes: _notes
        }));
        
        emit TraceabilityRecordVerified(_recordId, msg.sender, block.timestamp);
    }
    
    /**
     * @dev ✅ MỚI THÊM: Get verification history
     */
    function getVerificationHistory(uint256 _recordId) 
        external 
        view 
        returns (ProductStructs.VerificationLog[] memory) 
    {
        require(_recordId > 0 && _recordId <= _recordIdCounter, "Invalid record");
        return verificationHistory[_recordId];
    }
    
    function unverifyTraceabilityRecord(uint256 _recordId)
        external
        onlyOwner
    {
        require(_recordId > 0 && _recordId <= _recordIdCounter, "Invalid record");
        
        ProductStructs.TraceabilityRecord storage record = traceabilityRecords[_recordId];
        require(record.recordId > 0, "Record not exists");
        require(record.isVerified, "Not verified");
        
        record.isVerified = false;
        record.verifiedBy = address(0);
        record.verifiedAt = 0;
    }
    
    function getTraceabilityRecord(uint256 _recordId) 
        external 
        view 
        returns (ProductStructs.TraceabilityRecord memory) 
    {
        require(_recordId > 0 && _recordId <= _recordIdCounter, "Invalid record");
        ProductStructs.TraceabilityRecord memory record = traceabilityRecords[_recordId];
        require(record.recordId > 0, "Record not exists");
        return record;
    }
    
    function getTraceabilityRecordByProduct(uint256 _productId) 
        external 
        view 
        returns (ProductStructs.TraceabilityRecord memory) 
    {
        uint256 recordId = productToRecordId[_productId];
        require(recordId > 0, "No record for product");
        return traceabilityRecords[recordId];
    }
    
    function getTraceabilityRecordByBatch(string calldata _batchNumber)
        external
        view
        returns (ProductStructs.TraceabilityRecord memory)
    {
        uint256 recordId = batchNumberToRecordId[_batchNumber];
        require(recordId > 0, "Batch not found");
        return traceabilityRecords[recordId];
    }
    
    function getAllCheckpoints(uint256 _recordId) 
        external 
        view 
        returns (ProductStructs.SupplyChainCheckpoint[] memory) 
    {
        require(_recordId > 0 && _recordId <= _recordIdCounter, "Invalid record");
        return recordCheckpoints[_recordId];
    }
    
    function getCheckpoint(uint256 _recordId, uint256 _checkpointIndex)
        external
        view
        returns (ProductStructs.SupplyChainCheckpoint memory)
    {
        require(_recordId > 0 && _recordId <= _recordIdCounter, "Invalid record");
        require(_checkpointIndex < recordCheckpoints[_recordId].length, "Invalid index");
        return recordCheckpoints[_recordId][_checkpointIndex];
    }
    
    function getAllTraceabilityRecords() 
        external 
        view 
        returns (ProductStructs.TraceabilityRecord[] memory) 
    {
        ProductStructs.TraceabilityRecord[] memory result = 
            new ProductStructs.TraceabilityRecord[](_allRecordIds.length);
        
        for (uint256 i = 0; i < _allRecordIds.length; i++) {
            result[i] = traceabilityRecords[_allRecordIds[i]];
        }
        return result;
    }
    
    function getVerifiedRecords()
        external
        view
        returns (ProductStructs.TraceabilityRecord[] memory)
    {
        uint256 verifiedCount = 0;
        for (uint256 i = 0; i < _allRecordIds.length; i++) {
            if (traceabilityRecords[_allRecordIds[i]].isVerified) {
                verifiedCount++;
            }
        }
        
        ProductStructs.TraceabilityRecord[] memory result = 
            new ProductStructs.TraceabilityRecord[](verifiedCount);
        uint256 index = 0;
        
        for (uint256 i = 0; i < _allRecordIds.length; i++) {
            uint256 recordId = _allRecordIds[i];
            if (traceabilityRecords[recordId].isVerified) {
                result[index] = traceabilityRecords[recordId];
                index++;
            }
        }
        return result;
    }
    
    function getRecordsByCreator(address _creator)
        external
        view
        returns (ProductStructs.TraceabilityRecord[] memory)
    {
        uint256[] memory recordIds = _creatorRecords[_creator];
        ProductStructs.TraceabilityRecord[] memory result = 
            new ProductStructs.TraceabilityRecord[](recordIds.length);
        
        for (uint256 i = 0; i < recordIds.length; i++) {
            result[i] = traceabilityRecords[recordIds[i]];
        }
        return result;
    }
    
    function hasTraceabilityRecord(uint256 _productId) external view returns (bool) {
        return productToRecordId[_productId] > 0;
    }
    
    function getTotalRecords() external view returns (uint256) {
        return _recordIdCounter;
    }
    
    function getTotalCheckpoints() external view returns (uint256) {
        return _checkpointIdCounter;
    }
    
    function getVerifiedRecordCount() external view returns (uint256) {
        uint256 count = 0;
        for (uint256 i = 0; i < _allRecordIds.length; i++) {
            if (traceabilityRecords[_allRecordIds[i]].isVerified) {
                count++;
            }
        }
        return count;
    }
}