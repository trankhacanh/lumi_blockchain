import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Alert,
  FlatList,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useMutation, useQuery} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
// Note: Install react-native-qrcode-scanner for actual QR scanning
// import QRCodeScanner from 'react-native-qrcode-scanner';

import {useWallet} from '../contexts/WalletContext';
import {
  scanProductQRCodeFromMarketplace,
  viewProductByQRCode,
  getAllTraceabilityRecords,
  QUERY_KEYS,
} from '../service/farm_contract';
import {Loading, ErrorView, Header, Card, Button, EmptyState} from '../components/Common';


// TRACEABILITY SCREEN
export const TraceabilityScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const {walletProvider, isConnected} = useWallet();

  const {data: records, isLoading, error, refetch} = useQuery({
    queryKey: QUERY_KEYS.allTraceabilityRecords,
    queryFn: () => getAllTraceabilityRecords(walletProvider!),
    enabled: isConnected && !!walletProvider,
  });

  const TraceabilityCard = ({record}: any) => (
    <Card
      style={styles.traceCard}
      onPress={() =>
        navigation.navigate('TraceabilityDetail', {recordId: record.recordId})
      }
    >
      <View style={styles.traceHeader}>
        <View>
          <Text style={styles.traceBatch}>Batch: {record.batchNumber}</Text>
          <Text style={styles.traceOrigin}>{record.origin}</Text>
        </View>
        {record.isVerified && (
          <View style={styles.verifiedBadge}>
            <Icon name="check-decagram" size={24} color="#10b981" />
          </View>
        )}
      </View>

      <View style={styles.traceInfo}>
        <View style={styles.traceItem}>
          <Icon name="factory" size={16} color="#6b7280" />
          <Text style={styles.traceText}>{record.manufacturer}</Text>
        </View>
        <View style={styles.traceItem}>
          <Icon name="map-marker" size={16} color="#6b7280" />
          <Text style={styles.traceText}>{record.checkpointCount} điểm kiểm tra</Text>
        </View>
      </View>
    </Card>
  );

  if (!isConnected) {
    return (
      <View style={styles.container}>
        <Header title="Truy xuất nguồn gốc" />
        <EmptyState
          icon="wallet"
          message="Vui lòng kết nối ví để xem thông tin truy xuất"
        />
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title="Truy xuất nguồn gốc" />
        <Loading />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Header title="Truy xuất nguồn gốc" />
        <ErrorView message="Không thể tải dữ liệu truy xuất" onRetry={() => refetch()} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header
        title="Truy xuất nguồn gốc"
        rightAction={{
          icon: 'plus',
          onPress: () => navigation.navigate('CreateTraceability')
        }}
      />

      <FlatList
        data={records}
        keyExtractor={(item) => item.recordId.toString()}
        renderItem={({item}) => <TraceabilityCard record={item} />}
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          <EmptyState
            icon="map-marker-path"
            message="Chưa có bản ghi truy xuất nào"
            action={() => navigation.navigate('CreateTraceability')}
            actionText="Tạo bản ghi mới"
          />
        }
      />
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
  marker: {
    borderColor: '#10b981',
    borderWidth: 2,
  },
  camera: {
    height: '100%',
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
  },
  traceabilityText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
  },
  content: {
    padding: 16,
  },
  traceCard: {
    marginBottom: 12,
  },
  traceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  traceBatch: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
  },
  traceOrigin: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  verifiedBadge: {
    backgroundColor: '#d1fae5',
    borderRadius: 20,
    padding: 4,
  },
  traceInfo: {
    gap: 8,
  },
  traceItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  traceText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#6b7280',
  },
});

export default TraceabilityScreen;