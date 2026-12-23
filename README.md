# CPU Scheduling Lab · 进程调度实验平台

[![CI](https://github.com/RUIIIiiZ/CPU-Scheduling-Lab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/RUIIIiiZ/CPU-Scheduling-Lab/actions/workflows/ci.yml)

操作系统原理课内实践项目。基于 **Vue 3 + TypeScript + Vite** 实现的交互式 CPU 调度模拟平台，支持六种调度算法的动态执行、实时决策解释、进程状态可视化及同负载性能比较。

**项目状态：六种算法与核心功能均已实现并整合，进入最终验收阶段。** 采用纯前端架构，无需后端、数据库或 API 密钥；最新主分支的自动化测试与生产构建均通过。

**线上演示：[立即体验 CPU Scheduling Lab](https://ruiiiiiz.github.io/CPU-Scheduling-Lab/)**

## 目录

- [主要功能](#主要功能)
- [调度算法](#调度算法)
- [本地运行](#本地运行)
- [使用指南](#使用指南)
- [系统架构与项目结构](#系统架构与项目结构)
- [实验与性能指标](#实验与性能指标)
- [测试与质量保证](#测试与质量保证)
- [团队分工](#团队分工)
- [部署](#部署)
- [课程交付与已知限制](#课程交付与已知限制)

## 主要功能

| 模块 | 功能 |
| --- | --- |
| 实验配置 | 自定义 3–6 个进程，编辑编号、到达时间、执行时长、优先级，设置 RR 时间片，支持增删、输入校验及重置 |
| 调度仿真 | 六种算法共享统一离散时间引擎，逐时间单位推进进程状态 |
| 状态可视化 | CPU 运行状态、就绪队列、未到达与已完成进程、执行进度、剩余时间及 RR 时间片 |
| 决策解释 | 展示当前时刻候选进程的实际计算值、选择原因及调度事件，支持查看抢占与状态转换 |
| 动态回放 | 甘特图、自动播放、暂停、单步前进与后退、倍速、时间轴跳转、重置及结束 |
| 指标统计 | 逐进程响应、周转、等待时间与汇总指标；完整仿真结束后展示最终结果 |
| 综合比较 | E01–E06 预设案例或当前自定义输入，六算法统一负载比较、指标柱状图与甘特图对照 |
| 数据导出 | 单算法及综合比较结果支持 CSV、JSON 导出，便于人工核对与实验归档 |

## 调度算法

所有算法均已实现并在 [算法注册表](src/algorithms/registry.ts) 中注册。

| 算法 | 类型 | 调度依据及规则 | 实现 |
| --- | --- | --- | --- |
| FCFS（First-Come, First-Served）先来先服务 | 非抢占 | 按就绪队列顺序，同刻到达按输入顺序 | [fcfs.ts](src/algorithms/fcfs.ts) |
| SJF（Shortest Job First）短作业优先 | 非抢占 | CPU 空闲时优先选择原始执行时长最短的进程 | [sjf.ts](src/algorithms/sjf.ts) |
| SRTF（Shortest Remaining Time First）最短剩余时间优先 | 抢占 | 剩余执行时间严格更短时才抢占；相等则保留当前运行者 | [srtf.ts](src/algorithms/srtf.ts) |
| RR（Round Robin）时间片轮转 | 抢占 | 按就绪队列轮转；时间片耗尽时先处理同刻新到达，再将未完成的旧进程入队 | [rr.ts](src/algorithms/rr.ts) |
| HRRN（Highest Response Ratio Next）高响应比优先 | 非抢占 | 选择响应比 H = (waiting + burst) / burst 最大的候选，按未舍入值比较 | [hrrn.ts](src/algorithms/hrrn.ts) |
| Priority（Priority Scheduling）优先级调度 | 抢占 | 优先级数值越小越优先；仅严格更高优先级触发抢占 | [priority.ts](src/algorithms/priority.ts) |

除 FCFS 和 RR 的队列规则外，就绪候选的主指标相同则按到达时间、输入顺序打破平局。非抢占策略在当前进程完成前不得切换。RR 若无其他就绪进程则可继续运行并重置时间片。详细规则见 [统一接口规范](docs/interface-spec.md)。

## 本地运行

### 环境要求

| 项目 | 版本 / 工具 |
| --- | --- |
| Node.js | 22.x（推荐；项目要求 >= 22） |
| 包管理器 | npm |
| 前端 | Vue 3.5、TypeScript 5.8、Vite 6 |
| 测试与类型检查 | Vitest 3、vue-tsc |
| 持续集成 | GitHub Actions（Node.js 22） |

### 安装与启动

```bash
git clone https://github.com/RUIIIiiZ/CPU-Scheduling-Lab.git
cd CPU-Scheduling-Lab
npm ci
npm run dev
```

在浏览器打开终端显示的本地地址（通常为 `http://localhost:5173/`）。按 `Ctrl+C` 停止服务。依赖以 [package.json](package.json) 和 [package-lock.json](package-lock.json) 为准。

### 测试、构建与预览

```bash
npm test
npm run build
npm run preview
```

`npm run build` 先执行 TypeScript 类型检查，再生成 `dist/` 静态站点。如果 Windows PowerShell 阻止执行 `npm.ps1`，可改用 `npm.cmd ci`、`npm.cmd run dev` 等命令。若默认端口占用，可使用 `npm run dev -- --port 5174`。

## 使用指南

1. 在上方实验配置区设置进程参数，选择一种调度算法，并设置合法的 RR 时间片。
2. 点击「运行实验」生成仿真结果。修改参数或切换算法后需重新运行，历史结果不会随配置变化而被改写。
3. 使用时间控制面板播放、暂停或逐步查看；也可通过时间轴和动态甘特图跳转，观察同一时刻的 CPU、就绪队列、状态、实时计算及事件日志。支持 0.5×、1×、2×、4× 倍速。
4. 回放到终点后，在最终指标面板查看各进程的响应、周转、等待时间，并按需导出单算法结果。
5. 在下方「六算法综合性能比较」区域选择 E01–E06 预设案例或当前实验配置，比较不同算法的指标与完整轨迹。E04 支持切换 RR 时间片，比较结果可导出为 CSV 或 JSON。

### 默认实验示例

初始输入（时间片为 2）：

| 进程 | 到达时间 | 执行时长 | 优先级 |
| --- | ---: | ---: | ---: |
| P1 | 0 | 6 | 2 |
| P2 | 1 | 3 | 1 |
| P3 | 2 | 1 | 0 |

选择 FCFS 时，预期执行轨迹为 `P1 [0,6) → P2 [6,9) → P3 [9,10)`，平均等待时间为 4，平均周转时间为 22/3；选择 SJF 时，轨迹为 `P1 [0,6) → P3 [6,7) → P2 [7,10)`，平均等待时间为 10/3，平均周转时间为 20/3。可用页面输出和 [E02 实验记录](docs/experiments/E02-sjf.md) 交叉核对。

## 系统架构与项目结构

平台采用 **统一策略接口 + 公共仿真引擎 + 不可变历史快照 + 单一回放索引** 的设计。策略只负责决策，公共引擎负责进程状态推进，界面仅消费仿真数据，不重复实现调度规则。

```mermaid
flowchart TD
    A[实验配置与输入校验] --> B[公共仿真引擎 simulate]
    C[六种 Strategy 调度策略] <--> B
    B --> D[SimulationResult: snapshots 与 trace]
    D --> E[usePlayback: 统一回放索引]
    E --> F[CPU / 就绪队列 / 进程状态]
    E --> G[决策 / 事件日志 / 甘特图]
    D --> H[指标统计与实验导出]
    A --> I[同输入运行六种算法]
    I --> H
```

```text
CPU-Scheduling-Lab/
├── .github/workflows/       # CI 与 GitHub Pages 自动部署
├── src/
│   ├── algorithms/          # 六种调度策略与统一注册表
│   ├── core/                # 类型契约、引擎、输入校验、指标
│   ├── components/          # 实验配置、状态、决策、日志、回放与图表
│   ├── composables/         # 公共回放控制 usePlayback
│   ├── experiments/         # 实验案例、比较与数据导出
│   ├── utils/               # 进程颜色、事件辅助函数
│   ├── views/               # 页面扩展入口
│   ├── App.vue              # 全局页面整合
│   ├── main.ts
│   └── style.css
├── tests/                   # 算法、引擎、指标与集成测试
├── docs/
│   ├── architecture.md      # 架构说明
│   ├── interface-spec.md    # 统一接口与算法规则
│   ├── development-guide.md # 协作开发规范（含早期骨架说明）
│   └── experiments/         # 实验过程、手算与结果
├── individual/              # 可公开的个人贡献记录及提交说明
├── package.json
├── package-lock.json
└── README.md
```

### 时间步语义

在整数时刻 t，公共引擎依次处理上一单位完成的进程、当前新到达进程、策略决策、抢占与调度选中，然后保存调度后、执行前的快照。若尚未全部完成，则记录 `[t, t+1)` 执行轨迹并更新剩余时间及等待时间；全部完成时保存终止快照。

```mermaid
stateDiagram-v2
    NEW --> READY: 到达
    READY --> RUNNING: 调度选中
    RUNNING --> READY: 抢占或时间片耗尽
    RUNNING --> FINISHED: 执行完成
```

统一接口为 `simulate(input: SimulationInput, strategy: Strategy): SimulationResult`。完整契约、快照字段及算法边界见 [types.ts](src/core/types.ts)、[engine.ts](src/core/engine.ts) 和 [接口规范](docs/interface-spec.md)。

## 实验与性能指标

### 预设案例及实验记录

所有预设输入定义在 [cases.ts](src/experiments/cases.ts)。其中 FCFS-E01 独立实验使用长短任务混合负载，与界面 E01 同时到达预设不是同一组输入。

| 编号 | 预设实验主题 | 验证目标 | 相关记录 |
| --- | --- | --- | --- |
| E01 | 同时到达与平局规则 | 基础执行顺序及指标 | [FCFS 独立实验](docs/experiments/FCFS-E01.md) |
| E02 | 长短任务混合与指标取舍 | 平均等待与个体等待的权衡 | [SJF 实验](docs/experiments/E02-sjf.md)、[原始 JSON](docs/experiments/E02-sjf-results.json) |
| E03 | 错时到达与抢占差异 | SRTF 与非抢占策略的轨迹差异 | [SRTF 实验](docs/experiments/E03-srtf-preemption.md) |
| E04 | RR 多时间片对照 | 时间片 1、2、4 的响应、等待和周转表现 | [RR 测试](tests/rr.test.ts)；独立实验记录待补充 |
| E05 | 不同优先级与低优先级延迟 | 严格抢占、平均指标与个体等待风险 | [Priority 实验](docs/experiments/E05-priority.md) |
| E06 | 长任务与陆续到达短任务 | HRRN 响应比与服务取舍 | [HRRN 实验](docs/experiments/E06-hrrn.md) |

实验应使用统一输入与计时规则，记录假设、人工推演、程序输出和差异分析。平均等待时间较低并不意味着每个进程等待时间更短，也不代表该算法适合所有负载。

### 评价指标

| 指标 | 计算方式 |
| --- | --- |
| 响应时间 | 首次运行时间 − 到达时间 |
| 周转时间 | 完成时间 − 到达时间 |
| 等待时间 | 周转时间 − 执行时长 |
| 平均响应 / 周转 / 等待时间 | 各进程对应指标的算术平均值 |
| 最大等待时间 | 所有进程等待时间的最大值 |
| CPU 利用率 | CPU 非空闲执行时长 / 总仿真时长 |

逐进程指标与综合比较分别由 [metrics.ts](src/core/metrics.ts) 和 [export.ts](src/experiments/export.ts) 负责；导出数据可用于复现实验。

## 测试与质量保证

仓库包含 16 个 Vitest 测试文件，覆盖六种调度策略、引擎契约、抢占规则、输入校验、指标计算、快照隔离、跨算法集成与实验导出等内容。

- 检查进程不提前执行、单 CPU 无执行重叠、执行时长守恒以及终止快照全部完成。
- 验证同时到达、空闲间隔、候选平局、抢占及 RR 时间片耗尽与新到达同刻等边界场景。
- 核对响应、等待和周转时间；验证历史快照及输入数据不被污染。
- 在统一输入下运行六种算法，核对比较结果及数据导出。

[GitHub Actions](https://github.com/RUIIIiiZ/CPU-Scheduling-Lab/actions) 在 push 和 pull request 时执行依赖安装、自动化测试和生产构建。浏览器交互、实际线上访问及课程报告中的人工核验仍需在交付前单独检查。

## 团队分工

| 成员 | 负责算法 | 公共模块与职责 |
| --- | --- | --- |
| 成员一（组长） | FCFS | 公共仿真引擎、类型契约、注册表、全局整合、CI 与部署 |
| 成员二 | SJF | 进程参数编辑、校验与公共指标统计 |
| 成员三 | SRTF | CPU 面板、进程状态、就绪队列及执行进度 |
| 成员四 | RR | 时间片展示、公共播放控制及动态甘特图 |
| 成员五 | HRRN | 实时计算、决策解释与事件日志 |
| 成员六 | Priority | 六算法综合比较、实验案例管理与结果导出 |

每位成员负责相应算法的独立测试、人工推演、实验核对和个人分析。公开贡献记录见 [individual/](individual/README.md)，包含个人信息的正式课程材料在最终提交包内汇总，不上传公共仓库。

维护时请遵循 [协作开发规范](docs/development-guide.md)：从 `main` 创建功能或修复分支，提交前运行 `npm test` 和 `npm run build`，通过 PR 复核后合并主分支。共享接口和仿真引擎的变更由组长协调。

## 部署

**线上演示：[CPU Scheduling Lab](https://ruiiiiiz.github.io/CPU-Scheduling-Lab/)**（GitHub Pages，支持 HTTPS）。

仓库已启用 GitHub Actions 自动部署：[deploy.yml](.github/workflows/deploy.yml)。每次 `main` 更新时，工作流使用锁定依赖执行自动化测试、类型检查与生产构建，随后发布 `dist/`；也可在 Actions 中手动重新运行。部署仅包含静态构建产物，不需要后端、数据库或 API 密钥。

| 配置项 | 值 |
| --- | --- |
| Hosting | GitHub Pages |
| Source | GitHub Actions |
| Production branch | main |
| Node.js | 22 |
| Install | `npm ci` |
| Test | `npm test` |
| Build | `npm run build -- --base=/CPU-Scheduling-Lab/` |
| Build output directory | dist |

仓库子路径仅在部署构建时设置，不改变本地开发服务器配置。[查看部署记录](https://github.com/RUIIIiiZ/CPU-Scheduling-Lab/actions/workflows/deploy.yml)。

## 课程交付与已知限制

### 模型范围

- 单 CPU、离散整数时间、每进程只有一段 CPU burst，不模拟 I/O 阻塞、上下文切换开销或真实内核任务。
- 每次输入 3–6 个进程，编号非空且唯一，到达时间非负，执行时长与时间片为正整数，优先级为整数。
- 最大到达时间与全部执行时长之和不得超过 2000 个时间单位。
- 算法比较反映特定输入下的性能与公平性取舍，不能据此证明某种算法普遍最优。

### 最终提交清单

- GitHub 仓库地址、最终提交 SHA、可正常访问的线上演示地址及与提交版本一致的源码压缩包。
- 运行与部署说明、完整实验输入、原始结果、人工推演与交叉核对；E04 独立实验记录补充后归档。
- 小组报告（建议 4–6 页）、六份个人分析，以及 3–5 段真实且经核验的大模型关键交互记录。
- 现场演示与答辩 PPT（建议演示 5–8 分钟），完成浏览器回放、各算法和导出功能的最终验收。

### 进一步阅读

- [系统架构规范](docs/architecture.md)
- [统一算法与快照接口规范](docs/interface-spec.md)
- [协作开发规范](docs/development-guide.md)
- [实验材料目录](docs/experiments/README.md)

**项目目标：算法正确、动态过程可解释、进程状态一致、实验可复现、成员贡献可核查。**
