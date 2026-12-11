# 统一接口规范 v0.1（开发前共同确认）

以 `src/core/types.ts` 为类型契约。所有时间为整数；单 CPU；每个进程只有一个 CPU burst；不含 I/O 与切换开销。3–6 个进程，输入顺序作为最后的平局规则。为避免浏览器卡死，暂设最大到达时间加总执行时长 ≤ 2000（工程限制，可经组长统一修改）。

## 1. 数据接口

`ProcessInput`: id（唯一非空）、arrival（非负整数）、burst（正整数）、priority（整数，数字越小优先级越高）。

`SimulationInput`: processes, quantum（正整数，只有 RR 使用）。

`Strategy.decide(ctx): Decision`: 读取 time、processes、readyQueue、running、sliceUsed、quantum，返回 selected（进程 ID 或 null）、reason（可解释决策）、calculations（逐进程计算记录），可选 resetSlice（RR 同一进程继续运行时重置计数）。每次 decide 必须无副作用，不得修改上下文。不存在就绪或运行进程时才可选择 null。

`DecisionMetric`: processId, name, value（用于比较的数值）, expression（包含具体代入数值的表达式）。平局使用未舍入的值判定，显示可四舍五入。各策略应对每个候选进程提供记录，非抢占运行期间仍可计算就绪候选指标，但不得错误触发抢占。

## 2. 时间步语义

时刻 t 依次处理：

1. 结束上一单位后已经完成的运行进程，记录 completion=t。
2. 所有 arrival=t 的进程进入 READY，按输入顺序追加到就绪队列。
3. 调用策略，计算候选值及选择。队列不含当前运行者。
4. 若更换运行进程，旧运行者（尚未完成）转 READY 并追加队尾，新选中者转 RUNNING 并从队列移除。首次运行记录 firstStart=t。若 RR 到期且只有当前运行者，返回自身并设置 resetSlice=true。
5. 记录快照：状态、队列与 CPU 为调度后、执行 [t,t+1) 前；计算指标来自第 3 步；时间片剩余量也为执行前值。
6. 若全完成，保存终止快照并退出（终止快照没有对应 Tick）。否则记录 [t,t+1) 的 CPU 占用，所有 READY 进程 waiting += 1，RUNNING 进程 remaining -= 1，executed += 1，sliceUsed += 1。

快照以时间为索引，从 0 连续到最后完成时刻。CPU 无任务时记录 null。状态：NEW→READY、READY→RUNNING、RUNNING→READY、RUNNING→FINISHED。无阻塞态。

## 3. 六种策略规则

| 算法 | 规则 | 平局及边界 |
|---|---|---|
| FCFS | 非抢占，队首 | 同时到达按输入顺序 |
| SJF | 非抢占，最小 burst | 到达时间、输入顺序 |
| SRTF | 最小 remaining | 当前运行者同最小值时继续；其余按到达时间、输入顺序 |
| RR | 时间片未耗尽继续；到期后队首 | 先处理完成、新到达，再将旧运行者入队；无其他就绪者重置时间片继续 |
| HRRN | 非抢占，最大 (waiting+burst)/burst | 到达时间、输入顺序；运行中的进程不参与下一次选择 |
| Priority | 抢占式，最小 priority | 同优先级不抢占当前运行者，其余按到达时间、输入顺序 |

RR 策略不得自行操作队列。若 running 存在且 sliceUsed < quantum，选 running；到期且队列非空则选队首；到期且队列为空则选 running 并 resetSlice；running 为空则选队首或 null。

## 4. 输出与指标

`SimulationResult`: algorithm, input, snapshots, trace。所有快照应互相独立且不可被 UI 修改。`trace` 每时间单位一条记录，UI 可合并连续同进程区间（若需要展示 RR 边界，应额外保留快照/事件）。

响应时间 = firstStart−arrival；周转时间 = completion−arrival；等待时间 = 周转−burst（与累计 waiting 一致）。最终指标仅在完整结果上计算。平均指标采用算术均值，最大等待时间取逐进程最大值。统一单位为模拟时间单位。

## 5. 接入流程

实现对应 `src/algorithms/*.ts` 的 decide；至少写正常、边界和一个人工核对测试；通过后在 registry.ts 注册。禁止绕过引擎编写另一套独立仿真逻辑。变更接口、时间边界、平局规则或状态语义必须先与组长同步。
