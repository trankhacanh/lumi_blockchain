import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  Linking,
} from 'react-native';
import {useRoute, useNavigation} from '@react-navigation/native';
import {useQuery} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {useWallet} from '../contexts/WalletContext';
import {
  getTraceabilityRecord,
  getAllCheckpoints,
  QUERY_KEYS,
} from '../service/farm_contract';
import {Loading, ErrorView, Header, Card, Button, EmptyState} from '../components/Common';

// ✅ Type Definitions
interface TraceabilityRecord {
  recordId: number;
  productId: number;
  batchNumber: string;
  origin: string;
  farmName: string;
  farmAddress: string;
  manufacturer: string;
  manufacturingTimestamp: number;
  expiryTimestamp: number;
  isVerified: boolean;
}

interface SupplyChainCheckpoint {
  checkpointId: number | string;
  recordId: number;
  location: string;
  gpsCoordinates?: string;
  checkpointType: string;
  description?: string;
  handler?: string;
  handlerContact?: string;
  temperature?: string;
  humidity?: string;
  storageConditions?: string;
  documentUrls?: string[];
  documentTypes?: string[];
  documentHash?: string;
  verifiedBy?: string;
  timestamp: number;
  qualityCheckPassed: boolean;
  qualityNotes?: string;
  notes?: string;
}

