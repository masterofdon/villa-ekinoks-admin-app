'use client';

import React, { useState } from 'react';
import { useParityRates } from '@/hooks/api';
import { ManagementPanel } from '@/components/ui/ManagementPanel';
import { isAxiosError } from 'axios';
import { CreateParityRateDrawer } from './CreateParityRateDrawer';
import { App } from 'antd';
import styles from './ParityRatesManagementPage.module.css';

const ParityRatesManagementPage: React.FC = () => {
  const { notification } = App.useApp();
  const [query, setQuery] = useState('');
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const { data: parityRatesResponse, isLoading, error, refetch } = useParityRates();

  const parityRates = parityRatesResponse?.rates || {};

  const handleCreateSuccess = () => {
    setQuery('');
    setIsCreateDrawerOpen(false);
    notification.success({
      message: 'Success',
      description: 'Parity rate created successfully!',
      placement: 'topRight',
    });
    refetch();
  };

  const handleCreateError = (error: unknown) => {
    console.error('Create parity rate error:', error);
    notification.error({
      message: 'Error',
      description: (isAxiosError(error) && error.response?.data?.message) || 'Failed to create parity rate. Please try again.',
      placement: 'topRight',
    });
  };

  // Format rate to show 4 decimal places
  const formatRate = (rate: string) => {
    const numRate = parseFloat(rate);
    return numRate.toFixed(4);
  };

  // Extract unique currencies from the rates object
  const getCurrencyPairs = () => {
    const pairs: Array<{
      fromCurrency: string;
      toCurrency: string;
      rate: string;
    }> = [];

    Object.entries(parityRates).forEach(([currencyPair, rate]) => {
      // Assuming the key format is "FROMCURRENCY_TOCURRENCY"
      const [fromCurrency, toCurrency] = currencyPair.split('_');
      if (fromCurrency && toCurrency) {
        pairs.push({
          fromCurrency,
          toCurrency,
          rate,
        });
      }
    });

    return pairs;
  };

  const currencyPairs = getCurrencyPairs();

  const search = query.trim().toUpperCase().replace(/[\s/_-]+/g, '');
  const matches = currencyPairs.filter(({ fromCurrency, toCurrency }) =>
    (fromCurrency + toCurrency).toUpperCase().includes(search)
  );

  return (
    <>
      <ManagementPanel
        itemsLabel="parity rates"
        placeholder="Search by currency or pair..."
        query={query}
        onQueryChange={setQuery}
        createLabel="Add Parity Rate"
        onCreate={() => setIsCreateDrawerOpen(true)}
        isLoading={isLoading}
        error={error}
        onRetry={() => refetch()}
      >
        {matches.length === 0 ? (
          <p className={styles.empty} role="status">
            {currencyPairs.length ? 'No matching parity rates.' : 'No parity rates yet.'}
          </p>
        ) : (
          <div className={styles.div11}>
            <table aria-label="Parity rates" className={styles.table}>
              <thead>
                <tr className={styles.tr}>
                  <th className={styles.th}>From</th>
                  <th className={styles.th}>To</th>
                  <th className={styles.th2}>Exchange Rate</th>
                  <th className={styles.th3}>Conversion</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((pair) => (
                  <tr key={`${pair.fromCurrency}_${pair.toCurrency}`} className={styles.tr2}>
                    <td className={styles.td}>
                      <div className={styles.currency}>
                        <div className={styles.div12}>
                          <span className={styles.span}>
                            {pair.fromCurrency.slice(0, 2)}
                          </span>
                        </div>
                        <span className={styles.span2}>{pair.fromCurrency}</span>
                      </div>
                    </td>
                    <td className={styles.td}>
                      <div className={styles.currency}>
                        <div className={styles.div13}>
                          <span className={styles.span3}>
                            {pair.toCurrency.slice(0, 2)}
                          </span>
                        </div>
                        <span className={styles.span2}>{pair.toCurrency}</span>
                      </div>
                    </td>
                    <td className={styles.td2}>
                      <span className={styles.span4}>
                        {formatRate(pair.rate)}
                      </span>
                    </td>
                    <td className={styles.td3}>
                      <div className={styles.div14}>
                        1 {pair.fromCurrency} = {formatRate(pair.rate)} {pair.toCurrency}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ManagementPanel>

      <CreateParityRateDrawer
        isOpen={isCreateDrawerOpen}
        onClose={() => setIsCreateDrawerOpen(false)}
        onSuccess={handleCreateSuccess}
        onError={handleCreateError}
      />
    </>
  );
};

export default ParityRatesManagementPage;
