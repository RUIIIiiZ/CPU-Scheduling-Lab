# CPU Scheduling Lab · 进程调度实验平台

操作系统原理课内实践项目，面向六种 CPU 调度策略的动态计算、状态变化、执行轨迹与性能比较。

项目采用 Vue 3 + TypeScript + Vite 纯前端架构，统一离散时间仿真引擎负责状态推进，六种策略负责调度决策。无需后端、数据库或真实内核开发。

> **当前阶段：协作开发进行中。** 公共引擎、FCFS 参考策略与 HRRN 已接入，SJF、SRTF、RR、Priority 及部分交互功能待各成员开发、测试和注册。当前骨架不是最终交付版本。

## 目录

- [功能与开发进度](#功能与开发进度)
- [技术栈与环境要求](#技术栈与环境要求)
- [项目结构](#项目结构)
- [本地快速开始](#本地快速开始)
- [六人分工](#六人分工)
- [配置与接口约定](#配置与接口约定)
- [开发要求](#开发要求)
- [Git 协作与提交](#Git 协作与提交)
- [开发检查](#开发检查)
- [实验与课程验收](#实验与课程验收)
- [部署](#部署)
- [常见问题](#常见问题)
- [模块文档](#模块文档)

## 功能与开发进度

### 当前实现

| 模块 | 当前情况 / 后续目标 |
| --- | --- |
| 公共仿真引擎、类型契约、逐步快照 | 基础实现已接入，继续补充边界测试 |
| FCFS | 参考策略已注册，待进一步实验验收 |
| HRRN | 非抢占响应比调度已实现并注册，12 项测试通过，见 [E06 实验记录](docs/experiments/E06-hrrn.md) |
| SJF、SRTF、RR、Priority | 尚未实现；通过测试并注册后才启用 |
| 参数配置 | 基础输入已接入，完善进程增删改、校验、案例与重置 |
| CPU、状态、就绪队列 | 基础展示已接入，完善状态变化、队列与进度可视化 |
| 实时决策 | 计算面板与事件日志已实现，展示候选代入数值、选择原因与状态事件；当前覆盖 FCFS 与 HRRN，其余算法注册后自动适配 |
| 时间轴 | 基础单步回放已接入，完善自动播放、暂停、回退、倍速和动态甘特图 |
| 综合比较与实验导出 | 待完善六算法同输入对照、指标图表、案例管理和 JSON/CSV 导出 |
| 在线部署 | 以实际部署成功及访问验证为准 |

未经实现和测试的策略不得以示例数据冒充算法运行结果。

### 最终功能

正式平台应具备以下功能：

1. **实验配置**：输入或编辑 3–6 个进程的编号、到达时间、执行时间、优先级；设置 RR 时间片，加载案例并重置实验。
2. **动态调度仿真**：逐时间单位执行，展示 CPU 当前运行进程、就绪队列、未到达及已完成进程、执行进度与剩余时间。
3. **实时计算与决策解释**：展示当前算法实际使用的候选值、代入公式、选择依据、平局处理及是否发生抢占；非抢占算法在运行期间不得因其他候选指标变化而提前切换。
4. **状态变化与事件日志**：展示进程到达、进入就绪队列、获得 CPU、被抢占、时间片耗尽、执行完成等事件及对应状态转换。
5. **动态甘特图与播放控制**：单步前进、后退、自动播放、暂停、倍速、跳转指定时间、重置。甘特图与状态面板、决策面板及日志必须同步。
6. **综合性能比较**：使用相同进程输入比较六种算法，输出逐进程指标、汇总指标、甘特图及对照图表；不将某一个指标最优等同于算法普遍最优。
7. **实验管理**：提供预设案例、自定义输入、实验结果保存及导出，支持人工核对与复现。

### 调度策略

| 算法 | 调度方式 | 每个时刻应展示的依据 | 平局及边界 |
| --- | --- | --- | --- |
| FCFS（先来先服务） | 非抢占 | 入队顺序、队首、当前运行者 | 同时到达按输入顺序 |
| SJF（短作业优先） | 非抢占 | 候选进程的原始执行时长 burst | 到达时间、输入顺序 |
| SRTF（最短剩余时间优先） | 抢占 | remaining = burst - executed | 同最小值时当前进程继续，否则到达时间、输入顺序 |
| RR（时间片轮转） | 抢占 | 队列顺序、sliceUsed、quantum、剩余时间片 | 先完成、再处理新到达、最后旧进程入队；无其他就绪者重置时间片 |
| HRRN（高响应比优先） | 非抢占 | H = (waiting + burst) / burst | 按未舍入响应比比较，到达时间、输入顺序 |
| Priority（优先级调度） | 抢占 | priority 数值及优先级比较 | 数值越小优先级越高；同优先级不抢占当前运行者，其余按到达时间、输入顺序 |

具体规则以 [统一接口规范](docs/interface-spec.md) 为准。所有算法必须使用同一实验模型。

## 技术栈与环境要求

| 范围 | 技术与要求 |
| --- | --- |
| 前端 | Vue 3.5、TypeScript 5.8、Vite 6 |
| 类型检查 | vue-tsc |
| 自动化测试 | Vitest 3 |
| 运行环境 | Node.js 22.x（团队统一推荐）、npm |
| 版本管理 | Git / GitHub |
| 持续集成 | GitHub Actions（Node 22，测试与构建） |
| 部署 | Cloudflare Pages（计划） |

依赖以 [package.json](package.json) 与 [package-lock.json](package-lock.json) 为准。不需要后端、数据库或 API 密钥。

## 项目结构

```text
CPU-Scheduling-Lab/
├── .github/workflows/ci.yml     # 自动化检查
├── src/
│   ├── algorithms/            # 六种策略与注册表
│   ├── core/                  # 类型、仿真引擎、校验、指标
│   ├── components/            # 输入、状态、决策、时间轴、比较组件
│   ├── composables/           # 公共播放控制
│   ├── experiments/           # 预设案例与导出
│   ├── views/                 # 页面扩展入口
│   ├── App.vue                # 全局页面整合
│   ├── main.ts
│   └── style.css
├── tests/                     # Vitest 单元与边界测试
├── docs/
│   ├── architecture.md
│   ├── interface-spec.md
│   ├── development-guide.md
│   └── experiments/           # 实验输入、推演、输出和核验
├── individual/                # 个人材料说明（隐私材料不公开）
├── package.json
├── package-lock.json
└── README.md
```

## 本地快速开始

### 环境准备

建议统一使用 Node.js 22.x、npm、Git 和 VS Code。项目要求 Node.js >= 22。

Windows 如未安装 Node.js，可从 [Node.js 官网](https://nodejs.org/) 获取安装包，安装后重新打开终端。

```bash
node -v
npm -v
git --version
```

### 获取代码并运行

```bash
git clone https://github.com/RUIIIiiZ/CPU-Scheduling-Lab.git
cd CPU-Scheduling-Lab
npm ci
npm run dev
```

访问终端显示的网址，通常为 http://localhost:5173/。按 Ctrl+C 停止开发服务器。

仓库已提交 package-lock.json，成员统一使用 npm ci 安装锁定依赖。确需增加依赖或更新锁文件时，先与组长沟通，不随意升级版本。

### 测试与构建

```bash
npm test
npm run build
npm run preview
```

| 命令 | 用途 |
| --- | --- |
| npm run dev | 启动本地开发服务器 |
| npm test | 执行 Vitest 自动化测试 |
| npm run test:watch | 监听文件变化并重新测试 |
| npm run build | TypeScript 类型检查及生产构建 |
| npm run preview | 本地预览 dist 中的构建产物 |

每次提交 PR 前必须通过 npm test 和 npm run build。

## 六人分工

| 成员 | 算法 | 公共职责 | 开发分支 |
| --- | --- | --- | --- |
| 1（组长） | FCFS | 仿真引擎、类型、注册表、全局页面整合、部署 | feat/fcfs-engine |
| 2 | SJF | 参数配置、输入校验、公共指标统计 | feat/sjf-input-metrics |
| 3 | SRTF | CPU 面板、状态转换、就绪队列、执行进度 | feat/srtf-state |
| 4 | RR | 时间片展示、播放控制、动态甘特图 | feat/rr-playback |
| 5 | HRRN | 实时计算、调度决策解释、状态事件日志 | feat/hrrn-decision |
| 6 | Priority | 综合比较、案例管理、实验导出 | feat/priority-experiments |

### 成员一：FCFS 与核心架构

- 维护 FCFS 参考策略、公共仿真引擎、统一类型与注册机制。
- 统一进程生命周期、离散时间推进、事件处理和快照生成。
- 审查公共接口变更，负责全局布局、模块整合、CI 与部署。
- 实验：长短任务混合负载下的 FCFS 护航效应。

主要文件：`src/core/types.ts`、`src/core/engine.ts`、`src/algorithms/fcfs.ts`、`src/algorithms/registry.ts`、`src/App.vue`、`src/style.css`。

### 成员二：SJF 与输入、指标

- 实现非抢占 SJF，正确处理同时到达及同执行时长的平局。
- 完善进程编辑、参数输入、输入校验、重置。
- 实现统一逐进程指标和平均值、最大等待时间等汇总统计。
- 实验：SJF 对平均等待时间和长作业等待时间的影响。

主要文件：`src/algorithms/sjf.ts`、`src/core/validator.ts`、`src/core/metrics.ts`、`src/components/ProcessEditor.vue`。

### 成员三：SRTF 与状态可视化

- 实现剩余执行时间计算、抢占与平局处理。
- 展示 CPU、就绪队列、未到达和已完成进程。
- 展示进程状态转换、剩余执行时间、执行进度及动画。
- 实验：短任务错时到达时的抢占，与非抢占 SJF 进行比较。

主要文件：`src/algorithms/srtf.ts`、`src/components/CPUPanel.vue`、`src/components/ReadyQueue.vue`、`src/components/ProcessState.vue`。

### 成员四：RR 与动态播放

- 实现时间片轮转、时间片耗尽与新进程同刻到达等边界规则。
- 完善时间片倒计时、动态甘特图、自动播放、暂停、继续、单步、回退、倍速、时间轴跳转及重置。
- 所有回放组件使用统一播放索引，不独立推进仿真时间。
- 实验：至少两个时间片下的响应、等待和周转时间对照。

主要文件：`src/algorithms/rr.ts`、`src/components/GanttChart.vue`、`src/components/PlaybackControl.vue`、`src/composables/usePlayback.ts`。

### 成员五：HRRN 与实时决策

- 实现非抢占 HRRN，依据当前等待时间及服务时间计算响应比。
- 完善适配六种算法的计算面板，展示具体代入数值、候选进程、比较结果和选择原因。
- 展示调度事件和状态转换日志，区分继续运行与实际发生的新调度。
- 实验：等待时间增长对响应比的影响及长任务的服务取舍。

主要文件：`src/algorithms/hrrn.ts`、`src/components/DecisionPanel.vue`、`src/components/EventLog.vue`。

当前状态：已实现并注册，实测得出的结论（含一条被推翻的假设）见 [E06 实验记录](docs/experiments/E06-hrrn.md)，个人贡献记录见 [member5-hrrn.md](individual/member5-hrrn.md)。

### 成员六：Priority 与实验比较

- 实现抢占式优先级调度，明确优先级数值方向与相同优先级规则。
- 完善六算法相同输入下的比较表、甘特图对照和统计图表。
- 管理预设案例与自定义实验，提供输入、参数、轨迹及结果的保存和导出。
- 实验：高优先级进程响应与低优先级进程等待之间的取舍。

主要文件：`src/algorithms/priority.ts`、`src/components/CompareChart.vue`、`src/components/ResultTable.vue`、`src/experiments/cases.ts`、`src/experiments/export.ts`。

每位成员需新增自己负责算法的测试，完成个人假设、人工推演、程序验证、交叉核对和个人分析。公共文件由组长协调，不得擅自修改他人负责的模块。

## 配置与接口约定

```mermaid
flowchart TD
    A[实验配置与输入校验] --> B[统一仿真引擎 simulate]
    C[六种 Strategy 调度策略] <--> B
    B --> D[SimulationResult / Snapshot / Tick]
    D --> E[CPU / 状态 / 就绪队列]
    D --> F[播放控制 / 甘特图]
    D --> G[实时计算 / 决策 / 日志]
    D --> H[指标统计 / 对比 / 导出]
```

**算法模块只负责决策，引擎是唯一的状态更新者；UI 只消费统一结果，不自行实现调度逻辑。**

### 模型约束

- 单 CPU；整数时间；每进程只有一段 CPU burst；不含 I/O 与切换开销。
- 每个实验输入 3–6 个进程；编号唯一且非空；到达时间为非负整数；执行时长、时间片为正整数；优先级为整数。
- 当前工程限制：最大到达时间 + 所有执行时长之和 <= 2000。
- 进程状态为 NEW（未到达）、READY（就绪）、RUNNING（运行）、FINISHED（完成）；无阻塞态。

### 主要接口

真实类型定义见 [src/core/types.ts](src/core/types.ts)，详细规则见 [docs/interface-spec.md](docs/interface-spec.md)。

```typescript
interface Strategy {
  id: AlgorithmId
  decide(context: SchedulingContext): Decision
}

interface Decision {
  selected: string | null
  reason: string
  calculations: DecisionMetric[]
  resetSlice?: boolean
}

interface DecisionMetric {
  processId: string
  name: string
  value: number
  expression: string
}
```

统一调用方式为 `simulate(input: SimulationInput, strategy: Strategy): SimulationResult`，结果包括 snapshots 和 trace。每个 Snapshot 记录当前 time、running、readyQueue、processes、decision、transitions、events、sliceUsed、remainingQuantum 和 finished。

### 时间步与状态变化

时刻 t 的固定处理顺序：

1. 处理上一时间单位已完成的进程。
2. 处理当前时刻的新到达进程，按输入顺序入队。
3. 调用策略计算候选指标，选择运行进程。
4. 处理调度选中、抢占、重新入队与首次运行时间。
5. 保存调度后、执行前的状态快照；决策计算数据来自第 3 步。
6. 若全部完成，保存终止快照并结束；否则记录 [t, t+1) 的 CPU 执行，累加就绪等待时间及更新运行进程的剩余时间。

```mermaid
stateDiagram-v2
    NEW --> READY: 到达
    READY --> RUNNING: 调度选中
    RUNNING --> READY: 抢占或时间片耗尽
    RUNNING --> FINISHED: 完成
```

终止快照没有对应的执行区间。CPU 空闲使用 null。回放只移动索引，不修改历史快照；修改输入或算法后应重新仿真。

### 指标计算

| 指标 | 公式 |
| --- | --- |
| 响应时间 | firstStart - arrival |
| 周转时间 | completion - arrival |
| 等待时间 | turnaround - burst |
| 平均等待 / 响应 / 周转 | 对应逐进程指标的算术平均值 |
| 最大等待时间 | 所有进程等待时间的最大值 |

最终统计仅对完整仿真结果进行；累计 waiting 应与最终等待时间一致。

## 开发要求

### 算法开发

- 实现对应的 Strategy.decide，不得另写独立仿真引擎。
- decide 无副作用，不修改传入 context、队列或进程状态；RR 不自行出队或重新入队。
- selected 必须是可运行的候选进程；存在可运行进程时不得返回 null。
- 返回真实 reason 和逐候选 calculations。expression 必须包含具体计算数值或比较依据，不能只写公式名称。
- 非抢占策略在当前进程未完成时继续执行；可以显示其他候选进程的指标，但不得触发抢占。
- 使用未舍入数值进行比较，显示阶段才进行格式化。
- 必须处理空闲、同时到达、平局、完成与到达同刻等场景。
- 完成独立测试后由组长协调在 registry.ts 注册；不得直接修改公共接口或注册虚假实现。

### 前端开发

- 公共组件通过 props 接收 Snapshot 或 SimulationResult；不得直接修改 props、历史快照或原始结果。
- CPU、状态、就绪队列、计算面板、日志与甘特图应使用同一时刻的数据。
- 所有播放操作使用统一的回放索引；自动播放暂停、回退、重置及切换实验时应正确清理旧播放状态。
- 调度前的计算数据与调度后的状态需明确区分，避免界面误导。
- 保持全局布局、颜色和状态术语一致；新增组件尽量独立，避免重复维护公共数据。
- 无效输入提供清晰错误信息；未实现算法禁用或明确标记，不产生伪造结果。
- 不为本课程模拟引入不必要的后端、数据库或大型依赖。

### 代码质量

- 使用 TypeScript 明确类型，避免通过 any 或关闭类型检查规避错误。
- 函数、变量和文件命名清晰；复杂调度规则及边界情况应有必要注释。
- 算法逻辑与 UI 展示分离；不得将真实实验结果硬编码在前端。
- 复用公共指标计算和仿真结果，避免不同模块重复计算产生差异。
- 不提交 node_modules、dist、密钥、账号口令及个人敏感信息。
- 公共接口、时间步语义、平局规则及依赖变更，先沟通，再由组长统一维护。

## Git 协作与提交

### 在个人分支开发

以成员四为例（替换为本人对应分支）：

```bash
git fetch origin
git switch feat/rr-playback
git pull --ff-only origin feat/rr-playback
npm ci
npm run dev
```

若本地尚无对应分支，且远程分支已经创建，可使用 `git switch --track origin/feat/rr-playback`。若远程分支也不存在，先联系组长确认分支创建。

开发过程中定期同步 main 的更新。在个人分支且工作区干净时：

```bash
git fetch origin
git merge origin/main
```

遇到公共文件冲突时先沟通，不擅自覆盖其他成员成果。

### 提交与 Pull Request

```bash
npm test
npm run build
git status
git add src/algorithms/rr.ts tests/rr.test.ts
git commit -m "feat(rr): implement round-robin scheduling"
git push origin feat/rr-playback
```

上述 git add 为示例，请按实际修改文件暂存自己的组件、测试及文档。完成后在 GitHub 创建 PR，base 选择 main，compare 选择个人分支。由至少一名组员复核，组长合并。禁止直接向 main 提交成员功能改动或强制推送 main。

| 前缀 | 用途 |
| --- | --- |
| feat | 新增功能 |
| fix | 缺陷修复 |
| test | 自动化测试 |
| docs | 文档修改 |
| refactor | 不改变外部行为的重构 |
| style | 样式或格式 |
| chore | 工程配置维护 |

PR 说明至少包含：本次实现内容、变更文件、算法及边界规则、测试结果、手算核对证据、已知限制。GitHub Actions 的检查通过后方可合并。

## 开发检查

每位成员新增 `tests/<algorithm>.test.ts`，至少包含正常案例、边界案例和人工推演结果断言。

公共检查项：

- [ ] 所有进程执行总时长等于 burst，executed + remaining = burst。
- [ ] 进程不得在到达前执行，单 CPU 同一时刻最多运行一个进程。
- [ ] 进程状态、就绪队列、决策、事件及 CPU 轨迹一致。
- [ ] 空闲、同时到达、指标平局、完成与到达同刻均处理正确。
- [ ] RR 额外覆盖时间片耗尽与到达同刻，以及只有一个运行进程时的时间片重置。
- [ ] SRTF / Priority 覆盖严格抢占与相等时不抢占；SJF / HRRN 覆盖非抢占行为。
- [ ] 首次运行、完成、响应、周转与等待时间正确，等待时间非负。
- [ ] 相同输入和参数得到可重复结果；输入及历史快照不被修改。
- [ ] 终止快照中所有进程均为 FINISHED。
- [ ] UI 回退、重置及重新运行不污染旧结果。
- [ ] 本地测试、生产构建及 GitHub Actions 通过。

## 实验与课程验收

### 必做实验

| 编号 | 实验 | 目的 |
| --- | --- | --- |
| E01 | 同时到达 | 检查平局规则和基础性能 |
| E02 | 长短任务混合 | 比较平均等待与个体服务，验证指标取舍反例 |
| E03 | 错时到达 | 验证抢占和非抢占的差异 |
| E04 | RR 至少两个时间片 | 比较首次响应与完成、等待时间 |
| E05 | 不同优先级 | 验证优先级抢占及低优先级等待风险 |
| E06 | 长任务与陆续到达的短任务 | 比较 HRRN 与 SJF 的服务取舍 |

E01–E04 属于课程基础要求；E05–E06 为六算法扩展验证。每个案例使用相同进程输入进行公平比较；不将有限案例视为普遍最优的证明。

全组至少完整手算一个案例并逐项核对甘特图和指标，再构造或修改一个反例检验平均指标与个体服务的关系。每位成员也应完成本人的独立人工推演及程序验证。

### 实验记录

实验记录放在 [docs/experiments/](docs/experiments/README.md)，建议以案例编号组织，至少包含：责任成员、初始假设、完整输入和规则、人工推演、程序原始输出与轨迹、差异分析、结论与适用边界。

全组保留 3–5 段真实且有代表性的大模型交互，注明模型、问题、学生判断、核验方法和证据位置。不得用模型回答替代人工推演或实际实验。

个人分析建议半页至一页，说明初始假设、亲自完成的验证、认识变化和贡献位置。个人敏感信息与完整课程材料通过课程入口提交，不公开上传。

### 最终提交

- 可访问的线上演示网址、GitHub 仓库地址及完整 commit SHA。
- 与提交版本一致的源码压缩包、依赖说明、本地启动和部署方法。
- 小组报告（建议 4–6 页）、实验输入与原始结果、人工核对表。
- 3–5 段大模型关键交互记录及六份个人分析。
- 现场演示（建议 5–8 分钟）与答辩 PPT。

## 部署

Cloudflare Pages 连接本仓库，建议配置：

| 配置项 | 值 |
| --- | --- |
| Production branch | main |
| Framework preset | Vue / Vite |
| Build command | npm run build |
| Build output directory | dist |
| Root directory | 仓库根目录 |
| Node.js | 22 |

不需要后端、数据库或 API 密钥。部署后需实际访问网页、检查核心交互与版本一致性。当前 README 不预先声明线上部署成功。

## 常见问题

**PowerShell 提示 node 或 npm 无法识别？** 安装 Node.js 22 后重新打开终端，检查 node -v 与 npm -v。若仅 npm.ps1 被执行策略阻止，可使用 npm.cmd ci、npm.cmd run dev。

**npm ci 失败？** 确认当前目录包含 package.json 与 package-lock.json，Node 版本正确，且两文件来自同一提交。不要通过随意删除锁文件解决团队依赖问题。

**5173 端口占用？** 使用 Vite 实际输出的网址，或执行 npm run dev -- --port 5174。

**其他算法无法选择？** 目前仅注册 FCFS 与 HRRN，SJF、SRTF、RR、Priority 须完成实现与测试后由组长协调注册。

**回放时状态和决策不一致？** 检查各组件是否使用同一个快照索引，并区分调度前计算与调度后状态。

**PR 构建失败？** 先查看 Actions 日志，在本地执行 npm test 与 npm run build，修复后推送原分支。

## 模块文档

开发前请阅读：

- [系统架构规范](docs/architecture.md)
- [统一算法与快照接口规范](docs/interface-spec.md)
- [协作开发规范](docs/development-guide.md)
- [实验材料目录](docs/experiments/README.md)
- [实际 TypeScript 类型契约](src/core/types.ts)
- [公共仿真引擎](src/core/engine.ts)
- [FCFS 参考策略](src/algorithms/fcfs.ts)

如 README 与实际接口或正式规范存在差异，应先向组长报告并统一修正，不自行猜测或修改公共契约。

**团队共同目标：算法正确、动态过程可解释、进程状态一致、实验可复现、每人贡献可核查。**

