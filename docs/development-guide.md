# 协作开发规范

## Git 工作流

1. 从 main 拉取最新代码，创建个人 feature 分支（见 README）。
2. 仅编辑负责的模块；共享 types、engine、registry、App 等由组长协调，避免冲突。
3. 每完成一个可验证功能进行一次 commit，示例 `feat(rr): implement quantum expiration decision`。
4. 提交前运行 npm test、npm run build；推送分支后创建 PR，由至少一名组员复核，组长合并 main。
5. 不直接 force push main；不提交 node_modules、dist、个人敏感信息、密钥。

## 模块归属

成员一：core/types.ts、core/engine.ts、algorithms/fcfs.ts、algorithms/registry.ts、App.vue、全局布局及部署。
成员二：algorithms/sjf.ts、core/validator.ts、core/metrics.ts、ProcessEditor.vue。
成员三：algorithms/srtf.ts、ProcessState.vue、ReadyQueue.vue、CPUPanel.vue。
成员四：algorithms/rr.ts、GanttChart.vue、PlaybackControl.vue、composables/usePlayback.ts。
成员五：algorithms/hrrn.ts、DecisionPanel.vue、EventLog.vue。
成员六：algorithms/priority.ts、CompareChart.vue、ResultTable.vue、experiments/cases.ts、experiments/export.ts。

每位成员新增自己算法的 `tests/<algorithm>.test.ts`，可新增专属组件。公共组件以 props 接收 Snapshot 或 SimulationResult；回放索引统一由 usePlayback 管理。禁止直接修改 props 或结果数据。

## 共同验收

- 所有进程执行总时长等于 burst；不提前运行；单 CPU 无重叠；终止快照全部 FINISHED。
- 每个时刻 CPU、队列、状态、决策与轨迹对应；等待时间非负；首次运行与完成时间准确。
- 同输入可重复得到相同输出；至少检查空闲、同时到达、平局、完成与到达同刻；RR 另检查时间片耗尽与到达同刻。
- 每位成员记录初始假设、输入、手算、程序输出、结论与边界，交叉复核至少一例。
- 小组报告包含真实模型建议的采纳、修改或拒绝依据。禁止以模型回复替代实际验证。

## 初始工程说明

v0.1.0 只有 FCFS 注册，此后 HRRN 已实现并注册。尚未注册的算法仍是明确抛错的占位入口，不能作为已实现成果提交。基础 UI 仅用于验证数据流。成员完成后依次注册，不展示虚构性能数据。
