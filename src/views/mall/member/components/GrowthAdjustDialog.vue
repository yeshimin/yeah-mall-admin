<template>
  <el-dialog v-model="visible" title="调整成长值" width="500px" :close-on-click-modal="!saving" :show-close="!saving">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
      <el-form-item label="会员">
        <el-input :model-value="`${member.memberName}（${member.memberId}）`" disabled />
      </el-form-item>
      <el-form-item label="当前成长值">
        <el-input :model-value="member.growthValue" disabled />
      </el-form-item>
      <el-form-item label="成长值变化" prop="changeGrowth">
        <el-input-number v-model="form.changeGrowth" :precision="0" :step="1" controls-position="right" style="width: 100%" />
        <small class="growth-hint">正数增加成长值，负数扣减成长值，不能为 0</small>
      </el-form-item>
      <el-form-item label="调整后成长值">
        <el-input :model-value="adjustedGrowth" disabled />
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="form.remark" type="textarea" :rows="3" maxlength="200" show-word-limit placeholder="请输入调整原因" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="saving" @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="save">确认调整</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { adjustMemberGrowth } from '@/api/mall/member'

const props = defineProps<{
  modelValue: boolean
  member: { memberId: string; memberName: string; growthValue: number }
}>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
}>()

const visible = computed({ get: () => props.modelValue, set: (value) => emit('update:modelValue', value) })
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({ changeGrowth: 1, remark: '' })
const adjustedGrowth = computed(() => Number(props.member.growthValue || 0) + Number(form.changeGrowth || 0))
const rules: FormRules<typeof form> = {
  changeGrowth: [
    { required: true, message: '请输入成长值变化值', trigger: 'blur' },
    {
      trigger: 'blur',
      validator: (_rule, value, callback) => {
        if (!Number.isInteger(value) || value === 0) callback(new Error('成长值变化必须为非零整数'))
        else if (adjustedGrowth.value < 0) callback(new Error('调整后成长值不能小于 0'))
        else callback()
      },
    },
  ],
  remark: [
    { required: true, message: '请输入调整原因', trigger: 'blur' },
    { max: 200, message: '备注不能超过 200 个字符', trigger: 'blur' },
  ],
}

watch(visible, (value) => {
  if (value) {
    form.changeGrowth = 1
    form.remark = ''
    formRef.value?.clearValidate()
  }
})

async function save() {
  if (!formRef.value || saving.value) return
  saving.value = true
  try {
    await formRef.value.validate()
    await adjustMemberGrowth({
      memberId: props.member.memberId,
      changeGrowth: form.changeGrowth,
      remark: form.remark.trim(),
    })
    ElMessage.success('成长值调整成功')
    visible.value = false
    emit('saved')
  } catch {
    // 表单校验或接口层已提示错误。
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.growth-hint {
  display: block;
  margin-top: 4px;
  color: var(--mall-muted);
  font-size: 12px;
}
</style>
