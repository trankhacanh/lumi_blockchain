import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useMutation} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {useWallet} from '../contexts/WalletContext';
import {
  viewProductByQRCode,
  QUERY_KEYS,
} from '../service/farm_contract';
import {Loading, Header, Card, Button, EmptyState} from '../components/Common';

// SCANNER SCREEN
export const ScannerScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const {walletProvider, isConnected} = useWallet();
  const [showScanner, setShowScanner] = useState(false);
  const [scannedData, setScannedData] = useState<any>(null);

  // ✅ Mutation chỉ xem thông tin (KHÔNG cần confirm ví)
  const viewMutation = useMutation({
    mutationFn: (qrCode: string) =>
      viewProductByQRCode(walletProvider!, qrCode),
    onSuccess: (data) => {
      setScannedData(data);
      Alert.alert('Thành công', 'Đã tải thông tin sản phẩm!');
    },
    onError: (error: any) => {
      Alert.alert('Lỗi', error.message || 'Không thể tải thông tin sản phẩm');
    },
  });

  const handleScan = (e: any) => {
    if (!isConnected) {
      Alert.alert('Lỗi', 'Vui lòng kết nối ví trước');
      return;
    }
    
    const qrCode = e.data;
    viewMutation.mutate(qrCode);
    setShowScanner(false);
  };

  // Demo function
  const handleDemoScan = () => {
    const demoQRCode = 'PROD-2-PROD-002-1763603881-dca26172e7';
    viewMutation.mutate(demoQRCode);
  };

  if (!isConnected) {
    return (
      <View style={styles.container}>
        <Header title="Quét QR Code" />
        <EmptyState
          icon="wallet"
          message="Vui lòng kết nối ví để sử dụng chức năng quét QR"
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Quét QR Code" />
      
      <View style={styles.scannerContent}>
        <View style={styles.scannerIcon}>
          <Icon name="qrcode-scan" size={120} color="#10b981" />
        </View>
        
        <Text style={styles.scannerTitle}>Quét mã QR sản phẩm</Text>
        <Text style={styles.scannerDescription}>
          Đưa camera vào mã QR trên sản phẩm để xem thông tin chi tiết
        </Text>

        <Button
          title="Bắt đầu quét"
          onPress={() => setShowScanner(true)}
          icon="camera"
          style={styles.scanButton}
        />

        <Button
          title="Demo Scan"
          onPress={handleDemoScan}
          variant="secondary"
          style={{marginTop: 12}}
        />

        {viewMutation.isPending && (
          <View style={styles.loadingOverlay}>
            <Loading />
          </View>
        )}
      </View>

      {/* QR Scanner Modal */}
      <Modal visible={showScanner} animationType="slide">
        <View style={styles.scannerModal}>
          <View style={styles.scannerHeader}>
            <TouchableOpacity onPress={() => setShowScanner(false)}>
              <Icon name="close" size={28} color="#ffffff" />
            </TouchableOpacity>
            <Text style={styles.scannerHeaderText}>Quét mã QR</Text>
            <View style={{width: 28}} />
          </View>
          
          <Text style={styles.scannerInstruction}>
            Đưa mã QR vào khung hình
          </Text>
        </View>
      </Modal>

      {/* Scanned Result Modal */}
      {scannedData && (
        <Modal visible={!!scannedData} animationType="slide">
          <View style={styles.resultModal}>
            <Header
              title="Thông tin sản phẩm"
              onBack={() => setScannedData(null)}
            />
            <ScrollView style={styles.resultContent}>
              <Card style={styles.resultCard}>
                <Text style={styles.resultTitle}>
                  {scannedData.product?.name}
                </Text>
                <Text style={styles.resultSubtitle}>
                  SKU: {scannedData.product?.sku}
                </Text>
                
                <View style={styles.resultSection}>
                  <Text style={styles.resultLabel}>Thương hiệu:</Text>
                  <Text style={styles.resultValue}>
                    {scannedData.product?.brand}
                  </Text>
                </View>

                <View style={styles.resultSection}>
                  <Text style={styles.resultLabel}>Nhà sản xuất:</Text>
                  <Text style={styles.resultValue}>
                    {scannedData.product?.manufacturer}
                  </Text>
                </View>

                <View style={styles.resultSection}>
                  <Text style={styles.resultLabel}>Giá:</Text>
                  <Text style={styles.resultValue}>
                    {scannedData.product?.basePrice?.toLocaleString()} VND
                  </Text>
                </View>

                <View style={styles.resultSection}>
                  <Text style={styles.resultLabel}>Số lượng:</Text>
                  <Text style={styles.resultValue}>
                    {scannedData.product?.stock}
                  </Text>
                </View>

                <View style={styles.resultSection}>
                  <Text style={styles.resultLabel}>Số lần quét:</Text>
                  <Text style={styles.resultValue}>
                    {scannedData.product?.scanCount || 0}
                  </Text>
                </View>

                {scannedData.hasTraceability && (
                  <View style={styles.traceabilityBadge}>
                    <Icon name="check-circle" size={20} color="#10b981" />
                    <Text style={styles.traceabilityText}>
                      Có truy xuất nguồn gốc
                    </Text>
                  </View>
                )}

                <Button
                  title="Xem chi tiết"
                  onPress={() => {
                    setScannedData(null);
                    navigation.navigate('Products', {
                      screen: 'ProductDetail',
                      params: {productId: scannedData.product?.productId}
                    });
                  }}
                  style={{marginTop: 16}}
                />
              </Card>
            </ScrollView>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  scannerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  scannerIcon: {
    marginBottom: 32,
  },
  scannerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 12,
    textAlign: 'center',
  },
  scannerDescription: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  scanButton: {
    width: '100%',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerModal: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  scannerHeaderText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  scannerInstruction: {
    position: 'absolute',
    bottom: 32,
    left: 0,
    right: 0,
    textAlign: 'center',
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  resultModal: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  resultContent: {
    flex: 1,
    padding: 16,
  },
  resultCard: {
    marginBottom: 16,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 4,
  },
  resultSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 16,
  },
  resultSection: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  resultLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    width: 120,
  },
  resultValue: {
    flex: 1,
    fontSize: 14,
    color: '#1f2937',
  },
  traceabilityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#d1fae5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
    marginBottom: 16,
  },
  traceabilityText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
  },
});

export default ScannerScreen;