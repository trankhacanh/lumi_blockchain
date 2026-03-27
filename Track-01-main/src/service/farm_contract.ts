import {
  BrowserProvider,
  Contract,
  ContractRunner,
  Eip1193Provider,
} from 'ethers';
import {
  CategoryManager_ABI,
  Marketplace_ABI,
  ProductManager_ABI,
  TraceabilityManager_ABI,
} from '../contracts/abi';
import { CONTRACT_ADDRESSES } from '../contracts/AddressFarmTraceability';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================
interface VerifyRecordParams extends BaseParams {
  recordKey: string;  // hoặc recordId: number - tùy theo smart contract
  isValid: boolean;
  status: 'Pending' | 'Verified' | 'Rejected' | 'Expired' | 'UnderReview';
  notes: string;
  attachments: string[];
}

interface BatchVerifyParams extends BaseParams {
  recordKeys: string[];  // hoặc recordIds: number[]
  isValidArray: boolean[];
  notes: string;
}

interface UpdateVerificationStatusParams extends BaseParams {
  recordKey: string;  // hoặc recordId: number
  newStatus: 'Pending' | 'Verified' | 'Rejected' | 'Expired' | 'UnderReview';
  reason: string;
}

interface RegisterVerifierParams extends BaseParams {
  verifierAddress: string;
  name: string;
  organization: string;
  role: string;
  certifications: string[];
}

interface VerificationLog {
  recordKey: string;
  verifier: string;
  timestamp: number;
  status: string;
  verifierName: string;
  verifierRole: string;
  notes: string;
  attachments: string[];
  isValid: boolean;
}

interface Verifier {
  verifierAddress: string;
  name: string;
  organization: string;
  role: string;
  certifications: string[];
  isActive: boolean;
  verifiedCount: number;
  registeredAt: number;
}

interface BaseParams {
  walletProvider: Eip1193Provider;
}

// Category Types
interface CreateCategoryParams extends BaseParams {
  name: string;
  description: string;
  imageUrl: string;
}

interface UpdateCategoryParams extends BaseParams {
  categoryId: number;
  name: string;
  description: string;
  imageUrl: string;
}

// Product Types
interface CreateProductParams extends BaseParams {
  sku: string;
  name: string;
  description: string;
  categoryId: number;
  productType: number;
  brand: string;
  manufacturer: string;
  imageUrls: string[];
  thumbnailUrl: string;
  basePrice: bigint;
  stock: number;
  minOrderQty: number;
  maxOrderQty: number;
  weight: number;
  dimensions: string;
  unit: string;
  tags: string[];
}

interface CreateVariantParams extends BaseParams {
  productId: number;
  variantSku: string;
  name: string;
  size: string;
  color: string;
  customAttributes: string[];
  price: bigint;
  stock: number;
  weight: number;
  imageUrls: string[];
}

// Traceability Types
interface CreateTraceabilityParams extends BaseParams {
  productId: number;
  batchNumber: string;
  origin: string;
  farmName: string;
  farmAddress: string;
  farmCertificates: string;
  manufacturer: string;
  manufacturingTimestamp: number;
  expiryTimestamp: number;
  lotNumber: string;
  certifications: string[];
  certificateUrls: string;
  notes: string;
}

interface AddCheckpointParams extends BaseParams {
  recordId: number;
  location: string;
  gpsCoordinates: string;
  checkpointType: string;
  description: string;
  handler: string;
  handlerContact: string;
  temperature: string;
  humidity: string;
  storageConditions: string;
  documentUrls: string[];
  documentTypes: string[];
  documentHash: string;
  qualityCheckPassed: boolean;
  qualityNotes: string;
  notes: string;
}

// Search Types
interface SearchProductsParams extends BaseParams {
  keyword: string;
  offset: number;
  limit: number;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const ERROR_MESSAGES = {
  NO_WALLET: 'Không tìm thấy ví blockchain. Vui lòng kết nối ví trước.',
  NO_SIGNER: 'Không thể lấy thông tin người ký từ ví.',
  INVALID_CONTRACT: 'Địa chỉ contract không hợp lệ',
  TRANSACTION_FAILED: 'Giao dịch thất bại',
  NETWORK_ERROR: 'Lỗi kết nối mạng. Vui lòng kiểm tra kết nối.',
  PROVIDER_NOT_READY: 'Provider chưa sẵn sàng. Vui lòng đợi...',
} as const;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * ✅ Khởi tạo provider và signer từ wallet với xử lý lỗi tốt hơn
 */
const initializeProviderAndSigner = async (walletProvider: Eip1193Provider) => {
  if (!walletProvider) {
    throw new Error(ERROR_MESSAGES.NO_WALLET);
  }

  try {
    const provider = new BrowserProvider(walletProvider);
    
    // ✅ FIX: Dùng any | null để linh hoạt với Network type từ ethers
    let network: any | null = null;
    try {
      network = await Promise.race([
        provider.getNetwork(),
        new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('Network timeout')), 5000)
        )
      ]);
      // ✅ Convert bigint -> number
      console.log('✅ Kết nối mạng:', network.name, `(Chain ID: ${Number(network.chainId)})`);
    } catch (networkError) {
      console.warn('⚠️ Không thể xác định network ngay, sẽ retry...');
    }

    let signer;
    try {
      signer = await provider.getSigner();
      
      if (!signer || !signer.address) {
        throw new Error('Signer không có địa chỉ');
      }
      
      console.log('✅ Signer sẵn sàng:', signer.address);
    } catch (signerError: any) {
      if (signerError.message?.includes('Please call connect()')) {
        throw new Error('Vui lòng kết nối ví trước khi thực hiện thao tác này');
      }
      if (signerError.message?.includes('Signer không có địa chỉ')) {
        throw new Error('Ví chưa kết nối hoặc không có tài khoản');
      }
      throw signerError;
    }

    return { provider, signer, network };
  } catch (error: any) {
    console.error('❌ Lỗi khởi tạo provider và signer:', error.message);
    
    if (error.message?.includes('Please call connect()')) {
      throw new Error('Vui lòng kết nối ví trước khi thực hiện thao tác này');
    }
    
    if (error.message?.includes('network')) {
      throw new Error(ERROR_MESSAGES.NETWORK_ERROR);
    }
    
    throw error;
  }
};

/**
 * ✅ Wrapper an toàn cho các view functions
 */
const safeViewCall = async <T>(
  walletProvider: Eip1193Provider | null | undefined,
  fn: (provider: BrowserProvider) => Promise<T>
): Promise<T> => {
  if (!walletProvider) {
    throw new Error(ERROR_MESSAGES.NO_WALLET);
  }

  try {
    const provider = new BrowserProvider(walletProvider);
    
    // Thử kiểm tra network (nhưng không throw nếu lỗi)
    try {
      const network = await Promise.race<any>([
        provider.getNetwork(),
        new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('Network timeout')), 5000)
        )
      ]);
      console.log('📡 Network:', network.name);
    } catch (e) {
      console.warn('⚠️ Không thể kiểm tra network, tiếp tục view call...');
    }
    
    return await fn(provider);
  } catch (error) {
    console.error('❌ Lỗi view call:', error);
    throw error;
  }
};

