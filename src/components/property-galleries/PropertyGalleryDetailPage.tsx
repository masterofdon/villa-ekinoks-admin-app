'use client';

import React, { useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { usePageBreadcrumbLabel } from '@/components/layout/BreadcrumbContext';
import { usePropertyGalleries, useReorderGalleryImages, useUploadGalleryImages, useDeleteGalleryImage } from '@/hooks/api';
import { PropertyImage, UploadJob } from '@/types';
import { Card, CardHeader, CardTitle, CardContent, Input, Label } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { AuthImage } from '@/components/ui/AuthImage';
import { UploadProgressBox } from './UploadProgressBox';
import { generateUploadId } from '@/lib/upload-progress-sse';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  ImageIcon,
  Trash2,
  Upload,
  X,
  CheckSquare,
  Check,
  Loader2,
} from 'lucide-react';
import styles from './PropertyGalleryDetailPage.module.css';

interface PropertyGalleryDetailPageProps {
  galleryId: string;
}

type GalleryUpload = UploadJob & { preview: string };

const ImageCard: React.FC<{
  image: PropertyImage;
  onDelete: (imageId: string) => void;
  isDeleting: boolean;
  isSelected?: boolean;
  onSelect?: (imageId: string, selected: boolean) => void;
  isBulkDeleteMode?: boolean;
  isIndividualDeleting?: boolean;
}> = ({ image, onDelete, isDeleting, isSelected = false, onSelect, isBulkDeleteMode = false, isIndividualDeleting = false }) => {
  const handleCardClick = () => {
    if (isBulkDeleteMode && onSelect) {
      onSelect(image.id, !isSelected);
    }
  };

  const handleSelectClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onSelect) {
      onSelect(image.id, !isSelected);
    }
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(image.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ' ') && isBulkDeleteMode && onSelect) {
      e.preventDefault();
      onSelect(image.id, !isSelected);
    }
  };

  const getAriaLabel = () => {
    if (!isBulkDeleteMode) return undefined;
    return `${isSelected ? 'Deselect' : 'Select'} ${image.name}`;
  };

  return (
    <div
      className={`${styles.button} ${styles.group} ${isBulkDeleteMode ? styles.button2 : ''
        } ${isSelected ? styles.button3 : styles.button4
        } ${isBulkDeleteMode ? styles.button5 : ''}`}
    >
      {/* Loading overlay */}
      {isIndividualDeleting && (
        <div className={styles.div}>
          <Loader2 className={styles.loader2} />
        </div>
      )}

      {/* Selection checkbox */}
      {isBulkDeleteMode && (
        <button
          type="button"
          onClick={handleSelectClick}
          aria-label={getAriaLabel()}
          className={`${styles.button6} ${isSelected
              ? styles.button7
              : styles.button8
            }`}
        >
          {isSelected && <Check className={styles.check} />}
        </button>
      )}

      <button
        type="button"
        className={styles.cardSurface}
        onClick={handleCardClick}
        onKeyDown={handleKeyDown}
        disabled={!isBulkDeleteMode}
        aria-label={getAriaLabel()}
      >
        <div className={styles.div2}>
          <AuthImage
            url={image.resizedlargefile.url}
            alt={image.name}
            className={styles.authImage}
          />
        </div>
        <div className={styles.div3}>
          <p className={styles.p}>{image.name}</p>
          {image.description && (
            <p className={styles.p2}>{image.description}</p>
          )}
        </div>
      </button>

      {/* Individual delete button - hidden in bulk mode */}
      {!isBulkDeleteMode && (
        <button
          type="button"
          onClick={handleDeleteClick}
          disabled={isDeleting}
          className={styles.button9}
          title="Delete image"
        >
          <Trash2 className={styles.trash2} />
        </button>
      )}
    </div>
  );
};

