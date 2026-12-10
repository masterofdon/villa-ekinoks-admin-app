'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Tooltip } from 'antd';
import { X } from 'lucide-react';
import clsx from 'clsx';
import symbol from '../../../assets/logo/logo-symbol-color.svg';
import logo from '../../../assets/logo/logo-wide-color.svg';
import { useCatalogAccess } from '@/hooks/api';
import { NAVIGATION } from './navigation';
import styles from './Sidebar.module.css';

const groups = ['Workspace', 'Pricing', 'Property'];

interface SidebarProps {
  expanded?: boolean;
  onNavigate?: () => void;
}

export default function Sidebar({ expanded, onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const { data: canManageCatalog } = useCatalogAccess();
  const navigation = NAVIGATION.filter(item => !item.systemOnly || canManageCatalog);

  function itemLink(item: typeof NAVIGATION[number]) {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    const link = (
      <Link key={item.href} href={item.href} aria-label={item.name} onClick={onNavigate}
        aria-current={active ? 'page' : undefined} className={clsx(styles.link, active && styles.linkActive)}>
        <item.icon className={styles.icon} />
        {expanded && item.name}
      </Link>
    );
    return expanded ? link : <Tooltip key={item.href} title={item.name} placement="right">{link}</Tooltip>;
  }

  return (
    <aside className={clsx(styles.aside, expanded && styles.expanded)}>
      <div className={styles.brand}>
        <Image src={expanded ? logo : symbol} alt="Villa Ekinoks" loading="eager" className={styles.image} />
        {onNavigate && <button aria-label="Close navigation" onClick={onNavigate} className={styles.close}><X size={18} /></button>}
      </div>
      <nav className={styles.nav} aria-label="Admin">
        {groups.map(group => (
          <div key={group} className={styles.group}>
            {expanded && <p>{group}</p>}
            {navigation.filter(item => item.group === group).map(itemLink)}
          </div>
        ))}
      </nav>
      <div className={styles.footer}>{navigation.filter(item => !item.group).map(itemLink)}</div>
    </aside>
  );
}
