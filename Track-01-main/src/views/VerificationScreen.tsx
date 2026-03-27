import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {useRoute, useNavigation} from '@react-navigation/native';
import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {useWallet} from '../contexts/WalletContext';
import {
  getTraceabilityRecord,
  verifyTraceabilityRecord,
  getVerificationHistory,
  QUERY_KEYS,
} from '../service/farm_contract';
import {Loading, ErrorView, Header, Card, Button} from '../components/Common';

// ✅ Types - SIMPLIFIED for current contract
interface VerificationFormData {
  notes: string;
}

// ✅ Verification Log type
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

export const VerificationScreen: React.FC = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const {recordId, batchNumber} = route.params;
  const {walletProvider, address} = useWallet();
  const queryClient = useQueryClient();

  // ✅ States - SIMPLIFIED
  const [formData, setFormData] = useState<VerificationFormData>({
    notes: '',
  });
  const [showHistory, setShowHistory] = useState(false);

  // ✅ Query record details
  const {data: record, isLoading: recordLoading} = useQuery({
    queryKey: QUERY_KEYS.traceabilityRecord(recordId),
    queryFn: () => getTraceabilityRecord(walletProvider!, recordId),
    enabled: !!walletProvider && !!recordId,
    structuralSharing: false, // ✅ FIX: Tắt structural sharing để tránh lỗi BigInt
  });

  // ✅ Query verification history
  const {data: history, isLoading: historyLoading} = useQuery<VerificationLog[]>({
    queryKey: QUERY_KEYS.verificationHistory(String(recordId)),
    queryFn: () => getVerificationHistory(walletProvider!, recordId),
    enabled: showHistory && !!walletProvider,
    structuralSharing: false, // ✅ FIX: Tắt structural sharing
  });

  // ✅ Verify mutation
  const verifyMutation = useMutation({
    mutationFn: (data: any) => verifyTraceabilityRecord(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.traceabilityRecord(recordId),
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.verificationHistory(String(recordId)),
      });
      Alert.alert('Thành công', 'Đã kiểm định bản ghi!', [
        {text: 'OK', onPress: () => navigation.goBack()},
      ]);
    },
    onError: (error: any) => {
      Alert.alert('Lỗi', error.message || 'Không thể kiểm định');
    },
  });

  // ✅ Handle verify - SIMPLIFIED for current contract
  const handleVerify = () => {
    if (!formData.notes.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập ghi chú kiểm định');
      return;
    }

    // ✅ Kiểm tra có checkpoint chưa
    if (!record.checkpointCount || record.checkpointCount === 0) {
      Alert.alert(
        '⚠️ Không thể kiểm định',
        'Bản ghi này chưa có checkpoint nào. Vui lòng thêm ít nhất 1 checkpoint trước khi kiểm định.',
        [
          {text: 'OK', style: 'default'},
        ],
      );
      return;
    }

    Alert.alert(
      'Xác nhận kiểm định',
      `Bạn có chắc muốn PHÊ DUYỆT bản ghi này?\n\n✓ ${record.checkpointCount} checkpoint đã được ghi nhận`,
      [
        {text: 'Hủy', style: 'cancel'},
        {
          text: 'Xác nhận',
          onPress: () => {
            console.log('🔍 Verify params:', {
              recordKey: recordId,
              notes: formData.notes,
              checkpointCount: record.checkpointCount,
            });

            verifyMutation.mutate({
              recordKey: recordId,  // ✅ Contract nhận recordId (uint256)
              notes: formData.notes,
              walletProvider,
            });
          },
        },
      ],
    );
  };

  if (recordLoading) {
    return (
      <View style={styles.container}>
        <Header title="Kiểm định truy xuất" onBack={() => navigation.goBack()} />
        <Loading />
      </View>
    );
  }

  if (!record) {
    return (
      <View style={styles.container}>
        <Header title="Kiểm định truy xuất" onBack={() => navigation.goBack()} />
        <ErrorView message="Không tìm thấy bản ghi" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Kiểm định truy xuất" onBack={() => navigation.goBack()} />

      <ScrollView style={styles.content}>
        {/* ✅ RECORD INFO */}
        <Card style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <Icon name="clipboard-check" size={32} color="#10b981" />
            <View style={styles.infoHeaderText}>
              <Text style={styles.infoTitle}>Thông tin bản ghi</Text>
              <Text style={styles.infoBatch}>Batch: {record.batchNumber}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Sản phẩm ID</Text>
              <Text style={styles.infoValue}>{record.productId}</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Xuất xứ</Text>
              <Text style={styles.infoValue}>{record.origin}</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Nhà sản xuất</Text>
              <Text style={styles.infoValue}>{record.manufacturer}</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Ngày sản xuất</Text>
              <Text style={styles.infoValue}>
                {new Date(record.manufacturingTimestamp * 1000).toLocaleDateString('vi-VN')}
              </Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Số checkpoint</Text>
              <Text style={[
                styles.infoValue,
                record.checkpointCount === 0 && styles.infoValueWarning
              ]}>
                {record.checkpointCount} {record.checkpointCount === 0 && '⚠️'}
              </Text>
            </View>
          </View>

          {/* Current Status */}
          <View style={styles.statusContainer}>
            <Text style={styles.statusLabel}>Trạng thái hiện tại:</Text>
            <View
              style={[
                styles.statusBadge,
                record.isVerified ? styles.statusVerified : styles.statusPending,
              ]}>
              <Icon
                name={record.isVerified ? 'check-circle' : 'clock-outline'}
                size={16}
                color={record.isVerified ? '#10b981' : '#f59e0b'}
              />
              <Text
                style={[
                  styles.statusText,
                  record.isVerified ? styles.statusTextVerified : styles.statusTextPending,
                ]}>
                {record.isVerified ? 'Đã kiểm định' : 'Chờ kiểm định'}
              </Text>
            </View>
          </View>
        </Card>

        {/* ✅ VERIFICATION FORM - SIMPLIFIED */}
        <Card style={styles.formCard}>
          <Text style={styles.formTitle}>Thực hiện kiểm định</Text>

          {/* ⚠️ Warning nếu chưa có checkpoint */}
          {(!record.checkpointCount || record.checkpointCount === 0) && (
            <View style={styles.warningBox}>
              <Icon name="alert-circle" size={24} color="#f59e0b" />
              <View style={styles.warningBoxText}>
                <Text style={styles.warningTitle}>Chưa thể kiểm định</Text>
                <Text style={styles.warningMessage}>
                  Bản ghi này chưa có checkpoint nào. Vui lòng thêm checkpoint trước khi kiểm định.
                </Text>
                <TouchableOpacity
                  style={styles.addCheckpointButton}
                  onPress={() => navigation.navigate('AddCheckpoint', {recordId, batchNumber})}>
                  <Icon name="plus-circle" size={20} color="#10b981" />
                  <Text style={styles.addCheckpointButtonText}>Thêm Checkpoint ngay</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Notes */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Ghi chú kiểm định *</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Nhập ghi chú về quá trình kiểm định, kết quả đánh giá...

VD: 
- Đã kiểm tra chứng nhận xuất xứ
- Sản phẩm đạt tiêu chuẩn an toàn thực phẩm
- Xác nhận thông tin nhà sản xuất chính xác"
              value={formData.notes}
              onChangeText={(text) => setFormData({notes: text})}
              multiline
              numberOfLines={6}
              textAlignVertical="top"
            />
            <Text style={styles.helperText}>
              ⚠️ Ghi chú sẽ được lưu trên blockchain và không thể chỉnh sửa
            </Text>
          </View>

          {/* Verifier Info */}
          <View style={styles.verifierInfo}>
            <Icon name="account-check" size={20} color="#6b7280" />
            <View style={styles.verifierInfoText}>
              <Text style={styles.verifierLabel}>Người kiểm định</Text>
              <Text style={styles.verifierAddress}>
                {address?.slice(0, 10)}...{address?.slice(-8)}
              </Text>
            </View>
          </View>

          {/* Action Button - CHỈ CÒN NÚT PHÊ DUYỆT */}
          <Button
            title="✅ Phê duyệt và Kiểm định"
            onPress={handleVerify}
            loading={verifyMutation.isPending}
            disabled={!record.checkpointCount || record.checkpointCount === 0}
            style={
              (!record.checkpointCount || record.checkpointCount === 0)
                ? styles.buttonDisabled
                : styles.approveButton
            }
            icon="check-bold"
          />
          
          <Text style={styles.noteText}>
            💡 Contract hiện tại chỉ hỗ trợ phê duyệt (verify). 
            {'\n'}Để từ chối, vui lòng liên hệ admin để unverify.
          </Text>
        </Card>

        {/* ✅ VERIFICATION HISTORY */}
        <Card style={styles.historyCard}>
          <TouchableOpacity
            style={styles.historyHeader}
            onPress={() => setShowHistory(!showHistory)}>
            <View style={styles.historyHeaderLeft}>
              <Icon name="history" size={24} color="#10b981" />
              <Text style={styles.historyTitle}>Lịch sử kiểm định</Text>
            </View>
            <Icon
              name={showHistory ? 'chevron-up' : 'chevron-down'}
              size={24}
              color="#6b7280"
            />
          </TouchableOpacity>

          {showHistory && (
            <>
              {historyLoading ? (
                <Loading />
              ) : history && history.length > 0 ? (
                <View style={styles.historyList}>
                  {history.map((log, index) => (
                    <View key={index} style={styles.historyItem}>
                      <View style={styles.historyDot} />
                      <View style={styles.historyContent}>
                        <View style={styles.historyItemHeader}>
                          <Text style={styles.historyStatus}>{log.status}</Text>
                          <Text style={styles.historyTime}>
                            {new Date(log.timestamp * 1000).toLocaleString('vi-VN')}
                          </Text>
                        </View>
                        <Text style={styles.historyVerifier}>
                          {log.verifier.slice(0, 10)}...{log.verifier.slice(-8)}
                        </Text>
                        {log.notes && (
                          <Text style={styles.historyNotes}>{log.notes}</Text>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.emptyHistory}>Chưa có lịch sử kiểm định</Text>
              )}
            </>
          )}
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
  
  // Info Card
  infoCard: {
    marginBottom: 16,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  infoHeaderText: {
    marginLeft: 12,
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  infoBatch: {
    fontSize: 18,
    fontWeight: '700',
    color: '#10b981',
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#e5e7eb',
    marginBottom: 16,
  },
  infoGrid: {
    gap: 12,
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  infoLabel: {
    fontSize: 14,
    color: '#6b7280',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  infoValueWarning: {
    color: '#f59e0b',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusVerified: {
    backgroundColor: '#d1fae5',
  },
  statusPending: {
    backgroundColor: '#fef3c7',
  },
  statusText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
  },
  statusTextVerified: {
    color: '#10b981',
  },
  statusTextPending: {
    color: '#f59e0b',
  },

  // Form Card
  formCard: {
    marginBottom: 16,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 20,
  },
  warningBox: {
    flexDirection: 'row',
    backgroundColor: '#fffbeb',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
    marginBottom: 20,
  },
  warningBoxText: {
    marginLeft: 12,
    flex: 1,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400e',
    marginBottom: 4,
  },
  warningMessage: {
    fontSize: 13,
    color: '#78350f',
    lineHeight: 18,
  },
  addCheckpointButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#10b981',
  },
  addCheckpointButtonText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1f2937',
    backgroundColor: '#ffffff',
    minHeight: 140,
  },
  helperText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 8,
    fontStyle: 'italic',
  },
  verifierInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
  },
  verifierInfoText: {
    marginLeft: 12,
  },
  verifierLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  verifierAddress: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 2,
    fontFamily: 'monospace',
  },
  approveButton: {
    backgroundColor: '#10b981',
  },
  buttonDisabled: {
    backgroundColor: '#9ca3af',
    opacity: 0.6,
  },
  noteText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 12,
    padding: 12,
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#f59e0b',
  },

  // History Card
  historyCard: {
    marginBottom: 16,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyTitle: {
    marginLeft: 12,
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  historyList: {
    marginTop: 20,
  },
  historyItem: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  historyDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10b981',
    marginTop: 4,
    marginRight: 12,
  },
  historyContent: {
    flex: 1,
  },
  historyItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  historyStatus: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  historyTime: {
    fontSize: 12,
    color: '#9ca3af',
  },
  historyVerifier: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
    fontFamily: 'monospace',
  },
  historyNotes: {
    fontSize: 14,
    color: '#374151',
    marginTop: 4,
  },
  emptyHistory: {
    textAlign: 'center',
    color: '#9ca3af',
    marginTop: 20,
    fontSize: 14,
  },
});

export default VerificationScreen;