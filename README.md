# CPU Scheduling Lab

操作系统原理课程实践：六种进程调度策略的动态计算、状态变化与实验比较。

## 当前版本 v0.1.0

这是六人协作的初始化骨架，不是最终提交项目。公共仿真引擎、FCFS 参考策略、基础输入、时间轴单步回放、状态/决策/日志/最终指标面板已接入。SJF、SRTF、RR、HRRN、Priority 尚未实现；注册前在界面禁用。自动播放、完整编辑、动画、比较实验和导出 UI 由对应成员完成。

## 本地启动

安装 Node.js 22 或更高版本（建议团队统一 Node 22），在项目根目录执行：

```bash
npm install
npm run dev
```

打开终端显示的本地网址（通常 http://localhost:5173）。

```bash
npm test
npm run build
npm run preview
```

首次 `npm install` 生成 package-lock.json，由组长提交后统一使用 `npm ci`。

## 分工与接口

| 成员 | 算法 | 公共职责 | 建议分支 |
| --- | --- | --- | --- |
| 1（组长） | FCFS | 引擎、类型、注册表、页面整合、部署 | feat/fcfs-engine |
| 2 | SJF | 参数配置、输入校验、指标统计 | feat/sjf-input-metrics |
| 3 | SRTF | CPU、状态、就绪队列 | feat/srtf-state |
| 4 | RR | 时间片、播放控制、甘特图 | feat/rr-playback |
| 5 | HRRN | 实时计算、决策说明、日志 | feat/hrrn-decision |
| 6 | Priority | 比较、案例、导出 | feat/priority-experiments |

- [系统架构](docs/architecture.md)
- [算法与快照接口规范](docs/interface-spec.md)
- [协作开发规范](docs/development-guide.md)
- [实验材料目录](docs/experiments/README.md)

## 部署

Cloudflare Pages 连接本仓库，框架选 Vue / Vite，构建命令 `npm run build`，输出目录 `dist`，Node 版本 22。不需要后端、数据库或密钥。以实际构建及访问验证为准。

## 课程验收

单 CPU、无 I/O、无切换开销。完成三类负载、至少两种 RR 时间片、手算核对、指标取舍反例、3–5 段真实模型对话、每位成员独立实验与分析。个人信息和完整课程材料通过课程入口提交，不必公开。
