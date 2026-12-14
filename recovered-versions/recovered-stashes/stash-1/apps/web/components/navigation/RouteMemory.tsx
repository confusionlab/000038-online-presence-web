'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

import { ROUTE_MEMORY_KEYS } from '@/components/navigation/routeMemoryKeys';

export function RouteMemory() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;

    const storage = window.sessionStorage;
    const currentPath = storage.getItem(ROUTE_MEMORY_KEYS.currentPath);

    if (currentPath && currentPath !== pathname) {
      storage.setItem(ROUTE_MEMORY_KEYS.prevPath, currentPath);
    }

    storage.setItem(ROUTE_MEMORY_KEYS.currentPath, pathname);
  }, [pathname]);

  return null;
}
