import Link from 'next/link';
import styles from '../section-page.module.css';

export default function ManifestoPage() {
  return (
    <main className={styles.page}>
      <section className={styles.frame}>
        <header className={styles.header}>
          <Link href="/" className={styles.backLink}>
            Back to Home
          </Link>
          <span className={styles.number}>(01) Manifesto</span>
        </header>
        <div className={styles.body}>
          <h1 className={styles.title}>Manifesto</h1>
          <p className={styles.description}>
            We are shaping this page next. The current release reserves the route and visual system
            so manifesto content can be dropped in without redesign.
          </p>
          <p className={styles.note}>
            Placeholder route is live by design for this migration pass.
          </p>
        </div>
      </section>
    </main>
  );
}
