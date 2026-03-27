import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import {useRoute, useNavigation} from '@react-navigation/native';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {useWallet} from '../contexts/WalletContext';
import {addCheckpoint, QUERY_KEYS} from '../service/farm_contract';
import {Header, Card, Button} from '../components/Common';

interface CheckpointFormData {
  location: string;
  checkpointType: string;
  description: string;
  qualityCheckPassed: boolean;
}

const CHECKPOINT_TYPES = [
  {value: 'Thu hoạch', label: '🌾 Thu hoạch', icon: 'flower'},
  {value: 'Chế biến', label: '⚙️ Chế biến', icon: 'cog'},
  {value: 'Lưu kho', label: '📦 Lưu kho', icon: 'package-variant'},
  {value: 'Vận chuyển', label: '🚚 Vận chuyển', icon: 'truck'},
  {value: ' Kiểm định', label: '✓ Kiểm định', icon: 'check-circle'},
  {value: 'Bán lẻ', label: '🏪 Bán lẻ', icon: 'store'},
];

export const AddCheckpointScreen: React.FC = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const {recordId, batchNumber} = route.params;
  const {walletProvider} = useWallet();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState<CheckpointFormData>({
    location: '',
    checkpointType: 'Processing',
    description: '',
    qualityCheckPassed: true,
  });

 // Trong AddCheckpointScreen.tsx

const addCheckpointMutation = useMutation({
  mutationFn: (data: any) => addCheckpoint(walletProvider!, recordId, data),
  onSuccess: async () => {
    // ✅ Đợi invalidate queries hoàn thành
    await queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.traceabilityRecord(recordId),
    });
    await queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.checkpoints(recordId),
    });
    
    // ✅ Hiển thị alert và navigate
    Alert.alert(
      'Thành công', 
      'Đã thêm checkpoint!', 
      [
        {
          text: 'OK', 
          onPress: () => {
            navigation.goBack();
          }
        }
      ]
    );
  },
  onError: (error: any) => {
    console.error('❌ Lỗi mutation:', error);
    Alert.alert('Lỗi', error.message || 'Không thể thêm checkpoint');
  },
});

  const handleSubmit = () => {
    if (!formData.location.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập địa điểm');
      return;
    }
    if (!formData.description.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập mô tả');
      return;
    }

    Alert.alert(
      'Xác nhận thêm checkpoint',
      `Địa điểm: ${formData.location}\nLoại: ${formData.checkpointType}\nMô tả: ${formData.description}`,
      [
        {text: 'Hủy', style: 'cancel'},
        {
          text: 'Xác nhận',
          onPress: () => {
            addCheckpointMutation.mutate({
              location: formData.location,
              checkpointType: formData.checkpointType,
              description: formData.description,
              qualityCheckPassed: formData.qualityCheckPassed,
            });
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <Header title="Thêm Checkpoint" onBack={() => navigation.goBack()} />

      <ScrollView style={styles.content}>
        {/* Record Info */}
        <Card style={styles.recordCard}>
          <View style={styles.recordHeader}>
            <Icon name="file-document" size={24} color="#10b981" />
            <View style={styles.recordHeaderText}>
              <Text style={styles.recordTitle}>Bản ghi</Text>
              <Text style={styles.recordBatch}>{batchNumber}</Text>
            </View>
          </View>
        </Card>

        {/* Form */}
        <Card style={styles.formCard}>
          <Text style={styles.formTitle}>Thông tin Checkpoint</Text>

          {/* Location */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Địa điểm *</Text>
            <TextInput
              style={styles.input}
              placeholder="VD: Nhà máy chế biến ABC, Hà Nội"
              value={formData.location}
              onChangeText={(text) => setFormData({...formData, location: text})}
            />
          </View>

          {/* Checkpoint Type */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Loại checkpoint *</Text>
            <View style={styles.typeGrid}>
              {CHECKPOINT_TYPES.map((type) => (
                <View
                  key={type.value}
                  style={[
                    styles.typeOption,
                    formData.checkpointType === type.value && styles.typeOptionActive,
                  ]}
                  onTouchEnd={() => setFormData({...formData, checkpointType: type.value})}>
                  <Text style={styles.typeOptionText}>{type.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Description */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Mô tả *</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Nhập mô tả chi tiết về checkpoint này..."
              value={formData.description}
              onChangeText={(text) => setFormData({...formData, description: text})}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          {/* Quality Check */}
          <View style={styles.qualityCheck}>
            <View style={styles.qualityCheckLeft}>
              <Icon
                name={formData.qualityCheckPassed ? 'check-circle' : 'close-circle'}
                size={24}
                color={formData.qualityCheckPassed ? '#10b981' : '#ef4444'}
              />
              <Text style={styles.qualityCheckLabel}>Đạt kiểm định chất lượng</Text>
            </View>
            <View
              style={[
                styles.switch,
                formData.qualityCheckPassed && styles.switchActive,
              ]}
              onTouchEnd={() =>
                setFormData({
                  ...formData,
                  qualityCheckPassed: !formData.qualityCheckPassed,
                })
              }>
              <View
                style={[
                  styles.switchThumb,
                  formData.qualityCheckPassed && styles.switchThumbActive,
                ]}
              />
            </View>
          </View>

          {/* Submit Button */}
          <Button
            title="✓ Thêm Checkpoint"
            onPress={handleSubmit}
            loading={addCheckpointMutation.isPending}
            style={styles.submitButton}
            icon="plus-circle"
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
  recordCard: {
    marginBottom: 16,
  },
  recordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recordHeaderText: {
    marginLeft: 12,
  },
  recordTitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  recordBatch: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10b981',
    marginTop: 2,
  },
  formCard: {
    marginBottom: 16,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 20,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1f2937',
    backgroundColor: '#ffffff',
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e5e7eb',
  },
  typeOptionActive: {
    backgroundColor: '#d1fae5',
    borderColor: '#10b981',
  },
  typeOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1f2937',
    backgroundColor: '#ffffff',
    minHeight: 100,
  },
  qualityCheck: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  qualityCheckLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  qualityCheckLabel: {
    marginLeft: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  switch: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#d1d5db',
    padding: 2,
    justifyContent: 'center',
  },
  switchActive: {
    backgroundColor: '#10b981',
  },
  switchThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffffff',
  },
  switchThumbActive: {
    alignSelf: 'flex-end',
  },
  submitButton: {
    backgroundColor: '#10b981',
  },
});

export default AddCheckpointScreen;