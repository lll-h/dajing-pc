import { createRouter, createWebHistory } from 'vue-router'

import { setupRouterGuard } from './guard'
import { setupRouteComponentPreload } from './preload'
import { constantRoutes } from './routes'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: constantRoutes,
  scrollBehavior: () => ({
    top: 0,
  }),
})

setupRouterGuard(router)
setupRouteComponentPreload(router)

export default router
