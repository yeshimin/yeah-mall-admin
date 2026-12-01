<template>
  <div class="mall-page distribution-payouts-page">
    <el-tabs v-model="activeTab" class="distribution-tabs">
      <el-tab-pane label="可打款佣金" name="available">
        <section class="mall-table-panel">
          <div class="distribution-panel-head">
            <div>
              <h3>可打款佣金</h3>
              <p>按推广员汇总已过冻结期且订单已完成的佣金，打款由商家线下完成。</p>
            </div>
            <el-button :loading="availableLoading" @click="loadAvailable">刷新</el-button>
          </div>
          <el-table v-loading="availableLoading" :data="availableGroups">
            <el-table-column label="推广员" min-width="220">
              <template #default="{ row }">
                <div class="distribution-member-cell">
                  <el-avatar :size="38" :src="row.promoterAvatar">{{ (row.promoterNickname || '推').slice(0, 1) }}</el-avatar>
                  <div>
                    <strong>{{ row.promoterNickname || '-' }}</strong>
                    <small>会员 ID {{ row.promoterMemberId }}</small>
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="佣金笔数" width="110" align="right">
              <template #default="{ row }">{{ row.commissionCount }}</template>
            </el-table-column>
            <el-table-column label="可打款金额" width="140" align="right">
              <template #default="{ row }"><strong class="distribution-amount">{{ money(row.amount) }}</strong></template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{ row }">
                <div class="distribution-row-actions">
                  <el-button link type="primary" @click="openCreate(row)">生成打款批次</el-button>
                </div>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-if="!availableLoading && !availableGroups.length" description="暂无可打款佣金" />
        </section>
      </el-tab-pane>

      <el-tab-pane label="打款记录" name="records">
        <section class="mall-filter-panel">
          <el-form :inline="true" class="mall-query-form" @submit.prevent="loadPayouts(true)">
            <el-form-item label="推广员会员ID">
              <el-input v-model="query.promoterMemberId" clearable placeholder="推广员会员ID" @keyup.enter="loadPayouts(true)" />
            </el-form-item>
            <el-form-item class="mall-query-actions">
              <el-button v-if="canExport" :loading="exportLoading" @click="exportRows">导出对账</el-button>
              <el-button @click="resetQuery">重置</el-button>
              <el-button type="primary" native-type="submit"><el-icon><Search /></el-icon>查询</el-button>
            </el-form-item>
          </el-form>
        </section>

        <section class="mall-table-panel">
          <el-table v-loading="loading" :data="payouts">
            <el-table-column label="批次号" width="180">
              <template #default="{ row }"><code class="distribution-code">{{ row.payoutNo }}</code></template>
            </el-table-column>
            <el-table-column label="推广员" min-width="160">
              <template #default="{ row }">{{ row.promoterNickname || row.promoterMemberId }}</template>
            </el-table-column>
            <el-table-column label="金额" width="120" align="right">
              <template #default="{ row }"><strong class="distribution-amount">{{ money(row.amount) }}</strong></template>
            </el-table-column>
            <el-table-column label="佣金笔数" width="100" align="right">
              <template #default="{ row }">{{ row.commissionCount }}</template>
            </el-table-column>
            <el-table-column label="状态" width="110">
              <template #default="{ row }">
                <el-tag :type="payoutTag(row.status)" effect="light" round>{{ payoutText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="转账流水号" min-width="160">
              <template #default="{ row }">{{ row.transactionNo || '-' }}</template>
            </el-table-column>
            <el-table-column label="打款时间" width="160">
              <template #default="{ row }">{{ formatTime(row.paidTime) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="160" fixed="right">
              <template #default="{ row }">
                <div class="distribution-row-actions">
                  <el-button v-if="row.status === '1'" link type="primary" @click="openConfirm(row)">确认打款</el-button>
                  <el-button v-if="row.status === '1'" link type="danger" @click="cancelRow(row)">取消</el-button>
                  <span v-else class="distribution-muted">-</span>
                </div>
              </template>
            </el-table-column>
          </el-table>
          <MallPagination
            v-model:page="query.current"
            v-model:limit="query.size"
            :total="total"
            @pagination="loadPayouts()"
          />
          <el-empty v-if="!loading && !payouts.length" description="暂无打款记录" />
        </section>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="createVisible" title="生成打款批次" width="460px">
      <div class="distribution-payout-target">
        <el-avatar :size="42" :src="createTarget?.promoterAvatar">{{ (createTarget?.promoterNickname || '推').slice(0, 1) }}</el-avatar>
        <div>
          <strong>{{ createTarget?.promoterNickname || '-' }}</strong>
          <small>将汇总 {{ createTarget?.commissionCount || 0 }} 笔佣金，共 {{ money(createTarget?.amount) }}</small>
        </div>
      </div>
      <el-input v-model="createRemark" type="textarea" :rows="3" maxlength="255" show-word-limit placeholder="填写打款备注（可选）" />
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="submitCreate">生成批次</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="confirmVisible" title="确认线下打款" width="480px">
      <el-form label-position="top">
        <el-form-item label="线下转账流水号">
          <el-input v-model="confirmForm.transactionNo" placeholder="填写银行/支付宝转账流水号" />
        </el-form-item>
        <el-form-item label="打款凭证">
          <el-input v-model="confirmForm.proof" placeholder="填写凭证文件Key或说明" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="confirmForm.remark" type="textarea" :rows="3" maxlength="255" show-word-limit placeholder="填写打款备注（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="confirmVisible = false">取消</el-button>
        <el-button type="primary" :loading="confirming" @click="submitConfirm">确认已打款</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import MallPagination from '@/components/mall/MallPagination.vue'
import {
  cancelDistributionPayout,
  confirmDistributionPayout,
  createDistributionPayout,
  queryAvailableDistributionPayouts,
  queryDistributionPayouts,
  type DistributionPayout,
  type DistributionPayoutGroup,
} from '@/api/mall/mchDistribution'
import { getCurrentShop } from '@/utils/shop'
import { exportDistributionPayouts } from '@/api/mall/export'
import { useAuthStore } from '@/stores/auth'

defineOptions({ name: 'MchDistributionPayouts' })

const activeTab = ref<'available' | 'records'>('available')
const availableLoading = ref(false)
const availableGroups = ref<DistributionPayoutGroup[]>([])

const loading = ref(false)
const exportLoading = ref(false)
const authStore = useAuthStore()
const canExport = computed(() => authStore.hasActionPermission('mall:distribution:export'))
const payouts = ref<DistributionPayout[]>([])
const total = ref(0)
const query = reactive({ current: 1, size: 10, promoterMemberId: '' })

const createVisible = ref(false)
const creating = ref(false)
const createTarget = ref<DistributionPayoutGroup | null>(null)
const createRemark = ref('')

const confirmVisible = ref(false)
const confirming = ref(false)
const confirmTarget = ref<DistributionPayout | null>(null)
const confirmForm = reactive({ transactionNo: '', proof: '', remark: '' })

function currentShopId() {
  return getCurrentShop()?.id || ''
}

function money(value: number | string | null | undefined) {
  return `¥${Number(value || 0).toFixed(2)}`
}

function formatTime(value?: string) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

function payoutText(status: string) {
  return { '1': '待打款', '2': '已打款', '3': '已取消' }[status] || '-'
}

function payoutTag(status: string) {
  return status === '1' ? 'warning' : status === '2' ? 'success' : 'info'
}

async function loadAvailable() {
  const shopId = currentShopId()
  if (!shopId) return
  availableLoading.value = true
  try {
    const response = await queryAvailableDistributionPayouts(shopId)
    availableGroups.value = response.data || []
  } finally {
    availableLoading.value = false
  }
}

async function loadPayouts(reset = false) {
  const shopId = currentShopId()
  if (!shopId) return
  if (reset) query.current = 1
  loading.value = true
  try {
    const response = await queryDistributionPayouts({
      shopId,
      current: query.current,
      size: query.size,
      promoterMemberId: query.promoterMemberId || undefined,
    })
    payouts.value = response.data.records || []
    total.value = Number(response.data.total || 0)
  } finally {
    loading.value = false
  }
}

async function exportRows() {
  const shopId = currentShopId()
  if (!shopId) return
  exportLoading.value = true
  try {
    await exportDistributionPayouts({ shopId, promoterMemberId: query.promoterMemberId || undefined })
    ElMessage.success('分销打款文件已生成')
  } finally {
    exportLoading.value = false
  }
}

function resetQuery() {
  query.promoterMemberId = ''
  loadPayouts(true)
}

function openCreate(row: DistributionPayoutGroup) {
  createTarget.value = row
  createRemark.value = ''
  createVisible.value = true
}

async function submitCreate() {
  const shopId = currentShopId()
  if (!shopId || !createTarget.value) return
  creating.value = true
  try {
    await createDistributionPayout({
      shopId,
      promoterMemberId: createTarget.value.promoterMemberId,
      remark: createRemark.value,
    })
    ElMessage.success('打款批次已生成，请线下转账后确认')
    createVisible.value = false
    await Promise.all([loadAvailable(), loadPayouts(true)])
    activeTab.value = 'records'
  } finally {
    creating.value = false
  }
}

function openConfirm(row: DistributionPayout) {
  confirmTarget.value = row
  confirmForm.transactionNo = ''
  confirmForm.proof = ''
  confirmForm.remark = ''
  confirmVisible.value = true
}

async function submitConfirm() {
  const shopId = currentShopId()
  if (!shopId || !confirmTarget.value) return
  confirming.value = true
  try {
    await confirmDistributionPayout({
      shopId,
      id: confirmTarget.value.id,
      transactionNo: confirmForm.transactionNo,
      proof: confirmForm.proof,
      remark: confirmForm.remark,
    })
    ElMessage.success('打款已确认')
    confirmVisible.value = false
    await loadPayouts()
  } finally {
    confirming.value = false
  }
}

async function cancelRow(row: DistributionPayout) {
  const shopId = currentShopId()
  if (!shopId) return
  await ElMessageBox.confirm(`确认取消打款批次 ${row.payoutNo}？佣金将恢复为可打款。`, '取消打款批次', {
    type: 'warning',
  })
  await cancelDistributionPayout(shopId, row.id)
  ElMessage.success('打款批次已取消')
  await Promise.all([loadAvailable(), loadPayouts()])
}

onMounted(async () => {
  await Promise.all([loadAvailable(), loadPayouts(true)])
})
</script>

<style scoped>
.distribution-tabs { padding-top: 4px; }
.distribution-panel-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding: 4px 4px 14px;
}
.distribution-panel-head h3 { margin: 0; font-size: 16px; color: #17302a; }
.distribution-panel-head p { margin: 4px 0 0; color: #829089; font-size: 12px; }
.distribution-member-cell { display: flex; align-items: center; gap: 10px; }
.distribution-member-cell strong { display: block; color: #22352f; }
.distribution-member-cell small { color: #93a099; font-size: 11px; }
.distribution-amount { color: #b6403a; }
.distribution-code {
  padding: 3px 8px;
  border-radius: 6px;
  background: #eef4f6;
  color: #2f6f86;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 12px;
}
.distribution-muted { color: #98a49d; font-size: 12px; }
.distribution-payout-target {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.distribution-payout-target strong { display: block; color: #22352f; }
.distribution-payout-target small { color: #8b9992; font-size: 12px; }
</style>
