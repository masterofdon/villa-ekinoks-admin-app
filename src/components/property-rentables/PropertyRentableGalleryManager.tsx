'use client';

import { Modal } from 'antd';
import Image from 'next/image';
import React, { useMemo, useRef, useState } from 'react';
import {
  useDeletePropertyRentableGalleryImages,
  useReorderPropertyRentableGalleryImages,
  useUploadPropertyRentableGalleryImages,
} from '@/hooks/api';
import { PropertyRentable, UploadJob } from '@/types';
import { generateUploadId } from '@/lib/upload-progress-sse';
import { UploadProgressBox } from '../property-galleries/UploadProgressBox';
import { AuthImage } from '@/components/ui/AuthImage';
import { Button } from '@/components/ui/Button';
import galleryStyles from '../property-galleries/PropertyGalleryDetailPage.module.css';
import { ArrowLeft, ArrowRight, Check, CheckSquare, GripVertical, ImageIcon, Loader2, Trash2, Upload, X } from 'lucide-react';
import styles from './PropertyRentableGalleryManager.module.css';

interface PropertyRentableGalleryManagerProps {
  rentable: PropertyRentable;
}

type RentableUpload = UploadJob & { preview: string; imageOrder?: number };

const createUpload = (file: File, preview: string): RentableUpload => ({
  id: generateUploadId(), file, preview, description: '', status: 'pending', progress: 0,
});

const fileKey = (file: File) => `${file.name}:${file.size}:${file.lastModified}`;

