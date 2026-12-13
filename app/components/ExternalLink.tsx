import type { MouseEvent, ReactNode } from 'react';

import { toBridgeError, useBridge } from '@/bridge';

import styles from './ExternalLink.module.css';

interface ExternalLinkProps {
  href: string;
  children: ReactNode;
}

/** Opens the link in the system browser through the bridge, never inside the app window. */
export function ExternalLink({ href, children }: ExternalLinkProps) {
  const bridge = useBridge();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    bridge.system.openExternal(href).catch((error: unknown) => {
      bridge.log.error(`Could not open ${href}: ${toBridgeError(error).message}`);
    });
  };

  return (
    <a
      className={styles.link}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
    >
      {children}
    </a>
  );
}
