import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
  Image,
  ScrollView,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Icon wrapper để tránh lỗi TypeScript
const VectorIcon: React.FC<{
  name: string;
  size: number;
  color: string;
  style?: ViewStyle | TextStyle;
}> = (props) => {
  const IconComp = Icon as any;
  return <IconComp {...props} />;
};

// Button Component
interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: string;
  style?: ViewStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
}) => {
  const bgColor =
    variant === 'primary'
      ? '#10b981'
      : variant === 'danger'
      ? '#ef4444'
      : '#6b7280';

  return (
    <TouchableOpacity
      style={[
        styles.button,
        {backgroundColor: disabled ? '#d1d5db' : bgColor},
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}>
      {loading ? (
        <ActivityIndicator color="#ffffff" />
      ) : (
        <View style={styles.buttonContent}>
          {icon && <VectorIcon name={icon} size={20} color="#ffffff" style={styles.buttonIcon} />}
          <Text style={styles.buttonText}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

// Card Component
interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
}

export const Card: React.FC<CardProps> = ({children, style, onPress}) => {
  if (onPress) {
    return (
      <TouchableOpacity style={[styles.card, style]} onPress={onPress}>
        {children}
      </TouchableOpacity>
    );
  }
  
  return (
    <View style={[styles.card, style]}>
      {children}
    </View>
  );
};

// Loading Component
export const Loading: React.FC<{size?: 'small' | 'large'; color?: string}> = ({
  size = 'large',
  color = '#10b981',
}) => (
  <View style={styles.loadingContainer}>
    <ActivityIndicator size={size} color={color} />
    <Text style={styles.loadingText}>Đang tải...</Text>
  </View>
);

// Error Component
export const ErrorView: React.FC<{message: string; onRetry?: () => void}> = ({
  message,
  onRetry,
}) => (
  <View style={styles.errorContainer}>
    <VectorIcon name="alert-circle" size={48} color="#ef4444" />
    <Text style={styles.errorText}>{message}</Text>
    {onRetry && (
      <Button title="Thử lại" onPress={onRetry} variant="secondary" />
    )}
  </View>
);

// Empty State Component
export const EmptyState: React.FC<{icon: string; message: string; action?: () => void; actionText?: string}> = ({
  icon,
  message,
  action,
  actionText,
}) => (
  <View style={styles.emptyContainer}>
    <VectorIcon name={icon} size={64} color="#9ca3af" />
    <Text style={styles.emptyText}>{message}</Text>
    {action && actionText && (
      <Button title={actionText} onPress={action} style={{marginTop: 16}} />
    )}
  </View>
);

// Product Card Component
interface ProductCardProps {
  product: any;
  onPress: () => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({product, onPress}) => (
  <Card onPress={onPress} style={styles.productCard}>
    <Image
      source={{uri: product.thumbnailUrl || 'https://via.placeholder.com/150'}}
      style={styles.productImage}
    />
    <View style={styles.productInfo}>
      <Text style={styles.productName} numberOfLines={2}>
        {product.name}
      </Text>
      <Text style={styles.productBrand} numberOfLines={1}>
        {product.brand}
      </Text>
      <View style={styles.productFooter}>
        <Text style={styles.productPrice}>
          {Number(product.basePrice).toLocaleString('vi-VN')} VND
        </Text>
        <View style={styles.productStock}>
          <VectorIcon
            name={product.stock > 0 ? 'check-circle' : 'close-circle'}
            size={16}
            color={product.stock > 0 ? '#10b981' : '#ef4444'}
          />
          <Text style={styles.stockText}>
            {product.stock > 0 ? `Còn ${product.stock}` : 'Hết hàng'}
          </Text>
        </View>
      </View>
    </View>
  </Card>
);

// Category Card Component
interface CategoryCardProps {
  category: any;
  onPress: () => void;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({category, onPress}) => (
  <Card onPress={onPress} style={styles.categoryCard}>
    <Image
      source={{uri: category.imageUrl || 'https://via.placeholder.com/100'}}
      style={styles.categoryImage}
    />
    <Text style={styles.categoryName} numberOfLines={2}>
      {category.name}
    </Text>
    <Text style={styles.categoryCount}>{category.productCount} sản phẩm</Text>
  </Card>
);

// Input Field Component
interface InputFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric' | 'email-address';
  error?: string;
}

export const InputField: React.FC<InputFieldProps> = ({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  keyboardType = 'default',
  error,
}) => (
  <View style={styles.inputContainer}>
    <Text style={styles.inputLabel}>{label}</Text>
    <View style={[styles.input, error ? styles.inputError : undefined]}>
      <Text
        style={styles.inputText}
        onPress={() => {}}
        // Note: In real app, use TextInput from react-native
      >
        {value || placeholder}
      </Text>
    </View>
    {error && <Text style={styles.errorTextSmall}>{error}</Text>}
  </View>
);

// Header Component
interface HeaderProps {
  title: string;
  onBack?: () => void;
  rightAction?: {
    icon: string;
    onPress: () => void;
  };
}

export const Header: React.FC<HeaderProps> = ({title, onBack, rightAction}) => (
  <View style={styles.header}>
    {onBack && (
      <TouchableOpacity onPress={onBack} style={styles.headerButton}>
        <VectorIcon name="arrow-left" size={24} color="#1f2937" />
      </TouchableOpacity>
    )}
    <Text style={styles.headerTitle}>{title}</Text>
    {rightAction ? (
      <TouchableOpacity onPress={rightAction.onPress} style={styles.headerButton}>
        <VectorIcon name={rightAction.icon} size={24} color="#1f2937" />
      </TouchableOpacity>
    ) : (
      <View style={{width: 40}} />
    )}
  </View>
);

const styles = StyleSheet.create({
  button: {
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  buttonIcon: {
    marginRight: 8,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6b7280',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    color: '#ef4444',
    textAlign: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  productCard: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  productImage: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  productInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
  },
  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  productBrand: {
    fontSize: 14,
    color: '#6b7280',
  },
  productFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  productPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10b981',
  },
  productStock: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stockText: {
    marginLeft: 4,
    fontSize: 12,
    color: '#6b7280',
  },
  categoryCard: {
    width: '48%',
    marginBottom: 12,
    alignItems: 'center',
  },
  categoryImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 8,
  },
  categoryName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    textAlign: 'center',
  },
  categoryCount: {
    fontSize: 12,
    color: '#6b7280',
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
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
    backgroundColor: '#ffffff',
  },
  inputError: {
    borderColor: '#ef4444',
  },
  inputText: {
    fontSize: 16,
    color: '#1f2937',
  },
  errorTextSmall: {
    fontSize: 12,
    color: '#ef4444',
    marginTop: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
});