export const PropertyRentableGalleryManager: React.FC<PropertyRentableGalleryManagerProps> = ({
  rentable,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadMutation = useUploadPropertyRentableGalleryImages();
  const deleteMutation = useDeletePropertyRentableGalleryImages();
  const reorderMutation = useReorderPropertyRentableGalleryImages();
  const [uploads, setUploads] = useState<RentableUpload[]>([]);
  const previews = useRef(new Set<string>());

  React.useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, []);

  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [confirmIds, setConfirmIds] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const gallery = rentable.gallery;
  const pendingOrder = reorderMutation.isPending ? reorderMutation.variables.data.idordermap : null;
  const images = useMemo(
    () => [...(gallery?.images ?? [])].sort(
      (a, b) =>
        (pendingOrder?.[a.id] ?? a.order ?? Number.MAX_SAFE_INTEGER) -
        (pendingOrder?.[b.id] ?? b.order ?? Number.MAX_SAFE_INTEGER)
    ),
    [gallery, pendingOrder]
  );
  const selecting = selection !== null;
  const selectedIds = images.filter(image => selection?.has(image.id)).map(image => image.id);
  const allSelected = images.length > 0 && selectedIds.length === images.length;
  const deletingIds = deleteMutation.isPending ? deleteMutation.variables.imageIds : [];

  const [isFileDrag, setIsFileDrag] = useState(false);
  const busy = uploadMutation.isPending || deleteMutation.isPending || reorderMutation.isPending;
  const hasStarted = !uploadMutation.isIdle;
  const completed = uploads.filter(job => job.status === 'completed').length;
  const failed = uploads.filter(job => job.status === 'failed').length;
  const canReorder = !selecting && !busy && !hasStarted && images.length > 1;
  const canUpload = Boolean(gallery) && !busy;
  const canQueue = canUpload && !hasStarted;

  const clearSelection = () => {
    previews.current.forEach(url => URL.revokeObjectURL(url));
    previews.current.clear();
    setUploads([]);
    uploadMutation.reset();
    setErrorMessage('');
  };

  const queueImages = (selection: FileList | null) => {
    if (!canQueue || !selection) return;
    const files = Array.from(selection);
    const photos = files.filter(file => file.type.startsWith('image/'));
    setErrorMessage(photos.length === files.length ? '' : 'Only image files can be uploaded.');
    const known = new Set(uploads.map(({ file }) => fileKey(file)));
    const additions: RentableUpload[] = [];
    for (const file of photos) {
      const key = fileKey(file);
      if (known.has(key)) continue;
      known.add(key);
      const preview = URL.createObjectURL(file);
      previews.current.add(preview);
      additions.push(createUpload(file, preview));
    }
    setUploads(current => [...current, ...additions]);
  };

  const updateJob = (id: string, changes: Partial<UploadJob>) => {
    setUploads(current => current.map(job => job.id === id ? { ...job, ...changes } : job));
  };

  const handleUpload = () => {
    if (!gallery || !canUpload) return;

    // Assign positions once, before filtering retries or starting parallel requests.
    const firstOrder = images.reduce((max, image) => Math.max(max, image.order ?? -1), -1) + 1;
    const next = uploads.map((job, index) => ({
      ...(job.status === 'failed' ? createUpload(job.file, job.preview) : job),
      imageOrder: job.imageOrder ?? firstOrder + index,
    }));
    const jobs = next.filter(job => job.status === 'pending');
    if (!jobs.length) return;

    setErrorMessage('');
    setUploads(next);
    uploadMutation.mutate({ rentableId: rentable.id, galleryId: gallery.id, jobs, updateJob }, {
      onSuccess: ({ failedCount }) => {
        if (!failedCount) clearSelection();
      },
    });
  };

  const toggleImage = (imageId: string) => {
    setSelection(current => {
      if (!current) return null;
      const next = new Set(current);
      if (next.has(imageId)) next.delete(imageId);
      else next.add(imageId);
      return next;
    });
  };

  const handleDelete = async () => {
    if (!gallery || !confirmIds.length || busy) return;

    setErrorMessage('');
    setConfirmIds([]);
    const failedIds = await deleteMutation.mutateAsync({
      rentableId: rentable.id,
      galleryId: gallery.id,
      imageIds: confirmIds,
    });
    setSelection(selecting && failedIds.length ? new Set(failedIds) : null);
    if (failedIds.length) {
      setErrorMessage(`Could not delete ${failedIds.length} image${failedIds.length === 1 ? '' : 's'}. Please try again.`);
    }
  };

  const moveImage = (from: number, to: number) => {
    if (!gallery || !canReorder || from < 0 || to < 0 || to >= images.length || from === to) return;

    const next = [...images];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    reorderMutation.mutate({
      rentableId: rentable.id,
      galleryId: gallery.id,
      data: { idordermap: Object.fromEntries(next.map((image, index) => [image.id, index])) },
    });
  };

  const clearDrag = () => {
    setDraggingId(null);
    setDragOverId(null);
  };

  return (
    <>
      <section id="gallery" aria-labelledby="rentable-gallery" className={galleryStyles.page}>
        <div
          className={galleryStyles.gallery}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = canQueue ? 'copy' : 'none';
            setIsFileDrag(canQueue);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsFileDrag(false);
          }}
          onDrop={(event) => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            setIsFileDrag(false);
            queueImages(event.dataTransfer.files);
          }}
        >
          <div className={galleryStyles.toolbar}>
            <h2 id="rentable-gallery" className={galleryStyles.imageCount}>
              Gallery ({images.length})
            </h2>
            <div className={galleryStyles.actions}>
              {selecting ? (
                <>
                  {selectedIds.length > 0 && (
                    <Button variant="destructive" disabled={busy} onClick={() => setConfirmIds(selectedIds)}>
                      <Trash2 size={16} aria-hidden="true" />
                      Delete Selected ({selectedIds.length})
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => setSelection(new Set(allSelected ? [] : images.map(image => image.id)))}
                  >
                    {allSelected ? 'Deselect All' : 'Select All'}
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={() => setSelection(null)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button variant="outline" disabled={busy || !images.length} onClick={() => setSelection(new Set())}>
                  <CheckSquare size={16} aria-hidden="true" />
                  Select Multiple
                </Button>
              )}
              <Button
                onClick={() => fileInputRef.current?.click()}
                className={galleryStyles.uploadButton}
                disabled={!canQueue}
              >
                <Upload size={16} aria-hidden="true" />
                Upload Photos
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(event) => {
                  queueImages(event.target.files);
                  event.target.value = '';
                }}
              />
            </div>
          </div>
          <div className={galleryStyles.dropZone} data-dragging-files={isFileDrag}>
            {reorderMutation.isError && (
              <p role="alert" className={galleryStyles.orderError}>Could not save image order. Please try again.</p>
            )}
            {errorMessage && <p role="alert" className={galleryStyles.orderError}>{errorMessage}</p>}
            {!gallery && <p role="status">This rentable does not have a gallery yet.</p>}
            {gallery && (images.length === 0 ? (
              <div className={styles.div8}>
                <ImageIcon className={styles.imageIcon2} />
                <p className={styles.p3}>Drop photos here or use Upload Photos to add images.</p>
              </div>
            ) : (
              <div className={galleryStyles.div14}>
                {images.map((galleryImage, index) => {
                  const selected = selection?.has(galleryImage.id);
                  const imageUrl =
                    galleryImage.image.md?.url ??
                    galleryImage.image.lg?.url ??
                    galleryImage.image.sm?.url;

                  return (
                    <div
                      key={galleryImage.id}
                      className={galleryStyles.imageTile}
                      draggable={canReorder}
                      data-dragging={draggingId === galleryImage.id}
                      data-target={dragOverId === galleryImage.id && draggingId !== galleryImage.id}
                      onDragStart={(event) => {
                        if (!canReorder) return;
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', galleryImage.id);
                        setDraggingId(galleryImage.id);
                      }}
                      onDragOver={(event) => {
                        if (!draggingId || !canReorder || event.dataTransfer.types.includes('Files')) return;
                        event.preventDefault();
                        event.dataTransfer.dropEffect = 'move';
                        setDragOverId(galleryImage.id);
                      }}
                      onDragLeave={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOverId(null);
                      }}
                      onDrop={(event) => {
                        if (!draggingId || !canReorder || event.dataTransfer.types.includes('Files')) return;
                        event.preventDefault();
                        moveImage(images.findIndex(image => image.id === draggingId), index);
                        clearDrag();
                      }}
                      onDragEnd={clearDrag}
                    >
                      <div className={styles.div10}>
                        {imageUrl ? (
                          <AuthImage
                            url={imageUrl}
                            alt={galleryImage.image.alt || `${rentable.name} gallery image ${index + 1}`}
                            className={styles.authImage}
                          />
                        ) : (
                          <div className={styles.div14}>
                            <ImageIcon className={styles.imageIcon3} />
                          </div>
                        )}
                        {index === 0 && (
                          <span className={styles.span3}>
                            Cover
                          </span>
                        )}
                        {selecting ? (
                          <button
                            type="button"
                            className={styles.selection}
                            aria-pressed={selected}
                            aria-label={`${selected ? 'Deselect' : 'Select'} image ${index + 1}`}
                            disabled={busy}
                            onClick={() => toggleImage(galleryImage.id)}
                          >
                            <span className={`${galleryStyles.button6} ${selected ? galleryStyles.button7 : galleryStyles.button8}`}>
                              {selected && <Check className={galleryStyles.check} aria-hidden="true" />}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmIds([galleryImage.id])}
                            disabled={busy}
                            className={styles.button3}
                            aria-label={`Remove image ${index + 1}`}
                            title="Remove image"
                          >
                            <Trash2 className={styles.save} />
                          </button>
                        )}
                        {deletingIds.includes(galleryImage.id) && (
                          <div className={galleryStyles.div} role="status" aria-label={`Deleting image ${index + 1}`}>
                            <Loader2 className={galleryStyles.loader2} />
                          </div>
                        )}
                      </div>
                      {!selecting && (
                        <div className={galleryStyles.orderBar}>
                          <span><GripVertical size={16} aria-hidden="true" />{index + 1}</span>
                          <button
                            type="button"
                            disabled={!canReorder || index === 0}
                            aria-label={`Move image ${index + 1} earlier`}
                            onClick={() => moveImage(index, index - 1)}
                          >
                            <ArrowLeft size={16} />
                          </button>
                          <button
                            type="button"
                            disabled={!canReorder || index === images.length - 1}
                            aria-label={`Move image ${index + 1} later`}
                            onClick={() => moveImage(index, index + 1)}
                          >
                            <ArrowRight size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {uploads.length > 0 && (
            <aside className={galleryStyles.uploadPanel} aria-labelledby="rentable-uploads">
              <div className={galleryStyles.panelHeader}>
                <h3 id="rentable-uploads" aria-live="polite" className={galleryStyles.imageCount}>
                  {hasStarted ? 'Upload progress' : `Pending uploads (${uploads.length})`}
                </h3>
                {hasStarted ? (
                  <span role="status">
                    {completed} of {uploads.length} uploaded{failed > 0 && `, ${failed} failed`}
                  </span>
                ) : (
                  <Button variant="outline" size="sm" disabled={!canQueue} onClick={() => fileInputRef.current?.click()}>
                    Add Photos
                  </Button>
                )}
              </div>
              <div className={galleryStyles.previewList}>
                {uploads.map(job => (
                  <div key={job.id} className={galleryStyles.div17}>
                    <Image src={job.preview} alt="" width={80} height={80} unoptimized className={galleryStyles.img} />
                    <div className={galleryStyles.div18}>
                      <p className={galleryStyles.p7} title={job.file.name}>{job.file.name}</p>
                      {hasStarted ? <UploadProgressBox job={job} /> : <span>{Math.ceil(job.file.size / 1024)} KB</span>}
                    </div>
                    {!hasStarted && (
                      <button
                        type="button"
                        className={galleryStyles.button15}
                        aria-label={`Remove ${job.file.name}`}
                        onClick={() => {
                          URL.revokeObjectURL(job.preview);
                          previews.current.delete(job.preview);
                          setUploads(current => current.filter(item => item.id !== job.id));
                          setErrorMessage('');
                        }}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className={galleryStyles.previewActions}>
                <Button variant="outline" disabled={uploadMutation.isPending} onClick={clearSelection}>
                  {uploadMutation.isPending ? 'Uploading…' : hasStarted ? 'Close' : 'Cancel'}
                </Button>
                {!uploadMutation.isPending && (!hasStarted || failed > 0) && (
                  <Button className={galleryStyles.uploadButton} disabled={!canUpload} onClick={handleUpload}>
                    {failed > 0
                      ? `Retry Failed (${failed})`
                      : `Upload ${uploads.length} ${uploads.length === 1 ? 'File' : 'Files'}`}
                  </Button>
                )}
              </div>
            </aside>
          )}
        </div>
      </section>

      <Modal
        open={confirmIds.length > 0}
        title={selecting ? 'Confirm Bulk Delete' : 'Remove gallery image?'}
        onCancel={() => setConfirmIds([])}
        onOk={handleDelete}
        okButtonProps={{ danger: true, disabled: busy }}
        okText={selecting ? `Delete ${confirmIds.length} Image${confirmIds.length === 1 ? '' : 's'}` : 'Remove image'}
      >
        {selecting
          ? `Delete ${confirmIds.length} selected image${confirmIds.length === 1 ? '' : 's'}? This action cannot be undone.`
          : 'This permanently removes the image and its resized files.'}
      </Modal>
    </>
  );
};
