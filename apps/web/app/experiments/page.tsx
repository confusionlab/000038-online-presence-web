import Link from 'next/link';
import styles from '../section-page.module.css';

export default function ExperimentsPage() {
  return (
    <main className={styles.page}>
      <section className={styles.frame}>
        <header className={styles.header}>
          <Link href="/" className={styles.backLink}>
            Back to Home
          </Link>
          <span className={styles.number}>(02) Experiments</span>
        </header>
        <div className={styles.body}>
          <h1 className={styles.title}>Experiments</h1>
          <p className={styles.description}>
            This section is staged for upcoming interactive studies and prototypes. Route and style
            are production-ready while experiment content is being finalized.
          </p>
          <p className={styles.note}>
            Placeholder route is live by design for this migration pass.
          </p>
        </div>
      </section>
    </main>
  );
}
