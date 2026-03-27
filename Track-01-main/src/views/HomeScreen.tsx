import React from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useQuery} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {AppKitButton} from '@reown/appkit-ethers-react-native';

import {useWallet} from '../contexts/WalletContext';
import {getDashboardStats, QUERY_KEYS} from '../service/farm_contract';
import {Loading, ErrorView, Card} from '../components/Common';

const HomeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const {isConnected, walletProvider, address, isReady, isInitializing, error: walletError} = useWallet();

  // ✅ CRITICAL FIX: Thêm điều kiện address phải có
  const shouldFetchData = isConnected && !!address && !!walletProvider && isReady;

  const {data: stats, isLoading, error, refetch} = useQuery({
    queryKey: QUERY_KEYS.dashboardStats,
    queryFn: () => getDashboardStats(walletProvider!),
    enabled: shouldFetchData, // ✅ Chỉ fetch khi CÓ địa chỉ ví
    retry: 1,
    retryDelay: 2000,
    staleTime: 30000,
    refetchOnMount: true,
  });

  const StatCard = ({icon, title, value, color, onPress}: any) => (
    <TouchableOpacity style={[styles.statCard, {borderLeftColor: color}]} onPress={onPress}>
      <Icon name={icon} size={32} color={color} />
      <View style={styles.statContent}>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statTitle}>{title}</Text>
      </View>
    </TouchableOpacity>
  );

  const QuickActionButton = ({icon, title, onPress, color}: any) => (
    <TouchableOpacity style={styles.quickAction} onPress={onPress}>
      <View style={[styles.quickActionIcon, {backgroundColor: color + '20'}]}>
        <Icon name={icon} size={28} color={color} />
      </View>
      <Text style={styles.quickActionText}>{title}</Text>
    </TouchableOpacity>
  );

  // ❌ Chưa kết nối wallet HOẶC chưa có address
  if (!isConnected || !address) {
    return (
      <View style={styles.container}>
        <View style={styles.connectContainer}>
          <Icon name="wallet" size={64} color="#10b981" />
          <Text style={styles.connectTitle}>Chào mừng đến LUMI</Text>
          <Text style={styles.connectSubtitle}>
            Vui lòng kết nối ví để sử dụng ứng dụng
          </Text>
          {isConnected && !address && (
            <Text style={[styles.connectSubtitle, {color: '#f59e0b', marginTop: 8}]}>
              Đang đợi xác nhận từ ví...
            </Text>
          )}
          <AppKitButton balance="show" />
        </View>
      </View>
    );
  }

  // ⏳ Đang khởi tạo provider
  if (isInitializing) {
    return (
      <View style={styles.container}>
        <View style={styles.connectContainer}>
          <ActivityIndicator size="large" color="#10b981" />
          <Text style={styles.connectSubtitle}>
            Đang kết nối với blockchain...
          </Text>
        </View>
      </View>
    );
  }

  // ❌ Lỗi wallet
  if (walletError) {
    return (
      <View style={styles.container}>
        <View style={styles.connectContainer}>
          <Icon name="alert-circle" size={64} color="#ef4444" />
          <Text style={styles.connectTitle}>Lỗi kết nối</Text>
          <Text style={styles.connectSubtitle}>{walletError}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => refetch()}
          >
            <Text style={styles.retryButtonText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ⏳ Đang load dữ liệu
  if (isLoading) return <Loading />;
  
  // ❌ Lỗi khi load stats
  if (error) return <ErrorView message="Không thể tải thống kê" onRetry={() => refetch()} />;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl 
          refreshing={isLoading} 
          onRefresh={() => refetch()}
          tintColor="#10b981"
        />
      }
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Xin chào 👋</Text>
          <Text style={styles.address}>{address?.slice(0, 10)}...{address?.slice(-8)}</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
          <Icon name="account-circle" size={40} color="#10b981" />
        </TouchableOpacity>
      </View>

      <Card style={styles.banner}>
        <View style={styles.bannerContent}>
          <Text style={styles.bannerTitle}>🌾 LUMI </Text>
          <Text style={styles.bannerSubtitle}>Hệ thống truy xuất nguồn gốc hàng hóa</Text>
        </View>
        <TouchableOpacity
          style={styles.scanButton}
          onPress={() => navigation.navigate('Scanner')}
        >
          <Icon name="qrcode-scan" size={24} color="#ffffff" />
          <Text style={styles.scanButtonText}>Quét QR</Text>
        </TouchableOpacity>
      </Card>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Thống kê tổng quan</Text>
        <View style={styles.statsGrid}>
          <StatCard
            icon="view-grid"
            title="Danh mục"
            value={stats?.totalCategories || 0}
            color="#3b82f6"
            onPress={() => navigation.navigate('Categories')}
          />
          <StatCard
            icon="package-variant"
            title="Sản phẩm"
            value={stats?.totalProducts || 0}
            color="#10b981"
            onPress={() => navigation.navigate('Products')}
          />
          <StatCard
            icon="map-marker-path"
            title="Truy xuất"
            value={stats?.totalTraceabilityRecords || 0}
            color="#f59e0b"
            onPress={() => navigation.navigate('Traceability')}
          />
          <StatCard
            icon="check-decagram"
            title="Đã xác minh"
            value={stats?.verifiedRecords || 0}
            color="#8b5cf6"
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Thao tác nhanh</Text>
        <View style={styles.quickActionsGrid}>
          <QuickActionButton
            icon="plus-circle"
            title="Tạo sản phẩm"
            color="#10b981"
            onPress={() => navigation.navigate('Products', {screen: 'CreateProduct'})}
          />
          <QuickActionButton
            icon="qrcode"
            title="Quét mã QR"
            color="#3b82f6"
            onPress={() => navigation.navigate('Scanner')}
          />
          <QuickActionButton
            icon="magnify"
            title="Tìm kiếm"
            color="#f59e0b"
            onPress={() => navigation.navigate('Search')}
          />
          <QuickActionButton
            icon="chart-box"
            title="Dashboard"
            color="#8b5cf6"
            onPress={() => navigation.navigate('Dashboard')}
          />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Sản phẩm mới nhất</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Products')}>
            <Text style={styles.seeAll}>Xem tất cả →</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  connectContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  connectTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
    marginTop: 24,
    marginBottom: 8,
  },
  connectSubtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 32,
  },
  retryButton: {
    backgroundColor: '#10b981',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#ffffff',
  },
  greeting: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
  },
  address: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  banner: {
    margin: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#10b981',
    padding: 20,
  },
  bannerContent: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#ffffff',
  },
  bannerSubtitle: {
    fontSize: 14,
    color: '#ffffff',
    marginTop: 4,
    opacity: 0.9,
  },
  scanButton: {
    backgroundColor: '#059669',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  scanButtonText: {
    color: '#ffffff',
    fontWeight: '600',
    marginLeft: 8,
  },
  section: {
    padding: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 16,
  },
  seeAll: {
    fontSize: 14,
    color: '#10b981',
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statContent: {
    marginLeft: 12,
    flex: 1,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
  },
  statTitle: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickAction: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    textAlign: 'center',
  },
});

export default HomeScreen;