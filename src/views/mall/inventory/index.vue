<template>
  <div class="mall-page platform-inventory-page">
    <el-tabs v-model="activeTab" class="inventory-tabs">
      <el-tab-pane label="店铺库存概览" name="shops">
        <section class="mall-filter-panel">
          <el-form :inline="true" class="mall-query-form" @submit.prevent="handleShopSearch">
            <el-form-item label="店铺名称"><el-input v-model="shopFilters.keyword" placeholder="请输入店铺名称" clearable /></el-form-item>
            <el-form-item label="库存状态">
              <el-select v-model="shopFilters.state" placeholder="全部状态" clearable style="width: 140px">
                <el-option label="正常" value="normal" /><el-option label="有预警" value="warning" /><el-option label="有售罄" value="danger" />
              </el-select>
            </el-form-item>
            <el-form-item class="mall-query-actions">
              <el-button @click="resetShopQuery">重置</el-button>
              <el-button type="primary" native-type="submit"><el-icon><Search /></el-icon>查询</el-button>
            </el-form-item>
          </el-form>
        </section>
        <section class="platform-note"><el-icon><View /></el-icon><span>平台只读监管，不直接修改商家库存；发现异常时通知店铺核查。</span></section>
        <section class="platform-metrics">
          <article><span>当前页店铺</span><b>{{ shops.length }}</b><small>共 {{ shopTotal }} 家</small></article>
          <article><span>当前页账面</span><b>{{ pagePhysical }}</b><small>当前页汇总</small></article>
          <article><span>当前页锁定</span><b>{{ pageLocked }}</b><small>待发货占用</small></article>
          <article class="warning"><span>预警 / 售罄 SKU</span><b>{{ pageWarning }} / {{ pageOut }}</b><small>当前页汇总</small></article>
        </section>
        <section class="mall-table-panel">
          <div class="inventory-panel-head">
            <div><h3>店铺库存汇总</h3><p>按 SKU 汇总可售、锁定和预警情况。</p></div>
          </div>
          <el-table v-loading="shopLoading" :data="shops" row-key="shopId">
            <el-table-column label="店铺" min-width="220">
              <template #default="{ row }"><div class="shop-cell"><span class="shop-mark">{{ (row.shopName || '店').slice(0, 1) }}</span><div><strong>{{ row.shopName || '-' }}</strong><small>ID {{ row.shopId }}</small></div></div></template>
            </el-table-column>
            <el-table-column prop="skuCount" label="SKU 数" width="100" align="right" />
            <el-table-column prop="physical" label="账面库存" width="120" align="right" />
            <el-table-column prop="locked" label="锁定库存" width="120" align="right" />
            <el-table-column prop="available" label="可售库存" width="120" align="right" />
            <el-table-column label="库存状态" width="120"><template #default="{ row }"><el-tag :type="shopStatusTag(row.status)">{{ shopStatusText(row.status) }}</el-tag></template></el-table-column>
            <el-table-column label="预警 / 售罄" width="120" align="right">
          <template #default="{ row }">{{ row.warningCount }} / {{ row.outCount }}</template>
        </el-table-column>
            <el-table-column label="操作" width="190" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openShopSkus(row)">查看 SKU</el-button>
                <el-button v-if="canNotify" link type="warning" @click="openNotify(row)">通知核查</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-if="!shopLoading && !shops.length" description="暂无店铺库存数据" />
          <MallPagination :total="shopTotal" :page="shopPage" :limit="shopLimit" @pagination="loadShops" />
        </section>
      </el-tab-pane>

      <el-tab-pane label="异常库存流水" name="abnormal">
        <section class="mall-filter-panel">
          <el-form :inline="true" class="mall-query-form" @submit.prevent="handleAbnormalSearch">
            <el-form-item label="店铺 ID"><el-input v-model="ledgerFilters.shopId" placeholder="请输入店铺 ID" clearable /></el-form-item>
            <el-form-item label="SKU ID"><el-input v-model="ledgerFilters.skuId" placeholder="请输入 SKU ID" clearable /></el-form-item>
            <el-form-item label="关联单号"><el-input v-model="ledgerFilters.bizNo" placeholder="订单号 / 调整单号" clearable /></el-form-item>
            <el-form-item class="mall-query-actions">
              <el-button @click="resetAbnormalQuery">重置</el-button>
              <el-button type="primary" native-type="submit"><el-icon><Search /></el-icon>查询</el-button>
            </el-form-item>
          </el-form>
        </section>
        <section class="mall-table-panel">
          <div class="inventory-panel-head"><div><h3>人工调整与盘点流水</h3><p>重点核查人工入库、出库、盘点和 SKU 编辑造成的库存变化。</p></div></div>
          <el-table v-loading="ledgerLoading" :data="ledgerRows" row-key="id">
            <el-table-column prop="createTime" label="变更时间" width="176" />
            <el-table-column prop="shopName" label="店铺" min-width="160" show-overflow-tooltip />
            <el-table-column label="业务类型" width="130"><template #default="{ row }"><el-tag type="warning">{{ bizText(row.bizType) }}</el-tag></template></el-table-column>
            <el-table-column prop="bizNo" label="关联单号" min-width="180" show-overflow-tooltip />
            <el-table-column label="商品 / SKU" min-width="190"><template #default="{ row }"><div class="product-name"><strong>{{ row.spuName || '-' }}</strong><small>{{ row.skuName || row.specCode || row.skuId }}</small></div></template></el-table-column>
            <el-table-column label="账面变化" width="100" align="right"><template #default="{ row }"><span :class="row.delta > 0 ? 'positive' : row.delta < 0 ? 'negative' : ''">{{ signed(row.delta) }}</span></template></el-table-column>
            <el-table-column label="可售变化" width="100" align="right"><template #default="{ row }"><span :class="row.availableDelta > 0 ? 'positive' : row.availableDelta < 0 ? 'negative' : ''">{{ signed(row.availableDelta) }}</span></template></el-table-column>
            <el-table-column label="操作人" width="130"><template #default="{ row }">{{ row.operatorName || '-' }}</template></el-table-column>
            <el-table-column label="操作" width="180" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="viewLedger(row)">查看详情</el-button><el-button v-if="canNotify" link type="warning" @click="notifyFromLedger(row)">通知店铺</el-button></template></el-table-column>
          </el-table>
          <el-empty v-if="!ledgerLoading && !ledgerRows.length" description="暂无异常库存流水" />
          <MallPagination :total="ledgerTotal" :page="ledgerPage" :limit="ledgerLimit" @pagination="loadLedger" />
        </section>
      </el-tab-pane>
    </el-tabs>

    <el-drawer v-model="skuVisible" :title="currentShop.shopName || '店铺 SKU 库存'" size="62%">
      <el-table v-loading="skuLoading" :data="skuRows">
        <el-table-column label="商品 / SKU" min-width="220"><template #default="{ row }"><div class="product-name"><strong>{{ row.spuName || '-' }}</strong><small>{{ row.skuName || row.specCode || row.skuId }}</small></div></template></el-table-column>
        <el-table-column prop="specCode" label="规格编码" min-width="130" show-overflow-tooltip />
        <el-table-column prop="physical" label="账面" width="90" align="right" />
        <el-table-column prop="available" label="可售" width="90" align="right" />
        <el-table-column prop="locked" label="锁定" width="90" align="right" />
        <el-table-column label="状态" width="100"><template #default="{ row }"><el-tag :type="skuStatusTag(row.status)">{{ skuStatusText(row.status) }}</el-tag></template></el-table-column>
      </el-table>
      <MallPagination :total="skuTotal" :page="skuPage" :limit="skuLimit" @pagination="loadShopSkus" />
    </el-drawer>

    <el-drawer v-model="ledgerDetailVisible" title="异常库存流水详情" size="460px">
      <el-descriptions v-if="ledgerDetail" :column="1" border>
        <el-descriptions-item label="流水ID">{{ ledgerDetail.id }}</el-descriptions-item>
        <el-descriptions-item label="店铺">{{ ledgerDetail.shopName || ledgerDetail.shopId }}</el-descriptions-item>
        <el-descriptions-item label="业务类型">{{ bizText(ledgerDetail.bizType) }}</el-descriptions-item>
        <el-descriptions-item label="关联单号">{{ ledgerDetail.bizNo || '-' }}</el-descriptions-item>
        <el-descriptions-item label="商品 / SKU">{{ ledgerDetail.spuName || '-' }} / {{ ledgerDetail.skuName || ledgerDetail.specCode || ledgerDetail.skuId }}</el-descriptions-item>
        <el-descriptions-item label="账面变化">{{ ledgerDetail.physicalBefore }} → {{ ledgerDetail.physicalAfter }}（{{ signed(ledgerDetail.delta) }}）</el-descriptions-item>
        <el-descriptions-item label="可售变化">{{ ledgerDetail.availableBefore }} → {{ ledgerDetail.availableAfter }}（{{ signed(ledgerDetail.availableDelta) }}）</el-descriptions-item>
        <el-descriptions-item label="锁定变化">{{ ledgerDetail.lockedBefore }} → {{ ledgerDetail.lockedAfter }}（{{ signed(ledgerDetail.lockedDelta) }}）</el-descriptions-item>
        <el-descriptions-item label="操作人">{{ ledgerDetail.operatorName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="备注">{{ ledgerDetail.remark || '-' }}</el-descriptions-item>
        <el-descriptions-item label="变更时间">{{ ledgerDetail.createTime || '-' }}</el-descriptions-item>
      </el-descriptions>
    </el-drawer>

    <el-dialog v-model="notifyVisible" title="通知店铺核查库存" width="480px">
      <el-form label-width="90px">
        <el-form-item label="店铺"><span>{{ notifyShop.shopName || notifyShop.shopId }}</span></el-form-item>
        <el-form-item label="核查说明"><el-input v-model="notifyRemark" type="textarea" :rows="4" maxlength="500" show-word-limit placeholder="请说明需要核查的异常" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="notifyVisible = false">取消</el-button><el-button type="primary" :loading="notifying" @click="submitNotify">发送通知</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Search, View } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import MallPagination from '@/components/mall/MallPagination.vue'
import {
  notifyShopInventory,
  queryPlatformInventoryLedger,
  queryPlatformInventoryShops,
  queryPlatformShopSkus,
  type InventoryLedgerRow,
  type InventoryRow,
  type InventoryShopRow,
} from '@/api/mall/inventory'
import { useAuthStore } from '@/stores/auth'

defineOptions({ name: 'PlatformInventoryPage' })

const authStore = useAuthStore()
const canNotify = computed(() => authStore.hasPermission('mall:inventory:notify'))
const activeTab = ref('shops')
const shopFilters = reactive({ keyword: '', state: '' })
const ledgerFilters = reactive({ shopId: '', skuId: '', bizNo: '' })
const shops = ref<InventoryShopRow[]>([])
const shopTotal = ref(0)
const shopPage = ref(1)
const shopLimit = ref(20)
const shopLoading = ref(false)
const ledgerRows = ref<InventoryLedgerRow[]>([])
const ledgerTotal = ref(0)
const ledgerPage = ref(1)
const ledgerLimit = ref(20)
const ledgerLoading = ref(false)
const skuVisible = ref(false)
const skuRows = ref<InventoryRow[]>([])
const skuTotal = ref(0)
const skuPage = ref(1)
const skuLimit = ref(20)
const skuLoading = ref(false)
const currentShop = ref<InventoryShopRow>({} as InventoryShopRow)
const ledgerDetailVisible = ref(false)
const ledgerDetail = ref<InventoryLedgerRow | null>(null)
const notifyVisible = ref(false)
const notifyShop = ref<{ shopId: string; shopName?: string }>({ shopId: '' })
const notifyRemark = ref('')
const notifying = ref(false)
const pagePhysical = computed(() => shops.value.reduce((sum, row) => sum + Number(row.physical || 0), 0))
const pageLocked = computed(() => shops.value.reduce((sum, row) => sum + Number(row.locked || 0), 0))
const pageWarning = computed(() => shops.value.reduce((sum, row) => sum + Number(row.warningCount || 0), 0))
const pageOut = computed(() => shops.value.reduce((sum, row) => sum + Number(row.outCount || 0), 0))

async function loadShops() {
  shopLoading.value = true
  try {
    const response = await queryPlatformInventoryShops({ page: shopPage.value, limit: shopLimit.value, ...shopFilters })
    shops.value = response.data.records || []
    shopTotal.value = Number(response.data.total) || 0
  } finally { shopLoading.value = false }
}
async function loadLedger() {
  ledgerLoading.value = true
  try {
    const response = await queryPlatformInventoryLedger({ abnormal: true, page: ledgerPage.value, limit: ledgerLimit.value, ...ledgerFilters })
    ledgerRows.value = response.data.records || []
    ledgerTotal.value = Number(response.data.total) || 0
  } finally { ledgerLoading.value = false }
}
async function loadShopSkus() {
  if (!currentShop.value.shopId) return
  skuLoading.value = true
  try {
    const response = await queryPlatformShopSkus(currentShop.value.shopId, { page: skuPage.value, limit: skuLimit.value })
    skuRows.value = response.data.records || []
    skuTotal.value = Number(response.data.total) || 0
  } finally { skuLoading.value = false }
}
function handleShopSearch() { shopPage.value = 1; void loadShops() }
function resetShopQuery() { Object.assign(shopFilters, { keyword: '', state: '' }); handleShopSearch() }
function handleAbnormalSearch() { ledgerPage.value = 1; void loadLedger() }
function resetAbnormalQuery() { Object.assign(ledgerFilters, { shopId: '', skuId: '', bizNo: '' }); handleAbnormalSearch() }
function openShopSkus(row: InventoryShopRow) {
  currentShop.value = row
  skuPage.value = 1
  skuVisible.value = true
  void loadShopSkus()
}
function openNotify(row: InventoryShopRow) {
  notifyShop.value = row
  notifyRemark.value = ''
  notifyVisible.value = true
}
function notifyFromLedger(row: InventoryLedgerRow) {
  notifyShop.value = { shopId: row.shopId, shopName: row.shopName || '' }
  notifyRemark.value = `请核查库存流水 ${row.id}（${bizText(row.bizType)}）`
  notifyVisible.value = true
}
async function submitNotify() {
  if (!notifyRemark.value.trim()) { ElMessage.warning('请填写核查说明'); return }
  notifying.value = true
  try {
    await notifyShopInventory(notifyShop.value.shopId, notifyRemark.value.trim())
    ElMessage.success('核查通知已发送')
    notifyVisible.value = false
  } finally { notifying.value = false }
}
function viewLedger(row: InventoryLedgerRow) {
  ledgerDetail.value = row
  ledgerDetailVisible.value = true
}
function signed(value: number) { return Number(value) > 0 ? `+${value}` : String(value) }
function bizText(value?: string) { return ({ MANUAL_ADJUST: '人工调整', STOCKTAKE: '盘点调整', SKU_EDIT: 'SKU 编辑' } as Record<string, string>)[value || ''] || value || '-' }
function shopStatusText(value?: string) { return ({ normal: '正常', warning: '有预警', danger: '有售罄' } as Record<string, string>)[value || ''] || value || '-' }
function shopStatusTag(value?: string): 'success' | 'warning' | 'danger' | 'info' { return ({ normal: 'success', warning: 'warning', danger: 'danger' } as Record<string, 'success' | 'warning' | 'danger'>)[value || ''] || 'info' }
function skuStatusText(value?: string) { return ({ normal: '正常', warning: '预警', out: '售罄' } as Record<string, string>)[value || ''] || value || '-' }
function skuStatusTag(value?: string): 'success' | 'warning' | 'danger' | 'info' { return ({ normal: 'success', warning: 'warning', out: 'danger' } as Record<string, 'success' | 'warning' | 'danger'>)[value || ''] || 'info' }

onMounted(() => Promise.all([loadShops(), loadLedger()]))
watch(activeTab, (value) => { if (value === 'abnormal') void loadLedger() })
</script>

<style scoped>
.inventory-tabs { height: 100%; }
.inventory-tabs :deep(.el-tabs__content), .inventory-tabs :deep(.el-tab-pane) { height: calc(100% - 28px); }
.platform-note { display: flex; align-items: center; gap: 8px; margin-top: 12px; padding: 10px 12px; border-radius: 8px; background: #f2f7f9; color: #4a6570; font-size: 13px; }
.platform-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 14px 0; }
.platform-metrics article { display: flex; flex-direction: column; gap: 6px; padding: 16px; border: 1px solid #e3e9e5; border-radius: 10px; background: #fff; }
.platform-metrics article.warning { border-color: #f3d7a6; background: #fffaf2; }
.platform-metrics span, .platform-metrics small { color: #7c8b83; font-size: 12px; }
.platform-metrics b { color: #17302a; font-size: 22px; }
.inventory-panel-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; padding: 4px 4px 14px; }
.inventory-panel-head h3 { margin: 0; color: #17302a; font-size: 16px; }
.inventory-panel-head p { margin: 4px 0 0; color: #829089; font-size: 12px; }
.shop-cell { display: flex; align-items: center; gap: 10px; }
.shop-mark { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 9px; background: #eaf3ee; color: #2c6b4f; font-weight: 700; }
.shop-cell strong, .shop-cell small, .product-name strong, .product-name small { display: block; }
.shop-cell small, .product-name small { margin-top: 4px; color: #8a9891; font-size: 12px; }
.positive { color: #15803d !important; }
.negative { color: #dc2626 !important; }
@media (max-width: 900px) { .platform-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
