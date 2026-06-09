<script setup lang="ts">
import { Key, Lock, User } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { loginByMobile, loginByPassword, sendAuthCode } from '@/api/modules/auth'
import { LOGIN_TYPE_ENUM, MOBILE_PATTERN } from '@/enum/auth'
import { ACCOUNT_TYPE } from '@/enum/role'
import { useMessageStore } from '@/store/modules/message'
import { usePermissionStore } from '@/store/modules/permission'
import { useUserStore } from '@/store/modules/user'
import type { LoginType, PasswordLoginForm, SmsLoginForm } from '@/types/auth'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const permissionStore = usePermissionStore()
const messageStore = useMessageStore()

const activeMethod = ref<LoginType>(LOGIN_TYPE_ENUM.password)
const loading = ref(false)
const smsLoading = ref(false)
const countdown = ref(0)
let timer: number | null = null

const passwordForm = reactive<PasswordLoginForm>({
  account: '',
  password: '',
})

const smsForm = reactive<SmsLoginForm>({
  mobile: '',
  smsCode: '',
})

const captcha = ref('')
const captchaChars = ref(createCaptchaChars())
const captchaCode = computed(() => captchaChars.value.map((item) => item.value).join(''))

function createCaptchaChars() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const colors = ['#1f73ff', '#0f766e', '#9333ea', '#dc2626', '#ca8a04']

  return Array.from({ length: 4 }, () => ({
    value: chars[Math.floor(Math.random() * chars.length)],
    color: colors[Math.floor(Math.random() * colors.length)],
    rotate: `${Math.floor(Math.random() * 25) - 12}deg`,
    offset: `${Math.floor(Math.random() * 5) - 2}px`,
  }))
}

function refreshCaptcha() {
  captchaChars.value = createCaptchaChars()
  captcha.value = ''
}

function resetCountdown() {
  if (timer) {
    window.clearInterval(timer)
    timer = null
  }
  countdown.value = 0
}

function startCountdown() {
  resetCountdown()
  countdown.value = 60
  timer = window.setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      resetCountdown()
    }
  }, 1000)
}

async function handleSendCode() {
  if (!MOBILE_PATTERN.test(smsForm.mobile)) {
    ElMessage.warning('请输入正确的手机号')
    return
  }

  smsLoading.value = true
  try {
    await sendAuthCode({
      channel: 'mobile',
      target: smsForm.mobile,
      scene: 'login_mobile',
    })
    ElMessage.success('验证码已发送，请注意查收')
    startCountdown()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '验证码发送失败')
  } finally {
    smsLoading.value = false
  }
}

async function enterSystem(redirect?: string) {
  if (!userStore.userInfo) return

  permissionStore.mountRoutes(router, userStore.userInfo)

  try {
    await messageStore.refreshStats()
  } catch {
    // Message stats are not required to complete login.
  }

  const fallbackTarget = userStore.landingPath
  const expectedTarget = redirect || fallbackTarget
  const resolvedTarget = router.resolve(expectedTarget)
  const finalTarget = resolvedTarget.name === 'NotFound' ? fallbackTarget : expectedTarget

  await router.replace(finalTarget)
}

function resetUnauthorizedSession() {
  userStore.resetUser()
  permissionStore.resetRoutes(router)
  messageStore.resetStats()
}

function getRoleMismatchMessage(accountType?: string | null) {
  if (accountType === ACCOUNT_TYPE.operator) {
    return '运营方账号请前往独立的运营后台登录页'
  }

  if (accountType !== ACCOUNT_TYPE.enterprise && route.query.subject === 'enterprise') {
    return '当前账号不是企业/机构账号，请切换到正确入口登录'
  }

  return ''
}

