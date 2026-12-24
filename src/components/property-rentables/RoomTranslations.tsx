'use client';

import { useState } from 'react';
import styles from './EditPropertyRentablePage.module.css';

const languages: Record<string, string> = {
  en_GB: 'English (UK)', en_US: 'English (US)', tr_TR: 'Türkçe', de_DE: 'Deutsch',
  fr_FR: 'Français', es_ES: 'Español', it_IT: 'Italiano', nl_NL: 'Nederlands',
  ru_RU: 'Русский', ar_SA: 'العربية', fa_IR: 'فارسی', uk_UA: 'Українська',
  kk_KZ: 'Қазақша', uz_UZ: 'O‘zbekcha', ur_PK: 'اردو', tk_TM: 'Türkmençe', zh_CN: '简体中文',
};

type Translations = Record<string, string>;

export function RoomTranslations({ value, onChange, disabled }: {
  value: Translations;
  onChange: (translations: Translations) => void;
  disabled: boolean;
}) {
  const [locale, setLocale] = useState('tr_TR');
  return (
    <div>
      <label className={styles.label} htmlFor="room-language">Description translations</label>
      <select className={styles.textarea} id="room-language" value={locale} disabled={disabled}
        onChange={event => setLocale(event.target.value)}>
        {Object.entries(languages).map(([code, name]) => (
          <option key={code} value={code}>{name}{value[code]?.trim() ? ' ✓' : ''}</option>
        ))}
      </select>
      <p className={styles.label} id="translation-help">
        Choose a language to edit its description. Leave it blank to use the default.
        Save the room to apply changes in all languages.
      </p>
      <textarea key={locale} className={styles.textarea} dir="auto" lang={locale.replace('_', '-')}
        aria-label={languages[locale] + ' description'} aria-describedby="translation-help"
        rows={5} maxLength={4000} disabled={disabled} value={value[locale] ?? ''}
        onChange={event => onChange({ ...value, [locale]: event.target.value })} />
    </div>
  );
}
