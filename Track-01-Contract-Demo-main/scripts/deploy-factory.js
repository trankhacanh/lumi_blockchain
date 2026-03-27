// scripts/deploy-factory.js
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("🚀 Starting deployment...\n");

  const [deployer] = await hre.ethers.getSigners();
  console.log("📍 Deploying with account:", deployer.address);

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("💰 Account balance:", hre.ethers.formatEther(balance), "ETH\n");

  const deployedAddresses = {};

  try {
    // ============================================================
    // 1. DEPLOY CATEGORY MANAGER
    // ============================================================
    console.log("📦 Deploying CategoryManager...");
    const CategoryManager = await hre.ethers.getContractFactory("CategoryManager");
    const categoryManager = await CategoryManager.deploy();

    await categoryManager.waitForDeployment();
    deployedAddresses.CategoryManager = categoryManager.target;

    console.log("✅ CategoryManager deployed to:", categoryManager.target);

    console.log("⏳ Waiting 6 confirmations...");
    await categoryManager.deploymentTransaction().wait(6);
    console.log("✅ CategoryManager confirmed\n");


    // ============================================================
    // 2. DEPLOY PRODUCT MANAGER
    // ============================================================
    console.log("📦 Deploying ProductManager...");
    const ProductManager = await hre.ethers.getContractFactory("ProductManager");
    const productManager = await ProductManager.deploy(categoryManager.target);

    await productManager.waitForDeployment();
    deployedAddresses.ProductManager = productManager.target;

    console.log("✅ ProductManager deployed to:", productManager.target);

    await productManager.deploymentTransaction().wait(6);
    console.log("✅ ProductManager confirmed\n");


    // ============================================================
    // 3. AUTHORIZE PRODUCT MANAGER
    // ============================================================
    console.log("🔐 Authorizing ProductManager in CategoryManager...");
    const authTx = await categoryManager.setProductManagerContract(productManager.target);
    await authTx.wait(3);
    console.log("✅ ProductManager authorized\n");


    // ============================================================
    // 4. DEPLOY TRACEABILITY MANAGER
    // ============================================================
    console.log("📦 Deploying TraceabilityManager...");
    const TraceabilityManager = await hre.ethers.getContractFactory("TraceabilityManager");
    const traceabilityManager = await TraceabilityManager.deploy();

    await traceabilityManager.waitForDeployment();
    deployedAddresses.TraceabilityManager = traceabilityManager.target;

    console.log("✅ TraceabilityManager deployed to:", traceabilityManager.target);

    await traceabilityManager.deploymentTransaction().wait(6);
    console.log("✅ TraceabilityManager confirmed\n");


    // ============================================================
    // 5. DEPLOY MARKETPLACE
    // ============================================================
    console.log("📦 Deploying Marketplace...");
    const Marketplace = await hre.ethers.getContractFactory("Marketplace");
    const marketplace = await Marketplace.deploy(
      "Vietnam Traceability Platform",
      "v1.0.0"
    );

    await marketplace.waitForDeployment();
    deployedAddresses.Marketplace = marketplace.target;

    console.log("✅ Marketplace deployed to:", marketplace.target);

    await marketplace.deploymentTransaction().wait(6);
    console.log("✅ Marketplace confirmed\n");


    // ============================================================
    // 6. INITIALIZE MARKETPLACE
    // ============================================================
    console.log("🔗 Initializing Marketplace...");
    const initTx = await marketplace.initializeContracts(
      categoryManager.target,
      productManager.target,
      traceabilityManager.target
    );
    await initTx.wait(3);

    console.log("✅ Marketplace initialized\n");


    // ============================================================
    // 7. VERIFY SETUP
    // ============================================================
    console.log("🔍 Verifying setup...");

    const isInitialized = await marketplace.isInitialized();
    console.log("   ├─ Marketplace initialized:", isInitialized);

    const pmContract = await categoryManager.productManagerContract();
    console.log("   ├─ ProductManager authorized:", pmContract === productManager.target);

    const platformInfo = await marketplace.getPlatformInfo();
    console.log("   ├─ Platform name:", platformInfo.name);
    console.log("   └─ Platform version:", platformInfo.version);

    console.log("\n");


    // ============================================================
    // 8. SAVE DEPLOYMENT INFO
    // ============================================================
    const deploymentInfo = {
      network: hre.network.name,
      chainId: hre.network.config.chainId,
      deployer: deployer.address,
      timestamp: new Date().toISOString(),
      contracts: deployedAddresses,
      platformInfo: {
        name: "Vietnam Traceability Platform",
        version: "v1.0.0"
      }
    };

    const deploymentsDir = path.join(__dirname, "..", "deployments");
    if (!fs.existsSync(deploymentsDir)) {
      fs.mkdirSync(deploymentsDir, { recursive: true });
    }

    const filename = `${hre.network.name}-${Date.now()}.json`;
    const filepath = path.join(deploymentsDir, filename);
    fs.writeFileSync(filepath, JSON.stringify(deploymentInfo, null, 2));

    console.log("💾 Deployment info saved to:", filepath);
    console.log("\n");


    // ============================================================
    // 9. SUMMARY
    // ============================================================
    console.log("╔════════════════════════════════════════════════════════════════╗");
    console.log("║              🎉 DEPLOYMENT SUCCESSFUL 🎉                      ║");
    console.log("╠════════════════════════════════════════════════════════════════╣");
    console.log("║ Network:              ", hre.network.name.padEnd(39), "║");
    console.log("║ Chain ID:             ", String(hre.network.config.chainId).padEnd(39), "║");
    console.log("╠════════════════════════════════════════════════════════════════╣");
    console.log("║ CategoryManager:      ", deployedAddresses.CategoryManager.padEnd(39), "║");
    console.log("║ ProductManager:       ", deployedAddresses.ProductManager.padEnd(39), "║");
    console.log("║ TraceabilityManager:  ", deployedAddresses.TraceabilityManager.padEnd(39), "║");
    console.log("║ Marketplace (Main):   ", deployedAddresses.Marketplace.padEnd(39), "║");
    console.log("╚════════════════════════════════════════════════════════════════╝");
    console.log("\n");


  } catch (error) {
    console.error("❌ Deployment failed:", error);
    throw error;
  }
}


// EXECUTE DEPLOYMENT
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