/**
 * Tạo contract instances
 */
const createCategoryContract = (signerOrProvider: ContractRunner | null) => {
  return new Contract(
    CONTRACT_ADDRESSES.CategoryManager,
    CategoryManager_ABI,
    signerOrProvider,
  );
};

const createProductContract = (signerOrProvider: ContractRunner | null) => {
  return new Contract(
    CONTRACT_ADDRESSES.ProductManager,
    ProductManager_ABI,
    signerOrProvider,
  );
};

const createTraceabilityContract = (signerOrProvider: ContractRunner | null) => {
  return new Contract(
    CONTRACT_ADDRESSES.TraceabilityManager,
    TraceabilityManager_ABI,
    signerOrProvider,
  );
};

const createMarketplaceContract = (signerOrProvider: ContractRunner | null) => {
  return new Contract(
    CONTRACT_ADDRESSES.Marketplace,
    Marketplace_ABI,
    signerOrProvider,
  );
};

/**
 * Validate input parameters
 */
const validateInput = (
  params: Record<string, any>,
  requiredFields: string[],
) => {
  for (const field of requiredFields) {
    if (params[field] === undefined || params[field] === null) {
      throw new Error(`Thiếu thông tin bắt buộc: ${field}`);
    }
  }
};

/**
 * Log transaction thành công
 */
const logSuccess = (action: string, receipt: any) => {
  console.log(`✅ ${action} thành công:`, {
    hash: receipt.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: receipt.gasUsed?.toString(),
  });
};

/**
 * Parse struct data từ contract response
 */
const parseCategory = (data: any) => ({
  categoryId: Number(data.categoryId),
  name: data.name,
  description: data.description,
  imageUrl: data.imageUrl,
  productCount: Number(data.productCount),
  isActive: data.isActive,
  createdAt: Number(data.createdAt),
});

const parseProduct = (data: any) => ({
  productId: Number(data.productId),
  sku: data.sku,
  name: data.name,
  description: data.description,
  categoryId: Number(data.categoryId),
  productType: Number(data.productType),
  brand: data.brand,
  manufacturer: data.manufacturer,
  imageUrls: data.imageUrls,
  thumbnailUrl: data.thumbnailUrl,
  basePrice: data.basePrice.toString(),
  currentPrice: data.currentPrice.toString(),
  stock: Number(data.stock),
  minOrderQty: Number(data.minOrderQty),
  maxOrderQty: Number(data.maxOrderQty),
  weight: Number(data.weight),
  dimensions: data.dimensions,
  unit: data.unit,
  tags: data.tags,
  status: Number(data.status),
  qrCodeData: data.qrCodeData,
  createdBy: data.createdBy,
  createdAt: Number(data.createdAt),
  updatedAt: Number(data.updatedAt),
  viewCount: Number(data.viewCount),
  scanCount: Number(data.scanCount),
});

const parseTraceabilityRecord = (data: any) => ({
  recordId: Number(data.recordId),
  productId: Number(data.productId),
  batchNumber: data.batchNumber,
  origin: data.origin,
  farmName: data.farmName,
  farmAddress: data.farmAddress,
  farmCertificates: data.farmCertificates,
  manufacturer: data.manufacturer,
  manufacturingTimestamp: Number(data.manufacturingTimestamp),
  expiryTimestamp: Number(data.expiryTimestamp),
  lotNumber: data.lotNumber,
  certifications: data.certifications,
  certificateUrls: data.certificateUrls,
  supplyChainSteps: data.supplyChainSteps,
  checkpointCount: Number(data.checkpointCount),
  isVerified: data.isVerified,
  verifiedBy: data.verifiedBy,
  verifiedAt: Number(data.verifiedAt),
  notes: data.notes,
  createdBy: data.createdBy,
  createdAt: Number(data.createdAt),
  updatedAt: Number(data.updatedAt),
});

const parseCheckpoint = (data: any) => ({
  checkpointId: Number(data.checkpointId),
  recordId: Number(data.recordId),
  location: data.location,
  gpsCoordinates: data.gpsCoordinates,
  checkpointType: data.checkpointType,
  description: data.description,
  handler: data.handler,
  handlerContact: data.handlerContact,
  temperature: data.temperature,
  humidity: data.humidity,
  storageConditions: data.storageConditions,
  documentUrls: data.documentUrls,
  documentTypes: data.documentTypes,
  documentHash: data.documentHash,
  verifiedBy: data.verifiedBy,
  timestamp: Number(data.timestamp),
  qualityCheckPassed: data.qualityCheckPassed,
  qualityNotes: data.qualityNotes,
  notes: data.notes,
});

// ============================================================================
// CATEGORY OPERATIONS
// ============================================================================

/**
 * Tạo danh mục mới
 */
export const createCategory = async (params: CreateCategoryParams) => {
  validateInput(params, ['name', 'description', 'walletProvider']);

  try {
    const { signer } = await initializeProviderAndSigner(params.walletProvider);
    const contract = createCategoryContract(signer);

    console.log('📂 Tạo danh mục:', params.name);

    const tx = await contract.createCategory(
      params.name,
      params.description,
      params.imageUrl || '',
    );
    const receipt = await tx.wait();

    logSuccess('Tạo danh mục', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi tạo danh mục:', error);
    throw error;
  }
};

/**
 * Cập nhật danh mục
 */
export const updateCategory = async (params: UpdateCategoryParams) => {
  validateInput(params, ['categoryId', 'name', 'walletProvider']);

  try {
    const { signer } = await initializeProviderAndSigner(params.walletProvider);
    const contract = createCategoryContract(signer);

    const tx = await contract.updateCategory(
      params.categoryId,
      params.name,
      params.description,
      params.imageUrl || '',
    );
    const receipt = await tx.wait();

    logSuccess('Cập nhật danh mục', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi cập nhật danh mục:', error);
    throw error;
  }
};

/**
 * Thay đổi trạng thái danh mục
 */
export const setCategoryStatus = async (
  walletProvider: Eip1193Provider,
  categoryId: number,
  isActive: boolean,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createCategoryContract(signer);

    const tx = await contract.setCategoryStatus(categoryId, isActive);
    const receipt = await tx.wait();

    logSuccess('Thay đổi trạng thái danh mục', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi thay đổi trạng thái:', error);
    throw error;
  }
};

/**
 * Lấy thông tin danh mục
 */
export const getCategory = async (
  walletProvider: Eip1193Provider,
  categoryId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createCategoryContract(provider);
    const data = await contract.getCategory(categoryId);
    return parseCategory(data);
  });
};

/**
 * Lấy danh mục theo tên
 */
