'use client';

import React from 'react';
import { useCreateParityRate } from '@/hooks/api';
import { Create_ParityRate_WC_MLS_XAction } from '@/types';
import { FormDrawer } from '@/components/ui/FormDrawer';
import { Form, Select, InputNumber } from 'antd';
import styles from './CreateParityRateDrawer.module.css';

const { Option } = Select;

type ParityRateFields = Omit<Create_ParityRate_WC_MLS_XAction, 'rate'> & {
  rate: number;
};

interface CreateParityRateDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onError: (error: unknown) => void;
}

// Common currencies list
const COMMON_CURRENCIES = [
  { code: 'USD', name: 'US Dollar' },
  { code: 'EUR', name: 'Euro' },
  { code: 'GBP', name: 'British Pound' },
  { code: 'TRY', name: 'Turkish Lira' },
  { code: 'JPY', name: 'Japanese Yen' },
  { code: 'CAD', name: 'Canadian Dollar' },
  { code: 'AUD', name: 'Australian Dollar' },
  { code: 'CHF', name: 'Swiss Franc' },
  { code: 'CNY', name: 'Chinese Yuan' },
  { code: 'SEK', name: 'Swedish Krona' },
  { code: 'NOK', name: 'Norwegian Krone' },
  { code: 'DKK', name: 'Danish Krone' },
  { code: 'PLN', name: 'Polish Zloty' },
  { code: 'CZK', name: 'Czech Koruna' },
  { code: 'HUF', name: 'Hungarian Forint' },
];

export const CreateParityRateDrawer: React.FC<CreateParityRateDrawerProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onError
}) => {
  const formId = React.useId();
  const [form] = Form.useForm<ParityRateFields>();
  const createParityRateMutation = useCreateParityRate();

  const handleSubmit = async (values: ParityRateFields) => {
    try {
      const parityRateData: Create_ParityRate_WC_MLS_XAction = {
        fromcurrency: values.fromcurrency,
        tocurrency: values.tocurrency,
        rate: values.rate.toString(), // Convert number to string with proper formatting
      };

      await createParityRateMutation.mutateAsync(parityRateData);
      form.resetFields();
      onSuccess();
    } catch (error) {
      onError(error);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onClose();
  };

  return (
    <FormDrawer
      open={isOpen}
      onClose={handleCancel}
      title="Add New Parity Rate"
      width={600}
      formId={formId}
      submitLabel="Create Parity Rate"
      pending={createParityRateMutation.isPending}
      maskClosable
    >
      <Form
        id={formId}
        onFinish={handleSubmit}
        scrollToFirstError
        form={form}
        layout="vertical"
        className={styles.form}
        initialValues={{
          rate: 1.0000
        }}
      >
        <div className={styles.div}>
          <Form.Item
            label="From Currency"
            name="fromcurrency"
            rules={[
              { required: true, message: 'Please select the source currency' },
            ]}
          >
            <Select
              placeholder="Select source currency"
              showSearch
              optionFilterProp="children"
              filterOption={(input, option) =>
                (option?.children as unknown as string)?.toLowerCase().includes(input.toLowerCase()) ||
                String(option?.value)?.toLowerCase().includes(input.toLowerCase())
              }
            >
              {COMMON_CURRENCIES.map(currency => (
                <Option key={currency.code} value={currency.code}>
                  {currency.code} - {currency.name}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label="To Currency"
            name="tocurrency"
            rules={[
              { required: true, message: 'Please select the target currency' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  const fromCurrency = getFieldValue('fromcurrency');
                  if (!value || fromCurrency !== value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Target currency must be different from source currency'));
                },
              }),
            ]}
          >
            <Select
              placeholder="Select target currency"
              showSearch
              optionFilterProp="children"
              filterOption={(input, option) =>
                (option?.children as unknown as string)?.toLowerCase().includes(input.toLowerCase()) ||
                String(option?.value)?.toLowerCase().includes(input.toLowerCase())
              }
            >
              {COMMON_CURRENCIES.map(currency => (
                <Option key={currency.code} value={currency.code}>
                  {currency.code} - {currency.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </div>

        <Form.Item
          label="Exchange Rate"
          name="rate"
          rules={[
            { required: true, message: 'Please enter the exchange rate' },
            { type: 'number', min: 0.0001, message: 'Rate must be greater than 0.0001' },
            { type: 'number', max: 999999.9999, message: 'Rate must be less than 999999.9999' },
          ]}
          tooltip="Exchange rate format: d.dddd (up to 4 decimal places)"
        >
          <InputNumber
            placeholder="Enter exchange rate (e.g., 1.2345)"
            min={0.0001}
            max={999999.9999}
            step={0.0001}
            precision={4}
            className={styles.inputNumber}
            formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            parser={(value: string | undefined) => {
              const parsed = parseFloat(value?.replace(/\$\s?|(,*)/g, '') || '0');
              return parsed as any;
            }}
          />
        </Form.Item>

        <div className={styles.div2}>
          <h4 className={styles.h4}>Exchange Rate Information</h4>
          <div className={styles.div3}>
            <p>• Exchange rate represents how much of the target currency equals 1 unit of the source currency</p>
            <p>• Example: If USD to EUR rate is 0.8500, then 1 USD = 0.8500 EUR</p>
            <p>• Rates support up to 4 decimal places for precision</p>
          </div>
        </div>
      </Form>
    </FormDrawer>
  );
};
