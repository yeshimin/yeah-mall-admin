<template>
  <div class="mall-page compensation-page">
    <section class="compensation-head">
      <div class="compensation-head-copy">
        <h2>补偿监控</h2>
        <p>订单超时、退款、拼团、秒杀、物流与积分补偿任务的执行日志和告警。</p>
      </div>
      <div class="compensation-head-actions">
        <el-button type="warning" plain icon="Bell" :loading="testing" @click="handleTestAlert">
          发送测试告警
        </el-button>
        <el-button icon="Refresh" :loading="loading" @click="loadAll">刷新</el-button>
      </div>
    </section>

    <section class="compensation-stats">
      <div v-for="item in statCards" :key="item.label" class="compensation-stat">
        <span class="stat-label">{{ item.label }}</span>
        <strong class="stat-value" :class="item.tone">{{ item.value }}</strong>
      </div>
    </section>

    <section class="mall-filter-panel">
      <el-form :inline="true" :model="search" class="mall-query-form" @submit.prevent="handleSearch">
        <el-form-item label="任务">
          <el-select v-model="search.jobCode" clearable placeholder="全部任务" style="width: 220px">
            <el-option v-for="job in jobOptions" :key="job.code" :label="job.name" :value="job.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="search.status" clearable placeholder="全部状态" style="width: 140px">
            <el-option label="成功" value="SUCCESS" />
            <el-option label="失败" value="FAILED" />
            <el-option label="跳过" value="SKIPPED" />
          </el-select>
        </el-form-item>
        <el-form-item label="业务类型">
          <el-input v-model="search.bizType" clearable placeholder="如 ORDER" style="width: 150px" />
        </el-form-item>
        <el-form-item label="关键词">
          <el-input
            v-model="search.keyword"
            clearable
            placeholder="业务ID / 说明"
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="时间">
          <el-date-picker
            v-model="search.timeRange"
            type="datetimerange"
            value-format="YYYY-MM-DD HH:mm:ss"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            style="width: 340px"
          />
        </el-form-item>
        <el-form-item class="mall-query-actions">
          <el-button @click="handleReset">重置</el-button>
          <el-button type="primary" native-type="submit" icon="Search">查询</el-button>
        </el-form-item>
      </el-form>
    </section>

    <section class="mall-table-panel">
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="时间" min-width="170">
          <template #default="{ row }">{{ row.createTime || '-' }}</template>
        </el-table-column>
        <el-table-column label="任务" min-width="190">
          <template #default="{ row }">
            <div class="job-cell">
              <strong>{{ row.jobName }}</strong>
              <small>{{ row.jobCode }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="100">
          <template #default="{ row }">{{ logTypeLabel(row.logType) }}</template>
        </el-table-column>
        <el-table-column label="业务" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="biz-type">{{ row.bizType || '-' }}</span>
            <span class="biz-id">{{ row.bizId || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" effect="light">{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="message" label="说明" min-width="260" show-overflow-tooltip />
        <el-table-column label="告警" width="110">
          <template #default="{ row }">
            <el-tag :type="alertType(row.alertStatus)" effect="plain">
              {{ alertLabel(row.alertStatus) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="耗时" width="90" align="right">
          <template #default="{ row }">{{ formatCost(row.costMs) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="80" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row.id)">详情</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty :image-size="72" description="暂无补偿日志" />
        </template>
      </el-table>

      <MallPagination
        :total="page.total"
        :page="page.current"
        :limit="page.size"
        @pagination="changePage"
      />
    </section>

    <el-drawer v-model="detailVisible" title="补偿日志详情" size="640px">
      <div v-loading="detailLoading" class="compensation-detail">
        <template v-if="detail">
          <el-descriptions :column="1" border>
            <el-descriptions-item label="任务">
              {{ detail.jobName }}（{{ detail.jobCode }}）
            </el-descriptions-item>
            <el-descriptions-item label="日志类型">{{ logTypeLabel(detail.logType) }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="statusType(detail.status)">{{ statusLabel(detail.status) }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="业务">
              {{ detail.bizType || '-' }} / {{ detail.bizId || '-' }}
            </el-descriptions-item>
            <el-descriptions-item label="执行说明">{{ detail.message || '-' }}</el-descriptions-item>
            <el-descriptions-item label="异常类型">{{ detail.errorType || '-' }}</el-descriptions-item>
            <el-descriptions-item label="告警状态">
              <el-tag :type="alertType(detail.alertStatus)">{{ alertLabel(detail.alertStatus) }}</el-tag>
              <span v-if="detail.alertTime" class="detail-extra">{{ detail.alertTime }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="执行ID">{{ detail.runId || '-' }}</el-descriptions-item>
            <el-descriptions-item label="耗时">{{ formatCost(detail.costMs) }}</el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ detail.createTime || '-' }}</el-descriptions-item>
          </el-descriptions>

          <div v-if="detail.errorDetail" class="error-detail">
            <div class="error-detail-title">异常详情</div>
            <pre>{{ detail.errorDetail }}</pre>
          </div>
        </template>
        <el-empty v-else-if="!detailLoading" description="暂无详情" />
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import MallPagination from '@/components/mall/MallPagination.vue'
import {
  getCompensationJobOptions,
  getCompensationLogDetail,
  getCompensationStats,
  queryCompensationLogs,
  sendCompensationTestAlert,
  type CompensationJobOption,
  type CompensationLogRecord,
  type CompensationStats,
} from '@/api/mall/compensation'
import { getRequestErrorMessage } from '@/utils/error'

defineOptions({ name: 'CompensationMonitorPage' })

const route = useRoute()
const loading = ref(false)
const testing = ref(false)
const detailLoading = ref(false)
const list = ref<CompensationLogRecord[]>([])
const jobOptions = ref<CompensationJobOption[]>([])
const detailVisible = ref(false)
const detail = ref<CompensationLogRecord | null>(null)
const stats = ref<CompensationStats>({
  todayTotal: 0,
  todaySuccess: 0,
  todayFailed: 0,
  todayAlertSent: 0,
  pendingAlerts: 0,
  last24hFailed: 0,
})
const page = reactive({ current: 1, size: 20, total: 0 })
const search = reactive({
  jobCode: '',
  status: '',
  bizType: '',
  keyword: '',
  timeRange: [] as string[],
})

const statCards = computed(() => [
  { label: '今日处理', value: stats.value.todayTotal, tone: '' },
  { label: '今日成功', value: stats.value.todaySuccess, tone: 'is-success' },
  { label: '今日失败', value: stats.value.todayFailed, tone: 'is-danger' },
  { label: '今日已告警', value: stats.value.todayAlertSent, tone: 'is-warning' },
  {
    label: '近24h待告警',
    value: stats.value.pendingAlerts,
    tone: stats.value.pendingAlerts > 0 ? 'is-danger' : '',
  },
])

function buildParams() {
  const params: Record<string, unknown> = {
    current: page.current,
    size: page.size,
  }
  if (search.jobCode) params.jobCode = search.jobCode
  if (search.status) params.status = search.status
  if (search.bizType.trim()) params.bizType = search.bizType.trim()
  if (search.keyword.trim()) params.keyword = search.keyword.trim()
  if (search.timeRange.length === 2) {
    params.beginTime = search.timeRange[0]
    params.endTime = search.timeRange[1]
  }
  return params
}

async function loadList() {
  loading.value = true
  try {
    const response = await queryCompensationLogs(buildParams())
    list.value = response.data.records || []
    page.total = response.data.total || 0
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error) || '加载补偿日志失败')
  } finally {
    loading.value = false
  }
}

async function loadStats() {
  try {
    const response = await getCompensationStats()
    stats.value = response.data
  } catch {
    // 统计失败不阻断日志列表
  }
}

async function loadJobOptions() {
  try {
    const response = await getCompensationJobOptions()
    jobOptions.value = response.data || []
  } catch {
    // 任务下拉失败时仍可按其他条件查询
  }
}

async function loadAll() {
  await Promise.all([loadStats(), loadList()])
}

function handleSearch() {
  page.current = 1
  void loadAll()
}

function handleReset() {
  search.jobCode = ''
  search.status = ''
  search.bizType = ''
  search.keyword = ''
  search.timeRange = []
  handleSearch()
}

function changePage(value: { page: number; limit: number }) {
  page.current = value.page
  page.size = value.limit
  void loadList()
}

async function openDetail(id: string) {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null
  try {
    const response = await getCompensationLogDetail(id)
    detail.value = response.data
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error) || '加载补偿日志详情失败')
  } finally {
    detailLoading.value = false
  }
}

async function handleTestAlert() {
  testing.value = true
  try {
    await sendCompensationTestAlert()
    ElMessage.success('测试告警已触发，请查看站内信和右上角通知')
    await loadAll()
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error) || '发送测试告警失败')
  } finally {
    testing.value = false
  }
}