export const TraceabilityDetailScreen: React.FC = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const {recordId} = route.params;
  const {walletProvider, isConnected} = useWallet();

  // ✅ States cho filtering và modal
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<SupplyChainCheckpoint | null>(null);
  const [filterType, setFilterType] = useState<string>('all');
  const [showDetailModal, setShowDetailModal] = useState(false);

  const {data: record, isLoading: recordLoading} = useQuery<TraceabilityRecord>({
    queryKey: QUERY_KEYS.traceabilityRecord(recordId),
    queryFn: () => getTraceabilityRecord(walletProvider!, recordId),
    enabled: isConnected && !!walletProvider,
  });

  const {data: checkpoints, isLoading: checkpointsLoading} = useQuery<SupplyChainCheckpoint[]>({
    queryKey: QUERY_KEYS.checkpoints(recordId),
    queryFn: () => getAllCheckpoints(walletProvider!, recordId),
    enabled: isConnected && !!walletProvider,
  });

  // ✅ Filter checkpoints by type
  const filteredCheckpoints = React.useMemo(() => {
    if (!checkpoints) return [];
    if (filterType === 'all') return checkpoints;
    return checkpoints.filter((cp) => cp.checkpointType === filterType);
  }, [checkpoints, filterType]);

  // ✅ Get unique checkpoint types
  const checkpointTypes = React.useMemo(() => {
    if (!checkpoints) return ['all'];
    const types = new Set(checkpoints.map((cp) => cp.checkpointType));
    return ['all', ...Array.from(types)];
  }, [checkpoints]);

  // ✅ Handle checkpoint detail
  const handleCheckpointPress = (checkpoint: SupplyChainCheckpoint) => {
    setSelectedCheckpoint(checkpoint);
    setShowDetailModal(true);
  };

  // ✅ Open document
  const handleOpenDocument = (url: string) => {
    Linking.openURL(url).catch(() => {
      Alert.alert('Lỗi', 'Không thể mở tài liệu');
    });
  };

  // ✅ Export timeline as text
  const handleExportTimeline = () => {
    if (!checkpoints || checkpoints.length === 0) {
      Alert.alert('Thông báo', 'Chưa có dữ liệu để xuất');
      return;
    }

    let timeline = `LỊCH SỬ CHUỖI CUNG ỨNG\n`;
    timeline += `Batch: ${record?.batchNumber}\n`;
    timeline += `Sản phẩm ID: ${record?.productId}\n`;
    timeline += `Xuất xứ: ${record?.origin}\n\n`;
    timeline += `─────────────────────────────\n\n`;

    checkpoints.forEach((cp, index) => {
      timeline += `${index + 1}. ${cp.location}\n`;
      timeline += `   Loại: ${cp.checkpointType}\n`;
      timeline += `   Thời gian: ${new Date(cp.timestamp * 1000).toLocaleString('vi-VN')}\n`;
      if (cp.handler) timeline += `   Người xử lý: ${cp.handler}\n`;
      if (cp.temperature) timeline += `   Nhiệt độ: ${cp.temperature}\n`;
      if (cp.humidity) timeline += `   Độ ẩm: ${cp.humidity}\n`;
      if (cp.description) timeline += `   Mô tả: ${cp.description}\n`;
      timeline += `   Kiểm định: ${cp.qualityCheckPassed ? '✓ Đạt' : '✗ Không đạt'}\n\n`;
    });

    Alert.alert('Xuất Timeline', timeline, [
      {text: 'Đóng'},
      {text: 'Copy', onPress: () => {
        // In real app, use Clipboard.setString(timeline)
        Alert.alert('Đã copy!');
      }},
    ]);
  };

  if (!isConnected) {
    return (
      <View style={styles.container}>
        <Header title="Chi tiết truy xuất" onBack={() => navigation.goBack()} />
        <ErrorView message="Vui lòng kết nối ví" />
      </View>
    );
  }

  if (recordLoading || checkpointsLoading) {
    return (
      <View style={styles.container}>
        <Header title="Chi tiết truy xuất" onBack={() => navigation.goBack()} />
        <Loading />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Chi tiết truy xuất" onBack={() => navigation.goBack()} />

      <ScrollView style={styles.content}>
        {/* ✅ RECORD INFO CARD */}
        <Card style={styles.recordCard}>
          <View style={styles.recordHeader}>
            <Text style={styles.batchNumber}>Batch: {record?.batchNumber}</Text>
            {record?.isVerified && (
              <View style={styles.verifiedBadge}>
                <Icon name="check-decagram" size={24} color="#10b981" />
                <Text style={styles.verifiedText}>Đã xác minh</Text>
              </View>
            )}
          </View>

          {/* ✅ VERIFY BUTTON */}
          {!record?.isVerified && (
            <Button
              title="Kiểm định bản ghi"
              onPress={() => navigation.navigate('Verification', {
                recordId,
                batchNumber: record?.batchNumber,
              })}
              icon="clipboard-check"
              style={{marginBottom: 16, backgroundColor: '#3b82f6'}}
            />
          )}

          <View style={styles.recordInfo}>
            <View style={styles.infoRow}>
              <Icon name="map-marker" size={20} color="#10b981" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Xuất xứ</Text>
                <Text style={styles.infoValue}>{record?.origin}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Icon name="barn" size={20} color="#10b981" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Trang trại</Text>
                <Text style={styles.infoValue}>{record?.farmName}</Text>
                <Text style={styles.infoSubValue}>{record?.farmAddress}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Icon name="factory" size={20} color="#10b981" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Nhà sản xuất</Text>
                <Text style={styles.infoValue}>{record?.manufacturer}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Icon name="calendar" size={20} color="#10b981" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Ngày sản xuất</Text>
                <Text style={styles.infoValue}>
                  {new Date(record?.manufacturingTimestamp * 1000).toLocaleDateString('vi-VN')}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Icon name="calendar-alert" size={20} color="#ef4444" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Hạn sử dụng</Text>
                <Text style={styles.infoValue}>
                  {new Date(record?.expiryTimestamp * 1000).toLocaleDateString('vi-VN')}
                </Text>
              </View>
            </View>
          </View>
        </Card>

        {/* ✅ FILTER & EXPORT BAR */}
        <Card style={styles.filterCard}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {checkpointTypes.map((type) => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.filterChip,
                  filterType === type && styles.filterChipActive,
                ]}
                onPress={() => setFilterType(type)}>
                <Text
                  style={[
                    styles.filterChipText,
                    filterType === type && styles.filterChipTextActive,
                  ]}>
                  {type === 'all' ? 'Tất cả' : type}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          
          <TouchableOpacity 
            style={styles.exportButton}
            onPress={handleExportTimeline}>
            <Icon name="download" size={20} color="#10b981" />
            <Text style={styles.exportButtonText}>Xuất</Text>
          </TouchableOpacity>
        </Card>

        {/* ✅ CHECKPOINTS CARD */}
        <Card style={styles.checkpointsCard}>
          <View style={styles.checkpointsHeader}>
            <View style={styles.checkpointsHeaderLeft}>
              <Text style={styles.sectionTitle}>Lịch sử chuỗi cung ứng</Text>
              <View style={styles.checkpointCount}>
                <Icon name="map-marker-path" size={20} color="#10b981" />
                <Text style={styles.checkpointCountText}>
                  {filteredCheckpoints?.length || 0} điểm
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.addCheckpointButton}
              onPress={() => navigation.navigate('AddCheckpoint', {
                recordId,
                batchNumber: record?.batchNumber,
              })}>
              <Icon name="plus-circle" size={20} color="#ffffff" />
              <Text style={styles.addCheckpointButtonText}>Thêm</Text>
            </TouchableOpacity>
          </View>

          {filteredCheckpoints && filteredCheckpoints.length > 0 ? (
            filteredCheckpoints.map((checkpoint, index) => (
              <TouchableOpacity
                key={String(checkpoint.checkpointId)}
                style={styles.checkpointItem}
                onPress={() => handleCheckpointPress(checkpoint)}>
                <View style={styles.timeline}>
                  <View style={[styles.timelineDot, index === 0 && styles.timelineDotFirst]} />
                  {index < filteredCheckpoints.length - 1 && <View style={styles.timelineLine} />}
                </View>
                <View style={styles.checkpointContent}>
                  <View style={styles.checkpointHeader}>
                    <Text style={styles.checkpointLocation}>{checkpoint.location}</Text>
                    <Icon name="chevron-right" size={20} color="#9ca3af" />
                  </View>
                  <Text style={styles.checkpointType}>{checkpoint.checkpointType}</Text>
                  <Text style={styles.checkpointTime}>
                    {new Date(checkpoint.timestamp * 1000).toLocaleString('vi-VN')}
                  </Text>
                  
                  {/* ✅ Quick info */}
                  <View style={styles.quickInfo}>
                    {checkpoint.temperature && (
                      <View style={styles.quickInfoItem}>
                        <Icon name="thermometer" size={14} color="#6b7280" />
                        <Text style={styles.quickInfoText}>{checkpoint.temperature}</Text>
                      </View>
                    )}
                    {checkpoint.humidity && (
                      <View style={styles.quickInfoItem}>
                        <Icon name="water-percent" size={14} color="#6b7280" />
                        <Text style={styles.quickInfoText}>{checkpoint.humidity}</Text>
                      </View>
                    )}
                    {checkpoint.handler && (
                      <View style={styles.quickInfoItem}>
                        <Icon name="account" size={14} color="#6b7280" />
                        <Text style={styles.quickInfoText}>{checkpoint.handler}</Text>
                      </View>
                    )}
                  </View>

                  {checkpoint.qualityCheckPassed && (
                    <View style={styles.qualityBadge}>
                      <Icon name="check-circle" size={16} color="#10b981" />
                      <Text style={styles.qualityText}>Đạt kiểm định</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <EmptyState icon="map-marker-off" message="Chưa có điểm kiểm tra nào" />
          )}
        </Card>
      </ScrollView>

      {/* ✅ CHECKPOINT DETAIL MODAL */}
      <Modal
        visible={showDetailModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowDetailModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chi tiết điểm kiểm tra</Text>
              <TouchableOpacity onPress={() => setShowDetailModal(false)}>
                <Icon name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {selectedCheckpoint && (
                <>
                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Địa điểm</Text>
                    <Text style={styles.detailValue}>{selectedCheckpoint.location}</Text>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Loại</Text>
                    <Text style={styles.detailValue}>{selectedCheckpoint.checkpointType}</Text>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Thời gian</Text>
                    <Text style={styles.detailValue}>
                      {new Date(selectedCheckpoint.timestamp * 1000).toLocaleString('vi-VN')}
                    </Text>
                  </View>

                  {selectedCheckpoint.gpsCoordinates && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Tọa độ GPS</Text>
                      <Text style={styles.detailValue}>{selectedCheckpoint.gpsCoordinates}</Text>
                    </View>
                  )}

                  {selectedCheckpoint.handler && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Người xử lý</Text>
                      <Text style={styles.detailValue}>{selectedCheckpoint.handler}</Text>
                      {selectedCheckpoint.handlerContact && (
                        <Text style={styles.detailSubValue}>{selectedCheckpoint.handlerContact}</Text>
                      )}
                    </View>
                  )}

                  {selectedCheckpoint.temperature && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Nhiệt độ</Text>
                      <Text style={styles.detailValue}>{selectedCheckpoint.temperature}</Text>
                    </View>
                  )}

                  {selectedCheckpoint.humidity && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Độ ẩm</Text>
                      <Text style={styles.detailValue}>{selectedCheckpoint.humidity}</Text>
                    </View>
                  )}

                  {selectedCheckpoint.storageConditions && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Điều kiện lưu trữ</Text>
                      <Text style={styles.detailValue}>{selectedCheckpoint.storageConditions}</Text>
                    </View>
                  )}

                  {selectedCheckpoint.description && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Mô tả</Text>
                      <Text style={styles.detailValue}>{selectedCheckpoint.description}</Text>
                    </View>
                  )}

                  {selectedCheckpoint.qualityNotes && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Ghi chú chất lượng</Text>
                      <Text style={styles.detailValue}>{selectedCheckpoint.qualityNotes}</Text>
                    </View>
                  )}

                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Trạng thái kiểm định</Text>
                    <View style={[
                      styles.statusBadge,
                      selectedCheckpoint.qualityCheckPassed ? styles.statusBadgePass : styles.statusBadgeFail
                    ]}>
                      <Icon 
                        name={selectedCheckpoint.qualityCheckPassed ? "check-circle" : "close-circle"} 
                        size={16} 
                        color={selectedCheckpoint.qualityCheckPassed ? "#10b981" : "#ef4444"} 
                      />
                      <Text style={[
                        styles.statusBadgeText,
                        selectedCheckpoint.qualityCheckPassed ? styles.statusBadgeTextPass : styles.statusBadgeTextFail
                      ]}>
                        {selectedCheckpoint.qualityCheckPassed ? 'Đạt kiểm định' : 'Không đạt'}
                      </Text>
                    </View>
                  </View>

                  {selectedCheckpoint.documentUrls && selectedCheckpoint.documentUrls.length > 0 && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Tài liệu đính kèm</Text>
                      {selectedCheckpoint.documentUrls.map((url, index) => (
                        <TouchableOpacity
                          key={`doc-${index}`}
                          style={styles.documentItem}
                          onPress={() => handleOpenDocument(url)}>
                          <Icon name="file-document" size={20} color="#10b981" />
                          <Text style={styles.documentText}>
                            {selectedCheckpoint.documentTypes?.[index] || `Tài liệu ${index + 1}`}
                          </Text>
                          <Icon name="open-in-new" size={16} color="#6b7280" />
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  {selectedCheckpoint.documentHash && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Document Hash</Text>
                      <Text style={styles.hashText}>{selectedCheckpoint.documentHash}</Text>
                    </View>
                  )}
                </>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Button
                title="Đóng"
                onPress={() => setShowDetailModal(false)}
                style={styles.closeButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f9fafb'},
  content: {flex: 1, padding: 16},
  recordCard: {marginBottom: 16},
  recordHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16},
  batchNumber: {fontSize: 20, fontWeight: '700', color: '#1f2937'},
  verifiedBadge: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#d1fae5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16},
  verifiedText: {marginLeft: 6, fontSize: 12, fontWeight: '600', color: '#10b981'},
  recordInfo: {gap: 16},
  infoRow: {flexDirection: 'row', alignItems: 'flex-start'},
  infoContent: {flex: 1, marginLeft: 12},
  infoLabel: {fontSize: 12, color: '#6b7280', marginBottom: 2},
  infoValue: {fontSize: 14, fontWeight: '600', color: '#1f2937'},
  infoSubValue: {fontSize: 12, color: '#6b7280', marginTop: 2},
  
  // ✅ Filter Card
  filterCard: {marginBottom: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  filterChip: {backgroundColor: '#f3f4f6', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginRight: 8},
  filterChipActive: {backgroundColor: '#10b981'},
  filterChipText: {fontSize: 14, color: '#6b7280'},
  filterChipTextActive: {color: '#ffffff', fontWeight: '600'},
  exportButton: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#d1fae5', borderRadius: 8, marginLeft: 8},
  exportButtonText: {marginLeft: 6, fontSize: 14, fontWeight: '600', color: '#10b981'},
  
  // ✅ Checkpoints
  checkpointsCard: {marginBottom: 16},
  checkpointsHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16},
  checkpointsHeaderLeft: {flex: 1},
  sectionTitle: {fontSize: 18, fontWeight: '700', color: '#1f2937', marginBottom: 4},
  checkpointCount: {flexDirection: 'row', alignItems: 'center'},
  checkpointCountText: {marginLeft: 6, fontSize: 14, fontWeight: '600', color: '#10b981'},
  addCheckpointButton: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#10b981', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, gap: 6},
  addCheckpointButtonText: {fontSize: 14, fontWeight: '600', color: '#ffffff'},
  checkpointItem: {flexDirection: 'row', marginBottom: 16},
  timeline: {width: 40, alignItems: 'center'},
  timelineDot: {width: 12, height: 12, borderRadius: 6, backgroundColor: '#10b981', zIndex: 1},
  timelineDotFirst: {width: 16, height: 16, borderRadius: 8},
  timelineLine: {width: 2, flex: 1, backgroundColor: '#e5e7eb', marginTop: 4},
  checkpointContent: {flex: 1},
  checkpointHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  checkpointLocation: {fontSize: 16, fontWeight: '600', color: '#1f2937'},
  checkpointType: {fontSize: 14, color: '#6b7280', marginTop: 2},
  checkpointTime: {fontSize: 12, color: '#9ca3af', marginTop: 4},
  quickInfo: {flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, gap: 8},
  quickInfoItem: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#f3f4f6', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6},
  quickInfoText: {marginLeft: 4, fontSize: 12, color: '#6b7280'},
  qualityBadge: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#d1fae5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginTop: 8},
  qualityText: {marginLeft: 6, fontSize: 12, fontWeight: '600', color: '#10b981'},
  
  // ✅ Modal
  modalOverlay: {flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end'},
  modalContent: {backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%'},
  modalHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#e5e7eb'},
  modalTitle: {fontSize: 18, fontWeight: '700', color: '#1f2937'},
  modalBody: {padding: 20},
  modalFooter: {padding: 20, borderTopWidth: 1, borderTopColor: '#e5e7eb'},
  closeButton: {backgroundColor: '#6b7280'},
  
  // ✅ Detail Sections
  detailSection: {marginBottom: 20},
  detailLabel: {fontSize: 12, fontWeight: '600', color: '#6b7280', marginBottom: 6, textTransform: 'uppercase'},
  detailValue: {fontSize: 16, color: '#1f2937'},
  detailSubValue: {fontSize: 14, color: '#6b7280', marginTop: 4},
  statusBadge: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, alignSelf: 'flex-start'},
  statusBadgePass: {backgroundColor: '#d1fae5'},
  statusBadgeFail: {backgroundColor: '#fee2e2'},
  statusBadgeText: {marginLeft: 6, fontSize: 14, fontWeight: '600'},
  statusBadgeTextPass: {color: '#10b981'},
  statusBadgeTextFail: {color: '#ef4444'},
  documentItem: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#f3f4f6', padding: 12, borderRadius: 8, marginTop: 8},
  documentText: {flex: 1, marginLeft: 8, fontSize: 14, color: '#1f2937'},
  hashText: {fontSize: 12, color: '#6b7280', fontFamily: 'monospace'},
});

export default TraceabilityDetailScreen;