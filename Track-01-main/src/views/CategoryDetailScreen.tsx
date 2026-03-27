import React from 'react';
import {View, Text, StyleSheet, FlatList, Image} from 'react-native';
import {useRoute, useNavigation} from '@react-navigation/native';
import {useQuery} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {useWallet} from '../contexts/WalletContext';
import {
  getCategory,
  getProductsByCategoryFromMarketplace,
  QUERY_KEYS,
} from '../service/farm_contract';
import {Loading, ErrorView, Header, Card, ProductCard, EmptyState} from '../components/Common';

const CategoryDetailScreen: React.FC = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const {categoryId} = route.params;
  const {walletProvider, isConnected} = useWallet();

  // Fetch category details
  const {data: category, isLoading: categoryLoading} = useQuery({
    queryKey: QUERY_KEYS.category(categoryId),
    queryFn: () => getCategory(walletProvider!, categoryId),
    enabled: isConnected && !!walletProvider,
  });

  // Fetch products in this category
  const {
    data: productsData,
    isLoading: productsLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: QUERY_KEYS.productsByCategoryMarketplace(categoryId),
    queryFn: () => getProductsByCategoryFromMarketplace(walletProvider!, categoryId),
    enabled: isConnected && !!walletProvider,
  });

  if (!isConnected) {
    return (
      <View style={styles.container}>
        <Header title="Chi tiết danh mục" onBack={() => navigation.goBack()} />
        <ErrorView message="Vui lòng kết nối ví" />
      </View>
    );
  }

  if (categoryLoading || productsLoading) {
    return (
      <View style={styles.container}>
        <Header title="Chi tiết danh mục" onBack={() => navigation.goBack()} />
        <Loading />
      </View>
    );
  }

  if (error || !category) {
    return (
      <View style={styles.container}>
        <Header title="Chi tiết danh mục" onBack={() => navigation.goBack()} />
        <ErrorView message="Không thể tải thông tin danh mục" onRetry={() => refetch()} />
      </View>
    );
  }

  const products = productsData?.products || [];

  return (
    <View style={styles.container}>
      <Header
        title={category.name}
        onBack={() => navigation.goBack()}
        rightAction={{
          icon: 'pencil',
          onPress: () => {
            // Navigate to edit category screen
            console.log('Edit category');
          },
        }}
      />

      <View style={styles.headerSection}>
        <Image
          source={{uri: category.imageUrl || 'https://via.placeholder.com/400'}}
          style={styles.categoryImage}
        />
        <Card style={styles.categoryInfo}>
          <Text style={styles.categoryName}>{category.name}</Text>
          <Text style={styles.categoryDescription}>{category.description}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Icon name="package-variant" size={20} color="#10b981" />
              <Text style={styles.statValue}>{category.productCount}</Text>
              <Text style={styles.statLabel}>Sản phẩm</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <Icon
                name={category.isActive ? 'check-circle' : 'close-circle'}
                size={20}
                color={category.isActive ? '#10b981' : '#ef4444'}
              />
              <Text style={styles.statValue}>{category.isActive ? 'Hoạt động' : 'Tạm dừng'}</Text>
              <Text style={styles.statLabel}>Trạng thái</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <Icon name="calendar" size={20} color="#6b7280" />
              <Text style={styles.statValue}>
                {new Date(category.createdAt * 1000).toLocaleDateString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                })}
              </Text>
              <Text style={styles.statLabel}>Ngày tạo</Text>
            </View>
          </View>
        </Card>
      </View>

      <View style={styles.productsSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Sản phẩm trong danh mục</Text>
          <View style={styles.productCount}>
            <Text style={styles.productCountText}>{products.length} sản phẩm</Text>
          </View>
        </View>

        {products.length > 0 ? (
          <FlatList
            data={products}
            keyExtractor={(item) => item.productId.toString()}
            renderItem={({item}) => (
              <ProductCard
                product={item}
                onPress={() =>
                  navigation.navigate('Products', {
                    screen: 'ProductDetail',
                    params: {productId: item.productId},
                  })
                }
              />
            )}
            contentContainerStyle={styles.productsList}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <EmptyState
            icon="package-variant-closed"
            message="Chưa có sản phẩm nào trong danh mục này"
            action={() =>
              navigation.navigate('Products', {
                screen: 'CreateProduct',
                params: {categoryId: categoryId},
              })
            }
            actionText="Thêm sản phẩm"
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  headerSection: {
    backgroundColor: '#ffffff',
  },
  categoryImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  categoryInfo: {
    margin: 16,
    marginTop: -40,
    borderRadius: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  categoryName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 8,
  },
  categoryDescription: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#e5e7eb',
  },
  productsSection: {
    flex: 1,
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  productCount: {
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  productCountText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
  },
  productsList: {
    paddingBottom: 16,
  },
});

export default CategoryDetailScreen;