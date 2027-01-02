import type { ViewMode } from '../components/NavigationMenu';
import type { ProsceniumTab } from '../components/ProsceniumView';

export interface ChamberRouteDescriptor {
  viewMode: ViewMode;
  path: string;
  aliases: string[];
  title: string;
  prosceniumTab?: ProsceniumTab;
}

export const CHAMBER_ROUTES: ChamberRouteDescriptor[] = [
  {
    viewMode: 'studio',
    path: '/studio',
    aliases: ['/'],
    title: 'Mimi::you · Studio',
  },
  {
    viewMode: 'tailor',
    path: '/tailor',
    aliases: ['/the-tailor'],
    title: 'Mimi::you · Tailor',
  },
  {
    viewMode: 'archive',
    path: '/pocket',
    aliases: ['/the-pocket', '/archive'],
    title: 'Mimi::you · Pocket',
  },
  {
    viewMode: 'the_loom',
    path: '/loom',
    aliases: ['/the-loom'],
    title: 'Mimi::you · Loom',
  },
  {
    viewMode: 'moodboard',
    path: '/moodboard',
    aliases: ['/whiteboard', '/boards'],
    title: 'Mimi::you · Moodboard',
  },
  {
    viewMode: 'omni_loop',
    path: '/omni-loop',
    aliases: ['/world', '/solitairia'],
    title: 'Mimi::you · Omni Loop',
  },
  {
    viewMode: 'foundry',
    path: '/foundry',
    aliases: ['/the-foundry'],
    title: 'Mimi::you · The Foundry',
  },
  {
    viewMode: 'scry',
    path: '/scry',
    aliases: [],
    title: 'Mimi::you · Scry',
  },
  {
    viewMode: 'dossier',
    path: '/dossier',
    aliases: ['/aesthetic-dossier', '/graph', '/taste-graph'],
    title: 'Mimi::you · Dossier',
  },
  {
    viewMode: 'mirror',
    path: '/mirror',
    aliases: ['/obsidian-mirror'],
    title: 'Mimi::you · Mirror',
  },
  {
    viewMode: 'darkroom',
    path: '/darkroom',
    aliases: [],
    title: 'Mimi::you · Darkroom',
  },
  {
    viewMode: 'salon',
    path: '/salon',
    aliases: [],
    title: 'Mimi::you · Salon',
  },
  {
    viewMode: 'clique',
    path: '/proscenium',
    aliases: ['/stage'],
    title: 'Mimi::you · Proscenium',
    prosceniumTab: 'stage',
  },
  {
    viewMode: 'clique',
    path: '/field-guide',
    aliases: ['/guide'],
    title: 'Mimi::you · Field Guide',
    prosceniumTab: 'field-guide',
  },
  {
    viewMode: 'proscenium',
    path: '/proscenium',
    aliases: [],
    title: 'Mimi::you · Proscenium',
    prosceniumTab: 'stage',
  },
  {
    viewMode: 'profile',
    path: '/profile',
    aliases: ['/account'],
    title: 'Mimi::you · Profile',
  },
  {
    viewMode: 'the_edit',
    path: '/edit',
    aliases: ['/the-edit'],
    title: 'Mimi::you · The Edit',
  },
  {
    viewMode: 'wardrobe',
    path: '/wardrobe',
    aliases: [],
    title: 'Mimi::you · Wardrobe',
  },
  {
    viewMode: 'shadow_memory',
    path: '/shadow-memory',
    aliases: ['/shadow'],
    title: 'Mimi::you · Shadow Memory',
  },
  {
    viewMode: 'colophon',
    path: '/colophon',
    aliases: [],
    title: 'Mimi::you · Colophon',
  },
];

export function isPublishedOrStandalonePath(pathname: string, hash: string): boolean {
  const cleanPath = String(pathname || '/').trim().toLowerCase();
  const normalizedPath =
    cleanPath.length > 1 ? cleanPath.replace(/\/+$/, '') : cleanPath;
  const cleanHash = String(hash || '').trim().toLowerCase();
  return (
    normalizedPath === '/privacy' ||
    normalizedPath === '/tos' ||
    cleanPath.startsWith('/z/') ||
    cleanPath.startsWith('/s/') ||
    cleanPath.startsWith('/embed/') ||
    cleanPath.startsWith('/@') ||
    cleanHash.startsWith('#zine/') ||
    cleanHash.startsWith('#handshake/')
  );
}

