import type { Router, RouteRecordNormalized } from 'vue-router'

type RouteComponentLoader = () => Promise<unknown>

const backendPrefixes = ['/operator', '/enterprise', '/personal']
const MAX_PRELOAD_COUNT = 10

function requestIdleWork(callback: () => void) {
  globalThis.setTimeout(callback, 800)
}

function isComponentLoader(component: unknown): component is RouteComponentLoader {
  return typeof component === 'function' && !('render' in component)
}

function getRouteComponentLoader(route: RouteRecordNormalized) {
  const component = route.components?.default
  return isComponentLoader(component) ? (component as RouteComponentLoader) : null
}

function getCurrentBackendPrefix(path: string) {
  return backendPrefixes.find((prefix) => path.startsWith(prefix)) || ''
}

function isPreloadCandidate(route: RouteRecordNormalized, backendPrefix: string) {
  if (!route.path.startsWith(backendPrefix)) return false
  if (route.path.includes(':')) return false
  if (route.meta.hidden) return false
  return !!getRouteComponentLoader(route)
}

export function setupRouteComponentPreload(router: Router) {
  const preloadedBackends = new Set<string>()

  router.afterEach((to) => {
    const backendPrefix = getCurrentBackendPrefix(to.path)
    if (!backendPrefix || preloadedBackends.has(backendPrefix)) return

    preloadedBackends.add(backendPrefix)
    requestIdleWork(() => {
      const loaders: RouteComponentLoader[] = []

      for (const route of router.getRoutes()) {
        if (loaders.length >= MAX_PRELOAD_COUNT) break
        if (!isPreloadCandidate(route, backendPrefix)) continue

        const loader = getRouteComponentLoader(route)
        if (loader) loaders.push(loader)
      }

      loaders.forEach((loader) => {
        void loader().catch(() => {
          preloadedBackends.delete(backendPrefix)
        })
      })
    })
  })
}