export const getCategoryByName = async (
  walletProvider: Eip1193Provider,
  name: string,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createCategoryContract(provider);
    const data = await contract.getCategoryByName(name);
    return parseCategory(data);
  });
};

/**
 * Lấy tất cả danh mục đang hoạt động
 */
export const getActiveCategories = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createCategoryContract(provider);
    const categories = await contract.getActiveCategories();
    return categories.map(parseCategory);
  });
};

/**
 * Lấy tất cả danh mục
 */
export const getAllCategories = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createCategoryContract(provider);
    const categories = await contract.getAllCategories();
    return categories.map(parseCategory);
  });
};

/**
 * Kiểm tra danh mục có tồn tại không
 */
export const categoryExists = async (
  walletProvider: Eip1193Provider,
  categoryId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createCategoryContract(provider);
    return await contract.categoryExists(categoryId);
  });
};

/**
 * Lấy tổng số danh mục
 */
export const getTotalCategories = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createCategoryContract(provider);
    const total = await contract.getTotalCategories();
    return Number(total);
  });
};

/**
 * Lấy số lượng danh mục đang hoạt động
 */
export const getActiveCategoryCount = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createCategoryContract(provider);
    const count = await contract.getActiveCategoryCount();
    return Number(count);
  });
};

/**
 * Set ProductManager contract (owner only)
 */
export const setProductManagerContract = async (
  walletProvider: Eip1193Provider,
  productManagerAddress: string,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createCategoryContract(signer);

    const tx = await contract.setProductManagerContract(productManagerAddress);
    const receipt = await tx.wait();

    logSuccess('Set ProductManager contract', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi set ProductManager:', error);
    throw error;
  }
};

// ============================================================================
// PRODUCT OPERATIONS
// ============================================================================

/**
 * Tạo sản phẩm mới
 */
export const createProduct = async (params: CreateProductParams) => {
  validateInput(params, [
    'sku',
    'name',
    'categoryId',
    'basePrice',
    'walletProvider',
  ]);

  try {
    const { signer } = await initializeProviderAndSigner(params.walletProvider);
    const contract = createProductContract(signer);

    console.log('📦 Tạo sản phẩm:', params.name);

    const tx = await contract.createProduct(
      params.sku,
      params.name,
      params.description || '',
      params.categoryId,
      params.productType,
      params.brand || '',
      params.manufacturer || '',
      params.imageUrls || [],
      params.thumbnailUrl || '',
      params.basePrice,
      params.stock || 0,
      params.minOrderQty || 1,
      params.maxOrderQty || 0,
      params.weight || 0,
      params.dimensions || '',
      params.unit || 'pcs',
      params.tags || [],
    );
    const receipt = await tx.wait();

    logSuccess('Tạo sản phẩm', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi tạo sản phẩm:', error);
    throw error;
  }
};

/**
 * Cập nhật tồn kho
 */
export const updateStock = async (
  walletProvider: Eip1193Provider,
  productId: number,
  newStock: number,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createProductContract(signer);

    const tx = await contract.updateStock(productId, newStock);
    const receipt = await tx.wait();

    logSuccess('Cập nhật tồn kho', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi cập nhật tồn kho:', error);
    throw error;
  }
};

/**
 * Cập nhật giá
 */
export const updatePrice = async (
  walletProvider: Eip1193Provider,
  productId: number,
  newPrice: bigint,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createProductContract(signer);

    const tx = await contract.updatePrice(productId, newPrice);
    const receipt = await tx.wait();

    logSuccess('Cập nhật giá', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi cập nhật giá:', error);
    throw error;
  }
};

/**
 * Tạo biến thể sản phẩm
 */
export const createProductVariant = async (params: CreateVariantParams) => {
  validateInput(params, ['productId', 'variantSku', 'price', 'walletProvider']);

  try {
    const { signer } = await initializeProviderAndSigner(params.walletProvider);
    const contract = createProductContract(signer);

    const tx = await contract.createProductVariant(
      params.productId,
      params.variantSku,
      params.name || '',
      params.size || '',
      params.color || '',
      params.customAttributes || [],
      params.price,
      params.stock || 0,
      params.weight || 0,
      params.imageUrls || [],
    );
    const receipt = await tx.wait();

    logSuccess('Tạo biến thể sản phẩm', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi tạo biến thể:', error);
    throw error;
  }
};

/**
 * Scan QR Code sản phẩm
 */
export const scanProductQR = async (
  walletProvider: Eip1193Provider,
  qrCode: string,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createProductContract(signer);

    const tx = await contract.scanProductQR(qrCode);
    const receipt = await tx.wait();

    const product = await contract.getProductByQRCode(qrCode);
    
    logSuccess('Scan QR Code', receipt);
    return {
      transactionHash: receipt.hash,
      product: parseProduct(product),
    };
  } catch (error) {
    console.error('❌ Lỗi scan QR:', error);
    throw error;
  }
};

/**
 * Xem sản phẩm từ QR (không tăng scanCount)
 */
export const getProductByQRCode = async (
  walletProvider: Eip1193Provider,
  qrCode: string,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createProductContract(provider);
    const data = await contract.getProductByQRCode(qrCode);
    return parseProduct(data);
  });
};

/**
 * Lấy thông tin sản phẩm
 */
export const getProduct = async (
  walletProvider: Eip1193Provider,
  productId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createProductContract(provider);
    const data = await contract.getProduct(productId);
    return parseProduct(data);
  });
};

/**
 * Lấy sản phẩm theo danh mục
 */
export const getProductsByCategory = async (
  walletProvider: Eip1193Provider,
  categoryId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createProductContract(provider);
    const products = await contract.getProductsByCategory(categoryId);
    return products.map(parseProduct);
  });
};

/**
 * Lấy tất cả sản phẩm
 */
export const getAllProducts = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createProductContract(provider);
    const products = await contract.getAllProducts();
    return products.map(parseProduct);
  });
};

/**
 * Lấy sản phẩm theo SKU
 */
export const getProductsBySKU = async (
  walletProvider: Eip1193Provider,
  sku: string,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createProductContract(provider);
    const data = await contract.getProductsBySKU(sku);
    return parseProduct(data);
  });
};

/**
 * Lấy tổng số sản phẩm
 */
export const getTotalProducts = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createProductContract(provider);
    const total = await contract.getTotalProducts();
    return Number(total);
  });
};

/**
 * Lấy tổng số biến thể
 */
export const getTotalVariants = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createProductContract(provider);
    const total = await contract.getTotalVariants();
    return Number(total);
  });
};

// ============================================================================
// TRACEABILITY OPERATIONS
// ============================================================================

/**
 * Tạo bản ghi truy xuất nguồn gốc
 */
