import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode
} from 'react';

import {
  useAppKit,
  useAppKitAccount,
  useAppKitProvider
} from '@reown/appkit-ethers-react-native';

import type { Eip1193Provider } from "ethers";

interface WalletContextType {
  address: string | undefined;
  isConnected: boolean;
  walletProvider: Eip1193Provider | null;
  isReady: boolean;
  isInitializing: boolean;
  error: string | null;
  open: () => void;
  disconnect: () => void;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

// 🧪 Toggle để bật/tắt Dev Mode
const DEV_UI_ONLY = false;

export const WalletProvider = ({ children }: { children: ReactNode }) => {
  // =========================
  // 🧪 DEV MODE – MOCK WALLET
  // =========================
  if (DEV_UI_ONLY) {
    return (
      <WalletContext.Provider
        value={{
          address: '0xDEV_MOCK_ADDRESS_123456789',
          isConnected: true,
          walletProvider: null,
          isReady: true,
          isInitializing: false,
          error: null,
          open: () => {
            console.log('🧪 DEV_UI_ONLY: open wallet');
          },
          disconnect: () => {
            console.log('🧪 DEV_UI_ONLY: disconnect wallet');
          },
        }}
      >
        {children}
      </WalletContext.Provider>
    );
  }

  // =========================
  // ⚡ REAL WEB3 MODE
  // =========================
  const { open } = useAppKit();
  const { address, isConnected } = useAppKitAccount();
  const appKitProvider = useAppKitProvider();

  const [provider, setProvider] = useState<Eip1193Provider | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const isInitializedRef = useRef(false);

  useEffect(() => {
    // ✅ FIX 1: Reset state khi disconnect
    if (!isConnected) {
      console.log('🔌 Wallet disconnected - resetting state');
      setProvider(null);
      setIsReady(false);
      setError(null);
      setIsInitializing(false);
      isInitializedRef.current = false;
      return;
    }

    // ✅ FIX 2: QUAN TRỌNG - Đợi có địa chỉ ví thực sự
    if (!address) {
      console.log('⏳ Đang đợi địa chỉ ví...', { isConnected, address });
      setProvider(null);
      setIsReady(false);
      setIsInitializing(false);
      isInitializedRef.current = false;
      return;
    }

    // ✅ FIX 3: Đợi cho đến khi appKitProvider.walletProvider thực sự có sẵn
    if (!appKitProvider?.walletProvider) {
      console.log('⏳ Đang đợi wallet provider...');
      return;
    }

    // ✅ FIX 4: Ngăn khởi tạo nhiều lần
    if (isInitializedRef.current && provider) {
      return;
    }

    const initProvider = async () => {
      setIsInitializing(true);
      setError(null);

      try {
        console.log('🔄 Đang khởi tạo provider...', { address, isConnected });
        
        const ethProvider = appKitProvider.walletProvider as Eip1193Provider;
        
        // ✅ FIX 5: Kiểm tra provider có hợp lệ không
        if (!ethProvider.request) {
          throw new Error('Provider không hợp lệ');
        }

        // Set provider
        setProvider(ethProvider);
        setIsReady(true);
        setError(null);
        isInitializedRef.current = true;
        
        console.log('✅ Provider sẵn sàng:', {
          address,
          hasRequest: !!ethProvider.request
        });
        
      } catch (err: any) {
        console.error('❌ Lỗi khởi tạo provider:', err);
        setError(err.message || 'Không thể khởi tạo provider');
        setProvider(null);
        setIsReady(false);
        isInitializedRef.current = false;
      } finally {
        setIsInitializing(false);
      }
    };

    initProvider();
    
  }, [isConnected, address, appKitProvider?.walletProvider, provider]);

  const disconnect = () => {
    setProvider(null);
    setIsReady(false);
    setError(null);
    setIsInitializing(false);
    isInitializedRef.current = false;
    console.log('🔌 Wallet disconnected manually');
  };

  return (
    <WalletContext.Provider
      value={{
        address,
        isConnected,
        walletProvider: provider,
        isReady,
        isInitializing,
        error,
        open,
        disconnect
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};

export const useWallet = () => {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error('useWallet must be used within WalletProvider');
  }
  return ctx;
};