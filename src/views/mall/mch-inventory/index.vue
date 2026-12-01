<template>
  <div class="mall-page mch-inventory-page">
    <section class="mall-filter-panel">
      <el-form :inline="true" class="mall-query-form" @submit.prevent="handleSearch">
        <el-form-item label="商品 / SKU">
          <el-input v-model="filters.keyword" placeholder="商品名称或 SKU 名称" clearable />
        </el-form-item>
        <el-form-item label="规格编码">
          <el-input v-model="filters.specCode" placeholder="请输入规格编码" clearable />
        </el-form-item>
        <el-form-item label="库存状态">
          <el-select v-model="filters.state" placeholder="全部状态" clearable style="width: 140px">
            <el-option label="正常" value="normal" />
            <el-option label="库存预警" value="warning" />
            <el-option label="已售罄" value="out" />
          </el-select>
        </el-form-item>
        <el-form-item class="mall-query-actions">
          <el-button @click="handleReset">重置</el-button>
          <el-button type="primary" native-type="submit"><el-icon><Search /></el-icon>查询</el-button>
        </el-form-item>
      </el-form>
    </section>

    <section class="inventory-metrics">
      <article><span>账面库存</span><b>{{ stats.physical }}</b><small>{{ stats.skuCount }} 个 SKU</small></article>
      <article><span>可售库存</span><b>{{ stats.available }}</b><small>买家可下单数量</small></article>
      <article><span>锁定库存</span><b>{{ stats.locked }}</b><small>待发货占用</small></article>
      <article class="warning"><span>预警 / 售罄</span><b>{{ stats.warningCount }} / {{ stats.outCount }}</b><small>需及时处理</small></article>
    </section>

    <section class="mall-table-panel">
      <div class="inventory-panel-head">
        <div><h3>SKU 库存</h3><p>账面 = 可售 + 锁定，所有变更均保留不可修改的审计流水。</p></div>
      </div>
      <el-table v-loading="loading" :data="rows" row-key="id">
        <el-table-column label="商品" min-width="220">
          <template #default="{ row }">
            <div class="product-cell">
              <StorageImage :src="row.spuMainImage" :width="48" :height="48" :preview="false" />
              <div><strong>{{ row.spuName || '-' }}</strong><small>SKU {{ row.skuName || '-' }}</small></div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="specCode" label="规格编码" min-width="140" show-overflow-tooltip />
        <el-table-column label="账面" width="90" align="right">{{ rowPhysical }}</el-table-column>
        <el-table-column label="可售" width="90" align="right"><span class="available-value">{{ rowAvailable }}</span></el-table-column>
        <el-table-column label="锁定" width="90" align="right">{{ rowLocked }}</el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }"><el-tag :type="statusTag(row.status)">{{ statusText(row.status) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="260" fixed="right">
          <template #default="{ row }">
            <div class="inventory-actions">
              <el-button link type="primary" @click="openLedger(row)">流水</el-button>
              <el-button link type="primary" @click="openAdjust(row)">入/出库</el-button>
              <el-button link type="warning" @click="openStocktake(row)">盘点</el-button>
              <el-button link @click="openThreshold(row)">阈值</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && !rows.length" description="暂无符合条件的 SKU" />
      <MallPagination :total="total" :page="page" :limit="limit" @pagination="loadRows" />
    </section>

    <el-dialog v-model="thresholdVisible" title="库存预警阈值" width="420px">
      <el-form label-width="100px">
        <el-form-item label="当前 SKU"><span>{{ currentRow.skuName || currentRow.specCode || '-' }}</span></el-form-item>
        <el-form-item label="预警阈值">
          <el-input-number v-model="threshold" :min="0" :max="99999999" />
        </el-form-item>
        <p class="dialog-tip">可售库存小于等于该值时标记为预警；设为 0 表示关闭预警。</p>
      </el-form>
      <template #footer>
        <el-button @click="thresholdVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitThreshold">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="adjustVisible" title="库存入库 / 出库" width="520px">
      <el-form ref="adjustFormRef" :model="adjustForm" :rules="adjustRules" label-width="100px">
        <el-form-item label="当前 SKU"><span>{{ currentRow.skuName || currentRow.specCode || '-' }}</span></el-form-item>
        <el-form-item label="调整类型" prop="type">
          <el-radio-group v-model="adjustForm.type">
            <el-radio-button label="PURCHASE_IN">采购入库</el-radio-button>
            <el-radio-button label="OTHER_IN">其他入库</el-radio-button>
            <el-radio-button label="DAMAGE_OUT">报损出库</el-radio-button>
            <el-radio-button label="OTHER_OUT">其他出库</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="数量" prop="quantity"><el-input-number v-model="adjustForm.quantity" :min="1" :max="99999999" /></el-form-item>
        <el-form-item label="原因" prop="remark"><el-input v-model="adjustForm.remark" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="请说明入库或出库原因" /></el-form-item>
      </el-form>
      <el-alert :closable="false" show-icon type="info">
        本次可售 {{ adjustmentDelta > 0 ? '+' : '' }}{{ adjustmentDelta }}，调整后账面 {{ currentRow.physical + adjustmentDelta }}，可售 {{ currentRow.available + adjustmentDelta }}。
      </el-alert>
      <template #footer>
        <el-button @click="adjustVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitAdjust">确认调整</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="stocktakeVisible" title="库存盘点" width="500px">
      <el-form ref="stocktakeFormRef" :model="stocktakeForm" :rules="stocktakeRules" label-width="100px">
        <el-form-item label="当前 SKU"><span>{{ currentRow.skuName || currentRow.specCode || '-' }}</span></el-form-item>
        <el-alert :closable="false" show-icon type="warning" title="实盘数量不能小于锁定库存，否则请先处理占用订单。" />
        <el-form-item label="当前账面"><span>{{ currentRow.physical }}（锁定 {{ currentRow.locked }}）</span></el-form-item>
        <el-form-item label="实盘数量" prop="actualPhysical"><el-input-number v-model="stocktakeForm.actualPhysical" :min="0" :max="99999999" /></el-form-item>
        <el-form-item label="盘点原因" prop="remark"><el-input v-model="stocktakeForm.remark" type="textarea" :rows="3" maxlength="500" show-word-limit /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="stocktakeVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitStocktake">确认盘点</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Search } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import MallPagination from '@/components/mall/MallPagination.vue'
