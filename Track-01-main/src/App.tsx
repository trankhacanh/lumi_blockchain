import '@walletconnect/react-native-compat';
import React, {useEffect, useRef} from 'react';
import {Linking, SafeAreaView, StatusBar, ActivityIndicator, View} from 'react-native';
import {NavigationContainer, useNavigation} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import Clipboard from '@react-native-clipboard/clipboard';

import {
  createAppKit,
  defaultConfig,
  AppKit,
} from '@reown/appkit-ethers-react-native';

import {handleResponse} from '@coinbase/wallet-mobile-sdk';
import {ENV_PROJECT_ID} from '@env';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Screens
import SignIn from './views/SignIn';
import SignUp from './views/SignUp';
import ForgotPassword from './views/ForgotPassword'; 
import HomeScreen from './views/HomeScreen';
import CategoriesScreen from './views/CategoriesScreen';
import CreateCategoryScreen from './views/CreateCategoryScreen';
import CategoryDetailScreen from './views/CategoryDetailScreen';
import ProductsScreen from './views/ProductsScreen';
import ProductDetailScreen from './views/ProductDetailScreen';
import CreateProductScreen from './views/CreateProductScreen';
import TraceabilityScreen from './views/TraceabilityScreen';
import TraceabilityDetailScreen from './views/TraceabilityDetailScreen';
import CreateTraceabilityScreen from './views/CreateTraceabilityScreen';
import ScannerScreen from './views/ScannerScreen';
import ProfileScreen from './views/ProfileScreen';
import SearchScreen from './views/SearchScreen';
import DashboardScreen from './views/DashboardScreen';
import VerificationScreen from './views/VerificationScreen';
import AddCheckpointScreen from './views/AddCheckpointScreen';
export const severUrl = "http://10.0.2.2:8000";
import {pionechain, zerochain} from './utils/ChainUtils';
import {WalletProvider} from './contexts/WalletContext';
import {AuthProvider, useAuth} from './contexts/AuthContext';

// -------------------------------------------------------
// AppKit Config
// -------------------------------------------------------

const projectId = ENV_PROJECT_ID;
const chains = [zerochain, pionechain];

const metadata = {
  name: 'DApp LUMI',
  description: 'Ứng dụng truy xuất nguồn gốc hàng hóa',
  url: 'https://pionefarm.com',
  icons: ['https://pionefarm.com/logo.png'],
  redirect: {
    native: 'pionefarmapp://',
  },
};

const config = defaultConfig({metadata});

const clipboardClient = {
  setString: async (value: string) => {
    Clipboard.setString(value);
  },
};

const customWallets = [
  {
    id: 'com.companyname.swaptobe',
    name: 'PioneWallet',
    homepage: 'com.companyname.swaptobe',
    image_url:
      'https://raw.githubusercontent.com/kietpio/assets/refs/heads/main/ecosystem/wallet.png',
    mobile_link: 'tobewallet://',
  },
];

createAppKit({
  projectId,
  metadata,
  chains,
  defaultChain: zerochain,
  config,
  customWallets,
  clipboardClient,
  features: {
    swaps: false,
    onramp: false,
    email: false,
    socials: false,
  },
});

// -------------------------------------------------------
// Navigation
// -------------------------------------------------------

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      structuralSharing: false,
      retry: 2,
      staleTime: 1000 * 60 * 5,
    },
  },
});

// ✅ Protected Create Screen Component
function ProtectedCreateScreen({component: Component, ...props}: any) {
  const {isAdmin} = useAuth();
  const navigation = useNavigation<any>();

  useEffect(() => {
    if (!isAdmin) {
     // alert('Access Denied: Only admin can create items');
      navigation.goBack();
    }
  }, [isAdmin]);

  if (!isAdmin) {
    return null;
  }

  return <Component {...props} />;
}

// ✅ Category stack
function CategoriesStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="CategoriesList" component={CategoriesScreen} />

      <Stack.Screen
        name="CreateCategory"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      >
        {(props) => <ProtectedCreateScreen {...props} component={CreateCategoryScreen} />}
      </Stack.Screen>

      <Stack.Screen name="CategoryDetail" component={CategoryDetailScreen} />
    </Stack.Navigator>
  );
}