export const createTraceabilityRecord = async (
  params: CreateTraceabilityParams,
) => {
  validateInput(params, [
    'productId',
    'batchNumber',
    'manufacturingTimestamp',
    'expiryTimestamp',
    'walletProvider',
  ]);

  try {
    const { signer } = await initializeProviderAndSigner(params.walletProvider);
    const contract = createTraceabilityContract(signer);

    console.log('🔍 Tạo bản ghi truy xuất:', params.batchNumber);

    const tx = await contract.createTraceabilityRecord(
      params.productId,
      params.batchNumber,
      params.origin || '',
      params.farmName || '',
      params.farmAddress || '',
      params.farmCertificates || '',
      params.manufacturer || '',
      params.manufacturingTimestamp,
      params.expiryTimestamp,
      params.lotNumber || '',
      params.certifications || [],
      params.certificateUrls || '',
      params.notes || '',
    );
    const receipt = await tx.wait();

    logSuccess('Tạo bản ghi truy xuất', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi tạo bản ghi truy xuất:', error);
    throw error;
  }
};

/**
 * Cập nhật bản ghi truy xuất
 */
export const updateTraceabilityRecord = async (
  walletProvider: Eip1193Provider,
  recordId: number,
  notes: string,
  certificateUrls: string,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createTraceabilityContract(signer);

    const tx = await contract.updateTraceabilityRecord(
      recordId,
      notes,
      certificateUrls,
    );
    const receipt = await tx.wait();

    logSuccess('Cập nhật bản ghi truy xuất', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi cập nhật bản ghi:', error);
    throw error;
  }
};

/**
 * ✅ Wrapper đơn giản để thêm checkpoint - chỉ cần thông tin cơ bản
 */
export const addCheckpoint = async (
  walletProvider: Eip1193Provider,
  recordId: number,
  checkpointData: {
    location: string;
    checkpointType: string;
    description: string;
    qualityCheckPassed: boolean;
  }
) => {
  validateInput({ walletProvider, recordId }, ['walletProvider', 'recordId']);
  
  return addSupplyChainCheckpoint({
    walletProvider,
    recordId,
    location: checkpointData.location,
    gpsCoordinates: '',
    checkpointType: checkpointData.checkpointType,
    description: checkpointData.description,
    handler: '',
    handlerContact: '',
    temperature: '',
    humidity: '',
    storageConditions: '',
    documentUrls: [],
    documentTypes: [],
    documentHash: '',
    qualityCheckPassed: checkpointData.qualityCheckPassed,
    qualityNotes: '',
    notes: checkpointData.description, // Dùng description làm notes
  });
};

/**
 * Thêm điểm kiểm tra chuỗi cung ứng
 */


export const addSupplyChainCheckpoint = async (
  params: AddCheckpointParams,
) => {
  validateInput(params, ['recordId', 'location', 'checkpointType', 'walletProvider']);

  try {
    const { signer } = await initializeProviderAndSigner(params.walletProvider);
    const contract = createTraceabilityContract(signer);

    console.log('📍 Thêm điểm kiểm tra:', params.location);

    const tx = await contract.addSupplyChainCheckpoint(
      params.recordId,
      params.location,
      params.gpsCoordinates || '',
      params.checkpointType,
      params.description || '',
      params.handler || '',
      params.handlerContact || '',
      params.temperature || '',
      params.humidity || '',
      params.storageConditions || '',
      params.documentUrls || [],
      params.documentTypes || [],
      params.documentHash || '',
      params.qualityCheckPassed,
      params.qualityNotes || '',
      params.notes || '',
    );
    
    const receipt = await tx.wait();

    logSuccess('Thêm điểm kiểm tra', receipt);
    
    // ✅ CRITICAL FIX: Serialize tất cả dữ liệu từ receipt
    const serializedResult = {
      success: true,
      hash: receipt.hash || receipt.transactionHash || '',
      transactionHash: receipt.transactionHash || receipt.hash || '',
      blockNumber: receipt.blockNumber ? Number(receipt.blockNumber) : 0,
      gasUsed: receipt.gasUsed ? receipt.gasUsed.toString() : '0',
      status: receipt.status || 1,
      from: receipt.from || '',
      to: receipt.to || '',
    };

    // ✅ Double-check: Parse lại để đảm bảo không có non-serializable data
    return JSON.parse(JSON.stringify(serializedResult));
  } catch (error) {
    console.error('❌ Lỗi thêm điểm kiểm tra:', error);
    throw error;
  }
};

/**
 * Xác minh bản ghi truy xuất
 */
/* export const verifyTraceabilityRecord = async (
  walletProvider: Eip1193Provider,
  recordId: number,
  notes: string,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createTraceabilityContract(signer);

    const tx = await contract.verifyTraceabilityRecord(recordId, notes);
    const receipt = await tx.wait();

    logSuccess('Xác minh bản ghi', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi xác minh:', error);
    throw error;
  }
}; */

/**
 * Hủy xác minh bản ghi (owner only)
 */
export const unverifyTraceabilityRecord = async (
  walletProvider: Eip1193Provider,
  recordId: number,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createTraceabilityContract(signer);

    const tx = await contract.unverifyTraceabilityRecord(recordId);
    const receipt = await tx.wait();

    logSuccess('Hủy xác minh bản ghi', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi hủy xác minh:', error);
    throw error;
  }
};

/**
 * Lấy bản ghi truy xuất
 */
export const getTraceabilityRecord = async (
  walletProvider: Eip1193Provider,
  recordId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const data = await contract.getTraceabilityRecord(recordId);
    return parseTraceabilityRecord(data);
  });
};

/**
 * Lấy bản ghi theo sản phẩm
 */
export const getTraceabilityRecordByProduct = async (
  walletProvider: Eip1193Provider,
  productId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const data = await contract.getTraceabilityRecordByProduct(productId);
    return parseTraceabilityRecord(data);
  });
};

/**
 * Lấy bản ghi theo batch number
 */
export const getTraceabilityRecordByBatch = async (
  walletProvider: Eip1193Provider,
  batchNumber: string,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const data = await contract.getTraceabilityRecordByBatch(batchNumber);
    return parseTraceabilityRecord(data);
  });
};

/**
 * Lấy tất cả điểm kiểm tra
 */
export const getAllCheckpoints = async (
  walletProvider: Eip1193Provider,
  recordId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const checkpoints = await contract.getAllCheckpoints(recordId);
    return checkpoints.map(parseCheckpoint);
  });
};

/**
 * Lấy một điểm kiểm tra cụ thể
 */
export const getCheckpoint = async (
  walletProvider: Eip1193Provider,
  recordId: number,
  checkpointIndex: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const data = await contract.getCheckpoint(recordId, checkpointIndex);
    return parseCheckpoint(data);
  });
};

/**
 * Lấy tất cả bản ghi truy xuất
 */
export const getAllTraceabilityRecords = async (
  walletProvider: Eip1193Provider,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const records = await contract.getAllTraceabilityRecords();
    return records.map(parseTraceabilityRecord);
  });
};

/**
 * Lấy lịch sử xác minh
 */
/* export const getVerificationHistory = async (
  walletProvider: Eip1193Provider,
  recordId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const history = await contract.getVerificationHistory(recordId);
    return history.map((log: any) => ({
      verifier: log.verifier,
      timestamp: Number(log.timestamp),
      notes: log.notes,
    }));
  });
}; */