import StorageImage from '@/components/mall/StorageImage.vue'
import {
  adjustMerchantInventory,
  getMerchantInventoryStats,
  queryMerchantInventory,
  saveInventoryThreshold,
  stocktakeMerchantInventory,
  type InventoryRow,
  type InventoryStats,
} from '@/api/mall/inventory'
import { getCurrentShop, SHOP_CONTEXT_CHANGED } from '@/utils/shop'

defineOptions({ name: 'MerchantInventoryPage' })

const router = useRouter()
const shopId = ref('')
const loading = ref(false)
const submitting = ref(false)
const rows = ref<InventoryRow[]>([])
const total = ref(0)
const page = ref(1)
const limit = ref(20)
const thresholdVisible = ref(false)
const adjustVisible = ref(false)
const stocktakeVisible = ref(false)
const threshold = ref(0)
const adjustFormRef = ref<FormInstance>()
const stocktakeFormRef = ref<FormInstance>()
const currentRow = ref<InventoryRow>({} as InventoryRow)
const stats = reactive<InventoryStats>({ skuCount: 0, physical: 0, available: 0, locked: 0, warningCount: 0, outCount: 0 })
const filters = reactive({ keyword: '', specCode: '', state: '' })
const adjustForm = reactive({ type: 'PURCHASE_IN', quantity: 1, remark: '' })
const stocktakeForm = reactive({ actualPhysical: 0, remark: '' })
const adjustRules: FormRules = {
  type: [{ required: true, message: '请选择调整类型' }],
  quantity: [{ required: true, message: '请输入调整数量' }],
  remark: [{ required: true, message: '请输入调整原因' }],
}
const stocktakeRules: FormRules = {
  actualPhysical: [{ required: true, message: '请输入实盘数量' }],
  remark: [{ required: true, message: '请输入盘点原因' }],
}
const adjustmentDelta = computed(() => {
  if (!currentRow.value.skuId) return 0
  return (['PURCHASE_IN', 'OTHER_IN'].includes(adjustForm.type) ? 1 : -1) * adjustForm.quantity
})

function syncShop() {
  shopId.value = getCurrentShop()?.id || ''
  if (shopId.value) void loadRows()
}
function statusText(value: string) {
  return ({ normal: '正常', warning: '预警', out: '售罄' } as Record<string, string>)[value] || value || '-'
}
function statusTag(value: string): 'success' | 'warning' | 'danger' | 'info' {
  return ({ normal: 'success', warning: 'warning', out: 'danger' } as Record<string, 'success' | 'warning' | 'danger'>)[value] || 'info'
}
function rowPhysical({ row }: { row: InventoryRow }) { return row.physical }
function rowAvailable({ row }: { row: InventoryRow }) { return row.available }
function rowLocked({ row }: { row: InventoryRow }) { return row.locked }

