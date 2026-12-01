<template>
  <div class="mall-page distribution-promoters-page">
    <section class="mall-filter-panel">
      <el-form :inline="true" class="mall-query-form" @submit.prevent="loadPromoters(true)">
        <el-form-item label="推广员">
          <el-input v-model="query.keyword" clearable placeholder="昵称、账号或手机号" @keyup.enter="loadPromoters(true)" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部状态">
            <el-option label="待审核" value="1" />
            <el-option label="已通过" value="2" />
            <el-option label="已拒绝" value="3" />
            <el-option label="已停用" value="4" />
          </el-select>
        </el-form-item>
        <el-form-item class="mall-query-actions">
          <el-button @click="resetQuery">重置</el-button>
          <el-button type="primary" native-type="submit"><el-icon><Search /></el-icon>查询</el-button>
        </el-form-item>
      </el-form>
      <div class="distribution-tip">
        <el-icon><InfoFilled /></el-icon>
        <span>推广员申请通过后生成全局唯一邀请码，会员通过邀请链接注册或登录即绑定关系。</span>
      </div>
    </section>

    <section class="mall-table-panel">
      <el-table v-loading="loading" :data="promoters">
        <el-table-column label="推广员" min-width="210">
          <template #default="{ row }">
            <div class="distribution-member-cell">
              <el-avatar :size="38" :src="row.memberAvatar">{{ (row.memberNickname || '会').slice(0, 1) }}</el-avatar>
              <div>
                <strong>{{ row.memberNickname || row.memberAccount || '-' }}</strong>
                <small>ID {{ row.memberId }}</small>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="邀请码" width="130">
          <template #default="{ row }"><code class="distribution-code">{{ row.inviteCode }}</code></template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusTag(row.status)" effect="light" round>{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="邀请人数" width="100" align="right">
          <template #default="{ row }">{{ row.inviteeCount || 0 }}</template>
        </el-table-column>
        <el-table-column label="成交金额" width="130" align="right">
          <template #default="{ row }">{{ money(row.orderAmount) }}</template>
        </el-table-column>
        <el-table-column label="申请时间" width="165">
          <template #default="{ row }">{{ formatTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <div class="distribution-row-actions">
              <el-button v-if="row.status === '1'" link type="primary" @click="openAudit(row, true)">通过</el-button>
              <el-button v-if="row.status === '1'" link type="danger" @click="openAudit(row, false)">拒绝</el-button>
              <el-button v-if="row.status === '2'" link type="primary" @click="openTeam(row)">团队</el-button>
              <el-button v-if="row.status === '2'" link type="danger" @click="toggleStatus(row, false)">停用</el-button>
              <el-button v-if="row.status === '4'" link type="primary" @click="toggleStatus(row, true)">启用</el-button>
              <span v-if="row.status === '3'" class="distribution-muted">已拒绝</span>
            </div>
          </template>
        </el-table-column>
      </el-table>
      <MallPagination
        v-model:page="query.current"
        v-model:limit="query.size"
        :total="total"
        @pagination="loadPromoters()"
      />
    </section>

    <el-dialog v-model="auditVisible" :title="auditApproved ? '通过推广员申请' : '拒绝推广员申请'" width="480px">
      <div class="distribution-audit-target">
        <el-avatar :size="40" :src="auditRow?.memberAvatar">{{ (auditRow?.memberNickname || '会').slice(0, 1) }}</el-avatar>
        <div>
          <strong>{{ auditRow?.memberNickname || auditRow?.memberAccount }}</strong>
          <small>邀请码 {{ auditRow?.inviteCode }}</small>
        </div>
      </div>
      <el-input v-model="auditRemark" type="textarea" :rows="3" maxlength="255" show-word-limit placeholder="填写审核备注（可选）" />
      <template #footer>
        <el-button @click="auditVisible = false">取消</el-button>
        <el-button :type="auditApproved ? 'primary' : 'danger'" :loading="auditing" @click="submitAudit">
          确认{{ auditApproved ? '通过' : '拒绝' }}
        </el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="teamVisible" title="推广团队" size="520px">
      <div class="distribution-team-head">
        <el-avatar :size="42" :src="teamRow?.memberAvatar">{{ (teamRow?.memberNickname || '会').slice(0, 1) }}</el-avatar>
        <div>
          <strong>{{ teamRow?.memberNickname || teamRow?.memberAccount }}</strong>
          <small>邀请码 {{ teamRow?.inviteCode }} · 共 {{ teamTotal }} 位直接邀请人</small>
        </div>
      </div>
      <el-table v-loading="teamLoading" :data="teamMembers">
        <el-table-column label="成员" min-width="160">
          <template #default="{ row }">
            <div class="distribution-member-cell">
              <el-avatar :size="32" :src="row.inviteeAvatar">{{ (row.inviteeNickname || '会').slice(0, 1) }}</el-avatar>
              <span>{{ row.inviteeNickname || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="绑定时间" width="155">
          <template #default="{ row }">{{ formatTime(row.bindTime) }}</template>
        </el-table-column>
        <el-table-column label="成交" width="100" align="right">
          <template #default="{ row }">{{ row.orderCount || 0 }} 笔</template>
        </el-table-column>
        <el-table-column label="成交金额" width="120" align="right">
          <template #default="{ row }">{{ money(row.orderAmount) }}</template>
        </el-table-column>
      </el-table>
      <MallPagination
        v-model:page="teamQuery.current"
        v-model:limit="teamQuery.size"
        :total="teamTotal"
        @pagination="loadTeam"
      />
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { InfoFilled, Search } from '@element-plus/icons-vue'
import MallPagination from '@/components/mall/MallPagination.vue'
import {
  auditDistributionPromoter,
  queryDistributionPromoters,
  queryDistributionRelations,
  setDistributionPromoterStatus,
  type DistributionPromoter,
  type DistributionRelation,
} from '@/api/mall/mchDistribution'
import { getCurrentShop } from '@/utils/shop'

defineOptions({ name: 'MchDistributionPromoters' })

const loading = ref(false)
const promoters = ref<DistributionPromoter[]>([])
const total = ref(0)
const query = reactive({ current: 1, size: 10, keyword: '', status: '' })

const auditVisible = ref(false)
const auditApproved = ref(true)
const auditRow = ref<DistributionPromoter | null>(null)
const auditRemark = ref('')
const auditing = ref(false)

const teamVisible = ref(false)
const teamLoading = ref(false)
const teamRow = ref<DistributionPromoter | null>(null)
const teamMembers = ref<DistributionRelation[]>([])
const teamTotal = ref(0)
const teamQuery = reactive({ current: 1, size: 10 })

function currentShopId() {
  return getCurrentShop()?.id || ''
}

function money(value: number | string | null | undefined) {
  return `¥${Number(value || 0).toFixed(2)}`
}

function formatTime(value?: string) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

function statusText(status: string) {
  return { '1': '待审核', '2': '已通过', '3': '已拒绝', '4': '已停用' }[status] || '-'
}

function statusTag(status: string) {
  return status === '1' ? 'warning' : status === '2' ? 'success' : status === '3' ? 'info' : 'danger'
}

async function loadPromoters(reset = false) {
  const shopId = currentShopId()
  if (!shopId) return
  if (reset) query.current = 1
  loading.value = true
  try {
    const response = await queryDistributionPromoters({ shopId, ...query })
    promoters.value = response.data.records || []
    total.value = Number(response.data.total || 0)
  } finally {
    loading.value = false
  }
}

function resetQuery() {
  query.keyword = ''
  query.status = ''
  loadPromoters(true)
}

function openAudit(row: DistributionPromoter, approved: boolean) {
  auditRow.value = row
  auditApproved.value = approved
  auditRemark.value = ''
  auditVisible.value = true
}

async function submitAudit() {
  const shopId = currentShopId()
  if (!shopId || !auditRow.value) return
  auditing.value = true
  try {
    await auditDistributionPromoter({
      shopId,
      id: auditRow.value.id,
      approved: auditApproved.value,
      remark: auditRemark.value,
    })
    ElMessage.success(auditApproved.value ? '推广员已通过' : '推广员申请已拒绝')
    auditVisible.value = false
    await loadPromoters()
  } finally {
    auditing.value = false
  }
}

async function toggleStatus(row: DistributionPromoter, enabled: boolean) {
  const shopId = currentShopId()
  if (!shopId) return
  await setDistributionPromoterStatus({ shopId, id: row.id, enabled })
  ElMessage.success(enabled ? '推广员已启用' : '推广员已停用')
  await loadPromoters()
}

function openTeam(row: DistributionPromoter) {
  teamRow.value = row
  teamQuery.current = 1
  teamVisible.value = true
  loadTeam()
}

async function loadTeam() {
  const shopId = currentShopId()
  if (!shopId || !teamRow.value) return
  teamLoading.value = true
  try {
    const response = await queryDistributionRelations({
      shopId,
      promoterMemberId: teamRow.value.memberId,
      current: teamQuery.current,
      size: teamQuery.size,
    })
    teamMembers.value = response.data.records || []
    teamTotal.value = Number(response.data.total || 0)
  } finally {
    teamLoading.value = false
  }
}

onMounted(() => loadPromoters(true))
</script>

<style scoped>
.distribution-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f4f8f6;
  color: #5f7168;
  font-size: 13px;
}
.distribution-member-cell { display: flex; align-items: center; gap: 10px; }
.distribution-member-cell strong { display: block; color: #22352f; }
.distribution-member-cell small { color: #93a099; font-size: 11px; }
.distribution-code {
  padding: 3px 8px;
  border-radius: 6px;
  background: #eef4f6;
  color: #2f6f86;
  font-family: 'IBM Plex Mono', monospace;
  letter-spacing: 0.5px;
}
.distribution-muted { color: #98a49d; font-size: 12px; }
.distribution-audit-target,
.distribution-team-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.distribution-audit-target strong,
.distribution-team-head strong { display: block; color: #22352f; }
.distribution-audit-target small,
.distribution-team-head small { color: #8b9992; font-size: 12px; }
</style>
