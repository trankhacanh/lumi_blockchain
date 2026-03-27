// ignition/modules/Factory.js
const { buildModule } = require("@nomicfoundation/hardhat-ignition/modules");

module.exports = buildModule("TraceabilityFactory", (m) => {
  
  // ========== DEPLOY CONTRACTS ==========
  
  // 1. Deploy CategoryManager
  const categoryManager = m.contract("CategoryManager", []);
  
  // 2. Deploy ProductManager (cần địa chỉ CategoryManager)
  const productManager = m.contract("ProductManager", [categoryManager]);
  
  // 3. Deploy TraceabilityManager
  const traceabilityManager = m.contract("TraceabilityManager", []);
  
  // 4. Deploy Marketplace
  const platformName = "Vietnam Traceability Platform";
  const platformVersion = "v1.0.0";
  const marketplace = m.contract("Marketplace", [platformName, platformVersion]);
  
  // ========== SETUP & INITIALIZATION ==========
  
  // ✅ MỚI THÊM: Authorize ProductManager trong CategoryManager
  // Đây là bước CRITICAL để ProductManager có thể gọi incrementProductCount()
  m.call(categoryManager, "setProductManagerContract", [productManager], {
    id: "authorize_product_manager",
    after: [productManager]
  });
  
  // 5. Initialize Marketplace (kết nối các contracts)
  m.call(marketplace, "initializeContracts", [
    categoryManager,
    productManager,
    traceabilityManager
  ], {
    id: "initialize_marketplace",
    after: [categoryManager, productManager, traceabilityManager]
  });
  
  return { 
    categoryManager, 
    productManager, 
    traceabilityManager, 
    marketplace 
  };
});