async function loadRows() {
  if (!shopId.value) {
    rows.value = []
    total.value = 0
    return
  }
  loading.value = true
  try {
    const [listResponse, statsResponse] = await Promise.all([
      queryMerchantInventory({ shopId: shopId.value, page: page.value, limit: limit.value, ...filters }),
      getMerchantInventoryStats(shopId.value),
    ])
    rows.value = listResponse.data.records || []
    total.value = Number(listResponse.data.total) || 0
    Object.assign(stats, statsResponse.data)
  } finally {
    loading.value = false
  }
}
function handleSearch() {
  page.value = 1
  void loadRows()
}
function handleReset() {
  Object.assign(filters, { keyword: '', specCode: '', state: '' })
  handleSearch()
}
function openLedger(row: InventoryRow) {
  void router.push({ path: '/mall/inventoryLedger', query: { skuId: row.skuId, keyword: row.skuName || row.specCode || '' } })
}
function openThreshold(row: InventoryRow) {
  currentRow.value = row
  threshold.value = row.warningThreshold || 0
  thresholdVisible.value = true
}
function openAdjust(row: InventoryRow) {
  currentRow.value = row
  Object.assign(adjustForm, { type: 'PURCHASE_IN', quantity: 1, remark: '' })
  adjustFormRef.value?.clearValidate()
  adjustVisible.value = true
}
function openStocktake(row: InventoryRow) {
  currentRow.value = row
  Object.assign(stocktakeForm, { actualPhysical: row.physical, remark: '' })
  stocktakeFormRef.value?.clearValidate()
  stocktakeVisible.value = true
}
function newIdempotentKey() {
  return `mch-inventory-${shopId.value}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}
async function submitThreshold() {
  submitting.value = true
  try {
    await saveInventoryThreshold(shopId.value, threshold.value)
    ElMessage.success('预警阈值已更新')
    thresholdVisible.value = false
    await loadRows()
  } finally {
    submitting.value = false
  }
}
async function submitAdjust() {
  if (!await adjustFormRef.value?.validate().catch(() => false)) return
  if (adjustmentDelta.value < 0 && -adjustmentDelta.value > currentRow.value.available) {
    ElMessage.warning('出库数量不能超过可售库存')
    return
  }
  submitting.value = true
  try {
    await adjustMerchantInventory({ shopId: shopId.value, skuId: currentRow.value.skuId, ...adjustForm, idempotentKey: newIdempotentKey() })
    ElMessage.success('库存调整成功')
    adjustVisible.value = false
    await loadRows()
  } finally {
    submitting.value = false
  }
}
async function submitStocktake() {
  if (!await stocktakeFormRef.value?.validate().catch(() => false)) return
  if (stocktakeForm.actualPhysical < currentRow.value.locked) {
    ElMessage.warning('实盘数量不能小于锁定库存')
    return
  }
  submitting.value = true
  try {
    await stocktakeMerchantInventory({ shopId: shopId.value, skuId: currentRow.value.skuId, ...stocktakeForm, idempotentKey: newIdempotentKey() })
    ElMessage.success('盘点完成')
    stocktakeVisible.value = false
    await loadRows()
  } finally {
    submitting.value = false
  }
}
onMounted(() => {
  syncShop()
  window.addEventListener(SHOP_CONTEXT_CHANGED, syncShop)
})
onUnmounted(() => window.removeEventListener(SHOP_CONTEXT_CHANGED, syncShop))
</script>

<style scoped>
.inventory-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 14px 0; }
.inventory-metrics article { display: flex; flex-direction: column; gap: 6px; padding: 16px; border: 1px solid #e3e9e5; border-radius: 10px; background: #fff; }
.inventory-metrics article.warning { border-color: #f3d7a6; background: #fffaf2; }
.inventory-metrics span { color: #6b7a72; font-size: 13px; }
.inventory-metrics b { color: #17302a; font-size: 22px; line-height: 1.2; }
.inventory-metrics small { color: #8a9891; font-size: 12px; }
.inventory-panel-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; padding: 4px 4px 14px; }
.inventory-panel-head h3 { margin: 0; color: #17302a; font-size: 16px; }
.inventory-panel-head p { margin: 4px 0 0; color: #829089; font-size: 12px; }
.product-cell { display: flex; align-items: center; gap: 10px; }
.product-cell div { min-width: 0; }
.product-cell strong, .product-cell small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.product-cell strong { font-size: 13px; }
.product-cell small { margin-top: 4px; color: #8a9891; font-size: 12px; }
.available-value { color: #17302a; font-weight: 600; }
.inventory-actions { display: flex; flex-wrap: wrap; gap: 4px; }
.inventory-actions .el-button.is-link { padding: 0 2px; }
.dialog-tip { margin: 12px 0 0; color: #829089; font-size: 12px; line-height: 1.6; }
.el-alert { margin: 12px 0; }
@media (max-width: 900px) { .inventory-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
