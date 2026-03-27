import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  TextInput,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useQuery} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {useWallet} from '../contexts/WalletContext';
import {getActiveCategories, QUERY_KEYS} from '../service/farm_contract';
import {Loading, ErrorView, Header, CategoryCard, EmptyState} from '../components/Common';

export const CategoriesScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const {walletProvider, isConnected, address} = useWallet();
  const [searchQuery, setSearchQuery] = useState('');

  const {data: categories, isLoading, error, refetch} = useQuery({
    queryKey: QUERY_KEYS.activeCategories,
    queryFn: () => getActiveCategories(walletProvider!),
    enabled: isConnected && !!address && !!walletProvider,
  });

  const filteredCategories = categories?.filter(cat =>
    cat.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isConnected || !address) {
    return (
      <View style={styles.container}>
        <Header title="Danh mục" />
        <EmptyState
          icon="wallet"
          message="Vui lòng kết nối ví để xem danh mục"
        />
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title="Danh mục" />
        <Loading />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Header title="Danh mục" />
        <ErrorView message="Không thể tải danh mục" onRetry={() => refetch()} />
      </View>
    );
  }
 // ✅ Handler để navigate đến CreateCategory
  const handleCreateCategory = () => {
    console.log('📱 Navigating to CreateCategory...');
    navigation.navigate('CreateCategory');
  };

  if (!isConnected || !address) {
    return (
      <View style={styles.container}>
        <Header title="Danh mục" />
        <EmptyState
          icon="wallet"
          message="Vui lòng kết nối ví để xem danh mục"
        />
      </View>
    );
  }
  return (
    <View style={styles.container}>
      <Header
        title="Danh mục"
        rightAction={{
          icon: 'plus',
          onPress: () => navigation.navigate('CreateCategory'), // ✅ Navigate to CreateCategory
        }}
      />
      
      <View style={styles.searchContainer}>
        <Icon name="magnify" size={20} color="#6b7280" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm kiếm danh mục..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Icon name="close-circle" size={20} color="#6b7280" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl 
            refreshing={isLoading} 
            onRefresh={() => refetch()}
            tintColor="#10b981"
          />
        }
      >
        {filteredCategories && filteredCategories.length > 0 ? (
          <View style={styles.categoryGrid}>
            {filteredCategories.map((category) => (
              <CategoryCard
                key={category.categoryId}
                category={category}
                onPress={() =>
                  navigation.navigate('CategoryDetail', {categoryId: category.categoryId})
                }
              />
            ))}
          </View>
        ) : (
          <EmptyState
            icon="view-grid-outline"
            message={searchQuery ? 'Không tìm thấy danh mục' : 'Chưa có danh mục nào'}
            action={handleCreateCategory}
            actionText="Tạo danh mục đầu tiên"
          />
        )}
      </ScrollView>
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

export default CategoriesScreen;