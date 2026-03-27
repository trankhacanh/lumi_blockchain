import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Modal,
  FlatList,
  Image,
  ActivityIndicator,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {launchCamera, launchImageLibrary, ImagePickerResponse} from 'react-native-image-picker';

import {useWallet} from '../contexts/WalletContext';
import {
  createProduct,
  getActiveCategories,
  QUERY_KEYS,
} from '../service/farm_contract';
import {Loading, ErrorView, Header, Card, Button} from '../components/Common';

// ✅ Interface cho kết quả phân tích giấy chứng nhận
interface CertificateAnalysis {
  thong_tin: {
    ten_don_vi: string;
    san_pham: string;
    tieu_chuan: string;
    so_chung_nhan: string;
    ngay_cap: string;
    ngay_het_han: string;
  };
  tinh_trang: {
    da_het_han: boolean;
    ghi_chu: string;
  };
  do_tin_cay: {
    muc_do: 'cao' | 'trung_binh' | 'thap';
    ly_do: string;
  };
}

export const CreateProductScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const {walletProvider, isConnected} = useWallet();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    sku: '',
    name: '',
    description: '',
    categoryId: '',
    productType: '0',
    brand: '',
    manufacturer: '',
    imageUrls: '',
    thumbnailUrl: '',
    certificateUrl: '',
    basePrice: '',
    stock: '',
    minOrderQty: '1',
    maxOrderQty: '100',
    weight: '',
    dimensions: '',
    unit: 'kg',
    tags: '',
  });

  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [productImageUri, setProductImageUri] = useState<string | null>(null);
  const [certificateImageUri, setCertificateImageUri] = useState<string | null>(null);
  const [showFullCertificate, setShowFullCertificate] = useState(false);
  
  // ✅ State cho phân tích giấy chứng nhận
  const [certificateAnalysis, setCertificateAnalysis] = useState<CertificateAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showFullAnalysis, setShowFullAnalysis] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const {data: categories, isLoading: loadingCategories} = useQuery({
    queryKey: QUERY_KEYS.activeCategories,
    queryFn: () => getActiveCategories(walletProvider!),
    enabled: isConnected && !!walletProvider,
  });

  // ✅ Phân tích giấy chứng nhận
  const analyzeCertificate = async (imageUri: string) => {
  try {
    setIsAnalyzing(true);
    setAnalysisError(null);
    
    const formData = new FormData();
    formData.append('image', {
      uri: imageUri,
      type: 'image/jpeg',
      name: 'certificate.jpg',
    } as any);

    // ✅ Khớp với Express backend: /api/uploads/certificate
    const API_URL = Platform.OS === 'android' 
      ? 'http://10.0.2.2:8000/api/upload/certificate'  
      : 'http://localhost:8000/api/upload/certificate';

    console.log('🔍 Analyzing certificate...');
    console.log('📍 API URL:', API_URL);
    
    const response = await fetch(API_URL, {
      method: 'POST',
      body: formData,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    console.log('📊 Response status:', response.status);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Server response:', errorText);
      throw new Error(`Analysis failed: ${response.status}`);
    }

    const result = await response.json();
    console.log('✅ Analysis result:', JSON.stringify(result, null, 2));
    
    if (!result.success || !result.data) {
      throw new Error(result.message || 'Analysis failed');
    }

    setCertificateAnalysis(result.data);
    Alert.alert('✅ Thành công', 'Đã phân tích giấy chứng nhận!');
    
  } catch (error: any) {
    console.error('❌ Analysis error:', error);
    setAnalysisError(error.message || 'Không thể phân tích giấy chứng nhận');
    Alert.alert(
      '⚠️ Lỗi phân tích', 
      `${error.message}\n\nKiểm tra:\n1. Backend đã chạy chưa?\n2. OPENAI_API_KEY đã set chưa?`
    );
  } finally {
    setIsAnalyzing(false);
  }
};

  const uploadImageToServer = async (imageUri: string): Promise<string> => {
    try {
      const formData = new FormData();
      formData.append('image', {
        uri: imageUri,
        type: 'image/jpeg',
        name: 'product_image.jpg',
      } as any);

      const API_URL = Platform.OS === 'android' 
        ? 'http://10.0.2.2:8000/api/upload/image'  
        : 'http://localhost:8000/api/upload/image';

      console.log('📤 Uploading to:', API_URL);

      const response = await fetch(API_URL, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Server error:', errorText);
        throw new Error(`Upload failed: ${response.status}`);
      }

      const data = await response.json();
      
      if (!data.success || !data.url) {
        throw new Error(data.message || 'Upload failed');
      }

      return data.url;
    } catch (error) {
      console.error('❌ Upload image error:', error);
      throw new Error('Không thể upload hình ảnh. Kiểm tra kết nối mạng.');
    }
  };

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      let productImageUrl = '';
      let certificateImageUrl = '';
      
      if (productImageUri) {
        productImageUrl = await uploadImageToServer(productImageUri);
      }

      if (certificateImageUri) {
        certificateImageUrl = await uploadImageToServer(certificateImageUri);
      }

      return createProduct({
        ...data,
        thumbnailUrl: productImageUrl,
        imageUrls: productImageUrl ? [productImageUrl] : [],
        certificateUrl: certificateImageUrl,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: QUERY_KEYS.products});
      Alert.alert('✅ Thành công', 'Đã tạo sản phẩm mới!', [
        {text: 'OK', onPress: () => navigation.goBack()},
      ]);
    },
    onError: (error: any) => {
      Alert.alert('❌ Lỗi', error.message || 'Không thể tạo sản phẩm');
    },
  });

  const selectedCategory = categories?.find(
    cat => cat.categoryId === formData.categoryId
  );

  const vndToWei = (vnd: number): bigint => {
    return BigInt(Math.floor(vnd));
  };

  const formatVND = (amount: string): string => {
    const num = parseFloat(amount);
    if (isNaN(num)) return '0 ₫';
    return num.toLocaleString('vi-VN') + ' ₫';
  };

  const pickProductImage = () => {
    const options = {
      mediaType: 'photo' as const,
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
    };

    launchImageLibrary(options, (response: ImagePickerResponse) => {
      if (response.didCancel) {
        console.log('User cancelled image picker');
      } else if (response.errorCode) {
        Alert.alert('Lỗi', `${response.errorCode}: ${response.errorMessage}`);
      } else if (response.assets && response.assets[0]) {
        const uri = response.assets[0].uri;
        if (uri) {
          setProductImageUri(uri);
        }
      }
    });
  };

  const takeProductPhoto = () => {
    const options = {
      mediaType: 'photo' as const,
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      saveToPhotos: true,
    };

    launchCamera(options, (response: ImagePickerResponse) => {
      if (response.didCancel) {
        console.log('User cancelled camera');
      } else if (response.errorCode) {
        Alert.alert('Lỗi', `${response.errorCode}: ${response.errorMessage}`);
      } else if (response.assets && response.assets[0]) {
        const uri = response.assets[0].uri;
        if (uri) {
          setProductImageUri(uri);
        }
      }
    });
  };

  const pickCertificateImage = () => {
  const options = {
    mediaType: 'photo' as const,
    includeBase64: false,
    maxHeight: 4096,
    maxWidth: 4096,
    quality: 1 as const,
  };

  launchImageLibrary(options, (response: ImagePickerResponse) => {
    if (response.didCancel) {
      console.log('User cancelled image picker');
    } else if (response.errorCode) {
      Alert.alert('Lỗi', `${response.errorCode}: ${response.errorMessage}`);
    } else if (response.assets && response.assets[0]) {
      const uri = response.assets[0].uri;
      if (uri) {
        setCertificateImageUri(uri);
        analyzeCertificate(uri);
      }
    }
  });
};
 const takeCertificatePhoto = () => {
  const options = {
    mediaType: 'photo' as const,
    includeBase64: false,
    maxHeight: 4096,
    maxWidth: 4096,
    quality: 1 as const,
    saveToPhotos: true,
    cameraType: 'back' as const,
  };

  launchCamera(options, (response: ImagePickerResponse) => {
    if (response.didCancel) {
      console.log('User cancelled camera');
    } else if (response.errorCode) {
      Alert.alert('Lỗi', `${response.errorCode}: ${response.errorMessage}`);
    } else if (response.assets && response.assets[0]) {
      const uri = response.assets[0].uri;
      if (uri) {
        setCertificateImageUri(uri);
        analyzeCertificate(uri);
      }
    }
  });
};

  const removeProductImage = () => {
    setProductImageUri(null);
  };

  const removeCertificateImage = () => {
    setCertificateImageUri(null);
    setCertificateAnalysis(null);
    setAnalysisError(null);
  };

  const handleSubmit = () => {
    if (!formData.sku || !formData.name || !formData.categoryId || !formData.basePrice) {
      Alert.alert('⚠️ Lỗi', 'Vui lòng điền đầy đủ thông tin bắt buộc');
      return;
    }

    const priceVND = parseFloat(formData.basePrice);
    if (isNaN(priceVND) || priceVND <= 0) {
      Alert.alert('⚠️ Lỗi', 'Giá phải lớn hơn 0');
      return;
    }

    const MIN_PRICE = 1000;
    const MAX_PRICE = 1000000000;

    if (priceVND < MIN_PRICE) {
      Alert.alert(
        '⚠️ Giá quá thấp',
        `Giá tối thiểu là ${MIN_PRICE.toLocaleString('vi-VN')} ₫`
      );
      return;
    }

    if (priceVND > MAX_PRICE) {
      Alert.alert(
        '⚠️ Giá quá cao',
        `Giá tối đa là ${MAX_PRICE.toLocaleString('vi-VN')} ₫`
      );
      return;
    }

    Alert.alert(
      '📝 Xác nhận',
      `Tạo sản phẩm "${formData.name}"?\n\nGiá: ${formatVND(formData.basePrice)}\n\nGiao dịch này sẽ tốn phí gas.`,
      [
        {text: 'Hủy', style: 'cancel'},
        {
          text: 'Tạo',
          onPress: () => {
            try {
              const priceInWei = vndToWei(priceVND);

              createMutation.mutate({
                ...formData,
                walletProvider: walletProvider!,
                categoryId: parseInt(formData.categoryId),
                productType: parseInt(formData.productType),
                basePrice: priceInWei,
                stock: parseInt(formData.stock) || 0,
                minOrderQty: parseInt(formData.minOrderQty) || 1,
                maxOrderQty: parseInt(formData.maxOrderQty) || 100,
                weight: parseInt(formData.weight) || 0,
                imageUrls: formData.imageUrls ? formData.imageUrls.split(',').map(url => url.trim()) : [],
                tags: formData.tags ? formData.tags.split(',').map(tag => tag.trim()) : [],
              });
            } catch (error: any) {
              console.error('❌ Price conversion error:', error);
              Alert.alert('❌ Lỗi', 'Giá không hợp lệ. Vui lòng kiểm tra lại.');
            }
          },
        },
      ]
    );
  };

  // ✅ Render phần phân tích giấy chứng nhận
  const renderCertificateAnalysis = () => {
    if (isAnalyzing) {
      return (
        <View style={styles.analysisContainer}>
          <View style={styles.analysisHeader}>
            <ActivityIndicator size="small" color="#3b82f6" />
            <Text style={styles.analysisTitle}>Đang phân tích giấy chứng nhận...</Text>
          </View>
        </View>
      );
    }

    if (analysisError) {
      return (
        <View style={[styles.analysisContainer, styles.analysisError]}>
          <Icon name="alert-circle" size={20} color="#ef4444" />
          <Text style={styles.analysisErrorText}>{analysisError}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => certificateImageUri && analyzeCertificate(certificateImageUri)}
          >
            <Text style={styles.retryButtonText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (!certificateAnalysis) return null;

    const trustLevelColor = {
      cao: '#10b981',
      trung_binh: '#f59e0b',
      thap: '#ef4444',
    }[certificateAnalysis.do_tin_cay.muc_do] || '#6b7280';

    return (
      <View style={styles.analysisContainer}>
        <TouchableOpacity
          style={styles.analysisHeader}
          onPress={() => setShowFullAnalysis(!showFullAnalysis)}
          activeOpacity={0.7}
        >
          <Icon name="file-document-outline" size={20} color="#3b82f6" />
          <Text style={styles.analysisTitle}>Kết quả phân tích</Text>
          <Icon 
            name={showFullAnalysis ? 'chevron-up' : 'chevron-down'} 
            size={20} 
            color="#6b7280" 
          />
        </TouchableOpacity>

        {/* Thu gọn */}
        {!showFullAnalysis && (
          <View style={styles.analysisCompact}>
            <View style={styles.compactRow}>
              <Text style={styles.compactLabel}>Sản phẩm:</Text>
              <Text style={styles.compactValue} numberOfLines={1}>
                {certificateAnalysis.thong_tin.san_pham || 'Không xác định'}
              </Text>
            </View>
            <View style={styles.compactRow}>
              <Text style={styles.compactLabel}>Trạng thái:</Text>
              <View style={[
                styles.statusBadge,
                {backgroundColor: certificateAnalysis.tinh_trang.da_het_han ? '#fee2e2' : '#dcfce7'}
              ]}>
                <Text style={[
                  styles.statusText,
                  {color: certificateAnalysis.tinh_trang.da_het_han ? '#dc2626' : '#16a34a'}
                ]}>
                  {certificateAnalysis.tinh_trang.da_het_han ? 'Đã hết hạn' : 'Còn hiệu lực'}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Đầy đủ */}
        {showFullAnalysis && (
          <View style={styles.analysisFullContainer}>
            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>📋 Thông tin chứng nhận</Text>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Đơn vị cấp:</Text>
                <Text style={styles.infoValue}>
                  {certificateAnalysis.thong_tin.ten_don_vi || '---'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Sản phẩm:</Text>
                <Text style={styles.infoValue}>
                  {certificateAnalysis.thong_tin.san_pham || '---'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Tiêu chuẩn:</Text>
                <Text style={styles.infoValue}>
                  {certificateAnalysis.thong_tin.tieu_chuan || '---'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Số chứng nhận:</Text>
                <Text style={styles.infoValue}>
                  {certificateAnalysis.thong_tin.so_chung_nhan || '---'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Ngày cấp:</Text>
                <Text style={styles.infoValue}>
                  {certificateAnalysis.thong_tin.ngay_cap || '---'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Ngày hết hạn:</Text>
                <Text style={styles.infoValue}>
                  {certificateAnalysis.thong_tin.ngay_het_han || '---'}
                </Text>
              </View>
            </View>

            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>⚡ Tình trạng</Text>
              <View style={[
                styles.statusCard,
                {backgroundColor: certificateAnalysis.tinh_trang.da_het_han ? '#fee2e2' : '#dcfce7'}
              ]}>
                <Icon 
                  name={certificateAnalysis.tinh_trang.da_het_han ? 'alert-circle' : 'check-circle'}
                  size={24}
                  color={certificateAnalysis.tinh_trang.da_het_han ? '#dc2626' : '#16a34a'}
                />
                <Text style={[
                  styles.statusCardText,
                  {color: certificateAnalysis.tinh_trang.da_het_han ? '#dc2626' : '#16a34a'}
                ]}>
                  {certificateAnalysis.tinh_trang.da_het_han ? 'Đã hết hiệu lực' : 'Còn hiệu lực'}
                </Text>
              </View>
              {certificateAnalysis.tinh_trang.ghi_chu && (
                <Text style={styles.noteText}>
                  {certificateAnalysis.tinh_trang.ghi_chu}
                </Text>
              )}
            </View>

            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>🎯 Độ tin cậy</Text>
              <View style={[styles.trustCard, {borderColor: trustLevelColor}]}>
                <View style={[styles.trustBadge, {backgroundColor: trustLevelColor}]}>
                  <Text style={styles.trustBadgeText}>
                    {certificateAnalysis.do_tin_cay.muc_do.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.trustReason}>
                  {certificateAnalysis.do_tin_cay.ly_do}
                </Text>
              </View>
            </View>
          </View>
        )}
      </View>
    );
  };

  if (!isConnected) {
    return (
      <View style={styles.container}>
        <Header title="Tạo sản phẩm mới" onBack={() => navigation.goBack()} />
        <ErrorView message="Vui lòng kết nối ví" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Header title="Tạo sản phẩm mới" onBack={() => navigation.goBack()} />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.formCard}>
          <Text style={styles.formTitle}>📦 Thông tin cơ bản</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              SKU <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Mã sản phẩm duy nhất (VD: PROD-001)"
              value={formData.sku}
              onChangeText={(text) => setFormData({...formData, sku: text})}
              editable={!createMutation.isPending}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Tên sản phẩm <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Nhập tên sản phẩm"
              value={formData.name}
              onChangeText={(text) => setFormData({...formData, name: text})}
              editable={!createMutation.isPending}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mô tả</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Mô tả chi tiết về sản phẩm..."
              value={formData.description}
              onChangeText={(text) => setFormData({...formData, description: text})}
              multiline
              numberOfLines={4}
              editable={!createMutation.isPending}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Danh mục <Text style={styles.required}>*</Text>
            </Text>

            {loadingCategories ? (
              <View style={styles.loadingBox}>
                <Text style={styles.loadingText}>Đang tải danh mục...</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[
                  styles.pickerButton,
                  !formData.categoryId && styles.pickerButtonEmpty,
                ]}
                onPress={() => setShowCategoryPicker(true)}
                disabled={createMutation.isPending}
              >
                <Icon
                  name="view-grid-outline"
                  size={20}
                  color={formData.categoryId ? '#10b981' : '#9ca3af'}
                />
                <Text
                  style={[
                    styles.pickerButtonText,
                    !formData.categoryId && styles.pickerButtonTextEmpty,
                  ]}
                >
                  {selectedCategory ? selectedCategory.name : 'Chọn danh mục'}
                </Text>
                <Icon name="chevron-down" size={20} color="#9ca3af" />
              </TouchableOpacity>
            )}

            {selectedCategory && (
              <View style={styles.selectedCategoryInfo}>
                <Icon name="check-circle" size={16} color="#10b981" />
                <Text style={styles.selectedCategoryText}>
                  {selectedCategory.description || 'Đã chọn danh mục'}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Thương hiệu</Text>
            <TextInput
              style={styles.input}
              placeholder="Tên thương hiệu"
              value={formData.brand}
              onChangeText={(text) => setFormData({...formData, brand: text})}
              editable={!createMutation.isPending}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nhà sản xuất</Text>
            <TextInput
              style={styles.input}
              placeholder="Tên nhà sản xuất"
              value={formData.manufacturer}
              onChangeText={(text) => setFormData({...formData, manufacturer: text})}
              editable={!createMutation.isPending}
            />
          </View>
        </Card>

        <Card style={styles.formCard}>
          <Text style={styles.formTitle}>💰 Giá & Số lượng</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Giá bán <Text style={styles.required}>*</Text>
            </Text>
            <View style={styles.priceInputContainer}>
              <Icon name="cash" size={20} color="#10b981" />
              <TextInput
                style={styles.priceInput}
                placeholder="50000"
                value={formData.basePrice}
                onChangeText={(text) => {
                  const numericText = text.replace(/[^0-9]/g, '');
                  setFormData({...formData, basePrice: numericText});
                }}
                keyboardType="numeric"
                editable={!createMutation.isPending}
              />
              <Text style={styles.priceUnit}>₫</Text>
            </View>
            <Text style={styles.inputHint}>
              Tối thiểu: 1,000 ₫ • Ví dụ: 50,000 | 150,000 | 500,000
            </Text>
            {formData.basePrice && parseFloat(formData.basePrice) > 0 && (
              <View style={styles.pricePreview}>
                <Text style={styles.pricePreviewLabel}>Giá hiển thị:</Text>
                <Text style={styles.pricePreviewAmount}>
                  {formatVND(formData.basePrice)}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Số lượng</Text>
            <TextInput
              style={styles.input}
              placeholder="0"
              value={formData.stock}
              onChangeText={(text) => setFormData({...formData, stock: text})}
              keyboardType="numeric"
              editable={!createMutation.isPending}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Khối lượng (g)</Text>
            <TextInput
              style={styles.input}
              placeholder="0"
              value={formData.weight}
              onChangeText={(text) => setFormData({...formData, weight: text})}
              keyboardType="numeric"
              editable={!createMutation.isPending}
            />
          </View>
        </Card>

        <Card style={styles.formCard}>
          <Text style={styles.formTitle}>🖼️ Hình ảnh sản phẩm</Text>

          {productImageUri && (
            <View style={styles.imagePreviewContainer}>
              <Image
                source={{uri: productImageUri}}
                style={styles.imagePreview}
                resizeMode="cover"
              />
              <TouchableOpacity
                style={styles.removeImageButton}
                onPress={removeProductImage}
              >
                <Icon name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.imageButtonsContainer}>
            <TouchableOpacity
              style={styles.imageButton}
              onPress={pickProductImage}
              disabled={createMutation.isPending}
            >
              <Icon name="image-multiple" size={20} color="#10b981" />
              <Text style={styles.imageButtonText}>📁 Chọn từ thư viện</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.imageButton, styles.cameraButton]}
              onPress={takeProductPhoto}
              disabled={createMutation.isPending}
            >
              <Icon name="camera" size={20} color="#fff" />
              <Text style={styles.cameraButtonText}>📷 Chụp ảnh</Text>
            </TouchableOpacity>
          </View>

          {productImageUri && (
            <View style={styles.successBadge}>
              <Icon name="check-circle" size={16} color="#10b981" />
              <Text style={styles.successText}>Hình ảnh sản phẩm đã được chọn</Text>
            </View>
          )}
        </Card>

        {/* ✅ Certificate Image với phân tích tự động */}
        <Card style={styles.formCard}>
          <Text style={styles.formTitle}>📜 Giấy chứng nhận</Text>

          {certificateImageUri && (
            <View style={styles.imagePreviewContainer}>
              <Image
                source={{uri: certificateImageUri}}
                style={styles.certificateImagePreview}  // ✅ Dùng style riêng
      resizeMode="contain"  //
              />
              <TouchableOpacity
                style={styles.removeImageButton}
                onPress={removeCertificateImage}
              >
                <Icon name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.imageButtonsContainer}>
            <TouchableOpacity
              style={styles.imageButton}
              onPress={pickCertificateImage}
              disabled={createMutation.isPending}
            >
              <Icon name="image-multiple" size={20} color="#3b82f6" />
              <Text style={[styles.imageButtonText, {color: '#3b82f6'}]}>📁 Chọn từ thư viện</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.imageButton, styles.certificateCameraButton]}
              onPress={takeCertificatePhoto}
              disabled={createMutation.isPending}
            >
              <Icon name="camera" size={20} color="#fff" />
              <Text style={styles.cameraButtonText}>📷 Chụp ảnh</Text>
            </TouchableOpacity>
          </View>

          {certificateImageUri && !isAnalyzing && !analysisError && !certificateAnalysis && (
            <View style={[styles.successBadge, styles.certificateBadge]}>
              <Icon name="check-circle" size={16} color="#3b82f6" />
              <Text style={[styles.successText, {color: '#3b82f6'}]}>Giấy chứng nhận đã được chọn</Text>
            </View>
          )}

          {/* ✅ Hiển thị kết quả phân tích */}
          {certificateImageUri && renderCertificateAnalysis()}
        </Card>

        {/* Submit Button */}
        <View style={styles.buttonContainer}>
          <Button
            title={createMutation.isPending ? 'Đang xử lý...' : 'Tạo sản phẩm'}
            onPress={handleSubmit}
            loading={createMutation.isPending}
            disabled={createMutation.isPending}
            icon="check-circle"
          />
        </View>

        <View style={{height: 32}} />
      </ScrollView>

      {/* Category Picker Modal */}
      <Modal
        visible={showCategoryPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCategoryPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chọn danh mục</Text>
              <TouchableOpacity onPress={() => setShowCategoryPicker(false)}>
                <Icon name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            {categories && categories.length > 0 ? (
              <FlatList
                data={categories}
                keyExtractor={(item) => item.categoryId}
                renderItem={({item}) => (
                  <TouchableOpacity
                    style={[
                      styles.categoryItem,
                      item.categoryId === formData.categoryId && styles.categoryItemSelected,
                    ]}
                    onPress={() => {
                      setFormData({...formData, categoryId: item.categoryId});
                      setShowCategoryPicker(false);
                    }}
                  >
                    <View style={styles.categoryItemContent}>
                      <Icon
                        name="view-grid"
                        size={24}
                        color={item.categoryId === formData.categoryId ? '#10b981' : '#6b7280'}
                      />
                      <View style={styles.categoryItemText}>
                        <Text
                          style={[
                            styles.categoryItemName,
                            item.categoryId === formData.categoryId && styles.categoryItemNameSelected,
                          ]}
                        >
                          {item.name}
                        </Text>
                        {item.description && (
                          <Text style={styles.categoryItemDesc}>
                            {item.description}
                          </Text>
                        )}
                      </View>
                    </View>
                    {item.categoryId === formData.categoryId && (
                      <Icon name="check-circle" size={24} color="#10b981" />
                    )}
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={() => <View style={styles.separator} />}
              />
            ) : (
              <View style={styles.emptyState}>
                <Icon name="view-grid-outline" size={48} color="#d1d5db" />
                <Text style={styles.emptyStateText}>Chưa có danh mục nào</Text>
                <TouchableOpacity
                  style={styles.createCategoryButton}
                  onPress={() => {
                    setShowCategoryPicker(false);
                    navigation.navigate('CreateCategory');
                  }}
                >
                  <Icon name="plus" size={20} color="#10b981" />
                  <Text style={styles.createCategoryButtonText}>Tạo danh mục mới</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  content: {
    flex: 1,
  },
  formCard: {
    margin: 16,
    marginBottom: 0,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  required: {
    color: '#ef4444',
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1f2937',
    backgroundColor: '#ffffff',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  loadingBox: {
    padding: 16,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#6b7280',
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#ffffff',
  },
  pickerButtonEmpty: {
    borderColor: '#d1d5db',
  },
  pickerButtonText: {
    flex: 1,
    fontSize: 16,
    color: '#1f2937',
    marginLeft: 8,
  },
  pickerButtonTextEmpty: {
    color: '#9ca3af',
  },
  selectedCategoryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    padding: 8,
    backgroundColor: '#ecfdf5',
    borderRadius: 6,
  },
  selectedCategoryText: {
    marginLeft: 6,
    fontSize: 13,
    color: '#059669',
  },
  imagePreviewContainer: {
    position: 'relative',
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#f0f0f0',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    padding: 8,
  },
  imageButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  imageButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#10b981',
    borderRadius: 8,
    paddingVertical: 12,
    backgroundColor: '#ecfdf5',
    gap: 6,
  },
  imageButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#10b981',
  },
  cameraButton: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  cameraButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  certificateCameraButton: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  successBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#10b981',
    gap: 6,
  },
  certificateBadge: {
    backgroundColor: '#eff6ff',
    borderColor: '#3b82f6',
  },
  successText: {
    fontSize: 13,
    color: '#10b981',
    fontWeight: '600',
  },
  buttonContainer: {
    margin: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#ffffff',
  },
  categoryItemSelected: {
    backgroundColor: '#ecfdf5',
  },
  categoryItemContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryItemText: {
    flex: 1,
    marginLeft: 12,
  },
  categoryItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  categoryItemNameSelected: {
    color: '#10b981',
  },
  categoryItemDesc: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  separator: {
    height: 1,
    backgroundColor: '#e5e7eb',
    marginHorizontal: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyStateText: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 12,
    marginBottom: 16,
  },
  createCategoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#10b981',
  },
  createCategoryButtonText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
  },
  priceInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
  },
  priceInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  priceUnit: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10b981',
    marginLeft: 8,
  },
  pricePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    padding: 12,
    backgroundColor: '#ecfdf5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#10b981',
  },
  pricePreviewLabel: {
    fontSize: 13,
    color: '#059669',
    fontWeight: '600',
    marginRight: 8,
  },
  pricePreviewAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10b981',
  },
  inputHint: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
    fontStyle: 'italic',
  },
  // ✅ Styles cho Certificate Analysis
  analysisContainer: {
    marginTop: 16,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  analysisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 8,
  },
  analysisTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
  },
  analysisError: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  analysisErrorText: {
    flex: 1,
    fontSize: 13,
    color: '#dc2626',
    marginLeft: 8,
  },
  retryButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  
  // Compact View
  analysisCompact: {
    padding: 12,
    paddingTop: 0,
    gap: 8,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  compactLabel: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  compactValue: {
    flex: 1,
    fontSize: 13,
    color: '#1e293b',
    fontWeight: '600',
    textAlign: 'right',
    marginLeft: 8,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Full Analysis View
  analysisFullContainer: {
    padding: 12,
    paddingTop: 0,
    gap: 16,
  },
  analysisSection: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  infoRow: {
    flexDirection: 'row',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  infoLabel: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
    width: 100,
  },
  infoValue: {
    flex: 1,
    fontSize: 13,
    color: '#1e293b',
    fontWeight: '600',
  },
  
  // Status Card
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  statusCardText: {
    fontSize: 14,
    fontWeight: '700',
  },
  noteText: {
    fontSize: 12,
    color: '#64748b',
    fontStyle: 'italic',
    marginTop: 4,
  },

  // Trust Level Card
  trustCard: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    backgroundColor: '#ffffff',
    gap: 8,
  },
  trustBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  trustBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  trustReason: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
 certificateImagePreview: {
    width: '100%',
    height: 300,  // Tăng chiều cao cho giấy chứng nhận
    backgroundColor: '#f0f0f0',
  },
  
});

export default CreateProductScreen;