/**
 * Lấy bản ghi đã xác minh
 */
export const getVerifiedRecords = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const records = await contract.getVerifiedRecords();
    return records.map(parseTraceabilityRecord);
  });
};

/**
 * Lấy bản ghi theo người tạo
 */
export const getRecordsByCreator = async (
  walletProvider: Eip1193Provider,
  creator: string,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const records = await contract.getRecordsByCreator(creator);
    return records.map(parseTraceabilityRecord);
  });
};

/**
 * Kiểm tra sản phẩm có bản ghi truy xuất không
 */
export const hasTraceabilityRecord = async (
  walletProvider: Eip1193Provider,
  productId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    return await contract.hasTraceabilityRecord(productId);
  });
};

/**
 * Lấy tổng số bản ghi
 */
export const getTotalRecords = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const total = await contract.getTotalRecords();
    return Number(total);
  });
};

/**
 * Lấy tổng số checkpoint
 */
export const getTotalCheckpoints = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const total = await contract.getTotalCheckpoints();
    return Number(total);
  });
};

/**
 * Lấy số lượng bản ghi đã xác minh
 */
export const getVerifiedRecordCount = async (
  walletProvider: Eip1193Provider,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const count = await contract.getVerifiedRecordCount();
    return Number(count);
  });
};

// ============================================================================
// MARKETPLACE OPERATIONS (Main API)
// ============================================================================

/**
 * Initialize contracts (owner only)
 */
export const initializeContracts = async (
  walletProvider: Eip1193Provider,
  categoryManagerAddress: string,
  productManagerAddress: string,
  traceabilityManagerAddress: string,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createMarketplaceContract(signer);

    console.log('🔧 Khởi tạo contracts cho Marketplace...');

    const tx = await contract.initializeContracts(
      categoryManagerAddress,
      productManagerAddress,
      traceabilityManagerAddress,
    );
    const receipt = await tx.wait();

    logSuccess('Initialize contracts', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi initialize contracts:', error);
    throw error;
  }
};

/**
 * Scan QR Code - API chính cho mobile app
 */
export const scanProductQRCodeFromMarketplace = async (
  walletProvider: Eip1193Provider,
  qrCode: string,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createMarketplaceContract(signer);

    console.log('📱 Scan QR từ Marketplace:', qrCode);

    const tx = await contract.scanProductQRCode(qrCode);
    const receipt = await tx.wait();

    const result = await viewProductByQRCode(walletProvider, qrCode);

    logSuccess('Scan QR Marketplace', receipt);
    return {
      transactionHash: receipt.hash,
      ...result,
    };
  } catch (error) {
    console.error('❌ Lỗi scan QR Marketplace:', error);
    throw error;
  }
};

/**
 * Xem sản phẩm từ QR (view-only, không tăng count)
 */
export const viewProductByQRCode = async (
  walletProvider: Eip1193Provider,
  qrCode: string,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createMarketplaceContract(provider);

    const [product, traceability, checkpoints, hasTraceability] =
      await contract.viewProductByQRCode(qrCode);

    return {
      product: parseProduct(product),
      traceability: hasTraceability
        ? parseTraceabilityRecord(traceability)
        : null,
      checkpoints: hasTraceability ? checkpoints.map(parseCheckpoint) : [],
      hasTraceability,
    };
  });
};

/**
 * Lấy catalog (danh mục + sản phẩm)
 */
export const getCatalog = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createMarketplaceContract(provider);
    const [categories, products] = await contract.getCatalog();

    return {
      categories: categories.map(parseCategory),
      products: products.map(parseProduct),
    };
  });
};

/**
 * Lấy sản phẩm theo category từ Marketplace
 */
export const getProductsByCategoryFromMarketplace = async (
  walletProvider: Eip1193Provider,
  categoryId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createMarketplaceContract(provider);
    const [category, products] = await contract.getProductsByCategory(categoryId);

    return {
      category: parseCategory(category),
      products: products.map(parseProduct),
    };
  });
};

/**
 * Lấy chi tiết đầy đủ sản phẩm
 */
export const getProductDetail = async (
  walletProvider: Eip1193Provider,
  productId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createMarketplaceContract(provider);

    const [product, variants, traceability, checkpoints, hasTraceability] =
      await contract.getProductDetail(productId);

    return {
      product: parseProduct(product),
      variants: variants.map((v: any) => ({
        variantId: Number(v.variantId),
        productId: Number(v.productId),
        variantSku: v.variantSku,
        name: v.name,
        size: v.size,
        color: v.color,
        customAttributes: v.customAttributes,
        price: v.price.toString(),
        stock: Number(v.stock),
        weight: Number(v.weight),
        imageUrls: v.imageUrls,
        qrCodeData: v.qrCodeData,
        isActive: v.isActive,
        createdAt: Number(v.createdAt),
      })),
      traceability: hasTraceability
        ? parseTraceabilityRecord(traceability)
        : null,
      checkpoints: hasTraceability ? checkpoints.map(parseCheckpoint) : [],
      hasTraceability,
    };
  });
};

/**
 * Tìm kiếm sản phẩm
 */
export const searchProducts = async (params: SearchProductsParams) => {
  validateInput(params, ['keyword', 'walletProvider']);

  return safeViewCall(params.walletProvider, async (provider) => {
    const contract = createMarketplaceContract(provider);

    const offset = params.offset || 0;
    const limit = params.limit || 20;

    const [results, totalMatches, hasMore] = await contract.searchProducts(
      params.keyword,
      offset,
      limit,
    );

    return {
      products: results.map(parseProduct),
      totalMatches: Number(totalMatches),
      hasMore,
      offset,
      limit,
    };
  });
};

/**
 * ✅ Lấy thống kê dashboard - QUAN TRỌNG
 */
export const getDashboardStats = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createMarketplaceContract(provider);

    const [
      totalCategories,
      activeCategories,
      totalProducts,
      totalVariants,
      totalTraceabilityRecords,
      verifiedRecords,
      totalCheckpoints,
    ] = await contract.getDashboardStats();

    return {
      totalCategories: Number(totalCategories),
      activeCategories: Number(activeCategories),
      totalProducts: Number(totalProducts),
      totalVariants: Number(totalVariants),
      totalTraceabilityRecords: Number(totalTraceabilityRecords),
      verifiedRecords: Number(verifiedRecords),
      totalCheckpoints: Number(totalCheckpoints),
    };
  });
};

/**
 * Lấy sản phẩm đã xác minh
 */
export const getVerifiedProducts = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createMarketplaceContract(provider);
    const products = await contract.getVerifiedProducts();
    return products.map(parseProduct);
  });
};

/**
 * Lấy sản phẩm theo thương hiệu
 */
export const getProductsByBrand = async (
  walletProvider: Eip1193Provider,
  brand: string,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createMarketplaceContract(provider);
    const products = await contract.getProductsByBrand(brand);
    return products.map(parseProduct);
  });
};

