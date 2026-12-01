<template>
  <div class="mall-page distribution-settings-page">
    <section class="distribution-metrics">
      <article><span>已通过推广员</span><b>{{ stats.promoterCount }}</b><small>待审核 {{ stats.pendingPromoterCount }}</small></article>
      <article><span>邀请人数</span><b>{{ stats.inviteeCount }}</b><small>累计绑定关系</small></article>
      <article><span>分销成交额</span><b>{{ money(stats.orderAmount) }}</b><small>{{ stats.orderCount }} 笔分销订单</small></article>
      <article><span>待结算佣金</span><b>{{ money(stats.pendingCommission) }}</b><small>冻结期内</small></article>
      <article><span>可打款佣金</span><b>{{ money(stats.availableCommission) }}</b><small>已打款 {{ money(stats.settledCommission) }}</small></article>
    </section>

    <section class="distribution-form-card" v-loading="loading">
      <div class="distribution-form-head">
        <div>
          <h3>店铺分销设置</h3>
          <p>分销由商家自主运营，平台只查看统计，不参与配置与打款。</p>
        </div>
        <el-switch v-model="form.isEnabled" active-text="启用分销" inactive-text="关闭分销" />
      </div>

      <el-form label-position="top" class="distribution-form">
        <div class="distribution-form-grid">
          <el-form-item label="分销层级">
            <el-radio-group v-model="form.levelCount">
              <el-radio-button :value="1">一级分销</el-radio-button>
              <el-radio-button :value="2">二级分销</el-radio-button>
            </el-radio-group>
            <div class="distribution-field-tip">二级分销仅支持两级，符合常见合规口径。</div>
          </el-form-item>

          <el-form-item label="商品范围">
            <el-radio-group v-model="form.productScope">
              <el-radio-button :value="1">全部商品</el-radio-button>
              <el-radio-button :value="2">指定商品</el-radio-button>
            </el-radio-group>
            <div class="distribution-field-tip">
              指定商品需在
              <el-link class="distribution-product-rate-link" type="primary" @click="goProductRates">商品费率</el-link>
              中逐个启用。
            </div>
          </el-form-item>

          <el-form-item label="一级佣金比例（%）">
            <el-input-number v-model="form.level1Rate" :min="0" :max="100" :precision="2" :step="0.5" controls-position="right" />
            <div class="distribution-field-tip">直接邀请人获得的佣金比例。</div>
          </el-form-item>

          <el-form-item label="二级佣金比例（%）">
            <el-input-number
              v-model="form.level2Rate"
              :min="0"
              :max="100"
              :precision="2"
              :step="0.5"
              :disabled="form.levelCount < 2"
              controls-position="right"
            />
            <div class="distribution-field-tip">一级邀请人的上级获得的佣金比例。</div>
          </el-form-item>

          <el-form-item label="佣金冻结天数">
            <el-input-number v-model="form.freezeDays" :min="0" :max="365" :step="1" controls-position="right" />
            <div class="distribution-field-tip">订单完成后进入冻结期，期满才能打款。</div>
          </el-form-item>

          <el-form-item label="最低打款金额（元）">
            <el-input-number v-model="form.minPayoutAmount" :min="0" :precision="2" :step="1" controls-position="right" />
            <div class="distribution-field-tip">低于该金额时不允许生成打款批次。</div>
          </el-form-item>
        </div>

        <el-form-item label="推广员申请审核">
          <el-switch v-model="form.applyAudit" active-text="会员申请后需商家审核" inactive-text="申请即通过" />
        </el-form-item>

        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="3" maxlength="255" show-word-limit placeholder="填写分销说明，仅商家后台可见" />
        </el-form-item>
      </el-form>

      <div class="distribution-form-actions">
        <el-button @click="loadData">重置</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存设置</el-button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  getDistributionConfig,
  getDistributionStats,
  saveDistributionConfig,
  type DistributionConfig,
  type DistributionStats,
} from '@/api/mall/mchDistribution'
import { getCurrentShop, SHOP_CONTEXT_CHANGED } from '@/utils/shop'

defineOptions({ name: 'MchDistributionSettings' })

