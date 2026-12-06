import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui';
import styles from './SearchToolbar.module.css';

interface SearchToolbarProps {
  itemsLabel: string;
  placeholder: string;
  query: string;
  onQueryChange: (value: string) => void;
  children: ReactNode;
  filters?: ReactNode;
}

export function SearchToolbar({ itemsLabel, placeholder, query, onQueryChange, children, filters }: SearchToolbarProps) {
  return (
    <div className={styles.toolbar}>
      <div className={styles.search}>
        <Search size={16} aria-hidden />
        <Input type="search" aria-label={`Search ${itemsLabel}`} placeholder={placeholder}
          value={query} onChange={event => onQueryChange(event.target.value)} />
      </div>
      <div className={styles.actions}>{children}</div>
      {filters}
    </div>
  );
}
