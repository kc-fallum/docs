import React from 'react';
import Link from '@docusaurus/Link';
import styles from './QuickLinks.module.css';

export interface QuickLinkItem {
  title: string;
  description: string;
  to?: string;
  href?: string;
}

interface QuickLinksProps {
  items: QuickLinkItem[];
}

export default function QuickLinks({items}: QuickLinksProps): React.ReactElement {
  return (
    <div className={styles.grid}>
      {items.map((item) => {
        const isExternal = Boolean(item.href);

        return (
          <Link
            key={item.title}
            className={styles.card}
            to={item.to}
            href={item.href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}>
            <span className={styles.title}>
              <span>{item.title}</span>
              {isExternal ? <span aria-hidden="true">↗</span> : null}
            </span>
            <span className={styles.description}>{item.description}</span>
          </Link>
        );
      })}
    </div>
  );
}
