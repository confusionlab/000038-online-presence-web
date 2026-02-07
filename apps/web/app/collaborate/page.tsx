import Link from 'next/link';
import styles from '../section-page.module.css';

export default function CollaboratePage() {
  return (
    <main className={styles.page}>
      <section className={styles.frame}>
        <header className={styles.header}>
          <Link href="/" className={styles.backLink}>
            Back to Home
          </Link>
          <span className={styles.number}>(04) Collaborate</span>
        </header>
        <div className={styles.body}>
          <h1 className={styles.title}>Collaborate</h1>
          <p className={styles.description}>
            Collaboration details will be published here. This release establishes the route,
            structure, and visual direction so content can be plugged in directly.
          </p>
          <p className={styles.note}>
            Placeholder route is live by design for this migration pass.
          </p>
        </div>
      </section>
    </main>
  );
}
