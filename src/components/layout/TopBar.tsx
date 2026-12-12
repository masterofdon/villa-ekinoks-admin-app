'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Avatar, Badge, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { CalendarDays, LogOut, Menu, MessageSquare, PanelLeft, Settings } from 'lucide-react';
import { authApi } from '@/lib/services';
import { useChannelFeeds, useChatEvents, useChatUnreadCount, useCurrentUser, useLogout } from '@/hooks/api';
import { villaTimeZone } from '@/lib/date-utils';
import { SocialNotifications } from '@/components/social-media/SocialHealth';
import { switchVilla, useAccessibleVillas } from './VillaWorkspace';
import PageBreadcrumb from './PageBreadcrumb';
import styles from './TopBar.module.css';

function VillaClock() {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time className={styles.clock} dateTime={now.toISOString()} title="Kalkan local time">
      <CalendarDays size={16} />
      {now.toLocaleDateString('en-GB', { timeZone: villaTimeZone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      <span>{now.toLocaleTimeString('en-GB', { timeZone: villaTimeZone, hour: '2-digit', minute: '2-digit' })} TRT</span>
    </time>
  );
}

interface TopBarProps {
  collapsed: boolean;
  toggleSidebar: () => void;
  openNavigation: () => void;
}

const TopBar = ({ collapsed, toggleSidebar, openNavigation }: TopBarProps) => {
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const villas = useAccessibleVillas();
  const logoutMutation = useLogout();
  const villaid = authApi.getCurrentVillaAdminUser()?.villa.id ?? '';
  const { data: feeds = [] } = useChannelFeeds(villaid);
  const pendingBlocks = feeds.reduce((count, feed) =>
    count + Object.values(feed.blocks).filter(block => !block.reviewed).length, 0);
  useChatEvents(villaid);
  const { data: unread = 0 } = useChatUnreadCount(villaid);

  const fullName = user
    ? [user.personalinfo.firstname, user.personalinfo.middlename, user.personalinfo.lastname]
        .filter(Boolean)
        .join(' ')
    : '';
  const displayName = fullName || user?.username || user?.personalinfo.email || 'User';
  const initials = user
    ? `${user.personalinfo.firstname?.[0] || ''}${user.personalinfo.lastname?.[0] || ''}`.toUpperCase() || displayName[0].toUpperCase()
    : 'U';
  // The user model has no picture field yet; pick it up if the API starts returning one.
  const pictureUrl = (user as { profilepicture?: { url?: string } } | undefined)?.profilepicture?.url;

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
      router.push('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const menuItems: MenuProps['items'] = [
    {
      key: 'settings',
      icon: <Settings className={styles.settings} />,
      label: 'Profile & Settings',
      onClick: () => router.push('/settings'),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogOut className={styles.settings} />,
      label: logoutMutation.isPending ? 'Signing out...' : 'Sign out',
      disabled: logoutMutation.isPending,
      onClick: handleLogout,
    },
  ];

  return (
    <header className={styles.header}>
      <div className={styles.title}>
        <button className={styles.toggle} onClick={toggleSidebar}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}>
          <PanelLeft size={19} />
        </button>
        <button className={styles.menu} onClick={openNavigation} aria-label="Open navigation">
          <Menu size={21} />
        </button>
        <PageBreadcrumb />
      </div>
      <select className={styles.villa} aria-label="Active villa" value={villaid} onChange={event => switchVilla(event.target.value)}>
        {villas.data?.map(villa => <option key={villa.id} value={villa.id}>{villa.publicinfo?.name || villa.id}</option>)}
      </select>
      <VillaClock />
      {pendingBlocks > 0 && (
        <button type="button" className={styles.chat} aria-label={`Review ${pendingBlocks} new calendar blocks`}
          title="Review new calendar blocks" onClick={() => router.push('/calendar?review=1')}>
          <Badge count={pendingBlocks} size="small"><CalendarDays size={20} /></Badge>
        </button>
      )}
      {villaid && <SocialNotifications key={villaid} villaid={villaid} className={styles.chat} />}
      {villaid && (
        <button type="button" className={styles.chat} aria-label={`Live chat, ${unread} unread`}
          title="Live chat" onClick={() => router.push('/live-chat')}>
          <Badge count={unread} size="small" color="var(--olive)">
            <MessageSquare size={20} />
          </Badge>
        </button>
      )}
      <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
        <button
          type="button"
          className={styles.profile}
          aria-label={`Account menu for ${displayName}`}
        >
          <Avatar src={pictureUrl} size={36} style={{ backgroundColor: 'var(--olive)' }}>
            {initials}
          </Avatar>
          <span className={styles.name}>{displayName}</span>
          <span className="dropdown-arrow" aria-hidden />
        </button>
      </Dropdown>
    </header>
  );
};

export default TopBar;
