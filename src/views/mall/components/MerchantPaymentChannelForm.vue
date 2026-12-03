<template>
  <div class="settlement-form-page mall-page">
    <section class="settlement-editor">
      <div class="settlement-editor-head">
        <div>
          <b>支付配置</b>
          <span>商家级配置默认用于平台 App，店铺配置可覆盖独立 App；提交后需平台审核</span>
        </div>
        <el-tag class="settlement-status-tag" :type="statusType(current?.reviewStatus)" effect="light">
          {{ statusText(current?.reviewStatus) }}
        </el-tag>
      </div>
      <div class="settlement-editor-body">
        <el-form label-position="top" require-asterisk-position="right">
          <div class="settlement-form-section-title">配置范围</div>
          <el-radio-group v-model="scope" class="payment-scope" @change="applyCurrent">
            <el-radio-button label="MERCHANT">商家级配置</el-radio-button>
            <el-radio-button label="SHOP" :disabled="!currentShopId">当前店铺独立 App</el-radio-button>
          </el-radio-group>
          <div class="payment-scope-hint">
            {{ scope === 'MERCHANT'
              ? '商家级配置用于平台多店铺 App，同一商家下未单独配置的店铺共用此商户凭据。'
              : '店铺配置用于当前店铺独立 App，可覆盖 AppID 和商户凭据。' }}
          </div>

          <div class="settlement-form-section-title">基础配置</div>
          <div class="settlement-form-grid">
            <el-form-item label="通道名称" required>
              <el-input v-model="form.channelName" maxlength="64" placeholder="请输入通道名称" />
            </el-form-item>
            <el-form-item label="小程序 AppID" required>
              <el-input v-model="form.appId" placeholder="请输入小程序 AppID" />
            </el-form-item>
            <el-form-item label="小程序 AppSecret" required>
              <el-input
                v-model="form.appSecret"
                show-password
                :placeholder="secretPlaceholder(current?.hasAppSecret, '请输入小程序 AppSecret')"
              />
            </el-form-item>
          </div>

          <template v-if="scope === 'SHOP'">
            <div class="settlement-switch-row">
              <span>
                <b>继承商家级支付凭据</b>
                <small>{{ canInherit ? '商户号、证书、APIv3 密钥和回调地址使用商家级配置' : '商家级配置审核通过后可用' }}</small>
              </span>
              <el-switch v-model="form.inheritMerchantConfig" :disabled="!canInherit" />
            </div>
            <el-alert
              v-if="form.inheritMerchantConfig"
              class="payment-inherit-tip"
              type="info"
              :closable="false"
              show-icon
              title="当前店铺只单独配置独立 App 的 AppID 和 AppSecret，其余支付凭据继承商家级配置。"
            />
          </template>

          <template v-if="!form.inheritMerchantConfig || scope === 'MERCHANT'">
            <div class="settlement-form-section-title">微信支付凭据</div>
            <div class="settlement-form-grid">
              <el-form-item label="微信支付商户号" required>
                <el-input v-model="form.mchId" placeholder="请输入微信支付商户号" />
              </el-form-item>
              <el-form-item label="商户 API 证书序列号" required>
                <el-input v-model="form.certificateSerialNo" placeholder="请输入商户 API 证书序列号" />
              </el-form-item>
              <el-form-item label="微信支付公钥 ID" required>
                <el-input v-model="form.wechatPayPublicKeyId" placeholder="请输入微信支付公钥 ID" />
              </el-form-item>
              <el-form-item label="APIv3 密钥" required>
                <el-input
                  v-model="form.apiV3Key"
                  show-password
                  :placeholder="secretPlaceholder(current?.hasApiV3Key, '请输入 APIv3 密钥')"
                />
              </el-form-item>
              <el-form-item class="wide" label="商户 API 私钥" required>
                <el-input
                  v-model="form.privateKeyRaw"
                  type="textarea"
                  :rows="4"
                  :placeholder="secretPlaceholder(current?.hasPrivateKey, '请输入商户 API 私钥')"
                />
              </el-form-item>
              <el-form-item class="wide" label="微信支付公钥" required>
                <el-input
                  v-model="form.wechatPayPublicKeyRaw"
                  type="textarea"
                  :rows="4"
                  :placeholder="secretPlaceholder(current?.hasWechatPayPublicKey, '请输入微信支付公钥')"
                />
              </el-form-item>
            </div>

            <div class="settlement-form-section-title">回调地址</div>
            <div class="settlement-form-grid">
              <el-form-item label="支付回调地址" required>
                <el-input v-model="form.payNotifyUrl" placeholder="https://" />
              </el-form-item>
              <el-form-item label="退款回调地址" required>
                <el-input v-model="form.refundNotifyUrl" placeholder="https://" />
              </el-form-item>
            </div>
          </template>

          <el-alert
            v-if="current?.reviewStatus === 'PENDING'"
            class="payment-inherit-tip"
            type="warning"
            :closable="false"
            show-icon
            title="配置正在等待平台审核，审核通过前不会用于收款。"
          />
          <el-alert
            v-else-if="current?.reviewStatus === 'REJECTED'"
            class="payment-inherit-tip"
            type="error"
            :closable="false"
            show-icon
            :title="`配置已被驳回：${current.reviewRemark || '请修改后重新提交'}`"
          />
        </el-form>
      </div>
      <div class="settlement-save-bar">
        <span>敏感凭据仅在提交时上传，页面不回显明文；每次提交都会重新进入平台审核</span>
        <el-button type="primary" :loading="saving" @click="save">提交平台审核</el-button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getMerchantDefaultPaymentChannel,
  getMerchantPaymentChannel,
  saveMerchantDefaultPaymentChannel,
  saveMerchantPaymentChannel,
  type PaymentChannelRecord,
  type PaymentChannelSaveData,
} from '@/api/mall/settlement'
import { getCurrentShop, SHOP_CONTEXT_CHANGED } from '@/utils/shop'
import { getRequestErrorMessage } from '@/utils/error'