/**
 * Lấy thông tin platform
 */
export const getPlatformInfo = async (walletProvider: Eip1193Provider) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createMarketplaceContract(provider);

    const [
      name,
      version,
      initialized,
      categoryManagerAddr,
      productManagerAddr,
      traceabilityManagerAddr,
      owner,
    ] = await contract.getPlatformInfo();

    return {
      platformName: name,
      platformVersion: version,
      isInitialized: initialized,
      contracts: {
        categoryManager: categoryManagerAddr,
        productManager: productManagerAddr,
        traceabilityManager: traceabilityManagerAddr,
      },
      owner,
    };
  });
};

// ============================================================================
// ACCESS CONTROL OPERATIONS
// ============================================================================

/**
 * Kiểm tra role
 */
export const hasRole = async (
  walletProvider: Eip1193Provider,
  contractType: 'category' | 'product' | 'traceability' | 'marketplace',
  roleHash: string,
  address: string,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    let contract;
    switch (contractType) {
      case 'category':
        contract = createCategoryContract(provider);
        break;
      case 'product':
        contract = createProductContract(provider);
        break;
      case 'traceability':
        contract = createTraceabilityContract(provider);
        break;
      case 'marketplace':
        contract = createMarketplaceContract(provider);
        break;
      default:
        throw new Error('Invalid contract type');
    }

    return await contract.hasRole(roleHash, address);
  });
};

/**
 * Grant role (chỉ owner)
 */
export const grantRole = async (
  walletProvider: Eip1193Provider,
  contractType: 'category' | 'product' | 'traceability' | 'marketplace',
  roleHash: string,
  address: string,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    
    let contract;
    switch (contractType) {
      case 'category':
        contract = createCategoryContract(signer);
        break;
      case 'product':
        contract = createProductContract(signer);
        break;
      case 'traceability':
        contract = createTraceabilityContract(signer);
        break;
      case 'marketplace':
        contract = createMarketplaceContract(signer);
        break;
      default:
        throw new Error('Invalid contract type');
    }

    const tx = await contract.grantRole(roleHash, address);
    const receipt = await tx.wait();

    logSuccess('Grant role', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi grant role:', error);
    throw error;
  }
};

/**
 * Revoke role (chỉ owner)
 */
export const revokeRole = async (
  walletProvider: Eip1193Provider,
  contractType: 'category' | 'product' | 'traceability' | 'marketplace',
  roleHash: string,
  address: string,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    
    let contract;
    switch (contractType) {
      case 'category':
        contract = createCategoryContract(signer);
        break;
      case 'product':
        contract = createProductContract(signer);
        break;
      case 'traceability':
        contract = createTraceabilityContract(signer);
        break;
      case 'marketplace':
        contract = createMarketplaceContract(signer);
        break;
      default:
        throw new Error('Invalid contract type');
    }

    const tx = await contract.revokeRole(roleHash, address);
    const receipt = await tx.wait();

    logSuccess('Revoke role', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi revoke role:', error);
    throw error;
  }
};

/**
 * Pause contract (chỉ owner)
 */
export const pauseContract = async (
  walletProvider: Eip1193Provider,
  contractType: 'category' | 'product' | 'traceability' | 'marketplace',
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    
    let contract;
    switch (contractType) {
      case 'category':
        contract = createCategoryContract(signer);
        break;
      case 'product':
        contract = createProductContract(signer);
        break;
      case 'traceability':
        contract = createTraceabilityContract(signer);
        break;
      case 'marketplace':
        contract = createMarketplaceContract(signer);
        break;
      default:
        throw new Error('Invalid contract type');
    }

    const tx = await contract.pause();
    const receipt = await tx.wait();

    logSuccess('Pause contract', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi pause contract:', error);
    throw error;
  }
};

/**
 * Unpause contract (chỉ owner)
 */
export const unpauseContract = async (
  walletProvider: Eip1193Provider,
  contractType: 'category' | 'product' | 'traceability' | 'marketplace',
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    
    let contract;
    switch (contractType) {
      case 'category':
        contract = createCategoryContract(signer);
        break;
      case 'product':
        contract = createProductContract(signer);
        break;
      case 'traceability':
        contract = createTraceabilityContract(signer);
        break;
      case 'marketplace':
        contract = createMarketplaceContract(signer);
        break;
      default:
        throw new Error('Invalid contract type');
    }

    const tx = await contract.unpause();
    const receipt = await tx.wait();

    logSuccess('Unpause contract', receipt);
    return receipt.hash;
  } catch (error) {
    console.error('❌ Lỗi unpause contract:', error);
    throw error;
  }
};
/**
 * ✅ Hàm helper để kiểm tra ví đã kết nối chưa
 */
export const checkWalletConnection = async (
  walletProvider: Eip1193Provider | null | undefined
): Promise<boolean> => {
  if (!walletProvider) {
    return false;
  }

  try {
    const provider = new BrowserProvider(walletProvider);
    const signer = await provider.getSigner();
    return signer !== null;
  } catch {
    return false;
  }
};

/**
 * ✅ Hàm helper để lấy địa chỉ ví hiện tại
 */
export const getWalletAddress = async (
  walletProvider: Eip1193Provider | null | undefined
): Promise<string | null> => {
  if (!walletProvider) {
    return null;
  }

  try {
    const provider = new BrowserProvider(walletProvider);
    const signer = await provider.getSigner();
    return signer.address || null;
  } catch {
    return null;
  }
};

/**
 * ✅ Hàm helper để lấy network hiện tại
 */
export const getNetwork = async (
  walletProvider: Eip1193Provider | null | undefined
): Promise<{ chainId: number; name: string } | null> => {
  if (!walletProvider) {
    return null;
  }

  try {
    const provider = new BrowserProvider(walletProvider);
    // ✅ FIX: Dùng any để nhận Network object, rồi convert
    const network = await Promise.race<any>([
      provider.getNetwork(),
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Network timeout')), 5000)
      )
    ]);
    // ✅ Convert bigint chainId -> number
    return { 
      chainId: Number(network.chainId), 
      name: network.name 
    };
  } catch (error) {
    console.warn('⚠️ Không thể lấy network:', error);
    return null;
  }
};
// ============================================================================
// CONSTANTS FOR ROLES
// ============================================================================

export const ROLES = {
  ADMIN_ROLE: '0xa49807205ce4d355092ef5a8a18f56e8913cf4a201fbe287825b095693c21775',
  PRODUCT_MANAGER_ROLE: '0x1a8b0f56a8f5f3f8e61b3b1b5c8e1a9a2d3c4b5a6d7e8f9a0b1c2d3e4f5a6b7c',
  QUALITY_INSPECTOR_ROLE: '0x2b9c1e67b9f6e4f9f72c4c2c6d9f2b0b3e4d5f6a7e8f9a0b1c2d3e4f5a6b7c8d',
  SUPPLIER_ROLE: '0x3c0d2f78c0g7f5g0g83d5d3d7e0g3c1c4f5e6g7b8f9g0a1b2c3d4e5f6a7b8c9e',
} as const;

