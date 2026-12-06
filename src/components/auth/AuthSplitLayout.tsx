import type { ReactNode } from 'react';
import Image from 'next/image';
import loginBackground from '../../../assets/animation/home-login.jpg';
import ekinoksLogo from '../../../assets/logo/logo-wide-color.svg';
import styles from './AuthSplitLayout.module.css';

export function AuthSplitLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.layout}>
      <section className={styles.panel}>
        <div className={styles.content}>
          <Image src={ekinoksLogo} alt="Villa Ekinoks" loading="eager" className={styles.logo} />
          {children}
        </div>
      </section>
      <div className={styles.scene}>
        <Image src={loginBackground} alt="" fill loading="eager" placeholder="blur"
          sizes="(min-width: 800px) 54vw, 100vw" className={styles.image} />
        <p>Gateway to the true<br />Turkish Riviera Experience.</p>
      </div>
    </main>
  );
}