type ConfigScope = 'MERCHANT' | 'SHOP'

const scope = ref<ConfigScope>('MERCHANT')
const merchantCurrent = ref<PaymentChannelRecord>()
const shopCurrent = ref<PaymentChannelRecord>()
const currentShopId = ref('')
const saving = ref(false)
let loadGeneration = 0
const form = reactive<PaymentChannelSaveData>(emptyForm())

const current = computed(() => scope.value === 'MERCHANT' ? merchantCurrent.value : shopCurrent.value)
const canInherit = computed(() => Boolean(
  merchantCurrent.value?.id
  && (merchantCurrent.value.hasEnabledMerchantConfig
    || (merchantCurrent.value.reviewStatus === 'APPROVED' && merchantCurrent.value.isEnabled)),
))

function emptyForm(): PaymentChannelSaveData {
  return {
    channelName: '', shopId: '', appTarget: '', collectionMode: '3', routeLevel: 'MERCHANT',
    parentId: '', inheritMerchantConfig: false, appId: '', appSecret: '', mchId: '',
    certificateSerialNo: '', privateKeyRaw: '', wechatPayPublicKeyId: '',
    wechatPayPublicKeyRaw: '', apiV3Key: '', payNotifyUrl: '', refundNotifyUrl: '', isEnabled: true,
  }
}

function secretPlaceholder(configured: boolean | undefined, fallback: string) {
  return configured ? '已配置，留空表示保持不变' : fallback
}

function statusText(status?: string) {
  return ({ DRAFT: '草稿', PENDING: '待审核', APPROVED: '已通过', REJECTED: '已驳回' } as Record<string, string>)
    [status || ''] || '未提交'
}

function statusType(status?: string) {
  return status === 'APPROVED' ? 'success' : status === 'REJECTED' ? 'danger' : status === 'PENDING' ? 'warning' : 'info'
}

function applyCurrent() {
  const record = current.value
  Object.assign(form, emptyForm(), record || {}, {
    shopId: scope.value === 'MERCHANT' ? '0' : currentShopId.value,
    routeLevel: scope.value,
    appTarget: scope.value === 'MERCHANT' ? 'platform' : record?.appTarget || '',
    collectionMode: '3',
    parentId: record?.parentId || '',
    inheritMerchantConfig: scope.value === 'SHOP'
      ? Boolean(record?.parentId) || (!record?.id && canInherit.value)
      : false,
    appSecret: '',
    subAppSecret: '',
    privateKeyRaw: '',
    wechatPayPublicKeyRaw: '',
    apiV3Key: '',
  })
}

async function load() {
  const shop = getCurrentShop()
  const generation = ++loadGeneration
  currentShopId.value = shop?.id || ''
  saving.value = false
  try {
    const [merchantResponse, shopResponse] = await Promise.all([
      getMerchantDefaultPaymentChannel(),
      shop?.id ? getMerchantPaymentChannel(shop.id) : Promise.resolve({ data: null }),
    ])
    if (generation !== loadGeneration) return
    merchantCurrent.value = merchantResponse.data || undefined
    shopCurrent.value = shopResponse.data || undefined
    if (scope.value === 'SHOP' && !shop?.id) {
      scope.value = 'MERCHANT'
    }
    applyCurrent()
  } catch (error) {
    if (generation !== loadGeneration) return
    ElMessage.error(getRequestErrorMessage(error) || '加载支付配置失败')
  }
}

