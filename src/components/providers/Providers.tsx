'use client';

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider, theme, App } from 'antd';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 minute
    },
  },
});

interface ProvidersProps {
  children: React.ReactNode;
}

export default function Providers({ children }: ProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider
        theme={{
          token: {
            colorPrimary: '#596829',
            colorInfo: '#596829',
            colorSuccess: '#347049',
            colorText: '#232a21',
            colorTextSecondary: '#687064',
            colorBorder: '#d6dbcf',
            colorBorderSecondary: '#e4e7df',
            colorBgLayout: '#f7f8f5',
            colorFillTertiary: '#f3f4ef',
            borderRadiusLG: 15,
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            borderRadius: 8,
          },
          algorithm: theme.defaultAlgorithm,
        }}
      >
        <App>
          {children}
        </App>
      </ConfigProvider>
    </QueryClientProvider>
  );
}