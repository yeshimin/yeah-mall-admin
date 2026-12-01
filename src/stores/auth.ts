import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getCaptcha as getCaptchaApi, login as loginApi, logout as logoutApi } from '@/api/auth'
import { getMerchantMine, getMerchantMineResources, loginMerchant } from '@/api/merchant'
import { getMine, getMineResources } from '@/api/upms'
import { RESOURCE_TYPE, isGroupResourceType, isMenuResourceType } from '@/constants/resource'
import type { MerchantMineVo } from '@/types/merchant'
import type { CaptchaVo, LoginRequest, MineVo, ResourceTreeNode } from '@/types/upms'
import {
  getLoginSubject,
  getToken,
  removeLoginSubject,
  removeToken,
  setLoginSubject,
  setToken,
  type LoginSubject,
} from '@/utils/auth'
import { resetUnauthorizedState } from '@/utils/session'
import { clearCurrentShop } from '@/utils/shop'
import wsService from '@/utils/websocket'
import { useAppStore } from './app'

const MENU_ROUTE_MAP: Record<string, string> = {
  '/system/user': '/system/user',
  '/system/role': '/system/role',
  '/system/menu': '/system/resource',
  '/system/dept': '/system/org',
  '/system/post': '/system/position',
  '/system/dict': '/system/dict',
  '/system/log': '/system/log',
  '/system/log/operlog': '/system/log',
  '/system/log/logininfor': '/system/log',
}

const RESOURCE_STATUS_DISABLED = '2'
const PROFILE_PATH = '/profile'

function isEnabledResource(item: ResourceTreeNode) {
  return item.status !== RESOURCE_STATUS_DISABLED
}

function toAbsolutePath(parentPath: string | undefined, path: string | undefined) {
  if (!path) {
    return ''
  }
  if (path.startsWith('/')) {
    return path
  }
  if (!parentPath) {
    return `/${path}`.replace(/\/+/g, '/')
  }
  return `${parentPath}/${path}`.replace(/\/+/g, '/')
}

function normalizeMenuTree(resources: ResourceTreeNode[], parentPath?: string, forceChecked = false): ResourceTreeNode[] {
  return resources
    .filter(isEnabledResource)
    .flatMap((item) => {
      if (isGroupResourceType(item.type)) {
        return item.children ? normalizeMenuTree(item.children, parentPath, forceChecked) : []
      }
      if (item.visible === false || !isMenuResourceType(item.type)) {
        return []
      }

      const absolutePath = toAbsolutePath(parentPath, item.path)
      const normalizedPath = item.type === RESOURCE_TYPE.MENU ? absolutePath : (MENU_ROUTE_MAP[absolutePath] || absolutePath)
      const normalizedName = absolutePath === '/system/dept' ? '组织管理' : item.name
      const children = item.children ? normalizeMenuTree(item.children, absolutePath, forceChecked) : []
      return [{
        ...item,
        checked: forceChecked || item.checked,
        name: normalizedName,
        path: normalizedPath,
        children,
      }]
    })
    .filter((item) => forceChecked || item.checked === true || (item.children?.length ?? 0) > 0)
    .filter((item) => Boolean(item.path) || Boolean(item.isLink && item.linkUrl) || (item.children?.length ?? 0) > 0)
    .sort((left, right) => (left.sort || 0) - (right.sort || 0))
}

function normalizeResourceTree(resources: ResourceTreeNode[], parentPath?: string, forceChecked = false): ResourceTreeNode[] {
  return resources
    .filter(isEnabledResource)
    .map((item) => {
      const absolutePath = toAbsolutePath(parentPath, item.path)
      const normalizedPath = item.type === RESOURCE_TYPE.MENU ? absolutePath : (MENU_ROUTE_MAP[absolutePath] || absolutePath)
      const nextParentPath = absolutePath || parentPath
      return {
        ...item,
        checked: forceChecked || item.checked,
        path: normalizedPath,
        children: item.children ? normalizeResourceTree(item.children, nextParentPath, forceChecked) : [],
      }
    })
}

function collectAccessiblePaths(resources: ResourceTreeNode[]): string[] {
  const paths: string[] = []

  const walk = (nodes: ResourceTreeNode[]) => {
    nodes.forEach((node) => {
      const hasChildren = Boolean(node.children?.length)
      if (!node.isLink && !hasChildren && node.path) {
        paths.push(node.path)
      }
      if (node.children?.length) {
        walk(node.children)
      }
    })
  }

  walk(resources)
  return paths
}

function findFirstLeafPath(resources: ResourceTreeNode[]): string {
  for (const node of resources) {
    if (node.children?.length) {
      const childPath = findFirstLeafPath(node.children)
      if (childPath) {
        return childPath
      }
    }
    if (!node.isLink && node.path) {
      return node.path
    }
  }
  return ''
}

function collectPermissionSet(resources: ResourceTreeNode[], bucket = new Set<string>()) {
  resources.forEach((node) => {
    if (!isEnabledResource(node)) {
      return
    }
    if (node.checked === true && node.permission) {
      bucket.add(node.permission)
    }
    if (node.children?.length) {
      collectPermissionSet(node.children, bucket)
    }
  })
  return bucket
}

let bootstrapPromise: Promise<void> | null = null
type AuthMineVo = MineVo | MerchantMineVo

