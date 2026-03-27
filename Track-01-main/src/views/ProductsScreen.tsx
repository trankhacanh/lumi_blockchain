import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  TextInput,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useQuery} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {useWallet} from '../contexts/WalletContext';
import {getActiveCategories, getAllProducts, QUERY_KEYS} from '../service/farm_contract';
import {Loading, ErrorView, Header, CategoryCard, ProductCard, EmptyState} from '../components/Common';


// PRODUCTS SCREEN
export const ProductsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const {walletProvider, isConnected} = useWallet();
  const [searchQuery, setSearchQuery] = useState('');

  const {data: products, isLoading, error, refetch} = useQuery({
    queryKey: QUERY_KEYS.products,
    queryFn: () => getAllProducts(walletProvider!),
    enabled: isConnected && !!walletProvider,
  });

  const filteredProducts = products?.filter(product =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.sku.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isConnected) {
    return (
      <View style={styles.container}>
        <Header title="Sản phẩm" />
        <EmptyState icon="wallet" message="Vui lòng kết nối ví để xem sản phẩm" />
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title="Sản phẩm" />
        <Loading />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Header title="Sản phẩm" />
        <ErrorView message="Không thể tải sản phẩm" onRetry={() => refetch()} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header
        title="Sản phẩm"
        rightAction={{
          icon: 'plus',
          onPress: () => navigation.navigate('CreateProduct')
        }}
      />

      <View style={styles.searchContainer}>
        <Icon name="magnify" size={20} color="#6b7280" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm sản phẩm theo tên, SKU..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Icon name="close-circle" size={20} color="#6b7280" />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => item.productId.toString()}
        renderItem={({item}) => (
          <ProductCard
            product={item}
            onPress={() => navigation.navigate('ProductDetail', {productId: item.productId})}
          />
        )}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={() => refetch()} />}
        ListEmptyComponent={
          <EmptyState
            icon="package-variant-closed"
            message={searchQuery ? 'Không tìm thấy sản phẩm' : 'Chưa có sản phẩm nào'}
            action={() => navigation.navigate('CreateProduct')}
            actionText="Tạo sản phẩm mới"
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    margin: 16,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 16,
    color: '#1f2937',
  },
  content: {
    padding: 16,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
});

export default ProductsScreen;