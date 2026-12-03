<template>
  <div class="settlement-form-page mall-page">
    <section class="settlement-editor">
      <div class="settlement-editor-head">
        <div>
          <b>商家支付配置审核</b>
          <span>商家提交的微信商户凭据需平台审核通过后才会生效</span>
        </div>
        <div class="review-toolbar">
          <el-select v-model="reviewStatus" style="width: 140px" @change="load">
            <el-option label="全部" value="" />
            <el-option label="待审核" value="PENDING" />
            <el-option label="已通过" value="APPROVED" />
            <el-option label="已驳回" value="REJECTED" />
          </el-select>
          <el-button :loading="loading" @click="load">刷新</el-button>
        </div>
      </div>
      <div class="settlement-editor-body">
        <el-table v-loading="loading" :data="records" empty-text="暂无支付配置审核记录">
          <el-table-column label="通道名称" min-width="160">
            <template #default="{ row }">
              <b>{{ row.channelName }}</b>
              <div class="review-sub">{{ row.channelCode }}</div>
            </template>
          </el-table-column>
          <el-table-column label="层级" width="110">
            <template #default="{ row }">{{ routeLevelText(row.routeLevel) }}</template>
          </el-table-column>
          <el-table-column label="店铺" min-width="140">
            <template #default="{ row }">{{ row.shopName || '—' }}</template>
          </el-table-column>
          <el-table-column label="AppID" min-width="170">
            <template #default="{ row }">{{ row.appId || '—' }}</template>
          </el-table-column>
          <el-table-column label="微信商户号" min-width="140">
            <template #default="{ row }">{{ row.mchId || '—' }}</template>
          </el-table-column>
          <el-table-column label="审核状态" width="110">
            <template #default="{ row }">
              <el-tag :type="statusType(row.reviewStatus)" effect="light">
                {{ statusText(row.reviewStatus) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="提交时间" width="170">
            <template #default="{ row }">{{ formatTime(row.updateTime || row.createTime) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="220" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <template v-if="row.reviewStatus === 'PENDING'">
                <el-button link type="success" @click="approve(row)">通过</el-button>
                <el-button link type="danger" @click="openReject(row)">驳回</el-button>
              </template>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </section>

    <el-dialog v-model="detailVisible" title="支付配置详情" width="760px">
      <el-descriptions v-if="current" :column="2" border>
        <el-descriptions-item label="通道名称">{{ current.channelName }}</el-descriptions-item>
        <el-descriptions-item label="通道编码">{{ current.channelCode }}</el-descriptions-item>
        <el-descriptions-item label="层级">{{ routeLevelText(current.routeLevel) }}</el-descriptions-item>
        <el-descriptions-item label="店铺">{{ current.shopName || '—' }}</el-descriptions-item>
        <el-descriptions-item label="AppID">{{ current.appId || '—' }}</el-descriptions-item>
        <el-descriptions-item label="微信商户号">{{ current.mchId || '—' }}</el-descriptions-item>
        <el-descriptions-item label="子商户号">{{ current.subMchId || '—' }}</el-descriptions-item>
        <el-descriptions-item label="证书序列号">{{ current.certificateSerialNo || '—' }}</el-descriptions-item>
        <el-descriptions-item label="支付回调">{{ current.payNotifyUrl || '—' }}</el-descriptions-item>
        <el-descriptions-item label="退款回调">{{ current.refundNotifyUrl || '—' }}</el-descriptions-item>
        <el-descriptions-item label="审核状态">
          <el-tag :type="statusType(current.reviewStatus)" effect="light">
            {{ statusText(current.reviewStatus) }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="审核备注">{{ current.reviewRemark || '—' }}</el-descriptions-item>
      </el-descriptions>
    </el-dialog>

    <el-dialog v-model="rejectVisible" title="驳回支付配置" width="440px">
      <el-form label-position="top">
        <el-form-item label="驳回原因">
          <el-input v-model="rejectRemark" type="textarea" :rows="4" maxlength="255" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="saving" @click="reject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  approvePaymentChannelReview,
  queryPaymentChannelReviews,
  rejectPaymentChannelReview,
  type PaymentChannelRecord,
} from '@/api/mall/settlement'
import { getRequestErrorMessage } from '@/utils/error'

const loading = ref(false)
const saving = ref(false)
const records = ref<PaymentChannelRecord[]>([])
const reviewStatus = ref('PENDING')
const detailVisible = ref(false)
const rejectVisible = ref(false)
const current = ref<PaymentChannelRecord>()
const rejectRemark = ref('')

function routeLevelText(level?: string) {
  return ({ PLATFORM: '平台', MERCHANT: '商家级', SHOP: '店铺级' } as Record<string, string>)[level || ''] || '—'
}

function statusText(status?: string) {
  return ({ DRAFT: '草稿', PENDING: '待审核', APPROVED: '已通过', REJECTED: '已驳回' } as Record<string, string>)
    [status || ''] || '—'
}

function statusType(status?: string) {
  return status === 'APPROVED' ? 'success' : status === 'REJECTED' ? 'danger' : status === 'PENDING' ? 'warning' : 'info'
}

function formatTime(value?: string) {
  return value ? value.replace('T', ' ').slice(0, 19) : '—'
}

async function load() {
  loading.value = true
  try {
    const response = await queryPaymentChannelReviews(reviewStatus.value || undefined)
    records.value = response.data || []
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error) || '加载支付配置审核列表失败')
  } finally {
    loading.value = false
  }
}

function openDetail(row: PaymentChannelRecord) {
  current.value = row
  detailVisible.value = true
}

async function approve(row: PaymentChannelRecord) {
  try {
    await ElMessageBox.confirm(`确认通过「${row.channelName}」？通过后该配置将立即生效。`, '审核支付配置', {
      type: 'warning',
    })
  } catch {
    return
  }
  saving.value = true
  try {
    await approvePaymentChannelReview({ id: row.id })
    ElMessage.success('支付配置已审核通过')
    await load()
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error) || '审核支付配置失败')
  } finally {
    saving.value = false
  }
}

function openReject(row: PaymentChannelRecord) {
  current.value = row
  rejectRemark.value = ''
  rejectVisible.value = true
}

async function reject() {
  if (!current.value) return
  saving.value = true
  try {
    await rejectPaymentChannelReview({ id: current.value.id, remark: rejectRemark.value.trim() })
    ElMessage.success('支付配置已驳回')
    rejectVisible.value = false
    await load()
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error) || '驳回支付配置失败')
  } finally {
    saving.value = false
  }
}

onMounted(() => void load())
</script>

<style scoped>
.settlement-form-page { height: 100%; overflow: auto; }
.review-toolbar { display: flex; align-items: center; gap: 10px; }
.review-sub { margin-top: 4px; color: var(--el-text-color-placeholder); font-size: 12px; }
</style>