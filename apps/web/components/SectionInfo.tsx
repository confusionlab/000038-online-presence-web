import styles from './SectionInfo.module.css';

type SectionInfoProps = {
  heading: string;
  tag: string;
  body: string;
};

export function SectionInfo({heading, tag, body}: SectionInfoProps) {
  return (
    <section className={styles.sectionInfo}>
      <div className={`${styles.line} ${styles.topLine}`} aria-hidden="true" />

      <div className={styles.titleWrap}>
        <h2 className={styles.heading}>{heading}</h2>
      </div>

      <div className={`${styles.line} ${styles.middleLine}`} aria-hidden="true" />

      <div className={styles.content}>
        <p className={styles.tag}>{tag}</p>
        <p className={styles.body}>{body}</p>
      </div>

      <div className={`${styles.line} ${styles.bottomLine}`} aria-hidden="true" />
    </section>
  );
}

export type {SectionInfoProps};
