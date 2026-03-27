import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
  Platform,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {launchCamera, launchImageLibrary, ImagePickerResponse} from 'react-native-image-picker';

import {useWallet} from '../contexts/WalletContext';
import {createCategory, QUERY_KEYS} from '../service/farm_contract';
import {Card, Header} from '../components/Common';

const CreateCategoryScreen: React.FC = () => {
  const navigation = useNavigation();
  const {walletProvider, address} = useWallet();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    imageUrl: '',
  });

  const [imageUri, setImageUri] = useState<string | null>(null);

  // ✅ Upload image to server
  const uploadImageToServer = async (imageUri: string): Promise<string> => {
    try {
      const formData = new FormData();
      formData.append('image', {
        uri: imageUri,
        type: 'image/jpeg',
        name: 'category_image.jpg',
      } as any);

      const API_URL = Platform.OS === 'android' 
        ? 'http://10.0.2.2:8000/api/upload/image'  
        : 'http://localhost:8000/api/upload/image';

      console.log('📤 Uploading to:', API_URL);
      console.log('📸 Image URI:', imageUri);

      const response = await fetch(API_URL, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      console.log('📡 Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Server error:', errorText);
        throw new Error(`Upload failed: ${response.status}`);
      }

      const data = await response.json();
      console.log('✅ Upload response:', data);
      
      if (!data.success || !data.url) {
        throw new Error(data.message || 'Upload failed');
      }

      return data.url;
    } catch (error) {
      console.error('❌ Upload image error:', error);
      throw new Error('Không thể upload hình ảnh. Kiểm tra kết nối mạng.');
    }
  };

  // Mutation để tạo danh mục
  const createMutation = useMutation({
    mutationFn: async () => {
      if (!walletProvider) throw new Error('Chưa kết nối ví');
      
      let cloudinaryImageUrl = '';
      
      // Upload image to Cloudinary first if exists
      if (imageUri) {
        console.log('📤 Uploading image to Cloudinary...');
        cloudinaryImageUrl = await uploadImageToServer(imageUri);
        console.log('✅ Image uploaded:', cloudinaryImageUrl);
      }

      return await createCategory({
        walletProvider,
        name: formData.name,
        description: formData.description,
        imageUrl: cloudinaryImageUrl || formData.imageUrl,
      });
    },
    onSuccess: (txHash) => {
      Alert.alert(
        '✅ Thành công',
        `Đã tạo danh mục "${formData.name}"!\n\nTransaction: ${txHash.slice(0, 10)}...`,
        [
          {
            text: 'OK',
            onPress: () => {
              queryClient.invalidateQueries({queryKey: QUERY_KEYS.categories});
              queryClient.invalidateQueries({queryKey: QUERY_KEYS.activeCategories});
              navigation.goBack();
            },
          },
        ]
      );
    },
    onError: (error: any) => {
      Alert.alert('❌ Lỗi', error.message || 'Không thể tạo danh mục');
    },
  });

  // ✅ Pick image from library
  const pickImage = () => {
    const options = {
      mediaType: 'photo' as const,
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
    };

    launchImageLibrary(options, (response: ImagePickerResponse) => {
      if (response.didCancel) {
        console.log('User cancelled image picker');
      } else if (response.errorCode) {
        Alert.alert('Lỗi', `${response.errorCode}: ${response.errorMessage}`);
      } else if (response.assets && response.assets[0]) {
        const uri = response.assets[0].uri;
        if (uri) {
          setImageUri(uri);
          setFormData({...formData, imageUrl: uri});
        }
      }
    });
  };

  // ✅ Take photo from camera
  const takePhoto = () => {
    const options = {
      mediaType: 'photo' as const,
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      saveToPhotos: true,
    };

    launchCamera(options, (response: ImagePickerResponse) => {
      if (response.didCancel) {
        console.log('User cancelled camera');
      } else if (response.errorCode) {
        Alert.alert('Lỗi', `${response.errorCode}: ${response.errorMessage}`);
      } else if (response.assets && response.assets[0]) {
        const uri = response.assets[0].uri;
        if (uri) {
          setImageUri(uri);
          setFormData({...formData, imageUrl: uri});
        }
      }
    });
  };

  // ✅ Remove image
  const removeImage = () => {
    setImageUri(null);
    setFormData({...formData, imageUrl: ''});
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      Alert.alert('⚠️ Cảnh báo', 'Vui lòng nhập tên danh mục');
      return;
    }

    if (!formData.description.trim()) {
      Alert.alert('⚠️ Cảnh báo', 'Vui lòng nhập mô tả');
      return;
    }

    Alert.alert(
      '📝 Xác nhận',
      `Tạo danh mục "${formData.name}"?\n\nGiao dịch này sẽ tốn phí gas.`,
      [
        {text: 'Hủy', style: 'cancel'},
        {
          text: 'Tạo',
          onPress: () => createMutation.mutate(),
        },
      ]
    );
  };

  // Danh mục gợi ý
  const quickCategories = [
    {name: 'Rau củ quả', icon: 'carrot', description: 'Rau củ quả tươi sạch, an toàn', color: '#10b981'},
    {name: 'Trái cây', icon: 'fruit-cherries', description: 'Trái cây tươi ngon, nguồn gốc rõ ràng', color: '#f59e0b'},
    {name: 'Thịt & Hải sản', icon: 'food-steak', description: 'Thịt và hải sản tươi sống', color: '#ef4444'},
    {name: 'Sữa & Trứng', icon: 'bottle-tonic', description: 'Sản phẩm sữa và trứng sạch', color: '#3b82f6'},
    {name: 'Thực phẩm chế biến', icon: 'food', description: 'Thực phẩm đóng gói, chế biến sẵn', color: '#8b5cf6'},
    {name: 'Đồ uống', icon: 'cup', description: 'Nước giải khát, đồ uống các loại', color: '#06b6d4'},
    {name: 'Gia vị', icon: 'shaker', description: 'Gia vị, nước chấm, nước mắm', color: '#f97316'},
    {name: 'Gạo & Ngũ cốc', icon: 'grain', description: 'Gạo, ngũ cốc các loại', color: '#eab308'},
  ];

  const quickFill = (category: typeof quickCategories[0]) => {
    setFormData({
      name: category.name,
      description: category.description,
      imageUrl: formData.imageUrl, // Keep existing image
    });
  };

  return (
    <View style={styles.container}>
      <Header title="Tạo danh mục mới" onBack={() => navigation.goBack()} />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Wallet Info */}
        <Card style={styles.walletCard}>
          <View style={styles.walletInfo}>
            <Icon name="wallet" size={20} color="#10b981" />
            <View style={styles.walletText}>
              <Text style={styles.walletLabel}>Ví của bạn</Text>
              <Text style={styles.walletAddress}>
                {address?.slice(0, 10)}...{address?.slice(-8)}
              </Text>
            </View>
          </View>
        </Card>

        {/* Quick Fill Buttons */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📋 Danh mục gợi ý</Text>
          <Text style={styles.sectionSubtitle}>Chọn nhanh hoặc tự nhập bên dưới</Text>
          <View style={styles.quickGrid}>
            {quickCategories.map((cat, index) => (
              <TouchableOpacity
                key={index}
                style={[styles.quickButton, {borderColor: cat.color}]}
                onPress={() => quickFill(cat)}
              >
                <Icon name={cat.icon} size={24} color={cat.color} />
                <Text style={styles.quickButtonText}>{cat.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Form */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📝 Thông tin danh mục</Text>

          {/* Name */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Tên danh mục <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: Rau củ quả"
              value={formData.name}
              onChangeText={(text) => setFormData({...formData, name: text})}
              maxLength={50}
            />
            <Text style={styles.inputHint}>{formData.name.length}/50 ký tự</Text>
          </View>

          {/* Description */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Mô tả <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Mô tả chi tiết về danh mục..."
              value={formData.description}
              onChangeText={(text) => setFormData({...formData, description: text})}
              multiline
              numberOfLines={4}
              maxLength={200}
            />
            <Text style={styles.inputHint}>{formData.description.length}/200 ký tự</Text>
          </View>

          {/* Image Section */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Hình ảnh danh mục</Text>

            {/* Image Preview */}
            {imageUri && (
              <View style={styles.imagePreviewContainer}>
                <Image
                  source={{uri: imageUri}}
                  style={styles.imagePreview}
                  resizeMode="cover"
                />
                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={removeImage}
                >
                  <Icon name="close" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            )}

            {/* Image Buttons */}
            <View style={styles.imageButtonsContainer}>
              <TouchableOpacity
                style={styles.imageButton}
                onPress={pickImage}
                disabled={createMutation.isPending}
              >
                <Icon name="image-multiple" size={20} color="#10b981" />
                <Text style={styles.imageButtonText}>📁 Chọn từ thư viện</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.imageButton, styles.cameraButton]}
                onPress={takePhoto}
                disabled={createMutation.isPending}
              >
                <Icon name="camera" size={20} color="#fff" />
                <Text style={styles.cameraButtonText}>📷 Chụp ảnh</Text>
              </TouchableOpacity>
            </View>

            {imageUri && (
              <View style={styles.successBadge}>
                <Icon name="check-circle" size={16} color="#10b981" />
                <Text style={styles.successText}>Hình ảnh đã được chọn</Text>
              </View>
            )}

            <Text style={styles.inputHint}>
              Chọn hình ảnh đại diện cho danh mục (tùy chọn)
            </Text>
          </View>
        </View>

        {/* Preview */}
        {formData.name && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>👀 Xem trước</Text>
            <Card style={styles.previewCard}>
              {imageUri ? (
                <Image
                  source={{uri: imageUri}}
                  style={styles.previewImage}
                  resizeMode="cover"
                />
              ) : (
                <Icon name="view-grid" size={32} color="#10b981" />
              )}
              <View style={styles.previewContent}>
                <Text style={styles.previewName}>{formData.name}</Text>
                <Text style={styles.previewDescription}>
                  {formData.description || 'Chưa có mô tả'}
                </Text>
              </View>
            </Card>
          </View>
        )}

        {/* Info Box */}
        <Card style={styles.infoBox}>
          <Icon name="information" size={20} color="#3b82f6" />
          <Text style={styles.infoText}>
            Sau khi tạo, danh mục sẽ được lưu trên blockchain và không thể xóa. Bạn chỉ có thể cập nhật hoặc tạm dừng hoạt động.
          </Text>
        </Card>
      </ScrollView>

      {/* Submit Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.submitButton,
            (!formData.name || !formData.description || createMutation.isPending) &&
              styles.submitButtonDisabled,
          ]}
          onPress={handleSubmit}
          disabled={!formData.name || !formData.description || createMutation.isPending}
        >
          {createMutation.isPending ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <>
              <Icon name="check-circle" size={20} color="#ffffff" />
              <Text style={styles.submitButtonText}>Tạo danh mục</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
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
  },
  walletCard: {
    margin: 16,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#10b981',
  },
  walletInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  walletText: {
    marginLeft: 12,
  },
  walletLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  walletAddress: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 2,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 12,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickButton: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    marginBottom: 8,
  },
  quickButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginLeft: 8,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  required: {
    color: '#ef4444',
  },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1f2937',
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  inputHint: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  imagePreviewContainer: {
    position: 'relative',
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#f0f0f0',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    padding: 8,
  },
  imageButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  imageButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#10b981',
    borderRadius: 8,
    paddingVertical: 12,
    backgroundColor: '#ecfdf5',
    gap: 6,
  },
  imageButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#10b981',
  },
  cameraButton: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  cameraButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  successBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#10b981',
    gap: 6,
    marginBottom: 8,
  },
  successText: {
    fontSize: 13,
    color: '#10b981',
    fontWeight: '600',
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#10b981',
  },
  previewImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  previewContent: {
    marginLeft: 12,
    flex: 1,
  },
  previewName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
  },
  previewDescription: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  infoBox: {
    margin: 16,
    flexDirection: 'row',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#3b82f6',
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#1f2937',
    marginLeft: 8,
    lineHeight: 18,
  },
  footer: {
    padding: 16,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  submitButton: {
    backgroundColor: '#10b981',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },
  submitButtonDisabled: {
    backgroundColor: '#d1d5db',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});

export default CreateCategoryScreen;