// ============================================================================
// PRODUCT TYPE ENUM
// ============================================================================

export const PRODUCT_TYPES = {
  FreshFood: 0,
  ProcessedFood: 1,
  Beverage: 2,
  Pharmaceutical: 3,
  Cosmetic: 4,
  Electronics: 5,
  Fashion: 6,
  Other: 7,
} as const;

// ============================================================================
// PRODUCT STATUS ENUM
// ============================================================================

export const PRODUCT_STATUS = {
  Active: 0,
  Inactive: 1,
  OutOfStock: 2,
  Discontinued: 3,
} as const;


// ============================================================================
// QUERY KEYS FOR REACT QUERY
// ============================================================================
export const VERIFICATION_STATUS = {
  Pending: 0,
  Verified: 1,
  Rejected: 2,
  Expired: 3,
  UnderReview: 4,
} as const;

// ============================================================================
// VERIFICATION OPERATIONS
// ============================================================================

/**
 * ✅ Xác thực bản ghi truy xuất
 */
export const verifyTraceabilityRecord = async (params: VerifyRecordParams) => {
  // ✅ CHỈ validate 2 fields cần thiết
  validateInput(params, ['recordKey', 'notes', 'walletProvider']);

  try {
    const { signer } = await initializeProviderAndSigner(params.walletProvider);
    const contract = createTraceabilityContract(signer);

    // ✅ Convert recordKey to number (recordId)
    const recordId = typeof params.recordKey === 'string' && !isNaN(Number(params.recordKey))
      ? Number(params.recordKey)
      : Number(params.recordKey);

    console.log('✅ Xác thực bản ghi:', recordId);
    console.log('📋 Params:', {
      recordId,
      notes: params.notes,
    });

    // ✅ Contract signature: verifyTraceabilityRecord(uint256 _recordId, string _notes)
    const tx = await contract.verifyTraceabilityRecord(
      recordId,
      params.notes,
    );
    const receipt = await tx.wait();

    logSuccess('Xác thực bản ghi', receipt);
    return {
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      success: true,
    };
  } catch (error: any) {
    console.error('❌ Lỗi xác thực bản ghi:', error);
    console.error('❌ Error details:', {
      message: error.message,
      code: error.code,
    });
    throw error;
  }
};

/**
 * ✅ Xác thực hàng loạt
 */
export const batchVerifyRecords = async (params: BatchVerifyParams) => {
  validateInput(params, ['recordKeys', 'isValidArray', 'walletProvider']);

  if (params.recordKeys.length !== params.isValidArray.length) {
    throw new Error('Số lượng recordKeys và isValidArray phải bằng nhau');
  }

  try {
    const { signer } = await initializeProviderAndSigner(params.walletProvider);
    const contract = createTraceabilityContract(signer);

    console.log('📋 Xác thực hàng loạt:', params.recordKeys.length, 'bản ghi');

    const tx = await contract.batchVerifyRecords(
      params.recordKeys,
      params.isValidArray,
      params.notes,
    );
    const receipt = await tx.wait();

    logSuccess('Xác thực hàng loạt', receipt);
    return {
      transactionHash: receipt.hash,
      verifiedCount: params.recordKeys.length,
      success: true,
    };
  } catch (error) {
    console.error('❌ Lỗi xác thực hàng loạt:', error);
    throw error;
  }
};

/**
 * ✅ Cập nhật trạng thái xác thực
 */
export const updateVerificationStatus = async (
  params: UpdateVerificationStatusParams,
) => {
  validateInput(params, ['recordKey', 'newStatus', 'reason', 'walletProvider']);

  try {
    const { signer } = await initializeProviderAndSigner(params.walletProvider);
    const contract = createTraceabilityContract(signer);

    console.log('🔄 Cập nhật trạng thái xác thực:', params.recordKey);

    const statusEnum = VERIFICATION_STATUS[params.newStatus];

    const tx = await contract.updateVerificationStatus(
      params.recordKey,
      statusEnum,
      params.reason,
    );
    const receipt = await tx.wait();

    logSuccess('Cập nhật trạng thái xác thực', receipt);
    return {
      transactionHash: receipt.hash,
      success: true,
    };
  } catch (error) {
    console.error('❌ Lỗi cập nhật trạng thái:', error);
    throw error;
  }
};

/**
 * ✅ Lấy lịch sử xác thực - CẬP NHẬT version chi tiết
 */
export const getVerificationHistory = async (
  walletProvider: Eip1193Provider,
  recordKey: string,
): Promise<VerificationLog[]> => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const history = await contract.getVerificationHistory(recordKey);

    return history.map((log: any) => ({
      recordKey: log.recordKey,
      verifier: log.verifier,
      timestamp: Number(log.timestamp),
      status: Object.keys(VERIFICATION_STATUS)[log.status] || 'Unknown',
      verifierName: log.verifierName || '',
      verifierRole: log.verifierRole || '',
      notes: log.notes || '',
      attachments: log.attachments || [],
      isValid: log.isValid || false,
    }));
  });
};

/**
 * ✅ Kiểm tra record có hợp lệ không
 */
export const isRecordValid = async (
  walletProvider: Eip1193Provider,
  recordKey: string,
): Promise<boolean> => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    return await contract.isRecordValid(recordKey);
  });
};

/**
 * ✅ Lấy các records đã xác thực của product
 */
export const getVerifiedRecordsByProduct = async (
  walletProvider: Eip1193Provider,
  productId: number,
) => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const keys = await contract.getVerifiedRecordsByProduct(productId);

    // Lấy chi tiết từng record
    const records = await Promise.all(
      keys.map(async (key: string) => {
        const record = await contract.traceabilityRecords(key);
        return {
          recordKey: key,
          productId: Number(record.productId),
          batchNumber: record.batchNumber,
          origin: record.origin,
          manufacturer: record.manufacturer,
          isVerified: record.isVerified,
          verifiedBy: record.verifiedBy,
          verifiedAt: Number(record.verifiedAt),
          verificationStatus: record.verificationStatus,
        };
      }),
    );

    return records;
  });
};

// ============================================================================
// VERIFIER MANAGEMENT OPERATIONS
// ============================================================================

/**
 * ✅ Đăng ký verifier mới (chỉ admin)
 */
export const registerVerifier = async (params: RegisterVerifierParams) => {
  validateInput(params, [
    'verifierAddress',
    'name',
    'organization',
    'role',
    'walletProvider',
  ]);

  try {
    const { signer } = await initializeProviderAndSigner(params.walletProvider);
    const contract = createTraceabilityContract(signer);

    console.log('👤 Đăng ký verifier:', params.name);

    const tx = await contract.registerVerifier(
      params.verifierAddress,
      params.name,
      params.organization,
      params.role,
      params.certifications || [],
    );
    const receipt = await tx.wait();

    logSuccess('Đăng ký verifier', receipt);
    return {
      transactionHash: receipt.hash,
      success: true,
    };
  } catch (error) {
    console.error('❌ Lỗi đăng ký verifier:', error);
    throw error;
  }
};

