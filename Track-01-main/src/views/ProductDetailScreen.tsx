import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  TouchableOpacity,
  Share,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import {useRoute, useNavigation} from '@react-navigation/native';
import {useQuery} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import QRCode from 'react-native-qrcode-svg';
import Clipboard from '@react-native-clipboard/clipboard';
import RNFS from 'react-native-fs';
import {CameraRoll} from '@react-native-camera-roll/camera-roll';

import {useWallet} from '../contexts/WalletContext';
import {
  getProductDetail,
  QUERY_KEYS,
} from '../service/farm_contract';
import {Loading, ErrorView, Header, Card, Button} from '../components/Common';

export const ProductDetailScreen: React.FC = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const {productId} = route.params;
  const {walletProvider, isConnected} = useWallet();
  const [qrRef, setQrRef] = useState<any>(null);

  const {data, isLoading, error} = useQuery({
    queryKey: QUERY_KEYS.productDetail(productId),
    queryFn: () => getProductDetail(walletProvider!, productId),
    enabled: isConnected && !!walletProvider,
  });

  // 🔥 Deep Link URL - mở app và navigate đến ProductDetail
  const deepLinkUrl = `pionefarmapp://product/${productId}`;

  // Request Storage Permission (Android)
  const requestStoragePermission = async () => {
    if (Platform.OS === 'android') {
      try {
        if (Platform.Version >= 33) {
          // Android 13+ không cần WRITE_EXTERNAL_STORAGE
          return true;
        }
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
          {
            title: 'Yêu cầu quyền lưu trữ',
            message: 'Ứng dụng cần quyền truy cập bộ nhớ để lưu QR code',
            buttonPositive: 'Đồng ý',
            buttonNegative: 'Hủy',
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn(err);
        return false;
      }
    }
    return true;
  };

  const handleDownloadQR = async () => {
    try {
      // Kiểm tra quyền
      const hasPermission = await requestStoragePermission();
      if (!hasPermission) {
        Alert.alert('Lỗi', 'Cần cấp quyền truy cập bộ nhớ để tải QR code');
        return;
      }

      // Kiểm tra qrRef
      if (!qrRef) {
        Alert.alert('Lỗi', 'QR code chưa sẵn sàng. Vui lòng thử lại');
        return;
      }

      // Lấy QR code dưới dạng base64
      qrRef.toDataURL(async (dataUrl: string) => {
        try {
          const productName = data?.product?.name || 'product';
          const timestamp = Date.now();
          const sanitizedName = productName.replace(/[^a-zA-Z0-9]/g, '_');
          const fileName = `QR_${sanitizedName}_${timestamp}.png`;
          
          // Đường dẫn tạm để lưu file
          const filePath = `${RNFS.CachesDirectoryPath}/${fileName}`;

          // Lưu file từ base64
          await RNFS.writeFile(filePath, dataUrl, 'base64');

          // Lưu vào thư viện ảnh
          const saveResult = await CameraRoll.save(`file://${filePath}`, {
            type: 'photo',
          });

          // Xóa file tạm
          await RNFS.unlink(filePath);

          Alert.alert(
            'Thành công! ✅',
            `QR code đã được lưu vào thư viện ảnh\n\nTên file: ${fileName}`,
            [
              {
                text: 'OK',
                onPress: () => console.log('QR saved:', saveResult),
              },
            ]
          );
        } catch (error) {
          console.error('Lỗi lưu file:', error);
          Alert.alert(
            'Lỗi',
            'Không thể lưu QR code. Vui lòng kiểm tra quyền truy cập ảnh trong cài đặt'
          );
        }
      });
    } catch (error) {
      console.error('Lỗi download QR:', error);
      Alert.alert('Lỗi', 'Không thể tải QR code. Vui lòng thử lại');
    }
  };

  const handleShareQR = async () => {
    try {
      await Share.share({
        title: `Xác thực sản phẩm: ${data?.product?.name || 'Sản phẩm'}`,
        message: `Quét mã QR để xác minh nguồn gốc sản phẩm trên blockchain\n\n${deepLinkUrl}`,
        url: deepLinkUrl,
      });
    } catch (error) {
      console.error('Lỗi chia sẻ:', error);
    }
  };

  const handleCopyLink = () => {
    Clipboard.setString(deepLinkUrl);
    Alert.alert('Đã sao chép ✅', 'Link đã được sao chép vào clipboard');
  };

  if (!isConnected) {
    return (
      <View style={styles.container}>
        <Header title="Chi tiết sản phẩm" onBack={() => navigation.goBack()} />
        <ErrorView message="Vui lòng kết nối ví" />
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title="Chi tiết sản phẩm" onBack={() => navigation.goBack()} />
        <Loading />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.container}>
        <Header title="Chi tiết sản phẩm" onBack={() => navigation.goBack()} />
        <ErrorView message="Không thể tải thông tin sản phẩm" />
      </View>
    );
  }

  const {product, variants, traceability, hasTraceability} = data;

  return (
    <View style={styles.container}>
      <Header
        title="Chi tiết sản phẩm"
        onBack={() => navigation.goBack()}
        rightAction={{
          icon: 'share-variant',
          onPress: handleShareQR,
        }}
      />
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Product Image */}
        <Image
          source={{uri: product.thumbnailUrl || 'https://via.placeholder.com/400'}}
          style={styles.productImage}
        />

        {/* Product Info Card */}
        <Card style={styles.infoCard}>
          <Text style={styles.productName}>{product.name}</Text>
          <Text style={styles.productSKU}>SKU: {product.sku}</Text>

          <View style={styles.priceContainer}>
            <Text style={styles.price}>
              {Number(product.basePrice).toLocaleString('vi-VN')} VND
            </Text>
            <View style={styles.stockBadge}>
              <Icon
                name={product.stock > 0 ? 'check-circle' : 'close-circle'}
                size={20}
                color={product.stock > 0 ? '#10b981' : '#ef4444'}
              />
              <Text style={styles.stockText}>
                {product.stock > 0 ? `Còn ${product.stock}` : 'Hết hàng'}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Icon name="tag" size={20} color="#6b7280" />
            <Text style={styles.infoLabel}>Thương hiệu:</Text>
            <Text style={styles.infoValue}>{product.brand}</Text>
          </View>

          <View style={styles.infoRow}>
            <Icon name="factory" size={20} color="#6b7280" />
            <Text style={styles.infoLabel}>Nhà sản xuất:</Text>
            <Text style={styles.infoValue}>{product.manufacturer}</Text>
          </View>

          <View style={styles.infoRow}>
            <Icon name="weight" size={20} color="#6b7280" />
            <Text style={styles.infoLabel}>Khối lượng:</Text>
            <Text style={styles.infoValue}>{product.weight}g</Text>
          </View>

          {hasTraceability && (
            <>
              <View style={styles.divider} />
              <View style={styles.traceabilitySection}>
                <Icon name="check-decagram" size={24} color="#10b981" />
                <Text style={styles.traceabilityText}>
                  Sản phẩm có truy xuất nguồn gốc
                </Text>
              </View>
              <Button
                title="Xem lịch sử truy xuất"
                icon="map-marker-path"
                onPress={() =>
                  navigation.navigate('Traceability', {
                    screen: 'TraceabilityDetail',
                    params: {recordId: traceability?.recordId}
                  })
                }
                variant="secondary"
              />
            </>
          )}
        </Card>

        {/* QR Code Deep Link Card */}
        <Card style={styles.qrCard}>
          <View style={styles.qrHeaderSection}>
            <View style={styles.qrTitleRow}>
              <Icon name="qrcode-scan" size={28} color="#6366f1" />
              <Text style={styles.qrTitle}>Mã QR Xác Thực Blockchain</Text>
            </View>
            <Text style={styles.qrSubtitle}>
              Quét mã để xác minh nguồn gốc sản phẩm và mở trực tiếp trong ứng dụng
            </Text>
          </View>

          <View style={styles.qrContainer}>
            <View style={styles.qrWrapper}>
              <QRCode
                value={deepLinkUrl}
                size={220}
                backgroundColor="#ffffff"
                color="#1f2937"
                logoSize={50}
                logoBackgroundColor="transparent"
                getRef={(ref) => setQrRef(ref)}
              />
            </View>
            
            <View style={styles.qrInfoContainer}>
              <View style={styles.qrInfoCard}>
                <Icon name="link-variant" size={18} color="#6366f1" />
                <View style={styles.qrInfoTextContainer}>
                  <Text style={styles.qrInfoTitle}>Deep Link</Text>
                  <Text style={styles.qrInfoDesc} numberOfLines={1}>
                    {deepLinkUrl}
                  </Text>
                </View>
              </View>
              
              <View style={styles.qrInfoCard}>
                <Icon name="fingerprint" size={18} color="#10b981" />
                <View style={styles.qrInfoTextContainer}>
                  <Text style={styles.qrInfoTitle}>ID Sản phẩm</Text>
                  <Text style={styles.qrInfoDesc}>
                    #{String(product.productId)}
                  </Text>
                </View>
              </View>

              <View style={styles.qrInfoCard}>
                <Icon name="shield-check" size={18} color="#10b981" />
                <View style={styles.qrInfoTextContainer}>
                  <Text style={styles.qrInfoTitle}>Bảo mật Blockchain</Text>
                  <Text style={styles.qrInfoDesc}>Được xác thực và mã hóa</Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.qrActions}>
            <TouchableOpacity 
              style={styles.qrActionButton}
              onPress={handleShareQR}
            >
              <Icon name="share-variant" size={20} color="#6366f1" />
              <Text style={styles.qrActionText}>Chia sẻ</Text>
            </TouchableOpacity>
            
            <View style={styles.qrActionDivider} />
            
            <TouchableOpacity 
              style={styles.qrActionButton}
              onPress={handleCopyLink}
            >
              <Icon name="content-copy" size={20} color="#6366f1" />
              <Text style={styles.qrActionText}>Copy Link</Text>
            </TouchableOpacity>

            <View style={styles.qrActionDivider} />
            
            <TouchableOpacity 
              style={styles.qrActionButton}
              onPress={handleDownloadQR}
            >
              <Icon name="download" size={20} color="#6366f1" />
              <Text style={styles.qrActionText}>Tải xuống</Text>
            </TouchableOpacity>
          </View>

          {/* Deep Link Info Box */}
          <View style={styles.deepLinkInfo}>
            <Icon name="information" size={16} color="#6366f1" />
            <Text style={styles.deepLinkInfoText}>
              Quét mã QR này sẽ tự động mở ứng dụng và hiển thị chi tiết sản phẩm
            </Text>
          </View>
        </Card>

        {/* Description Card */}
        <Card style={styles.descCard}>
          <Text style={styles.sectionTitle}>Mô tả sản phẩm</Text>
          <Text style={styles.description}>{product.description}</Text>
        </Card>

        {/* Variants Card */}
        {variants && variants.length > 0 && (
          <Card style={styles.variantsCard}>
            <Text style={styles.sectionTitle}>Phiên bản ({variants.length})</Text>
            {variants.map((variant: any, index: number) => (
              <View 
                key={variant.variantId} 
                style={[
                  styles.variantItem,
                  index === variants.length - 1 && styles.variantItemLast
                ]}
              >
                <View style={styles.variantInfo}>
                  <Text style={styles.variantName}>{variant.name}</Text>
                  <Text style={styles.variantDetails}>
                    {variant.size} | {variant.color}
                  </Text>
                </View>
                <Text style={styles.variantPrice}>
                  {(BigInt(variant.price) / BigInt(10 ** 18)).toString()} ETH
                </Text>
              </View>
            ))}
          </Card>
        )}

        <View style={{height: 32}} />
      </ScrollView>
    </View>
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
  productImage: {
    width: '100%',
    height: 300,
    resizeMode: 'cover',
  },
  infoCard: {
    margin: 16,
  },
  productName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 4,
  },
  productSKU: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 16,
  },
  priceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  price: {
    fontSize: 28,
    fontWeight: '700',
    color: '#10b981',
  },
  stockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  stockText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  divider: {
    height: 1,
    backgroundColor: '#e5e7eb',
    marginVertical: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoLabel: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    width: 120,
  },
  infoValue: {
    flex: 1,
    fontSize: 14,
    color: '#1f2937',
  },
  traceabilitySection: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#d1fae5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  traceabilityText: {
    marginLeft: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
  },
  // QR Code Styles
  qrCard: {
    margin: 16,
    marginTop: 0,
    padding: 20,
  },
  qrHeaderSection: {
    marginBottom: 20,
  },
  qrTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  qrTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
    marginLeft: 12,
  },
  qrSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  qrContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  qrWrapper: {
    padding: 20,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#6366f1',
    shadowColor: '#6366f1',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
    marginBottom: 20,
  },
  qrInfoContainer: {
    width: '100%',
  },
  qrInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#6366f1',
  },
  qrInfoTextContainer: {
    marginLeft: 12,
    flex: 1,
  },
  qrInfoTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 2,
  },
  qrInfoDesc: {
    fontSize: 12,
    color: '#6b7280',
  },
  qrActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: 16,
    marginBottom: 12,
  },
  qrActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  qrActionDivider: {
    width: 1,
    backgroundColor: '#e5e7eb',
    marginHorizontal: 8,
  },
  qrActionText: {
    marginLeft: 8,
    fontSize: 15,
    fontWeight: '600',
    color: '#6366f1',
  },
  deepLinkInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  deepLinkInfoText: {
    flex: 1,
    fontSize: 12,
    color: '#1e40af',
    lineHeight: 16,
  },
  // Description & Variants
  descCard: {
    margin: 16,
    marginTop: 0,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  variantsCard: {
    margin: 16,
    marginTop: 0,
  },
  variantItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  variantItemLast: {
    borderBottomWidth: 0,
  },
  variantInfo: {
    flex: 1,
  },
  variantName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  variantDetails: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  variantPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10b981',
  },
});

export default ProductDetailScreen;