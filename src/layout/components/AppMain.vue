<script setup lang="ts">
import type { RouteLocationNormalizedLoaded } from 'vue-router'

const backendPrefixes = ['/personal', '/enterprise', '/operator', '/platform', '/system']

function shouldCacheRoute(route: RouteLocationNormalizedLoaded) {
  if (!backendPrefixes.some((prefix) => route.path.startsWith(prefix))) return false
  if (route.meta.hidden) return false

  return !['/create', '/detail'].some((segment) => route.path.includes(segment))
}

function getCacheKey(route: RouteLocationNormalizedLoaded) {
  return String(route.name || route.path)
}
</script>

<template>
  <el-scrollbar class="app-main-scrollbar">
    <main class="app-main">
      <RouterView v-slot="{ Component, route }">
        <KeepAlive :max="18">
          <component
            :is="Component"
            v-if="shouldCacheRoute(route)"
            :key="getCacheKey(route)"
          />
        </KeepAlive>
        <component
          :is="Component"
          v-if="!shouldCacheRoute(route)"
          :key="route.fullPath"
        />
      </RouterView>
    </main>
  </el-scrollbar>
</template>

<style scoped lang="scss">
.app-main-scrollbar {
  flex: 1;
  min-height: 0;
}

.app-main {
  min-height: calc(100vh - var(--dj-header-height));
  padding: 24px;
}
</style>