async function handleLogin() {
  loading.value = true
  try {
    const redirect = route.query.redirect ? String(route.query.redirect) : undefined
    const response =
      activeMethod.value === LOGIN_TYPE_ENUM.password
        ? await submitPasswordLogin()
        : await submitSmsLogin()

    if (!response) return

    userStore.applyLoginResult(response)

    const accountType = userStore.userInfo?.accountType
    const mismatchMessage = getRoleMismatchMessage(accountType)
    if (mismatchMessage) {
      resetUnauthorizedSession()
      ElMessage.error(mismatchMessage)
      if (accountType === ACCOUNT_TYPE.operator) {
        router.replace('/operator-login')
      }
      return
    }

    if (response.needResetPassword) {
      router.replace({
        path: '/first-login-reset-password',
        query: redirect ? { redirect } : undefined,
      })
      return
    }

    permissionStore.resetRoutes(router)
    await enterSystem(redirect)
    ElMessage.success('已进入企业后台')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '登录失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

function submitPasswordLogin() {
  if (!passwordForm.account || !passwordForm.password) {
    ElMessage.warning('请填写用户名和密码')
    return null
  }

  if (captcha.value.trim().toUpperCase() !== captchaCode.value) {
    ElMessage.warning('请输入正确的验证码')
    refreshCaptcha()
    return null
  }

  return loginByPassword(passwordForm)
}

function submitSmsLogin() {
  if (!smsForm.mobile || !smsForm.smsCode) {
    ElMessage.warning('请填写手机号和验证码')
    return null
  }

  if (!MOBILE_PATTERN.test(smsForm.mobile)) {
    ElMessage.warning('请输入正确的手机号')
    return null
  }

  return loginByMobile({
    mobile: smsForm.mobile,
    code: smsForm.smsCode,
  })
}

onBeforeUnmount(() => {
  resetCountdown()
})
</script>

<template>
  <main class="login-page">
    <section class="login-card" aria-label="企业后台登录">
      <header class="login-header">
        <img class="login-logo" src="/ai-qc-logo.jpg" alt="AI质检猿" />
        <h1>AI质检猿-质量基础创新平台-管理后台</h1>
      </header>

      <div class="method-tabs">
        <button
          type="button"
          :class="{ active: activeMethod === LOGIN_TYPE_ENUM.password }"
          @click="activeMethod = LOGIN_TYPE_ENUM.password"
        >
          密码登录
        </button>
        <button
          type="button"
          :class="{ active: activeMethod === LOGIN_TYPE_ENUM.mobile }"
          @click="activeMethod = LOGIN_TYPE_ENUM.mobile"
        >
          手机登录
        </button>
      </div>

      <form class="login-form" @submit.prevent="handleLogin">
        <template v-if="activeMethod === LOGIN_TYPE_ENUM.password">
          <label class="field-row">
            <el-icon class="field-icon"><User /></el-icon>
            <input v-model="passwordForm.account" autocomplete="username" placeholder="用户名" />
          </label>

          <label class="field-row">
            <el-icon class="field-icon"><Lock /></el-icon>
            <input
              v-model="passwordForm.password"
              autocomplete="current-password"
              placeholder="密码"
              type="password"
            />
          </label>

          <div class="captcha-row">
            <label class="field-row">
              <el-icon class="field-icon"><Key /></el-icon>
              <input v-model="captcha" autocomplete="off" placeholder="验证码" />
            </label>
            <button class="captcha-box" type="button" title="点击刷新验证码" @click="refreshCaptcha">
              <span
                v-for="(item, index) in captchaChars"
                :key="`${item.value}-${index}`"
                :style="{ color: item.color, transform: `translateY(${item.offset}) rotate(${item.rotate})` }"
              >
                {{ item.value }}
              </span>
            </button>
          </div>
        </template>

        <template v-else>
          <label class="field-row">
            <el-icon class="field-icon"><User /></el-icon>
            <input v-model="smsForm.mobile" autocomplete="tel" placeholder="手机号" />
          </label>

          <div class="captcha-row">
            <label class="field-row">
              <el-icon class="field-icon"><Key /></el-icon>
              <input v-model="smsForm.smsCode" autocomplete="one-time-code" placeholder="验证码" />
            </label>
            <button
              class="sms-button"
              type="button"
              :disabled="smsLoading || countdown > 0"
              @click="handleSendCode"
            >
              {{ countdown > 0 ? `${countdown}s` : '发送验证码' }}
            </button>
          </div>
        </template>

        <button class="submit-button" type="submit" :disabled="loading">
          {{ loading ? '登录中...' : '登录' }}
        </button>
      </form>
    </section>

    <footer class="login-footer">
      <p>主办单位：株洲市市场监督管理局&nbsp;&nbsp;|&nbsp;&nbsp;运营单位：湖南众人科技有限公司&nbsp;&nbsp;|&nbsp;&nbsp;技术支持：xxx</p>
      <p>ICP备案编号：xxxx</p>
    </footer>
  </main>
</template>

<style scoped lang="scss">
.login-page {
  position: relative;
  min-height: 100vh;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: #f3f7fd;
  color: #111827;
  font-family:
    "Microsoft YaHei",
    "PingFang SC",
    Arial,
    sans-serif;
}

.login-card {
  box-sizing: border-box;
  width: 520px;
  height: 360px;
  padding: 44px 54px 40px;
  margin-top: -22px;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 0 0 8px rgb(47 115 255 / 8%);
}

.login-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 22px;
}

.login-logo {
  width: 56px;
  height: 56px;
  object-fit: cover;
  object-position: center 14%;
  border-radius: 50%;
}

.login-header h1 {
  margin: 0;
  font-size: 20px;
  line-height: 1.25;
  font-weight: 700;
  color: #111;
  white-space: nowrap;
}

.method-tabs {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  width: 260px;
  margin: 0 auto 22px;
  gap: 56px;
}

.method-tabs button {
  height: 30px;
  padding: 0;
  border: 0;
  border-bottom: 1px solid transparent;
  background: transparent;
  color: #111;
  cursor: pointer;
  font-size: 15px;
  line-height: 30px;
}

.method-tabs button.active {
  color: #1d72ff;
  border-bottom-color: #1d72ff;
}

.login-form {
  display: grid;
  min-height: 136px;
  align-content: start;
  gap: 14px;
}

.field-row {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  align-items: center;
  min-width: 0;
}

.field-icon {
  justify-self: start;
  color: #8d969f;
  font-size: 20px;
}

.field-row input {
  width: 100%;
  height: 32px;
  min-width: 0;
  box-sizing: border-box;
  padding: 0 13px;
  border: 1px solid #c8d0da;
  border-radius: 2px;
  outline: none;
  color: #111;
  font-size: 15px;
}

.field-row input:focus {
  border-color: #2b74ff;
}

.captcha-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 116px;
  gap: 13px;
  align-items: center;
}

