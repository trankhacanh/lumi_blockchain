import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {useRoute, useNavigation} from '@react-navigation/native';
import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {AppKitButton} from '@reown/appkit-ethers-react-native';

import {useWallet} from '../contexts/WalletContext';
import {
  getTraceabilityRecord,
  getAllCheckpoints,
  createTraceabilityRecord,
  searchProducts,
  getDashboardStats,
  QUERY_KEYS,
} from '../service/farm_contract';
import {Loading, ErrorView, Header, Card, Button, ProductCard, EmptyState} from '../components/Common';



// DASHBOARD SCREEN
export const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const {walletProvider, isConnected} = useWallet();

  const {data: stats, isLoading} = useQuery({
    queryKey: QUERY_KEYS.dashboardStats,
    queryFn: () => getDashboardStats(walletProvider!),
    enabled: isConnected && !!walletProvider,
  });

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title="Dashboard" onBack={() => navigation.goBack()} />
        <Loading />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Dashboard" onBack={() => navigation.goBack()} />
      <ScrollView style={styles.content}>
        <Card style={styles.statCard}>
          <Text style={styles.statTitle}>Tổng quan hệ thống</Text>
          <View style={styles.statGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats?.totalCategories || 0}</Text>
              <Text style={styles.statLabel}>Danh mục</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats?.totalProducts || 0}</Text>
              <Text style={styles.statLabel}>Sản phẩm</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats?.totalTraceabilityRecords || 0}</Text>
              <Text style={styles.statLabel}>Bản ghi truy xuất</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats?.verifiedRecords || 0}</Text>
              <Text style={styles.statLabel}>Đã xác minh</Text>
            </View>
          </View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  batchNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#d1fae5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  verifiedText: {
    marginLeft: 6,
    fontSize: 12,
    fontWeight: '600',
    color: '#10b981',
  },
  recordInfo: {
    gap: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  infoSubValue: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  checkpointsCard: {
    marginBottom: 16,
  },
  checkpointsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  checkpointCount: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkpointCountText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
  },
  checkpointItem: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  timeline: {
    width: 40,
    alignItems: 'center',
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10b981',
    zIndex: 1,
  },
  timelineDotFirst: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: '#e5e7eb',
    marginTop: 4,
  },
  checkpointContent: {
    flex: 1,
  },
  checkpointLocation: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  checkpointType: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 2,
  },
  checkpointTime: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 4,
  },
  checkpointDesc: {
    fontSize: 14,
    color: '#374151',
    marginTop: 6,
  },
  qualityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#d1fae5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  qualityText: {
    marginLeft: 6,
    fontSize: 12,
    fontWeight: '600',
    color: '#10b981',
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
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1f2937',
    backgroundColor: '#ffffff',
  },
  searchBox: {
    flexDirection: 'row',
    margin: 16,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#ffffff',
  },
  searchButton: {
    backgroundColor: '#10b981',
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  statCard: {
    marginBottom: 16,
  },
  statTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 16,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statItem: {
    width: '48%',
    backgroundColor: '#f3f4f6',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 32,
    fontWeight: '700',
    color: '#10b981',
  },
  statLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  profileCard: {
    alignItems: 'center',
    marginBottom: 16,
  },
  profileAddress: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 12,
  },
  menuCard: {
    marginBottom: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  menuText: {
    marginLeft: 16,
    fontSize: 16,
    color: '#1f2937',
  },
});

export default DashboardScreen;