export function resolveChamberFromLocation(locationLike: {
  pathname?: string;
  search?: string;
  hash?: string;
}): { viewMode: ViewMode; prosceniumTab?: ProsceniumTab } | null {
  const rawPath = String(locationLike.pathname || '/').trim();
  const normalizedPath =
    rawPath.length > 1 ? rawPath.replace(/\/+$/, '').toLowerCase() : '/';
  const search = String(locationLike.search || '');
  const hash = String(locationLike.hash || '').toLowerCase();

  if (isPublishedOrStandalonePath(normalizedPath, hash)) {
    return null;
  }

  if (
    search.includes('stripe_success=true') ||
    search.includes('stripe_cancel=true') ||
    search.includes('billing_portal_return=1') ||
    search.includes('chamber=profile')
  ) {
    return { viewMode: 'profile' };
  }

  // Support explicit ?chamber= or #chamber= deep links
  const chamberParamMatch =
    search.match(/[?&]chamber=([a-z0-9_-]+)/i) || hash.match(/^#chamber=([a-z0-9_-]+)/i);
  if (chamberParamMatch?.[1]) {
    const token = chamberParamMatch[1].toLowerCase();
    const byMode = CHAMBER_ROUTES.find((r) => r.viewMode === token);
    if (byMode) {
      return { viewMode: byMode.viewMode, prosceniumTab: byMode.prosceniumTab };
    }
    const bySlug = CHAMBER_ROUTES.find(
      (r) => r.path === `/${token}` || r.aliases.includes(`/${token}`)
    );
    if (bySlug) {
      return { viewMode: bySlug.viewMode, prosceniumTab: bySlug.prosceniumTab };
    }
  }

  // Support legacy hash routes like #tailor, #loom, #colophon
  if (hash && hash.startsWith('#') && !hash.startsWith('#zine/') && !hash.startsWith('#handshake/')) {
    const hashPath = `/${hash.slice(1).replace(/^\/+/, '')}`;
    const byHash = CHAMBER_ROUTES.find(
      (r) => r.path === hashPath || r.aliases.includes(hashPath)
    );
    if (byHash) {
      return { viewMode: byHash.viewMode, prosceniumTab: byHash.prosceniumTab };
    }
  }

  // Match canonical pathname or aliases (exact match or nested segment like /tailor/...)
  for (const route of CHAMBER_ROUTES) {
    if (route.path === normalizedPath) {
      return { viewMode: route.viewMode, prosceniumTab: route.prosceniumTab };
    }
    if (route.path !== '/' && normalizedPath.startsWith(`${route.path}/`)) {
      return { viewMode: route.viewMode, prosceniumTab: route.prosceniumTab };
    }
    for (const alias of route.aliases) {
      if (alias === normalizedPath) {
        return { viewMode: route.viewMode, prosceniumTab: route.prosceniumTab };
      }
      if (alias !== '/' && normalizedPath.startsWith(`${alias}/`)) {
        return { viewMode: route.viewMode, prosceniumTab: route.prosceniumTab };
      }
    }
  }

  return { viewMode: 'studio' };
}

export function getCanonicalChamberPath(
  viewMode: ViewMode,
  prosceniumTab: ProsceniumTab = 'stage'
): { path: string; title: string } {
  if (viewMode === 'clique' || viewMode === 'proscenium') {
    if (prosceniumTab === 'field-guide') {
      return { path: '/field-guide', title: 'Mimi::you · Field Guide' };
    }
    return { path: '/proscenium', title: 'Mimi::you · Proscenium' };
  }
  const found = CHAMBER_ROUTES.find((r) => r.viewMode === viewMode);
  if (found) {
    return { path: found.path, title: found.title };
  }
  return { path: '/studio', title: 'Mimi::you · Studio' };
}
