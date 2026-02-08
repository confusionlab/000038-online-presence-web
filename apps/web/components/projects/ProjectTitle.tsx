import styles from './ProjectTitle.module.css';

type ProjectTitleProps = {
  title: string;
  fusionA?: string | null;
  fusionB?: string | null;
};

export function ProjectTitle({ title, fusionA, fusionB }: ProjectTitleProps) {
  return (
    <section className={styles.root} aria-label="Project title">
      <h1 className={styles.title}>{title}</h1>
      <div className={styles.fusionWrap}>
        <svg
          className={styles.arrow}
          width="144"
          height="148"
          viewBox="0 0 144 148"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M143.667 0.75H114.466V146.683H143.667M113.743 73.2266H1.06055M1.06055 73.2266L12.6505 61.6366M1.06055 73.2266L12.6505 84.8166"
            stroke="black"
            strokeWidth="1.5"
          />
        </svg>
        <div className={styles.labels}>
          <p className={styles.fusionText}>{fusionA || ' '}</p>
          <p className={styles.fusionText}>{fusionB || ' '}</p>
        </div>
      </div>
    </section>
  );
}