export const useAuthStore = defineStore('auth', () => {
  const appStore = useAppStore()
  const token = ref(getToken())
  const subject = ref<LoginSubject>(getLoginSubject())
  const mine = ref<AuthMineVo | null>(null)
  const permissions = ref<string[]>([])
  const resources = ref<ResourceTreeNode[]>([])
  const initialized = ref(false)

  const hasWildcardPermission = computed(() => permissions.value.includes('*:*:*'))
  const normalizedResources = computed(() => normalizeResourceTree(resources.value, undefined, hasWildcardPermission.value))
  const displayName = computed(() => {
    const user = mine.value?.user as Record<string, unknown> | undefined
    return String(user?.nickname || user?.username || user?.loginAccount || '未登录')
  })
  const sidebarMenus = computed(() => normalizeMenuTree(resources.value, undefined, hasWildcardPermission.value))
  const accessiblePaths = computed(() => new Set(collectAccessiblePaths(sidebarMenus.value)))
  const permissionSet = computed(() => {
    const set = collectPermissionSet(normalizedResources.value)
    permissions.value
      .filter((permission) => permission)
      .forEach((permission) => set.add(permission))
    return set
  })
  const firstAccessiblePath = computed(() => findFirstLeafPath(sidebarMenus.value) || PROFILE_PATH)

  function syncRealtimeConnection() {
    if (token.value && subject.value === 'merchant') {
      wsService.init()
      return
    }
    wsService.disconnect()
  }

  async function refreshCaptcha() {
    const response = await getCaptchaApi()
    return response.data as CaptchaVo
  }

  async function login(payload: LoginRequest, nextSubject: LoginSubject = 'admin') {
    const response = nextSubject === 'merchant'
      ? await loginMerchant(payload)
      : await loginApi(payload)
    const nextToken = response.data.token

    setToken(nextToken)
    setLoginSubject(nextSubject)
    token.value = nextToken
    subject.value = nextSubject
    initialized.value = false
    resetUnauthorizedState()

    try {
      await fetchAuthContext()
    } catch (error) {
      await clearAuth()
      throw error
    }
  }

  function assignAuthContext(mineData: AuthMineVo, resourceTree: ResourceTreeNode[]) {
    mine.value = mineData
    permissions.value = mineData.permissions || []
    resources.value = resourceTree || []
    initialized.value = true
    // 登录或刷新恢复商家身份后，全局建立客服长连接。
    syncRealtimeConnection()
  }

  function fetchAuthContext() {
    if (subject.value === 'merchant') {
      return Promise.all([getMerchantMine(), getMerchantMineResources()]).then(([mineResponse, resourceResponse]) => {
        assignAuthContext(mineResponse.data, resourceResponse.data || [])
      })
    }
    return Promise.all([getMine(), getMineResources()]).then(([mineResponse, resourceResponse]) => {
      assignAuthContext(mineResponse.data, resourceResponse.data || [])
    })
  }

  async function bootstrap() {
    if (!token.value) {
      return
    }

    if (initialized.value) {
      syncRealtimeConnection()
      return
    }

    if (!bootstrapPromise) {
      const currentPromise = fetchAuthContext().finally(() => {
        if (bootstrapPromise === currentPromise) {
          bootstrapPromise = null
        }
      })
      bootstrapPromise = currentPromise
    }

    await bootstrapPromise
  }

  async function refreshProfile() {
    if (!token.value) {
      return
    }

    const response = subject.value === 'merchant' ? await getMerchantMine() : await getMine()
    mine.value = response.data
    permissions.value = response.data.permissions || []
  }

  async function refreshAuthContext() {
    if (!token.value) {
      return
    }

    await fetchAuthContext()
  }

  async function clearAuth() {
    wsService.disconnect()
    token.value = ''
    subject.value = 'admin'
    mine.value = null
    permissions.value = []
    resources.value = []
    initialized.value = false
    appStore.clearPageTags()
    clearCurrentShop()
    appStore.resetNavigationModeLoadState()
    removeToken()
    removeLoginSubject()
  }

  async function logout() {
    try {
      if (token.value) {
        await logoutApi()
      }
    } finally {
      await clearAuth()
    }
  }

  function canAccessPath(path: string) {
    return hasWildcardPermission.value || accessiblePaths.value.has(path)
  }

  function hasPermission(permission?: string) {
    if (!permission) {
      return true
    }
    return permissionSet.value.has('*:*:*') || permissionSet.value.has(permission)
  }

  function hasAnyPermission(nextPermissions?: string[]) {
    const validPermissions = nextPermissions?.filter(Boolean) || []
    if (validPermissions.length === 0) {
      return true
    }
    return validPermissions.some((permission) => hasPermission(permission))
  }

  /**
   * 商城旧菜单可能尚未拆分动作资源：未声明动作权限时沿用页面可见性，
   * 一旦后台配置了该动作资源，则必须显式勾选才显示操作。
   */
  function hasActionPermission(permission?: string, allowUndeclared = false) {
    if (!permission || hasPermission(permission)) {
      return true
    }
    if (!allowUndeclared) {
      return false
    }
    const isDeclared = (nodes: ResourceTreeNode[]): boolean => nodes.some((node) => (
      (isEnabledResource(node) && node.permission === permission)
      || (node.children ? isDeclared(node.children) : false)
    ))
    return !isDeclared(resources.value)
  }

  function canAction(
    _pagePath: string,
    options: {
      names?: string[]
      permissions?: string[]
    },
  ) {
    return hasAnyPermission(options.permissions)
  }

  return {
    token,
    subject,
    mine,
    permissions,
    resources,
    initialized,
    displayName,
    sidebarMenus,
    firstAccessiblePath,
    permissionSet,
    refreshCaptcha,
    login,
    bootstrap,
    refreshProfile,
    refreshAuthContext,
    canAccessPath,
    hasPermission,
    hasAnyPermission,
    hasActionPermission,
    canAction,
    clearAuth,
    logout,
  }
})
