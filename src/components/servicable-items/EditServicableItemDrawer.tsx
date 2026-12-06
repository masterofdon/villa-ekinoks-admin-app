'use client';

import React, { useEffect, useState } from 'react';
import { useUpdateServicableItem } from '@/hooks/api';
import { ServicableItem, Update_ServicableItem_WC_MLS_XAction } from '@/types';
import { Button } from '@/components/ui/Button';
import { X, Package, DollarSign, Hash, AlignLeft, Link, TrendingUp, TrendingDown } from 'lucide-react';
import styles from './EditServicableItemDrawer.module.css';

interface EditServicableItemDrawerProps {
  servicableItem: ServicableItem | null;
  onClose: () => void;
}

const toFormData = (item: ServicableItem): Update_ServicableItem_WC_MLS_XAction => ({
  name: item.name ?? '',
  description: item.description ?? '',
  iconlink: item.iconlink ?? '',
  unit: item.unit ?? '',
  price: {
    amount: item.price?.amount ?? '',
    currency: item.price?.currency ?? 'TRY',
  },
  minimum: item.minimum ?? 0,
  maximum: item.maximum ?? 1,
});

const DrawerContent: React.FC<{ servicableItem: ServicableItem; onClose: () => void }> = ({
  servicableItem,
  onClose,
}) => {
  const [formData, setFormData] = useState(() => toFormData(servicableItem));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const updateMutation = useUpdateServicableItem();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const clearError = (key: string) => {
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const handleChange = <K extends keyof Update_ServicableItem_WC_MLS_XAction>(
    field: K,
    value: Update_ServicableItem_WC_MLS_XAction[K]
  ) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    clearError(field);
  };

  const handlePriceChange = (field: 'amount' | 'currency', value: string) => {
    setFormData(prev => ({ ...prev, price: { ...prev.price, [field]: value } }));
    clearError(field === 'amount' ? 'priceAmount' : field);
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    if (!formData.unit.trim()) newErrors.unit = 'Unit is required';
    if (formData.price.amount === '' || !(parseFloat(formData.price.amount) >= 0)) {
      newErrors.priceAmount = 'Price amount must be 0 or greater';
    }
    if (formData.minimum < 0) newErrors.minimum = 'Minimum cannot be negative';
    if (formData.maximum < formData.minimum) {
      newErrors.maximum = 'Maximum must be greater than or equal to minimum';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      await updateMutation.mutateAsync({ servicableItemId: servicableItem.id, itemData: formData });
      onClose();
    } catch (error) {
      console.error('Failed to update serviceable item:', error);
      setErrors({ general: 'Failed to update serviceable item. Please try again.' });
    }
  };

  const inputClass = (hasError: boolean) =>
    `${styles.input} ${hasError ? styles.inputError : ''}`;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <aside
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-label="Edit serviceable item"
        onClick={(e) => e.stopPropagation()}
      >
        <header className={styles.header}>
          <h2 className={styles.title}>
            <Package className={styles.titleIcon} />
            Edit Serviceable Item
          </h2>
          <button type="button" onClick={onClose} className={styles.closeButton} aria-label="Close">
            <X className={styles.icon} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.body}>
            {errors.general && <div className={styles.generalError}>{errors.general}</div>}

            <div className={styles.field}>
              <label className={styles.label}>
                <Package className={styles.labelIcon} />
                Item Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                className={inputClass(!!errors.name)}
              />
              {errors.name && <p className={styles.error}>{errors.name}</p>}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>
                <AlignLeft className={styles.labelIcon} />
                Description *
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => handleChange('description', e.target.value)}
                rows={4}
                className={inputClass(!!errors.description)}
              />
              {errors.description && <p className={styles.error}>{errors.description}</p>}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>
                <Link className={styles.labelIcon} />
                Icon URL
              </label>
              <input
                type="url"
                value={formData.iconlink}
                onChange={(e) => handleChange('iconlink', e.target.value)}
                className={styles.input}
                placeholder="https://example.com/icon.png"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>
                <Hash className={styles.labelIcon} />
                Unit *
              </label>
              <input
                type="text"
                value={formData.unit}
                onChange={(e) => handleChange('unit', e.target.value)}
                className={inputClass(!!errors.unit)}
              />
              {errors.unit && <p className={styles.error}>{errors.unit}</p>}
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label className={styles.label}>
                  <DollarSign className={styles.labelIcon} />
                  Price Amount *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.price.amount}
                  onChange={(e) => handlePriceChange('amount', e.target.value)}
                  className={inputClass(!!errors.priceAmount)}
                />
                {errors.priceAmount && <p className={styles.error}>{errors.priceAmount}</p>}
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Currency</label>
                <select
                  value={formData.price.currency}
                  onChange={(e) => handlePriceChange('currency', e.target.value)}
                  className={styles.input}
                >
                  <option value="TRY">TRY (Turkish Lira)</option>
                  <option value="USD">USD (US Dollar)</option>
                  <option value="EUR">EUR (Euro)</option>
                </select>
              </div>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label className={styles.label}>
                  <TrendingDown className={styles.labelIcon} />
                  Minimum Quantity *
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.minimum}
                  onChange={(e) => handleChange('minimum', parseInt(e.target.value) || 0)}
                  className={inputClass(!!errors.minimum)}
                />
                {errors.minimum && <p className={styles.error}>{errors.minimum}</p>}
              </div>

              <div className={styles.field}>
                <label className={styles.label}>
                  <TrendingUp className={styles.labelIcon} />
                  Maximum Quantity *
                </label>
                <input
                  type="number"
                  min="1"
                  value={formData.maximum}
                  onChange={(e) => handleChange('maximum', parseInt(e.target.value) || 1)}
                  className={inputClass(!!errors.maximum)}
                />
                {errors.maximum && <p className={styles.error}>{errors.maximum}</p>}
              </div>
            </div>
          </div>

          <footer className={styles.footer}>
            <Button type="button" variant="outline" onClick={onClose} className={styles.footerButton}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending}
              className={`${styles.footerButton} ${styles.saveButton}`}
            >
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </footer>
        </form>
      </aside>
    </div>
  );
};

export const EditServicableItemDrawer: React.FC<EditServicableItemDrawerProps> = ({
  servicableItem,
  onClose,
}) => {
  if (!servicableItem) return null;
  // key resets the form state when a different item is opened
  return <DrawerContent key={servicableItem.id} servicableItem={servicableItem} onClose={onClose} />;
};
