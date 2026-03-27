import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {useWallet} from '../contexts/WalletContext';
import {
  createTraceabilityRecord,
  QUERY_KEYS,
} from '../service/farm_contract';
import {Header, Card, Button} from '../components/Common';

export const CreateTraceabilityScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const {walletProvider} = useWallet();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    productId: '',
    batchNumber: '',
    origin: '',
    farmName: '',
    farmAddress: '',
    manufacturer: '',
    manufacturingTimestamp: '',
    expiryTimestamp: '',
    lotNumber: '',
    notes: '',
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => createTraceabilityRecord(data),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: QUERY_KEYS.allTraceabilityRecords});
      Alert.alert('Thành công', 'Đã tạo bản ghi truy xuất!', [
        {text: 'OK', onPress: () => navigation.goBack()},
      ]);
    },
    onError: (error: any) => {
      Alert.alert('Lỗi', error.message || 'Không thể tạo bản ghi');
    },
  });

  // ✅ Hàm parse dd-MM-yyyy sang Date
  const parseDate = (dateStr: string): Date => {
    if (!dateStr) {
      throw new Error('Ngày không được để trống');
    }
    
    const parts = dateStr.split('-');
    if (parts.length !== 3) {
      throw new Error('Định dạng ngày không hợp lệ. Vui lòng nhập dd-MM-yyyy');
    }
    
    const day = parseInt(parts[0]);
    const month = parseInt(parts[1]) - 1; // Month trong JS bắt đầu từ 0
    const year = parseInt(parts[2]);
    
    // Validation
    if (isNaN(day) || isNaN(month) || isNaN(year)) {
      throw new Error('Ngày không hợp lệ');
    }
    
    if (day < 1 || day > 31) {
      throw new Error('Ngày phải từ 01-31');
    }
    
    if (month < 0 || month > 11) {
      throw new Error('Tháng phải từ 01-12');
    }
    
    if (year < 2000 || year > 2100) {
      throw new Error('Năm phải từ 2000-2100');
    }
    
    const date = new Date(year, month, day);
    
    // Kiểm tra ngày hợp lệ (ví dụ: 31-02-2025 không hợp lệ)
    if (
      date.getDate() !== day ||
      date.getMonth() !== month ||
      date.getFullYear() !== year
    ) {
      throw new Error('Ngày không tồn tại (ví dụ: 31/02/2025)');
    }
    
    return date;
  };

  const handleSubmit = () => {
    // Validation cơ bản
    if (!formData.productId || !formData.batchNumber || !formData.manufacturingTimestamp) {
      Alert.alert('Lỗi', 'Vui lòng điền đầy đủ thông tin bắt buộc (ID Sản phẩm, Số Batch, Ngày sản xuất)');
      return;
    }

    try {
      // ✅ Parse ngày tháng
      const manufacturingDate = parseDate(formData.manufacturingTimestamp);
      const expiryDate = formData.expiryTimestamp 
        ? parseDate(formData.expiryTimestamp)
        : new Date(manufacturingDate.getTime() + 365 * 24 * 60 * 60 * 1000); // Mặc định +1 năm

      // ✅ Chuyển sang Unix timestamp (giây)
      const manufacturingTimestamp = Math.floor(manufacturingDate.getTime() / 1000);
      const expiryTimestamp = Math.floor(expiryDate.getTime() / 1000);

      // Debug log
      console.log('📅 Manufacturing Date:', manufacturingDate.toLocaleDateString('vi-VN'));
      console.log('⏱️ Manufacturing Timestamp:', manufacturingTimestamp);
      console.log('📅 Expiry Date:', expiryDate.toLocaleDateString('vi-VN'));
      console.log('⏱️ Expiry Timestamp:', expiryTimestamp);

      // Validation bổ sung
      if (manufacturingTimestamp <= 0) {
        Alert.alert('Lỗi', 'Ngày sản xuất không hợp lệ');
        return;
      }

      if (expiryTimestamp <= manufacturingTimestamp) {
        Alert.alert('Lỗi', 'Ngày hết hạn phải sau ngày sản xuất');
        return;
      }

      // ✅ Gọi mutation với timestamp đã parse đúng
      createMutation.mutate({
        ...formData,
        walletProvider: walletProvider!,
        productId: parseInt(formData.productId),
        manufacturingTimestamp,
        expiryTimestamp,
        certifications: [],
        certificateUrls: '',
        farmCertificates: '',
      });
    } catch (error: any) {
      Alert.alert('Lỗi', error.message || 'Định dạng ngày không đúng');
    }
  };

  return (
    <View style={styles.container}>
      <Header title="Tạo bản ghi truy xuất" onBack={() => navigation.goBack()} />
      
      <ScrollView style={styles.content}>
        <Card style={styles.formCard}>
          <Text style={styles.formTitle}>Thông tin truy xuất</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>ID Sản phẩm *</Text>
            <TextInput
              style={styles.input}
              placeholder="Nhập ID sản phẩm"
              value={formData.productId}
              onChangeText={(text) => setFormData({...formData, productId: text})}
              keyboardType="numeric"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Số Batch *</Text>
            <TextInput
              style={styles.input}
              placeholder="BATCH-2025-001"
              value={formData.batchNumber}
              onChangeText={(text) => setFormData({...formData, batchNumber: text})}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Xuất xứ</Text>
            <TextInput
              style={styles.input}
              placeholder="Việt Nam"
              value={formData.origin}
              onChangeText={(text) => setFormData({...formData, origin: text})}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Điểm đến</Text>
            <TextInput
              style={styles.input}
              placeholder="Cửa khẩu Cửa Lò"
              value={formData.farmName}
              onChangeText={(text) => setFormData({...formData, farmName: text})}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Địa chỉ công ty</Text>
            <TextInput
              style={styles.input}
              placeholder="Đà Lạt, Lâm Đồng"
              value={formData.farmAddress}
              onChangeText={(text) => setFormData({...formData, farmAddress: text})}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nhà sản xuất</Text>
            <TextInput
              style={styles.input}
              placeholder="Công ty ABC"
              value={formData.manufacturer}
              onChangeText={(text) => setFormData({...formData, manufacturer: text})}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Ngày sản xuất *</Text>
            <Text style={styles.hint}>Định dạng: dd-MM-yyyy (ví dụ: 24-12-2025)</Text>
            <TextInput
              style={styles.input}
              placeholder="24-12-2025"
              value={formData.manufacturingTimestamp}
              onChangeText={(text) => {
                // Chỉ giữ số
                const numbers = text.replace(/[^\d]/g, '');
                
                // Auto format dd-MM-yyyy
                let formatted = '';
                if (numbers.length <= 2) {
                  formatted = numbers;
                } else if (numbers.length <= 4) {
                  formatted = `${numbers.slice(0, 2)}-${numbers.slice(2)}`;
                } else {
                  formatted = `${numbers.slice(0, 2)}-${numbers.slice(2, 4)}-${numbers.slice(4, 8)}`;
                }
                
                setFormData({...formData, manufacturingTimestamp: formatted});
              }}
              keyboardType="numeric"
              maxLength={10}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Hạn sử dụng</Text>
            <Text style={styles.hint}>Định dạng: dd-MM-yyyy (ví dụ: 24-12-2026)</Text>
            <TextInput
              style={styles.input}
              placeholder="24-12-2026"
              value={formData.expiryTimestamp}
              onChangeText={(text) => {
                // Chỉ giữ số
                const numbers = text.replace(/[^\d]/g, '');
                
                // Auto format dd-MM-yyyy
                let formatted = '';
                if (numbers.length <= 2) {
                  formatted = numbers;
                } else if (numbers.length <= 4) {
                  formatted = `${numbers.slice(0, 2)}-${numbers.slice(2)}`;
                } else {
                  formatted = `${numbers.slice(0, 2)}-${numbers.slice(2, 4)}-${numbers.slice(4, 8)}`;
                }
                
                setFormData({...formData, expiryTimestamp: formatted});
              }}
              keyboardType="numeric"
              maxLength={10}
            />
          </View>

          <Button
            title="Tạo bản ghi"
            onPress={handleSubmit}
            loading={createMutation.isPending}
            icon="check"
            style={{marginTop: 16}}
          />
        </Card>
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
    padding: 16,
  },
  formCard: {
    marginBottom: 16,
  },
  formTitle: {
    fontSize: 20,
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
  hint: {
    fontSize: 12,
    color: '#9ca3af',
    marginBottom: 4,
    fontStyle: 'italic',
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
});

export default CreateTraceabilityScreen;