function statusType(status: string) {
  if (status === 'SUCCESS') return 'success'
  if (status === 'FAILED') return 'danger'
  return 'info'
}

function statusLabel(status: string) {
  if (status === 'SUCCESS') return '成功'
  if (status === 'FAILED') return '失败'
  return '跳过'
}

function alertType(status?: string) {
  if (status === 'SENT') return 'warning'
  return 'info'
}

function alertLabel(status?: string) {
  if (status === 'SENT') return '已告警'
  if (status === 'SKIPPED') return '已抑制'
  return '未告警'
}

function logTypeLabel(value: string) {
  return value === 'JOB' ? '任务汇总' : '业务明细'
}

function formatCost(value?: number) {
  return typeof value === 'number' ? `${value} ms` : '-'
}

onMounted(async () => {
  await Promise.all([loadStats(), loadList(), loadJobOptions()])
  const logId = route.query.logId
  if (typeof logId === 'string' && logId) {
    void openDetail(logId)
  }
})
</script>

<style scoped>
.compensation-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.compensation-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.compensation-head-copy h2 {
  margin: 0;
  color: var(--el-text-color-primary);
  font-size: 20px;
  font-weight: 600;
}

.compensation-head-copy p {
  margin: 8px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 1.6;
}

.compensation-head-actions {
  display: flex;
  gap: 8px;
}

.compensation-stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.compensation-stat {
  padding: 16px 18px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: #fff;
}

.stat-label {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.stat-value {
  display: block;
  margin-top: 8px;
  color: var(--el-text-color-primary);
  font-size: 24px;
  font-weight: 600;
  line-height: 1;
}

.stat-value.is-success {
  color: var(--el-color-success);
}

.stat-value.is-danger {
  color: var(--el-color-danger);
}

.stat-value.is-warning {
  color: var(--el-color-warning);
}

.job-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.job-cell small {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.biz-type {
  margin-right: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.biz-id {
  color: var(--el-text-color-primary);
}

.compensation-detail {
  min-height: 160px;
}

.detail-extra {
  margin-left: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.error-detail {
  margin-top: 16px;
}

.error-detail-title {
  margin-bottom: 8px;
  color: var(--el-text-color-primary);
  font-weight: 600;
}

.error-detail pre {
  max-height: 360px;
  margin: 0;
  padding: 12px;
  overflow: auto;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
}

@media (max-width: 1200px) {
  .compensation-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
