'use client';

import React from 'react';
import { useAvailableVillaFacilities, useCreateVillaFacilityItem } from '@/hooks/api';
import {
  Get_VillaFacilityItems_WC_MLS_XAction_Response,
  VillaFacilityCategoryMapView,
  VillaFacilitySimpleView
} from '@/types';
import { FormDrawer } from '@/components/ui/FormDrawer';
import { Sparkles, AlertTriangle, Loader2 } from 'lucide-react';
import styles from './CreateVillaFacilityDrawer.module.css';

interface CreateVillaFacilityDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentFacilities: Get_VillaFacilityItems_WC_MLS_XAction_Response;
}

interface FacilityWithCategory {
  facility: VillaFacilitySimpleView;
  categoryName: string;
  priority: number;
}

export const CreateVillaFacilityDrawer: React.FC<CreateVillaFacilityDrawerProps> = ({
  isOpen,
  onClose,
  currentFacilities,
}) => {
  const formId = React.useId();
  const { data: availableFacilitiesData, isLoading, error } = useAvailableVillaFacilities();
  const createMutation = useCreateVillaFacilityItem();

  // Flatten the available facilities structure for easier rendering
  const flattenedFacilities: FacilityWithCategory[] = React.useMemo(() => {
    if (!availableFacilitiesData) return [];

    const flattened: FacilityWithCategory[] = [];

    // The API returns { categoryName: { id, priority, facilities: [] } }
    Object.entries(availableFacilitiesData).forEach(([categoryName, categoryData]) => {
      const categoryMap = categoryData as VillaFacilityCategoryMapView;

      if (categoryMap.facilities && Array.isArray(categoryMap.facilities)) {
        categoryMap.facilities.forEach((facility: VillaFacilitySimpleView) => {
          flattened.push({
            facility,
            categoryName,
            priority: categoryMap.priority,
          });
        });
      }
    });

    // Sort by category priority, then by facility priority
    return flattened.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.facility.priority - b.facility.priority;
    });
  }, [availableFacilitiesData]);

  const currentNames = new Set(Object.values(currentFacilities).flat().map(facility => facility.name));

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const facilityIds = new FormData(event.currentTarget).getAll('facility').map(String);

    try {
      if (facilityIds.length > 0) {
        await createMutation.mutateAsync({ villafacilityids: facilityIds });
      }

      onClose();
    } catch (error) {
      console.error('Failed to add villa facilities:', error);
    }
  };

  // Group flattened facilities by category for display
  const facilitiesByCategory = flattenedFacilities.reduce((acc, item) => {
    if (!acc[item.categoryName]) {
      acc[item.categoryName] = [];
    }
    acc[item.categoryName].push(item);
    return acc;
  }, {} as Record<string, FacilityWithCategory[]>);

  return (
    <FormDrawer
      open={isOpen}
      onClose={onClose}
      title="Add Villa Facilities"
      icon={<Sparkles size={20} aria-hidden />}
      width={680}
      formId={formId}
      submitLabel="Save Facilities"
      pendingLabel="Saving…"
      submitDisabled={isLoading || !!error || !flattenedFacilities.length}
      pending={createMutation.isPending}
    >
      <p className={styles.p}>
        Select facilities from the pool to add to your villa. Already added facilities are checked by default.
      </p>
      <form id={formId} onSubmit={handleSave}>
        {isLoading ? (
          <div className={styles.div4}>
            <Loader2 className={styles.loader2} />
          </div>
        ) : error ? (
          <div className={styles.div5}>
            <AlertTriangle className={styles.alertTriangle} />
            <h3 className={styles.h3}>Error Loading Facilities</h3>
            <p className={styles.p2}>
              {error instanceof Error ? error.message : 'An unexpected error occurred'}
            </p>
          </div>
        ) : flattenedFacilities.length === 0 ? (
          <div className={styles.div5}>
            <AlertTriangle className={styles.alertTriangle2} />
            <h3 className={styles.h3}>No Facilities Available</h3>
            <p className={styles.p3}>
              No facilities were found in the pool. This might be a data structure issue.
            </p>
            <details className={styles.details}>
              <summary className={styles.summary}>Debug Info (Click to expand)</summary>
              <pre className={styles.pre}>
                {JSON.stringify(availableFacilitiesData, null, 2)}
              </pre>
            </details>
          </div>
        ) : (
          <div className={styles.div6}>
            {Object.entries(facilitiesByCategory).map(([categoryName, items]) => (
              <div key={categoryName} className={styles.div7}>
                <h3 className={styles.h32}>
                  {categoryName}
                </h3>
                <div className={styles.div8}>
                  {items.map(({ facility }) => (
                    <label
                      key={facility.id}
                      className={styles.label}
                    >
                      <input
                        type="checkbox"
                        name="facility"
                        value={facility.id}
                        defaultChecked={currentNames.has(facility.name)}
                        className={styles.input}
                      />
                      <div className={styles.div9}>
                        <div className={styles.div10}>
                          {facility.name}
                        </div>
                        {facility.description && (
                          <div className={styles.div11}>
                            {facility.description}
                          </div>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </form>
    </FormDrawer>
  );
};