.captcha-box {
  height: 32px;
  border: 1px solid #c8d0da;
  border-radius: 2px;
  background:
    linear-gradient(15deg, transparent 48%, rgb(31 115 255 / 18%) 49%, rgb(31 115 255 / 18%) 51%, transparent 52%),
    linear-gradient(-12deg, transparent 48%, rgb(17 24 39 / 12%) 49%, rgb(17 24 39 / 12%) 51%, transparent 52%),
    #f9fbff;
  color: #1f73ff;
  cursor: pointer;
  font-family: Consolas, "Courier New", monospace;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 4px;
  overflow: hidden;
}

.captcha-box span {
  display: inline-block;
}

.sms-button {
  height: 32px;
  padding: 0 13px;
  border: 1px solid #1f73ff;
  border-radius: 2px;
  background: #fff;
  color: #1f73ff;
  cursor: pointer;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
}

.sms-button:disabled {
  cursor: default;
  opacity: 0.7;
}

.submit-button {
  width: calc(100% - 30px);
  height: 32px;
  margin-left: 30px;
  border: 0;
  border-radius: 2px;
  background: #1f73ff;
  color: #fff;
  cursor: pointer;
  font-size: 16px;
  font-weight: 700;
  line-height: 32px;
}

.submit-button:disabled {
  cursor: default;
  opacity: 0.76;
}

.login-footer {
  position: fixed;
  left: 50%;
  bottom: 49px;
  transform: translateX(-50%);
  width: min(520px, calc(100vw - 32px));
  color: #111;
  text-align: center;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.7;
}

.login-footer p {
  margin: 0;
}

@media (max-width: 520px) {
  .login-card {
    width: min(520px, calc(100vw - 56px));
    height: 360px;
    padding-inline: 24px;
  }

  .login-header h1 {
    white-space: normal;
  }
}
</style>
