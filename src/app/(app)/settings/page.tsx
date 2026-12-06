'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useCurrentUser, useUpdatePersonalInfo } from '@/hooks/api';
import { Card, CardContent, CardHeader, CardTitle, Input } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { Settings as SettingsIcon, User, Bell, Lock, Palette, Save, ArrowUpRight } from 'lucide-react';
import type { VillaAdminUser, Update_VillaAdminUserPersonalInfo_WC_MLS_XAction } from '@/types';
import styles from './page.module.css';

export default function SettingsPage() {
  const { data: user } = useCurrentUser();
  const villaAdminUser = user as VillaAdminUser;
  const updatePersonalInfo = useUpdatePersonalInfo();

  type Profile = Update_VillaAdminUserPersonalInfo_WC_MLS_XAction;
  const [changes, setChanges] = useState<Partial<Profile>>({});
  const profile: Profile = {
    firstname: user?.personalinfo.firstname ?? '',
    middlename: user?.personalinfo.middlename ?? '',
    lastname: user?.personalinfo.lastname ?? '',
    email: user?.personalinfo.email ?? '',
    phonenumber: user?.personalinfo.phonenumber ?? '',
  };
  const formValues = { ...profile, ...changes };
  const isDirty = !!user && (Object.keys(profile) as (keyof Profile)[]).some(
    key => formValues[key] !== profile[key]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setChanges(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = () => {
    if (!user) return;
    updatePersonalInfo.mutate(
      { userId: user.id, data: formValues },
      { onSuccess: () => setChanges({}) }
    );
  };

  return (
    <div className={styles.grid}>
      <Card className={styles.profile}>
        <CardHeader>
          <CardTitle className={styles.cardTitle}>
            <User className={styles.user} />
            Profile Information
          </CardTitle>
        </CardHeader>
        <CardContent className={styles.cardContent}>
          <div className={styles.fields}>
            <div>
              <label htmlFor="firstname" className={styles.label}>First Name</label>
              <Input
                id="firstname"
                name="firstname"
                value={formValues.firstname}
                onChange={handleChange}
                disabled={updatePersonalInfo.isPending}
              />
            </div>
            <div>
              <label htmlFor="middlename" className={styles.label}>Middle Name</label>
              <Input
                id="middlename"
                name="middlename"
                value={formValues.middlename}
                onChange={handleChange}
                disabled={updatePersonalInfo.isPending}
              />
            </div>
            <div>
              <label htmlFor="lastname" className={styles.label}>Last Name</label>
              <Input
                id="lastname"
                name="lastname"
                value={formValues.lastname}
                onChange={handleChange}
                disabled={updatePersonalInfo.isPending}
              />
            </div>
            <div className={styles.email}>
              <label htmlFor="email" className={styles.label}>Email</label>
              <Input
                id="email"
                name="email"
                type="email"
                value={formValues.email}
                onChange={handleChange}
                disabled={updatePersonalInfo.isPending}
              />
            </div>
            <div>
              <label htmlFor="phonenumber" className={styles.label}>Phone Number</label>
              <Input
                id="phonenumber"
                name="phonenumber"
                value={formValues.phonenumber}
                onChange={handleChange}
                disabled={updatePersonalInfo.isPending}
              />
            </div>
          </div>
          <div className={styles.actions}>
            <Button
              onClick={handleSave}
              disabled={!isDirty || updatePersonalInfo.isPending}
            >
              <Save className={styles.save} />
              {updatePersonalInfo.isPending ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className={styles.cardTitle}>
            <Bell className={styles.user} />
            Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className={styles.cardContent}>
          <div className={styles.row}>
            <div>
              <h4 className={styles.label}>Email Notifications</h4>
              <p className={styles.description}>Receive booking updates via email</p>
            </div>
            <span className={styles.soon}>Coming soon</span>
          </div>
          <div className={styles.row}>
            <div>
              <h4 className={styles.label}>SMS Notifications</h4>
              <p className={styles.description}>Receive urgent alerts via SMS</p>
            </div>
            <span className={styles.soon}>Coming soon</span>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className={styles.cardTitle}>
            <Lock className={styles.user} />
            Security
          </CardTitle>
        </CardHeader>
        <CardContent className={styles.cardContent}>
          <div className={styles.row}>
            <div>
              <h4 className={styles.label}>Change Password</h4>
              <p className={styles.description}>Update your account password</p>
            </div>
            <span className={styles.soon}>Coming soon</span>
          </div>
          <div className={styles.row}>
            <div>
              <h4 className={styles.label}>Two-Factor Authentication</h4>
              <p className={styles.description}>Add an extra layer of security</p>
            </div>
            <span className={styles.soon}>Coming soon</span>
          </div>
        </CardContent>
      </Card>
      {villaAdminUser?.villa && (
        <Card>
          <CardHeader>
            <CardTitle className={styles.cardTitle}>
              <SettingsIcon className={styles.user} />
              Villa Management
            </CardTitle>
          </CardHeader>
          <CardContent className={styles.cardContent}>
            {[
              ['/villa-facilities', 'Villa Facilities'],
              ['/property-galleries', 'Property Galleries'],
              ['/property-rentables', 'Property Rentables'],
            ].map(([href, name]) => (
              <Link key={href} className={styles.link} href={href}>
                {name} <ArrowUpRight size={15} />
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle className={styles.cardTitle}>
            <Palette className={styles.user} />
            Appearance
          </CardTitle>
        </CardHeader>
        <CardContent className={styles.cardContent}>
          <div className={styles.row}>
            <div>
              <h4 className={styles.label}>Theme</h4>
              <p className={styles.description}>Customize the appearance of your dashboard</p>
            </div>
            <span className={styles.soon}>Coming soon</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
