# Buddy Reroll

<div align="center">

[English](./README.md) | **中文**

*Claude Code /buddy 宠物重置工具 — 刷出你梦寐以求的金色传说闪光卡皮巴拉！*

</div>

## 简介

Claude Code 的 `/buddy` 功能根据存储在 `~/.claude.json` 中的 `userID` 为每个用户分配一只专属宠物。本工具通过暴力搜索算法，找到能产生目标宠物的 `userID` 并写入配置文件，从而实现宠物重刷——你想要什么宠物就能刷出什么宠物。

## 功能特点

- 支持按 **物种**、**品质**、**闪光**、**眼睛样式**、**帽子**、**属性下限** 搜索
- 返回精确的 `uid`（即新的 userID），直接写入 Claude Code 配置
- **双运行时支持**：`node` 和 `bun` 均可运行
- **自动检测**：读取现有 buddy 信息，自动判断正确的哈希算法
- 无需 API Key，纯本地运行，不访问任何远程服务

## 哈希算法检测原理

Claude Code 根据安装方式使用**不同的哈希函数**：

| 安装方式 | 运行时 | 哈希算法 |
|---------|--------|---------|
| `npm install -g @anthropic-ai/claude-code` | Node.js | FNV-1a |
| `bun install -g @anthropic-ai/claude-code` | Bun | Bun.hash (wyhash) |

同一个 `userID` 在不同哈希算法下会产生**完全不同的宠物**。本脚本会自动读取 `~/.claude.json` 中的现有 buddy 来判断你的 Claude Code 使用哪种算法。你也可以通过 `--hash fnv1a` 或 `--hash bun` 手动指定。

## 安装

```bash
# 克隆仓库
git clone https://github.com/snowcraneww/buddy-reroll.git
cd buddy-reroll
```

无需安装依赖 — 只需 Node.js (>=18) 或 Bun (>=1.0)。

## 使用方法

### 基础示例

```bash
# 传说闪光卡皮巴拉（社区最热门！）
node buddy-reroll.js --species capybara --rarity legendary --shiny

# 传说闪光神龙
node buddy-reroll.js --species dragon --rarity legendary --shiny

# 属性全 80+ 的史诗级鸭子
node buddy-reroll.js --species duck --rarity epic --min-stats 80

# 查看指定 uid 对应什么宠物
node buddy-reroll.js --check <uid>

# 手动指定哈希算法
node buddy-reroll.js --hash fnv1a --species dragon --rarity legendary --shiny
bun  buddy-reroll.js --hash bun   --species dragon --rarity legendary --shiny
```

> **注意**：`node` 和 `bun` 都可以运行本脚本。哈希算法由 `--hash` 参数或自动检测决定，与你用哪个运行时执行脚本无关。

### 应用到 Claude Code

1. 运行上面的搜索命令
2. 复制输出的 `uid`
3. 运行应用脚本（或手动编辑 `~/.claude.json`）：

```bash
# 交互式（会提示输入 uid）
node apply.js

# 或者直接提供 uid
node apply.js <uid>
```

4. **重启 Claude Code**，输入 `/buddy` — 欣赏你的新宠物吧！

### 手动编辑配置

```bash
# 1. 备份配置
cp ~/.claude.json ~/.claude.json.backup

# 2. 用 jq 或任何编辑器修改
# - 将 `userID` 的值替换为新的 uid
# - 删除 `companion` 字段（强制重置）

# 3. 重启 Claude Code 并运行 /buddy
```

## 命令参数

| 参数 | 说明 | 示例 |
|------|------|------|
| `--species` | 目标物种 | `capybara`, `dragon`, `duck`, `cat` |
| `--rarity` | 最低品质 | `common`, `uncommon`, `rare`, `epic`, `legendary` |
| `--shiny` | 要求闪光（基础概率 1%） | 标志（无值） |
| `--eye` | 指定眼睛样式 | `· ✦ × ◉ @ °` |
| `--hat` | 指定帽子 | `none`, `crown`, `tophat`, `halo` |
| `--min-stats` | 所有属性下限 | 默认: 90 |
| `--max` | 最大搜索次数 | 默认: 5000 万 |
| `--count` | 返回结果数量 | 默认: 3 |
| `--check` | 查看指定 uid 的宠物 | `node buddy-reroll.js --check <uid>` |
| `--hash` | 强制指定哈希模式 | `fnv1a`（Node.js）或 `bun`（Bun） |

## 物种列表

```
duck（鸭子）, goose（鹅）, blob（果冻）, cat（猫）, dragon（神龙）, octopus（章鱼）,
owl（猫头鹰）, penguin（企鹅）, turtle（乌龟）, snail（蜗牛）, ghost（幽灵）,
axolotl（六角蝾螈）, capybara（水豚/卡皮巴拉）, cactus（仙人掌）, robot（机器人）,
rabbit（兔子）, mushroom（蘑菇）, chonk（胖鱼）
```

## 品质概率

| 品质 | 概率 |
|------|------|
| Common（普通） | 60% |
| Uncommon（优秀） | 25% |
| Rare（稀有） | 10% |
| Epic（史诗） | 4% |
| Legendary（传说） | 1% |

## 属性范围

| 品质 | 下限 | 峰值上限 |
|------|------|---------|
| Common | 5 | 95 |
| Uncommon | 15 | 95 |
| Rare | 25 | 100 |
| Epic | 35 | 100 |
| Legendary | 50 | 100 |

## 工作原理

1. Claude Code 使用 `userID` + 固定盐值字符串计算哈希
2. 哈希结果（Node.js 用 FNV-1a，Bun 用 Bun.hash）作为种子驱动 SplitMix32 PRNG，决定物种、品质、闪光、眼睛、帽子和属性
3. 本脚本暴力枚举随机的 32 字节十六进制 userID，直到找到产生目标宠物的那个
4. 将中选的 `uid` 作为新的 `userID` 写入 `~/.claude.json`
5. 重启后 Claude Code 读取新的 `userID`，生成对应宠物

## 常见问题

**问题**：刷到的宠物和脚本预测的不一致。

这通常是哈希算法不匹配导致的：
- 如果你通过 `npm` 安装的 Claude Code，使用 `--hash fnv1a`
- 如果你通过 `bun` 安装的 Claude Code，使用 `--hash bun`
- 或者让自动检测来处理（需要 `~/.claude.json` 中已有 buddy）

## 鸣谢

- 感谢 Linux.Do 社区的技术发现：[Claude Oauth登录刷 /buddy 宠物的方法找到了](https://linux.do/t/topic/1873901)
- 基于社区对 Claude Code buddy 宠物系统的逆向分析

## 开源许可

MIT
