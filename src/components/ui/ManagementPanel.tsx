import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { SearchToolbar } from './SearchToolbar';
import { Button } from './Button';
import styles from './ManagementPanel.module.css';

interface ManagementPanelProps {
  itemsLabel: string;
  placeholder: string;
  query: string;
  onQueryChange: (value: string) => void;
  createLabel: string;
  onCreate: () => void;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  children: ReactNode;
}

export function ManagementPanel({
  itemsLabel, placeholder, query, onQueryChange, createLabel, onCreate,
  isLoading, error, onRetry, children,
}: ManagementPanelProps) {
  return (
    <>
      <SearchToolbar itemsLabel={itemsLabel} placeholder={placeholder} query={query} onQueryChange={onQueryChange}>
        <Button onClick={onCreate}>
          <Plus size={16} aria-hidden />
          {createLabel}
        </Button>
      </SearchToolbar>
      <div className={styles.content}>
        {isLoading ? (
          <p className={styles.message} role="status">Loading {itemsLabel}...</p>
        ) : error ? (
          <div className={styles.message} role="alert">
            <p>Error loading {itemsLabel}. {error.message}</p>
            <Button onClick={onRetry} variant="outline">Try Again</Button>
          </div>
        ) : children}
      </div>
    </>
  );
}
