'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { useBreadcrumbExtra } from './BreadcrumbContext';
import { NAVIGATION } from './navigation';
import styles from './PageBreadcrumb.module.css';

export default function PageBreadcrumb() {
  const pathname = usePathname();
  const extra = useBreadcrumbExtra();
  const [, section, id, action] = pathname.split('/');
  const item = NAVIGATION.find(entry => entry.href === `/${section}`);
  const title = item?.name ?? (section === 'villas' || section === 'villa-management' ? 'Villa Management' : 'Page not found');

  if (!item || !id) return <h1 className={styles.title}>{title}</h1>;

  const detail = id === 'create' ? 'Create' : extra || 'Details';
  return (
    <nav aria-label="Breadcrumb" className={styles.trail}>
      <Link href={item.href}>{title}</Link>
      <ChevronRight size={16} aria-hidden />
      <h1 className={styles.title} aria-current="page" title={detail}>
        {action === 'edit' && 'Edit '}{detail}
      </h1>
    </nav>
  );
}