const router = useRouter()
const loading = ref(false)
const saving = ref(false)
let requestGeneration = 0
const form = reactive<DistributionConfig>({
  shopId: '',
  isEnabled: false,
  levelCount: 1,
  level1Rate: 5,
  level2Rate: 2,
  productScope: 1,
  freezeDays: 7,
  minPayoutAmount: 0,
  applyAudit: true,
  remark: '',
})
const stats = reactive<DistributionStats>({
  promoterCount: 0,
  pendingPromoterCount: 0,
  inviteeCount: 0,
  orderCount: 0,
  orderAmount: 0,
  pendingCommission: 0,
  availableCommission: 0,
  settledCommission: 0,
  canceledCommission: 0,
})

function money(value: number | string | null | undefined) {
  return `¥${Number(value || 0).toFixed(2)}`
}

function currentShopId() {
  return getCurrentShop()?.id || ''
}

async function loadData() {
  const shopId = currentShopId()
  if (!shopId) return
  const generation = ++requestGeneration
  loading.value = true
  try {
    const [configResponse, statResponse] = await Promise.all([
      getDistributionConfig(shopId),
      getDistributionStats(shopId),
    ])
    if (generation !== requestGeneration || shopId !== currentShopId()) return
    const config = configResponse.data
    const stat = statResponse.data
    Object.assign(form, {
      shopId,
      isEnabled: Boolean(config.isEnabled),
      levelCount: Number(config.levelCount || 1),
      level1Rate: Number(config.level1Rate || 0),
      level2Rate: Number(config.level2Rate || 0),
      productScope: Number(config.productScope || 1),
      freezeDays: Number(config.freezeDays ?? 7),
      minPayoutAmount: Number(config.minPayoutAmount || 0),
      applyAudit: Boolean(config.applyAudit),
      remark: config.remark || '',
    })
    Object.assign(stats, stat)
  } finally {
    if (generation === requestGeneration) loading.value = false
  }
}

async function save() {
  const shopId = currentShopId()
  if (!shopId) return
  if (form.shopId !== shopId) {
    ElMessage.warning('店铺已切换，请重新加载后保存')
    await loadData()
    return
  }
  const generation = requestGeneration
  if (form.levelCount === 2 && Number(form.level1Rate) + Number(form.level2Rate) > 100) {
    ElMessage.warning('一级和二级佣金比例合计不能超过100%')
    return
  }
  saving.value = true
  try {
    await saveDistributionConfig({ ...form, shopId })
    if (generation !== requestGeneration || shopId !== currentShopId()) return
    ElMessage.success('分销设置已保存')
    await loadData()
  } finally {
    if (generation === requestGeneration) saving.value = false
  }
}

function goProductRates() {
  router.push('/mall/distribution/product-rates')
}

function handleShopContextChanged() {
  requestGeneration += 1
  saving.value = false
  form.shopId = ''
  void loadData()
}

onMounted(() => {
  window.addEventListener(SHOP_CONTEXT_CHANGED, handleShopContextChanged)
  void loadData()
})

onBeforeUnmount(() => {
  requestGeneration += 1
  window.removeEventListener(SHOP_CONTEXT_CHANGED, handleShopContextChanged)
})
</script>

<style scoped>
.distribution-metrics {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 14px;
}
.distribution-metrics article {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px;
  border: 1px solid #e3e9e5;
  border-radius: 10px;
  background: #fff;
}
.distribution-metrics span { color: #6b7a72; font-size: 13px; }
.distribution-metrics b { color: #17302a; font-size: 21px; line-height: 1.2; }
.distribution-metrics small { color: #8a9891; font-size: 12px; }
.distribution-form-card {
  padding: 20px;
  border: 1px solid #e3e9e5;
  border-radius: 12px;
  background: #fff;
}
.distribution-form-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 18px;
  border-bottom: 1px solid #edf1ee;
}
.distribution-form-head h3 { margin: 0; font-size: 17px; color: #17302a; }
.distribution-form-head p { margin: 6px 0 0; color: #829089; font-size: 13px; }
.distribution-form { padding-top: 18px; }
.distribution-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 28px;
}
.distribution-field-tip { margin-top: 6px; color: #8a9891; font-size: 12px; line-height: 1.5; }
.distribution-product-rate-link { text-decoration: none; }
.distribution-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 16px;
  border-top: 1px solid #edf1ee;
}
@media (max-width: 1200px) {
  .distribution-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .distribution-form-grid { grid-template-columns: 1fr; }
}
</style>
