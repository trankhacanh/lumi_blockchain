import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import axios, { AxiosError } from "axios";
import Icon from "react-native-vector-icons/Ionicons";
import { severUrl } from "../App";
import { useAuth } from "../contexts/AuthContext";
import auth from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

interface SignInResponse {
  message: string;
  user: {
    _id: string;
    name: string;
    username: string;
    email: string;
    profileImage?: string;
    bio?: string;
  };
}

interface SignInProps {
  onSwitchToSignup?: () => void;
}

const ADMIN_CREDENTIALS = {
  username: 'admin',
  password: 'admin123',
  userData: {
    id: 'admin-001',
    username: 'admin',
    email: 'admin@lumi.com',
    name: 'Administrator',
    role: 'admin' as const,
  },
};

// Cấu hình Google Sign In
GoogleSignin.configure({
  webClientId: '891381421878-m0h10d2rn5d3r8o2cpb7f69sb427pais.apps.googleusercontent.com', // Lấy từ google-services.json
});

const Signin: React.FC<SignInProps> = ({ onSwitchToSignup }) => {
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [googleLoading, setGoogleLoading] = useState<boolean>(false);
  const navigation = useNavigation<any>();
  const { login } = useAuth();

  // Đăng nhập bằng Email/Password thông thường
  const handleLogin = async (): Promise<void> => {
    if (!username || !password) {
      Alert.alert("Lỗi", "Vui lòng nhập username và mật khẩu");
      return;
    }

    setLoading(true);
    try {
      // Kiểm tra admin
      if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
        console.log("✅ Đăng nhập admin thành công");
        await login(ADMIN_CREDENTIALS.userData, null);
        
        Alert.alert(
          "Chào mừng Admin",
          "Bạn đã đăng nhập với quyền quản trị viên",
          [{
            text: "OK",
            onPress: () => {
              navigation.reset({
                index: 0,
                routes: [{name: 'MainTabs'}],
              });
            },
          }]
        );
        return;
      }

      // Đăng nhập API thông thường
      const response = await axios.post<SignInResponse>(
        `${severUrl}/api/auth/signin`,
        {
          username: username.trim().toLowerCase(),
          password: password,
        }
      );

      const userData = {
        id: response.data.user._id,
        username: response.data.user.username,
        email: response.data.user.email,
        name: response.data.user.name,
        role: 'user' as const,
        profileImage: response.data.user.profileImage,
        bio: response.data.user.bio,
      };

      await login(userData, null);

      Alert.alert(
        "Thành công",
        `Chào mừng trở lại, ${response.data.user.name}!`,
        [{
          text: "OK",
          onPress: () => {
            navigation.reset({
              index: 0,
              routes: [{name: 'MainTabs'}],
            });
          },
        }]
      );

    } catch (error) {
      const axiosError = error as AxiosError<any>;
      console.error("❌ Lỗi đăng nhập:", axiosError.response?.data || axiosError.message);
      
      const errorMessage = axiosError.response?.data?.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.";
      Alert.alert("Đăng nhập thất bại", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // ✅ Đăng nhập bằng Google với Firebase
  // ✅ Đăng nhập bằng Google với Firebase
const handleGoogleSignIn = async (): Promise<void> => {
  setGoogleLoading(true);
  try {
    console.log('🚀 Bắt đầu đăng nhập Google...');

    // Kiểm tra Google Play Services
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

    // Đăng nhập Google - CẬP NHẬT PHẦN NÀY
    const signInResult = await GoogleSignin.signIn();
    
    // Lấy idToken từ signInResult
    const idToken = signInResult.data?.idToken;
    
    if (!idToken) {
      throw new Error('Không thể lấy ID Token từ Google');
    }
    
    console.log('✅ Đã lấy ID Token từ Google');

    // Tạo credential từ Google ID token
    const googleCredential = auth.GoogleAuthProvider.credential(idToken);

    // Đăng nhập Firebase với Google credential
    const userCredential = await auth().signInWithCredential(googleCredential);
    const firebaseUser = userCredential.user;

    console.log('✅ Đăng nhập Firebase thành công:', firebaseUser.email);

    // Tạo user data
    const userData = {
      id: firebaseUser.uid,
      username: firebaseUser.email?.split('@')[0] || 'user',
      email: firebaseUser.email || '',
      name: firebaseUser.displayName || firebaseUser.email || 'User',
      role: 'user' as const,
      profileImage: firebaseUser.photoURL || undefined,
    };

    await login(userData, null);

    Alert.alert(
      "Thành công",
      `Chào mừng, ${userData.name}!`,
      [{
        text: "OK",
        onPress: () => {
          navigation.reset({
            index: 0,
            routes: [{name: 'MainTabs'}],
          });
        },
      }]
    );

  } catch (error: any) {
    console.error("❌ Lỗi Google Sign In:", error);
    
    if (error.code === 'auth/account-exists-with-different-credential') {
      Alert.alert("Lỗi", "Tài khoản này đã tồn tại với phương thức đăng nhập khác");
    } else if (error.code === 'auth/invalid-credential') {
      Alert.alert("Lỗi", "Thông tin đăng nhập không hợp lệ");
    } else if (error.code === 'SIGN_IN_CANCELLED') {
      console.log('Người dùng hủy đăng nhập');
    } else {
      Alert.alert("Lỗi", "Đăng nhập Google thất bại. Vui lòng thử lại.");
    }
  } finally {
    setGoogleLoading(false);
  }
};

  return (
    <ScrollView 
      style={styles.container} 
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.content}>
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Text style={styles.logo}>LUMI</Text>
          <Text style={styles.subtitle}>Chào mừng trở lại</Text>
        </View>

  

        {/* Form đăng nhập */}
        <View style={styles.formContainer}>
          <TextInput
            style={styles.input}
            placeholder="Username hoặc Email"
            placeholderTextColor="#9CA3AF"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading && !googleLoading}
          />

          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Mật khẩu"
              placeholderTextColor="#9CA3AF"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading && !googleLoading}
            />
            <TouchableOpacity
              style={styles.eyeIcon}
              onPress={() => setShowPassword(!showPassword)}
              disabled={loading || googleLoading}
            >
              <Icon
                name={showPassword ? "eye-off" : "eye"}
                size={20}
                color="#9CA3AF"
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.forgotPasswordContainer}
            onPress={() => navigation.navigate("ForgotPassword")}
            disabled={loading || googleLoading}
          >
            <Text style={styles.forgotPasswordText}>Quên mật khẩu?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.loginButton, loading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={loading || googleLoading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={styles.loginButtonText}>Đăng nhập</Text>
            )}
          </TouchableOpacity>

          {/* Đường phân cách */}
          <View style={styles.dividerContainer}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>HOẶC</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Nút đăng nhập Google */}
          <TouchableOpacity
            style={[styles.googleButton, googleLoading && styles.googleButtonDisabled]}
            onPress={handleGoogleSignIn}
            disabled={loading || googleLoading}
          >
            {googleLoading ? (
              <ActivityIndicator size="small" color="#1F2937" />
            ) : (
              <>
                <Icon name="logo-google" size={20} color="#DB4437" />
                <Text style={styles.googleButtonText}>Tiếp tục với Google</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Đăng ký */}
        <View style={styles.signupContainer}>
          <Text style={styles.signupText}>Chưa có tài khoản? </Text>
          <TouchableOpacity 
            onPress={() => {
              if (onSwitchToSignup) {
                onSwitchToSignup();
              } else {
                navigation.navigate("SignUp");
              }
            }}
            disabled={loading || googleLoading}
          >
            <Text style={styles.signupLink}>Đăng ký</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 40,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  logo: {
    fontSize: 48,
    fontWeight: "700",
    color: "#ffffff",
    marginBottom: 8,
    fontFamily: "System",
  },
  subtitle: {
    color: "#9CA3AF",
    fontSize: 16,
    textAlign: "center",
  },
  adminInfoContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderWidth: 1,
    borderColor: "#10b981",
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
  },
  adminInfoText: {
    color: "#10b981",
    fontSize: 12,
    marginLeft: 8,
    flex: 1,
  },
  formContainer: {
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    borderWidth: 1,
    borderColor: "#374151",
    borderRadius: 12,
    padding: 24,
    marginBottom: 16,
  },
  input: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#374151",
    borderRadius: 8,
    color: "#ffffff",
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
    fontSize: 16,
  },
  passwordContainer: {
    position: "relative",
    marginBottom: 12,
  },
  passwordInput: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#374151",
    borderRadius: 8,
    color: "#ffffff",
    paddingHorizontal: 16,
    paddingVertical: 14,
    paddingRight: 50,
    fontSize: 16,
  },
  eyeIcon: {
    position: "absolute",
    right: 16,
    top: 14,
  },
  forgotPasswordContainer: {
    alignSelf: "flex-end",
    marginBottom: 20,
  },
  forgotPasswordText: {
    color: "#10b981",
    fontSize: 14,
    fontWeight: "600",
  },
  loginButton: {
    backgroundColor: "#10b981",
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 16,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#374151",
  },
  dividerText: {
    color: "#9CA3AF",
    fontSize: 14,
    marginHorizontal: 12,
  },
  googleButton: {
    backgroundColor: "#ffffff",
    borderRadius: 8,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  googleButtonDisabled: {
    opacity: 0.6,
  },
  googleButtonText: {
    color: "#1F2937",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    borderWidth: 1,
    borderColor: "#374151",
    borderRadius: 12,
    paddingVertical: 16,
  },
  signupText: {
    color: "#9CA3AF",
    fontSize: 14,
  },
  signupLink: {
    color: "#10b981",
    fontSize: 14,
    fontWeight: "600",
  },
});

export default Signin;