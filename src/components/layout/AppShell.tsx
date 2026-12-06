'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Drawer } from 'antd';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { BreadcrumbProvider } from './BreadcrumbContext';
import styles from './AppShell.module.css';

const sidebarKey = 'admin-sidebar-collapsed';

export default function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' && localStorage.getItem(sidebarKey) === 'true'
  );
  const [open, setOpen] = useState(false);
  const closeNavigation = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia('(min-width: 1001px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [open]);

  function toggleSidebar() {
    setCollapsed(!collapsed);
    localStorage.setItem(sidebarKey, String(!collapsed));
  }

  return (
    <div className={styles.shell}>
      <div className={styles.desktop}>
        <Sidebar expanded={!collapsed} />
      </div>
      <Drawer open={open} placement="left" width={226} closable={false}
        onClose={closeNavigation} styles={{ body: { padding: 0 } }} aria-label="Navigation">
        <Sidebar expanded onNavigate={closeNavigation} />
      </Drawer>
      <div className={styles.workspace}>
        <BreadcrumbProvider>
          <TopBar collapsed={collapsed} toggleSidebar={toggleSidebar} openNavigation={() => setOpen(true)} />
          <main className={styles.main}>
            <div className={styles.content}>{children}</div>
          </main>
        </BreadcrumbProvider>
      </div>
    </div>
  );
}