/**
 * ✅ Lấy thông tin verifier
 */
export const getVerifierInfo = async (
  walletProvider: Eip1193Provider,
  address: string,
): Promise<Verifier | null> => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    
    try {
      const verifier = await contract.verifiers(address);

      return {
        verifierAddress: verifier.verifierAddress,
        name: verifier.name,
        organization: verifier.organization,
        role: verifier.role,
        certifications: verifier.certifications || [],
        isActive: verifier.isActive,
        verifiedCount: Number(verifier.verifiedCount),
        registeredAt: Number(verifier.registeredAt),
      };
    } catch (error) {
      console.error('❌ Lỗi lấy thông tin verifier:', error);
      return null;
    }
  });
};

/**
 * ✅ Lấy tất cả verifiers
 */
export const getAllVerifiers = async (
  walletProvider: Eip1193Provider,
): Promise<Verifier[]> => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const verifierAddresses = await contract.getAllVerifiers();

    const verifiers = await Promise.all(
      verifierAddresses.map(async (addr: string) => {
        const v = await contract.verifiers(addr);
        return {
          verifierAddress: v.verifierAddress,
          name: v.name,
          organization: v.organization,
          role: v.role,
          certifications: v.certifications || [],
          isActive: v.isActive,
          verifiedCount: Number(v.verifiedCount),
          registeredAt: Number(v.registeredAt),
        };
      }),
    );

    return verifiers.filter((v) => v.isActive);
  });
};

/**
 * ✅ Vô hiệu hóa verifier (chỉ admin)
 */
export const deactivateVerifier = async (
  walletProvider: Eip1193Provider,
  verifierAddress: string,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createTraceabilityContract(signer);

    console.log('🚫 Vô hiệu hóa verifier:', verifierAddress);

    const tx = await contract.deactivateVerifier(verifierAddress);
    const receipt = await tx.wait();

    logSuccess('Vô hiệu hóa verifier', receipt);
    return {
      transactionHash: receipt.hash,
      success: true,
    };
  } catch (error) {
    console.error('❌ Lỗi vô hiệu hóa verifier:', error);
    throw error;
  }
};

/**
 * ✅ Kích hoạt verifier (chỉ admin)
 */
export const activateVerifier = async (
  walletProvider: Eip1193Provider,
  verifierAddress: string,
) => {
  try {
    const { signer } = await initializeProviderAndSigner(walletProvider);
    const contract = createTraceabilityContract(signer);

    console.log('✅ Kích hoạt verifier:', verifierAddress);

    const tx = await contract.activateVerifier(verifierAddress);
    const receipt = await tx.wait();

    logSuccess('Kích hoạt verifier', receipt);
    return {
      transactionHash: receipt.hash,
      success: true,
    };
  } catch (error) {
    console.error('❌ Lỗi kích hoạt verifier:', error);
    throw error;
  }
};

/**
 * ✅ Kiểm tra có phải verifier không
 */
export const isVerifier = async (
  walletProvider: Eip1193Provider,
  address: string,
): Promise<boolean> => {
  return safeViewCall(walletProvider, async (provider) => {
    const contract = createTraceabilityContract(provider);
    const verifier = await contract.verifiers(address);
    return verifier.isActive;
  });
};

// ============================================================================
// CẬP NHẬT QUERY KEYS - Thêm vào phần QUERY_KEYS đã có
// ============================================================================

export const VERIFICATION_QUERY_KEYS = {
  // Verification
  verificationHistory: (recordKey: string) => ['verificationHistory', recordKey],
  verifiedRecords: (productId: number) => ['verifiedRecords', productId],
  recordValidity: (recordKey: string) => ['recordValidity', recordKey],
  
  // Verifiers
  verifierInfo: (address: string) => ['verifierInfo', address],
  allVerifiers: ['allVerifiers'],
  isVerifier: (address: string) => ['isVerifier', address],
} as const;


export const QUERY_KEYS = {
  // Categories
  categories: ['categories'],
  category: (id: number) => ['category', id],
  categoryByName: (name: string) => ['category', 'name', name],
  activeCategories: ['categories', 'active'],
  totalCategories: ['categories', 'total'],
  activeCategoryCount: ['categories', 'active', 'count'],
  
  // Products
  products: ['products'],
  product: (id: number) => ['product', id],
  productsByCategory: (categoryId: number) => ['products', 'category', categoryId],
  productsByCategoryMarketplace: (categoryId: number) => ['products', 'category', 'marketplace', categoryId],
  productsByBrand: (brand: string) => ['products', 'brand', brand],
  productBySKU: (sku: string) => ['product', 'sku', sku],
  productByQR: (qrCode: string) => ['product', 'qr', qrCode],
  verifiedProducts: ['products', 'verified'],
  totalProducts: ['products', 'total'],
  totalVariants: ['products', 'variants', 'total'],
  
  // Traceability
  traceabilityRecords: ['traceability'],
  traceabilityRecord: (id: number) => ['traceability', id],
  traceabilityByProduct: (productId: number) => ['traceability', 'product', productId],
  traceabilityByBatch: (batchNumber: string) => ['traceability', 'batch', batchNumber],
  checkpoints: (recordId: number) => ['checkpoints', recordId],
  checkpoint: (recordId: number, index: number) => ['checkpoint', recordId, index],
  allTraceabilityRecords: ['traceability', 'all'],
  //verificationHistory: (recordId: number) => ['verification-history', recordId],
  verifiedRecords: ['traceability', 'verified'],
  recordsByCreator: (creator: string) => ['traceability', 'creator', creator],
  hasTraceability: (productId: number) => ['traceability', 'has', productId],
  totalRecords: ['traceability', 'total'],
  totalCheckpoints: ['traceability', 'checkpoints', 'total'],
  verifiedRecordCount: ['traceability', 'verified', 'count'],
  
  // Marketplace
  catalog: ['catalog'],
  productDetail: (id: number) => ['product-detail', id],
  searchProducts: (keyword: string, offset: number, limit: number) => 
    ['search', keyword, offset, limit],
  dashboardStats: ['dashboard-stats'],
  platformInfo: ['platform-info'],
  
  // Access Control
  hasRole: (contractType: string, roleHash: string, address: string) =>
    ['role', contractType, roleHash, address],
  verificationHistory: (recordKey: string) => ['verificationHistory', recordKey],
  verifiedRecordsByProduct: (productId: number) => ['verifiedRecordsByProduct', productId],
  recordValidity: (recordKey: string) => ['recordValidity', recordKey],
  verifierInfo: (address: string) => ['verifierInfo', address],
  allVerifiers: ['allVerifiers'],
  isVerifier: (address: string) => ['isVerifier', address],
} as const;