// Product stack
function ProductsStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="ProductsList" component={ProductsScreen} />
      <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
      
      <Stack.Screen name="CreateProduct">
        {(props) => <ProtectedCreateScreen {...props} component={CreateProductScreen} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

// Traceability stack
function TraceabilityStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="TraceabilityList" component={TraceabilityScreen} />
      <Stack.Screen name="TraceabilityDetail" component={TraceabilityDetailScreen} />
      
      <Stack.Screen name="CreateTraceability">
        {(props) => <ProtectedCreateScreen {...props} component={CreateTraceabilityScreen} />}
      </Stack.Screen>

      <Stack.Screen 
        name="Verification" 
        component={VerificationScreen}
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      
      <Stack.Screen 
        name="AddCheckpoint"
      >
        {(props) => <ProtectedCreateScreen {...props} component={AddCheckpointScreen} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

// Bottom Tabs
function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({route}) => ({
        tabBarIcon: ({focused, color, size}) => {
          const icons: Record<string, string> = {
            Home: focused ? 'home' : 'home-outline',
            Categories: focused ? 'view-grid' : 'view-grid-outline',
            Products: focused ? 'package-variant' : 'package-variant-closed',
            Scanner: 'qrcode-scan',
            Traceability: focused ? 'map-marker-path' : 'map-marker-outline',
          };

          return (
            <Icon name={icons[route.name] || 'circle'} size={size} color={color} />
          );
        },
        tabBarActiveTintColor: '#10b981',
        tabBarInactiveTintColor: 'gray',
        headerShown: false,
      })}>
      <Tab.Screen name="Home" component={HomeScreen} options={{title: 'Trang chủ'}} />
      <Tab.Screen name="Categories" component={CategoriesStack} options={{title: 'Danh mục'}} />
      <Tab.Screen name="Products" component={ProductsStack} options={{title: 'Sản phẩm'}} />
      <Tab.Screen name="Scanner" component={ScannerScreen} options={{title: 'Quét QR'}} />
      <Tab.Screen name="Traceability" component={TraceabilityStack} options={{title: 'Truy xuất'}} />
    </Tab.Navigator>
  );
}

// -------------------------------------------------------
// Deep Link Handler Component
// -------------------------------------------------------