function validate() {
  if (scope.value === 'SHOP' && !currentShopId.value) return '请先选择店铺'
  if (!form.channelName?.trim() || !form.appId?.trim()) return '请填写通道名称和小程序 AppID'
  if (!form.appSecret?.trim() && !current.value?.hasAppSecret) return '请输入小程序 AppSecret'
  if (form.inheritMerchantConfig && scope.value === 'SHOP') return ''
  if (!form.mchId?.trim() || !form.certificateSerialNo?.trim() || !form.wechatPayPublicKeyId?.trim()) {
    return '请完整填写微信支付商户信息和凭据'
  }
  if (!form.apiV3Key?.trim() && !current.value?.hasApiV3Key) return '请输入 APIv3 密钥'
  if (!form.privateKeyRaw?.trim() && !current.value?.hasPrivateKey) return '请输入商户 API 私钥'
  if (!form.wechatPayPublicKeyRaw?.trim() && !current.value?.hasWechatPayPublicKey) return '请输入微信支付公钥'
  if (!form.payNotifyUrl?.trim() || !form.refundNotifyUrl?.trim()) return '请填写支付与退款回调地址'
  return ''
}

function buildPayload(): PaymentChannelSaveData {
  const inherit = scope.value === 'SHOP' && Boolean(form.inheritMerchantConfig)
  return {
    ...form,
    id: current.value?.id,
    shopId: scope.value === 'MERCHANT' ? '0' : currentShopId.value,
    routeLevel: scope.value,
    appTarget: scope.value === 'MERCHANT' ? 'platform' : form.appTarget,
    collectionMode: '3',
    inheritMerchantConfig: inherit,
    parentId: inherit ? form.parentId : undefined,
    appId: form.appId?.trim(),
    appSecret: form.appSecret,
    mchId: inherit ? undefined : form.mchId?.trim(),
    certificateSerialNo: inherit ? undefined : form.certificateSerialNo?.trim(),
    wechatPayPublicKeyId: inherit ? undefined : form.wechatPayPublicKeyId?.trim(),
    privateKeyRaw: inherit ? undefined : form.privateKeyRaw,
    wechatPayPublicKeyRaw: inherit ? undefined : form.wechatPayPublicKeyRaw,
    apiV3Key: inherit ? undefined : form.apiV3Key,
    payNotifyUrl: inherit ? undefined : form.payNotifyUrl?.trim(),
    refundNotifyUrl: inherit ? undefined : form.refundNotifyUrl?.trim(),
    isEnabled: true,
  }
}

async function save() {
  const shop = getCurrentShop()
  if (scope.value === 'SHOP' && (!shop?.id || shop.id !== currentShopId.value)) {
    ElMessage.warning('店铺已切换，请重新加载支付配置')
    await load()
    return
  }
  const message = validate()
  if (message) {
    ElMessage.warning(message)
    return
  }
  const generation = loadGeneration
  saving.value = true
  try {
    const payload = buildPayload()
    const response = scope.value === 'MERCHANT'
      ? await saveMerchantDefaultPaymentChannel(payload)
      : await saveMerchantPaymentChannel(payload)
    if (generation !== loadGeneration) return
    if (scope.value === 'MERCHANT') {
      merchantCurrent.value = response.data
    } else {
      shopCurrent.value = response.data
    }
    ElMessage.success('支付配置已提交平台审核')
    await load()
  } catch (error) {
    if (generation !== loadGeneration) return
    ElMessage.error(getRequestErrorMessage(error) || '提交支付配置失败')
  } finally {
    if (generation === loadGeneration) saving.value = false
  }
}

function handleShopContextChanged() {
  void load()
}

onMounted(() => {
  window.addEventListener(SHOP_CONTEXT_CHANGED, handleShopContextChanged)
  void load()
})

onBeforeUnmount(() => {
  window.removeEventListener(SHOP_CONTEXT_CHANGED, handleShopContextChanged)
})
</script>

<style scoped>
.settlement-form-page { height: 100%; overflow: auto; }
.payment-scope { margin-bottom: 8px; }
.payment-scope-hint { margin-bottom: 8px; color: var(--el-text-color-secondary); font-size: 13px; }
.payment-inherit-tip { margin: 4px 0 12px; }
</style>