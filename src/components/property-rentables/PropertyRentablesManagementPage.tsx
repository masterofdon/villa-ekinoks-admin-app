'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useDeletePropertyRentable,
  usePropertyRentables,
  useReorderPropertyRentables,
} from '@/hooks/api';
import { PropertyRentable, PropertyRentableFeature } from '@/types';
import { Card, CardContent } from '@/components/ui';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import { Button } from '@/components/ui/Button';
import { Building2, GripVertical, ImageIcon, Star, AlertCircle, AlertTriangle, ListOrdered, Loader2, Plus, Trash2, Users } from 'lucide-react';
import styles from './PropertyRentablesManagementPage.module.css';

const FeatureBadge: React.FC<{ feature: PropertyRentableFeature }> = ({ feature }) => (
  <div className={styles.div}>
    {feature.icon && (
      <span className={styles.span}>{feature.icon}</span>
    )}
    <span className={styles.span2}>{feature.name}</span>
    {feature.value && (
      <span className={styles.span3}>: {feature.value}</span>
    )}
  </div>
);

const RentableCard: React.FC<{
  rentable: PropertyRentable;
  displayOrder: number;
  onDelete: () => void;
  busy: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  onDragStart: (event: React.DragEvent) => void;
  onDragOver: (event: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (event: React.DragEvent) => void;
  onDragEnd: () => void;
}> = ({
  rentable,
  displayOrder,
  onDelete,
  busy,
  isDragging,
  isDragOver,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
}) => {
  const sortedImages = rentable.gallery?.images
    ? [...rentable.gallery.images].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : [];
  const coverImage = sortedImages[0];

  return (
    <li
      draggable={!busy}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`${styles.li} ${
        isDragging ? styles.li2 : ''
      } ${
        isDragOver ? styles.li3 : ''
      }`}
    >
    <Card className={styles.card}>
      <Link
        href={`/property-rentables/${rentable.id}/edit`}
        className={styles.detailsLink}
        aria-label={`View details for ${rentable.name}`}
        draggable={false}
      />
      <div className={styles.div2}>
        {coverImage ? (
          <Image
            src={coverImage.image.md?.url ?? coverImage.image.lg?.url ?? coverImage.image.sm?.url}
            alt={coverImage.image.alt || rentable.name}
            fill
            className={styles.image}
          />
        ) : (
          <div className={styles.div3}>
            <ImageIcon className={styles.imageIcon} />
          </div>
        )}
        {sortedImages.length > 1 && (
          <span className={styles.span4}>
            +{sortedImages.length - 1} photos
          </span>
        )}
        <div
          className={styles.div4}
          title="Drag to reorder"
        >
          <GripVertical className={styles.gripVertical} />
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={onDelete}
          className={styles.button}
          aria-label={`Delete ${rentable.name}`}
          title={`Delete ${rentable.name}`}
        >
          <Trash2 className={styles.trash2} />
        </button>
      </div>

      <CardContent className={styles.cardContent}>
        <div className={styles.div5}>
          <div className={styles.div6}>
            <Building2 className={styles.building2} />
          </div>
          <div className={styles.div7}>
            <h3 className={styles.h3}>
              {rentable.name}
            </h3>
            {rentable.gallery?.name && (
              <p className={styles.p}>{rentable.gallery.name}</p>
            )}
          </div>
        </div>

        {rentable.description && (
          <p className={styles.p2}>{rentable.description}</p>
        )}

        <div className={styles.div9}>
          <span className={styles.span5}>
            <ListOrdered className={styles.listOrdered} />
            Order: {displayOrder}
          </span>
          <span className={styles.span5}>
            <Users className={styles.listOrdered} />
            Capacity: {rentable.capacity ?? 'Not set'}
          </span>
        </div>

        {rentable.features && rentable.features.length > 0 && (
          <div>
            <div className={styles.div10}>
              <Star className={styles.listOrdered} />
              Features
            </div>
            <div className={styles.div11}>
              {rentable.features.map((feature) => (
                <FeatureBadge key={feature.id} feature={feature} />
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
    </li>
  );
};

export const PropertyRentablesManagementPage: React.FC = () => {
  const router = useRouter();
  const { data: rentables, isLoading, isError, error } = usePropertyRentables();
  const reorderMutation = useReorderPropertyRentables();
  const deleteMutation = useDeletePropertyRentable();
  const [searchQuery, setSearchQuery] = useState('');
  const [rentableToDelete, setRentableToDelete] = useState<PropertyRentable | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const busy = reorderMutation.isPending || deleteMutation.isPending;
  const pendingOrder = reorderMutation.isPending ? reorderMutation.variables.idordermap : null;
  const orderedRentables = useMemo(
    () => [...(rentables ?? [])].sort(
      (a, b) =>
        (pendingOrder?.[a.id] ?? a.order ?? Number.MAX_SAFE_INTEGER) -
        (pendingOrder?.[b.id] ?? b.order ?? Number.MAX_SAFE_INTEGER)
    ),
    [rentables, pendingOrder]
  );
  const query = searchQuery.trim().toLowerCase();
  const visibleRentables = orderedRentables
    .map((rentable, displayOrder) => ({ rentable, displayOrder }))
    .filter(({ rentable }) => !query || [rentable.name, rentable.description].some(
      value => value?.toLowerCase().includes(query)
    ));

  const handleDragStart = (event: React.DragEvent, id: string) => {
    setDraggingId(id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
  };

  const handleDragOver = (event: React.DragEvent, id: string) => {
    if (!draggingId || busy) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDragOverId(id === draggingId ? null : id);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverId(null);
  };

  const handleDrop = (event: React.DragEvent, targetId: string) => {
    if (!draggingId || busy) return;
    event.preventDefault();
    handleDragEnd();
    if (draggingId === targetId) return;

    // Use the full list so a search never omits hidden rentables from the saved order.
    const ids = orderedRentables.map(rentable => rentable.id);
    const from = ids.indexOf(draggingId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;

    ids.splice(from, 1);
    ids.splice(to, 0, draggingId);
    reorderMutation.mutate({
      idordermap: Object.fromEntries(ids.map((id, index) => [id, index])),
    });
  };

  const handleDeleteConfirm = () => {
    if (!rentableToDelete) return;

    deleteMutation.mutate(rentableToDelete.id, {
      onSuccess: () => {
        setRentableToDelete(null);
      },
    });
  };

  return (
    <>
      <SearchToolbar itemsLabel="rentables" placeholder="Search by name or description…"
        query={searchQuery} onQueryChange={setSearchQuery}>
        <Button onClick={() => router.push('/property-rentables/create')} className={styles.button4}>
          <Plus className={styles.trash2} />
          Add Rentable
        </Button>
      </SearchToolbar>
      <div className={styles.content}>
        {reorderMutation.isError && (
          <div role="alert" className={styles.div15}>
            Failed to save the rentable order. Please try again.
          </div>
        )}

        {deleteMutation.isError && (
          <div className={styles.div15}>
            Failed to delete the property rentable. Please try again.
          </div>
        )}

        {isLoading && (
          <div className={styles.div16}>
            <Loader2 className={styles.loader2} />
          </div>
        )}

        {isError && (
          <Card>
            <CardContent className={styles.cardContent2}>
              <AlertCircle className={styles.alertCircle} />
              <p className={styles.span}>
                Failed to load property rentables.{' '}
                {error instanceof Error ? error.message : 'Please try again later.'}
              </p>
            </CardContent>
          </Card>
        )}

        {!isLoading && !isError && orderedRentables.length === 0 && (
          <Card>
            <CardContent className={styles.cardContent3}>
              <Building2 className={styles.building22} />
              <p className={styles.p4}>No rentables found</p>
              <p className={styles.span}>There are no rentable units configured for this villa yet.</p>
            </CardContent>
          </Card>
        )}

        {!isLoading && !isError && orderedRentables.length > 0 && visibleRentables.length === 0 && (
          <div className={styles.cardContent3}>
            <p role="status">No rentables match your search.</p>
            <Button variant="outline" onClick={() => setSearchQuery('')}>Clear search</Button>
          </div>
        )}

        {!isLoading && !isError && visibleRentables.length > 0 && (
          <>
            <div className={styles.div17}>
              {visibleRentables.length} rentable{visibleRentables.length !== 1 ? 's' : ''} available
            </div>
            <ol className={styles.ol}>
              {visibleRentables.map(({ rentable, displayOrder }) => (
                <RentableCard
                  key={rentable.id}
                  rentable={rentable}
                  displayOrder={displayOrder}
                  onDelete={() => setRentableToDelete(rentable)}
                  busy={busy}
                  isDragging={draggingId === rentable.id}
                  isDragOver={dragOverId === rentable.id}
                  onDragStart={(event) => handleDragStart(event, rentable.id)}
                  onDragOver={(event) => handleDragOver(event, rentable.id)}
                  onDragLeave={() => setDragOverId(null)}
                  onDrop={(event) => handleDrop(event, rentable.id)}
                  onDragEnd={handleDragEnd}
                />
              ))}
            </ol>
          </>
        )}
      </div>

      {rentableToDelete && (
        <div className={styles.div18}>
          <div className={styles.div19}>
            <div className={styles.div20}>
              <AlertTriangle className={styles.alertTriangle} />
              <div>
                <h3 className={styles.h32}>Delete Property Rentable</h3>
                <p className={styles.p5}>
                  Are you sure you want to delete &ldquo;{rentableToDelete.name}&rdquo;? Its gallery,
                  images, and features will also be deleted. This action cannot be undone.
                </p>
              </div>
            </div>
            <div className={styles.div21}>
              <Button
                onClick={() => setRentableToDelete(null)}
                disabled={deleteMutation.isPending}
                className={styles.button5}
              >
                Cancel
              </Button>
              <Button
                onClick={handleDeleteConfirm}
                disabled={deleteMutation.isPending}
                className={styles.button6}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
