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

interface ErrorResponse {
  message: string;
}

interface OtpResponse {
  message: string;
}

const ForgotPassword: React.FC = () => {
  const [step, setStep] = useState<number>(1); // 1: email, 2: OTP, 3: new password
  const [email, setEmail] = useState<string>("");
  const [otp, setOtp] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const navigation = useNavigation<any>();

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^\S+@\S+\.\S+$/;
    return emailRegex.test(email);
  };

  // Step 1: Send OTP
  const handleSendOTP = async (): Promise<void> => {
    if (!email.trim()) {
      Alert.alert("Error", "Please enter your email");
      return;
    }

    if (!validateEmail(email)) {
      Alert.alert("Error", "Please enter a valid email address");
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post<OtpResponse>(
        `${severUrl}/api/auth/sendOtp`,
        { email: email.trim().toLowerCase() }
      );

      Alert.alert(
        "Success",
        response.data.message || "OTP has been sent to your email",
        [{ text: "OK", onPress: () => setStep(2) }]
      );
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      console.error("Send OTP error:", axiosError.response?.data);
      
      const errorMessage = axiosError.response?.data?.message || 
                          "Cannot send OTP. Please check your email.";
      Alert.alert("Error", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOTP = async (): Promise<void> => {
    if (!otp.trim()) {
      Alert.alert("Error", "Please enter OTP code");
      return;
    }

    if (otp.length !== 4) {
      Alert.alert("Error", "OTP must be 4 digits");
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post<OtpResponse>(
        `${severUrl}/api/auth/verifyOtp`,
        {
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
        }
      );

      Alert.alert(
        "Success",
        response.data.message || "OTP verified successfully!",
        [{ text: "OK", onPress: () => setStep(3) }]
      );
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      console.error("Verify OTP error:", axiosError.response?.data);
      
      const errorMessage = axiosError.response?.data?.message || 
                          "Invalid OTP or OTP has expired.";
      Alert.alert("Error", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Reset Password
  const handleResetPassword = async (): Promise<void> => {
    if (!newPassword.trim()) {
      Alert.alert("Error", "Please enter new password");
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert("Error", "Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post<OtpResponse>(
        `${severUrl}/api/auth/resetPassword`,
        {
          email: email.trim().toLowerCase(),
          password: newPassword,
        }
      );

      Alert.alert(
        "Success",
        response.data.message || "Password reset successfully!",
        [
          {
            text: "OK",
            onPress: () => navigation.navigate("Signin"),
          },
        ]
      );
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      console.error("Reset password error:", axiosError.response?.data);
      
      const errorMessage = axiosError.response?.data?.message || 
                          "Cannot reset password. Please try again.";
      Alert.alert("Error", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const getStepTitle = (): string => {
    switch (step) {
      case 1:
        return "Forgot Password?";
      case 2:
        return "Enter OTP Code";
      case 3:
        return "Reset Password";
      default:
        return "";
    }
  };

  const getStepDescription = (): string => {
    switch (step) {
      case 1:
        return "Enter your email to receive OTP code";
      case 2:
        return `OTP code has been sent to ${email}`;
      case 3:
        return "Enter your new password";
      default:
        return "";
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
        </View>

        {/* Main Card */}
        <View style={styles.card}>
          {/* Icon */}
          <View style={styles.iconContainer}>
            <Icon name="lock-closed" size={50} color="#10b981" />
          </View>

          {/* Title */}
          <Text style={styles.title}>{getStepTitle()}</Text>
          <Text style={styles.description}>{getStepDescription()}</Text>

          {/* Step 1: Email Input */}
          {step === 1 && (
            <>
              <TextInput
                style={styles.input}
                placeholder="Enter your email"
                placeholderTextColor="#9CA3AF"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
              />
              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleSendOTP}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.buttonText}>Send OTP</Text>
                )}
              </TouchableOpacity>
            </>
          )}

          {/* Step 2: OTP Input */}
          {step === 2 && (
            <>
              <TextInput
                style={styles.input}
                placeholder="Enter 4-digit OTP"
                placeholderTextColor="#9CA3AF"
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={4}
                editable={!loading}
              />
              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleVerifyOTP}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.buttonText}>Verify OTP</Text>
                )}
              </TouchableOpacity>

              {/* Resend OTP */}
              <TouchableOpacity
                style={styles.resendButton}
                onPress={() => {
                  setOtp("");
                  setStep(1);
                }}
                disabled={loading}
              >
                <Text style={styles.resendText}>Resend OTP</Text>
              </TouchableOpacity>
            </>
          )}

          {/* Step 3: New Password Input */}
          {step === 3 && (
            <>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="New password (min 6 characters)"
                  placeholderTextColor="#9CA3AF"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
                <TouchableOpacity
                  style={styles.eyeIcon}
                  onPress={() => setShowPassword(!showPassword)}
                  disabled={loading}
                >
                  <Icon
                    name={showPassword ? "eye-off" : "eye"}
                    size={20}
                    color="#9CA3AF"
                  />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleResetPassword}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.buttonText}>Reset Password</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Back to Login */}
        <View style={styles.backContainer}>
          <TouchableOpacity
            onPress={() => navigation.navigate("Signin")}
            disabled={loading}
          >
            <Text style={styles.backText}>Back to Login</Text>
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
    marginBottom: 40,
  },
  logo: {
    fontSize: 48,
    fontWeight: "700",
    color: "#ffffff",
    fontFamily: "System",
  },
  card: {
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    borderWidth: 1,
    borderColor: "#374151",
    borderRadius: 12,
    padding: 24,
    marginBottom: 16,
  },
  iconContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#ffffff",
    textAlign: "center",
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
    marginBottom: 24,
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
    marginBottom: 16,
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
  button: {
    backgroundColor: "#10b981",
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  resendButton: {
    marginTop: 16,
    alignItems: "center",
  },
  resendText: {
    color: "#10b981",
    fontSize: 14,
    fontWeight: "600",
  },
  backContainer: {
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    borderWidth: 1,
    borderColor: "#374151",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
  },
  backText: {
    color: "#10b981",
    fontSize: 14,
    fontWeight: "600",
  },
});

export default ForgotPassword;