function DeepLinkHandler() {
  const navigation = useNavigation<any>();
  const isNavigating = useRef(false);

  useEffect(() => {
    const handleInitialURL = async () => {
      try {
        const url = await Linking.getInitialURL();
        if (url) {
          console.log('📌 Initial URL detected:', url);
          setTimeout(() => {
            processDeepLink(url);
          }, 1500);
        }
      } catch (error) {
        console.error('❌ Error getting initial URL:', error);
      }
    };

    handleInitialURL();

    const subscription = Linking.addEventListener('url', ({url}) => {
      console.log('📌 Deep link received:', url);
      processDeepLink(url);
    });

    return () => subscription.remove();
  }, []);

  const processDeepLink = (url: string) => {
    if (isNavigating.current) {
      console.log('⏳ Already navigating, skipping...');
      return;
    }

    try {
      console.log('🔄 Processing deep link:', url);

      try {
        const handled = handleResponse(new URL(url));
        if (handled) {
          console.log('✅ Handled by Coinbase Wallet');
          return;
        }
      } catch (e) {
        // Ignore Coinbase errors
      }

      const match = url.match(/^pionefarmapp:\/\/([^\/]+)\/(.+)$/);
      
      if (!match) {
        console.log('❌ Invalid URL format');
        return;
      }

      const [, type, id] = match;
      console.log('✅ Parsed - Type:', type, 'ID:', id);

      isNavigating.current = true;

      if (type === 'product') {
        navigateToProduct(id);
      } else if (type === 'category') {
        navigateToCategory(id);
      } else if (type === 'traceability') {
        navigateToTraceability(id);
      } else if (type === 'verification') {
        navigateToVerification(id);
      } else {
        console.log('⚠️ Unknown type:', type);
        isNavigating.current = false;
      }

    } catch (error) {
      console.error('❌ Error processing deep link:', error);
      isNavigating.current = false;
    }
  };

  const navigateToProduct = (productId: string) => {
    console.log('🚀 Navigating to ProductDetail with ID:', productId);

    try {
      navigation.reset({
        index: 0,
        routes: [{name: 'MainTabs'}],
      });

      setTimeout(() => {
        navigation.navigate('Products', {
          screen: 'ProductDetail',
          params: {productId: productId},
        });
        console.log('✅ Navigation to ProductDetail completed');
        isNavigating.current = false;
      }, 300);

    } catch (error) {
      console.error('❌ Navigation error:', error);
      isNavigating.current = false;
    }
  };

  const navigateToCategory = (categoryId: string) => {
    console.log('🚀 Navigating to CategoryDetail with ID:', categoryId);

    try {
      navigation.reset({
        index: 0,
        routes: [{name: 'MainTabs'}],
      });

      setTimeout(() => {
        navigation.navigate('Categories', {
          screen: 'CategoryDetail',
          params: {categoryId: categoryId},
        });
        console.log('✅ Navigation to CategoryDetail completed');
        isNavigating.current = false;
      }, 300);

    } catch (error) {
      console.error('❌ Navigation error:', error);
      isNavigating.current = false;
    }
  };

  const navigateToTraceability = (recordId: string) => {
    console.log('🚀 Navigating to TraceabilityDetail with ID:', recordId);

    try {
      navigation.reset({
        index: 0,
        routes: [{name: 'MainTabs'}],
      });

      setTimeout(() => {
        navigation.navigate('Traceability', {
          screen: 'TraceabilityDetail',
          params: {recordId: recordId},
        });
        console.log('✅ Navigation to TraceabilityDetail completed');
        isNavigating.current = false;
      }, 300);

    } catch (error) {
      console.error('❌ Navigation error:', error);
      isNavigating.current = false;
    }
  };

  const navigateToVerification = (recordId: string) => {
    console.log('🚀 Navigating to Verification with ID:', recordId);

    try {
      navigation.reset({
        index: 0,
        routes: [{name: 'MainTabs'}],
      });

      setTimeout(() => {
        navigation.navigate('Traceability', {
          screen: 'Verification',
          params: {recordId: recordId},
        });
        console.log('✅ Navigation to Verification completed');
        isNavigating.current = false;
      }, 300);

    } catch (error) {
      console.error('❌ Navigation error:', error);
      isNavigating.current = false;
    }
  };

  return null;
}

// -------------------------------------------------------
// Navigation Container with Deep Link Handler
// -------------------------------------------------------

function AppNavigator() {
  const {isAuthenticated, loading} = useAuth();

  if (loading) {
    return (
      <View style={{flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000'}}>
        <ActivityIndicator size="large" color="#10b981" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <DeepLinkHandler />
      
      <Stack.Navigator screenOptions={{headerShown: false}}>
        {!isAuthenticated ? (
          // ✅ Not authenticated - Show auth screens
          <>
            <Stack.Screen 
              name="Signin" 
              component={SignIn}
              options={{
                animationTypeForReplace: !isAuthenticated ? 'pop' : 'push',
              }}
            />
            <Stack.Screen name="SignUp" component={SignUp} />
             <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
          </>
        ) : (
          // ✅ Authenticated - Show main app
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="Search" component={SearchScreen} />
            <Stack.Screen name="Dashboard" component={DashboardScreen} />
            <Stack.Screen name="Profile" component={ProfileScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// -------------------------------------------------------
// App Component
// -------------------------------------------------------

function App(): React.JSX.Element {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WalletProvider>
          <SafeAreaView style={{flex: 1, backgroundColor: '#f9fafb'}}>
            <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

            <AppNavigator />

            <AppKit />
          </SafeAreaView>
        </WalletProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;