export const PropertyGalleryDetailPage: React.FC<PropertyGalleryDetailPageProps> = ({
  galleryId,
}) => {
  const router = useRouter();
  const [isFileDrag, setIsFileDrag] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<GalleryUpload[]>([]);
  const previews = useRef(new Set<string>());

  React.useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, []);

  const [selectedImages, setSelectedImages] = useState<Set<string>>(new Set());
  const [isBulkDeleteMode, setIsBulkDeleteMode] = useState(false);
  const [deletingImages, setDeletingImages] = useState<Set<string>>(new Set());
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);

  // Fetch all galleries and find this one by ID
  const { data: galleriesData, isLoading, error, refetch } = usePropertyGalleries();
  const uploadMutation = useUploadGalleryImages();
  const deleteMutation = useDeleteGalleryImage();
  const reorder = useReorderGalleryImages(galleryId);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);

  const gallery = galleriesData?.galleries?.find((g) => g.id === galleryId);

  usePageBreadcrumbLabel(gallery?.name);

  const isUploading = uploadMutation.isPending;
  const hasStarted = !uploadMutation.isIdle;
  const completed = uploads.filter(job => job.status === 'completed').length;
  const failed = uploads.filter(job => job.status === 'failed').length;

  const clearUploads = () => {
    previews.current.forEach(url => URL.revokeObjectURL(url));
    previews.current.clear();
    setUploads([]);
    uploadMutation.reset();
  };

  const queueImages = (selection: FileList | null) => {
    const files = Array.from(selection ?? []).filter(file => file.type.startsWith('image/'));
    if (!files.length || hasStarted) return;

    const additions = files.map((file): GalleryUpload => {
      const preview = URL.createObjectURL(file);
      previews.current.add(preview);
      return { id: generateUploadId(), file, preview, description: '', status: 'pending', progress: 0 };
    });
    setUploads(current => [...current, ...additions]);
  };

  const removePending = (job: GalleryUpload) => {
    URL.revokeObjectURL(job.preview);
    previews.current.delete(job.preview);
    setUploads(current => current.filter(item => item.id !== job.id));
  };

  const updateJob = (id: string, changes: Partial<UploadJob>) => {
    setUploads(current => current.map(job => job.id === id ? { ...job, ...changes } : job));
  };

  const handleUpload = () => {
    if (isUploading || reorder.isPending) return;

    const next = uploads.map((job): GalleryUpload => {
      if (job.status !== 'failed') return job;
      const { file, preview, description } = job;
      return { id: generateUploadId(), file, preview, description, status: 'pending', progress: 0 };
    });
    const jobs = next.filter(job => job.status === 'pending');
    if (!jobs.length) return;

    setUploads(next);
    uploadMutation.mutate({ galleryId, jobs, updateJob }, {
      onSuccess: ({ failedCount }) => {
        if (failedCount === 0) clearUploads();
      },
    });
  };

  const handleDelete = async (imageId: string) => {
    try {
      await deleteMutation.mutateAsync({ galleryId, imageId });
      refetch();
    } catch {
      // error handled via mutation state
    }
  };

  const handleImageSelect = (imageId: string, selected: boolean) => {
    setSelectedImages(prev => {
      const newSet = new Set(prev);
      if (selected) {
        newSet.add(imageId);
      } else {
        newSet.delete(imageId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (!gallery?.images) return;

    const allImageIds = new Set(gallery.images.map(img => img.id));
    setSelectedImages(allImageIds);
  };

  const handleDeselectAll = () => {
    setSelectedImages(new Set());
  };

  const toggleBulkDeleteMode = () => {
    setIsBulkDeleteMode(prev => {
      if (prev) {
        // Exiting bulk mode - clear selections
        setSelectedImages(new Set());
      }
      return !prev;
    });
  };

  const handleBulkDelete = async () => {
    if (selectedImages.size === 0) return;

    setShowDeleteConfirmation(false);
    const imagesToDelete = Array.from(selectedImages);
    setDeletingImages(new Set(imagesToDelete));

    try {
      // Execute all deletions in parallel
      await Promise.all(
        imagesToDelete.map(imageId =>
          deleteMutation.mutateAsync({ galleryId, imageId })
        )
      );

      // Clear selections and exit bulk mode
      setSelectedImages(new Set());
      setIsBulkDeleteMode(false);
      refetch();
    } catch (error) {
      console.error('Bulk delete failed:', error);
    } finally {
      setDeletingImages(new Set());
    }
  };

  const canReorder = !isBulkDeleteMode && !deleteMutation.isPending && !reorder.isPending && !isUploading;
  const images = gallery?.images ?? [];
  const pendingOrder = reorder.isPending ? reorder.variables.idordermap : null;
  const displayedImages = pendingOrder
    ? [...images].sort((a, b) => pendingOrder[a.id] - pendingOrder[b.id])
    : images;

  const moveImage = (from: number, to: number) => {
    if (!canReorder || from < 0 || to < 0 || to >= images.length || from === to) return;
    const next = [...images];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    reorder.mutate({ idordermap: Object.fromEntries(next.map((image, index) => [image.id, index])) });
  };

  const clearDrag = () => {
    setDraggedId(null);
    setTargetId(null);
  };

  if (isLoading) {
    return (
      <Card className={styles.page}>
        <CardContent>
          <div className={styles.loading} />
        </CardContent>
      </Card>
    );
  }

  if (!gallery) {
    return (
      <Card className={styles.page}>
        <CardContent>
          <div className={styles.div8}>
            <AlertTriangle className={styles.alertTriangle} />
            <h3 className={styles.h3}>
              Gallery Not Found
            </h3>
            <p className={styles.p3}>
              {error instanceof Error ? error.message : 'The gallery you are looking for does not exist.'}
            </p>
            <Button onClick={() => router.push('/property-galleries')}>
              <ArrowLeft className={styles.arrowLeft} />
              Back to Galleries
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={styles.page}>
      <Card className={styles.gallery}>
        <div className={styles.toolbar}>
          <span className={styles.imageCount}>
            {images.length} {images.length === 1 ? 'image' : 'images'}
          </span>
          <div className={styles.actions}>
            {isBulkDeleteMode ? (
              <>
                {selectedImages.size > 0 && (
                  <Button
                    variant="destructive"
                    onClick={() => setShowDeleteConfirmation(true)}
                    disabled={deletingImages.size > 0}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    Delete Selected ({selectedImages.size})
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={selectedImages.size === images.length ? handleDeselectAll : handleSelectAll}
                >
                  {selectedImages.size === images.length ? 'Deselect All' : 'Select All'}
                </Button>
                <Button variant="outline" onClick={toggleBulkDeleteMode}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                onClick={toggleBulkDeleteMode}
                disabled={!images.length || reorder.isPending}
              >
                <CheckSquare size={16} aria-hidden="true" />
                Select Multiple
              </Button>
            )}
            <Button
              onClick={() => fileInputRef.current?.click()}
              className={styles.uploadButton}
              disabled={hasStarted}
            >
              <Upload size={16} aria-hidden="true" />
              Upload Photos
            </Button>
          </div>
        </div>
        <section
          aria-label="Gallery images"
          className={styles.dropZone}
          data-dragging-files={isFileDrag}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = hasStarted ? 'none' : 'copy';
            setIsFileDrag(!hasStarted);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setIsFileDrag(false);
            }
          }}
          onDrop={(event) => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            setIsFileDrag(false);
            queueImages(event.dataTransfer.files);
          }}
        >
          {error && (
            <div role="alert" className={styles.orderError}>
              Could not refresh the gallery.{' '}
              <Button variant="outline" size="sm" onClick={() => refetch()}>Refresh</Button>
            </div>
          )}
          {gallery.description && (
            <p className={styles.description}>{gallery.description}</p>
          )}
          {!gallery.images || gallery.images.length === 0 ? (
            <div className={styles.div13}>
              <ImageIcon className={styles.imageIcon} />
              <p className={styles.p5}>Drop photos here or use Upload Photos to add images.</p>
            </div>
          ) : (
            <>
              {reorder.isError && (
                <p role="alert" className={styles.orderError}>Could not save image order. Please try again.</p>
              )}
              <div className={styles.div14}>
                {displayedImages.map((image, index) => (
                  <div
                    key={image.id}
                    className={styles.imageTile}
                    draggable={canReorder && images.length > 1}
                    data-dragging={draggedId === image.id}
                    data-target={targetId === image.id && draggedId !== image.id}
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', image.id);
                      setDraggedId(image.id);
                    }}
                    onDragOver={(event) => {
                      if (!draggedId || !canReorder) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setTargetId(image.id);
                    }}
                    onDragLeave={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTargetId(null);
                    }}
                    onDrop={(event) => {
                      if (!draggedId || !canReorder || event.dataTransfer.types.includes('Files')) return;
                      event.preventDefault();
                      moveImage(images.findIndex((item) => item.id === draggedId), index);
                      clearDrag();
                    }}
                    onDragEnd={clearDrag}
                  >
                    <ImageCard
                      image={image}
                      onDelete={handleDelete}
                      isDeleting={deleteMutation.isPending || reorder.isPending}
                      isSelected={selectedImages.has(image.id)}
                      onSelect={handleImageSelect}
                      isBulkDeleteMode={isBulkDeleteMode}
                      isIndividualDeleting={deletingImages.has(image.id)}
                    />
                    {!isBulkDeleteMode && (
                      <div className={styles.orderBar}>
                        <span><GripVertical size={16} aria-hidden />{index + 1}</span>
                        <button type="button" disabled={!canReorder || index === 0}
                          aria-label={`Move ${image.name} earlier`} onClick={() => moveImage(index, index - 1)}>
                          <ArrowLeft size={16} />
                        </button>
                        <button type="button" disabled={!canReorder || index === images.length - 1}
                          aria-label={`Move ${image.name} later`} onClick={() => moveImage(index, index + 1)}>
                          <ArrowRight size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            className={styles.input}
            onChange={(event) => {
              queueImages(event.currentTarget.files);
              event.currentTarget.value = '';
            }}
          />
        </section>
        {uploads.length > 0 && (
          <aside
            className={styles.uploadPanel}
            aria-labelledby="upload-panel-title"
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes('Files')) event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              queueImages(event.dataTransfer.files);
            }}
          >
            <div className={styles.panelHeader}>
              <h2 id="upload-panel-title" aria-live="polite">
                {hasStarted ? 'Upload progress' : `Pending uploads (${uploads.length})`}
              </h2>
              {hasStarted ? (
                <span role="status">
                  {completed} of {uploads.length} uploaded{failed > 0 && `, ${failed} failed`}
                </span>
              ) : (
                <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  Add Photos
                </Button>
              )}
            </div>
            <div className={styles.previewList}>
              {uploads.map(job => (
                <div key={job.id} className={styles.div17}>
                  <Image
                    src={job.preview}
                    alt={job.file.name}
                    width={80}
                    height={80}
                    unoptimized
                    className={styles.img}
                  />
                  <div className={styles.div18}>
                    <p className={styles.p7} title={job.file.name}>{job.file.name}</p>
                    {hasStarted ? (
                      <UploadProgressBox job={job} />
                    ) : (
                      <>
                        <Label htmlFor={`desc-${job.id}`} className={styles.button12}>
                          Description (Optional)
                        </Label>
                        <Input
                          id={`desc-${job.id}`}
                          value={job.description}
                          onChange={(e) => updateJob(job.id, { description: e.target.value })}
                          placeholder="Optional description"
                          className={styles.input2}
                        />
                      </>
                    )}
                  </div>
                  {!hasStarted && (
                    <button
                      type="button"
                      aria-label={`Remove ${job.file.name}`}
                      onClick={() => removePending(job)}
                      className={styles.button15}
                    >
                      <X className={styles.arrowLeft2} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className={styles.previewActions}>
              {hasStarted ? (
                <>
                  <Button variant="outline" onClick={clearUploads} disabled={isUploading}>
                    {isUploading ? 'Uploading…' : 'Close'}
                  </Button>
                  {!isUploading && failed > 0 && (
                    <Button
                      onClick={handleUpload}
                      disabled={reorder.isPending}
                      className={styles.uploadButton}
                    >
                      Retry Failed ({failed})
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Button variant="outline" onClick={clearUploads}>Cancel</Button>
                  <Button
                    onClick={handleUpload}
                    disabled={reorder.isPending}
                    className={styles.uploadButton}
                  >
                    Upload {uploads.length} {uploads.length === 1 ? 'File' : 'Files'}
                  </Button>
                </>
              )}
            </div>
          </aside>
        )}
      </Card>

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirmation && (
        <div className={styles.div20}>
          <Card className={styles.card}>
            <CardHeader className={styles.cardHeader}>
              <CardTitle className={styles.cardTitle2}>
                <AlertTriangle className={styles.alertTriangle2} />
                Confirm Bulk Delete
              </CardTitle>
            </CardHeader>
            <CardContent className={styles.div15}>
              <p className={styles.p8}>
                Are you sure you want to delete {selectedImages.size} selected image{selectedImages.size === 1 ? '' : 's'}?
                This action cannot be undone.
              </p>
              <div className={styles.div21}>
                <Button
                  variant="outline"
                  onClick={() => setShowDeleteConfirmation(false)}
                  disabled={deletingImages.size > 0}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleBulkDelete}
                  className={styles.button17}
                  disabled={deletingImages.size > 0}
                >
                  {deletingImages.size > 0 ? (
                    <>
                      <Loader2 className={styles.loader22} />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className={styles.arrowLeft} />
                      Delete {selectedImages.size} Image{selectedImages.size === 1 ? '' : 's'}
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};