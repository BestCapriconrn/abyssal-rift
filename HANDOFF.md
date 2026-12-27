# HANDOFF · 《深渊裂隙：暗黑像素沙盘》(Abyssal Rift)

> 交接时间：2026-12-28 · 当前版本信号：`public/version.json` & `dist/version.json` = `{ "v": "16" }` · `npm run build` 通过（exit 0）。
> 本文档不包含任何密钥、密码或敏感配置；项目无 `.env`，纯本地单机 + 局域网网页运行。

---

## 1. 项目目标、技术栈与关键目录结构

**目标**：暗黑 4 + LOL 海克斯大乱斗融合向的 2.5D 奇幻单机/局域网肉鸽 ARPG。支持 3 职业（狂战士、秘术师、暗影游侠）、1~50 级与巅峰等级、12 级职业专精流派、三阶互斥核心天赋、多模式副本（深渊秘境、BOSS 铁血讨伐、Lv.50 远古翡翠圣殿、彩虹秘境、10 层海克斯秘闻）、魂龛双套供奉、翅膀与六槽铭文抽卡、独立跟随协同宠物。进度保存在浏览器 `localStorage`，支持一键 `.json` 导出/导入跨设备迁移。

**技术栈**：TypeScript 5.6 + Vite 5.4 + Three.js 0.170（`RenderPixelatedPass` 像素化渲染 + `GLTFLoader` / `SkeletonUtils` 骨骼动画）+ Web Audio 实时合成音效 + 原生 DOM/CSS 暗黑黄铜 UI。

**常用命令**：
- `npm run server:always`：后台独立常驻启动 `0.0.0.0:4173`（局域网预览）与 `127.0.0.1:5173`（本机开发），关闭终端或对话不会断线。
- `npm run build`：`tsc && vite build`（已将 `three` 拆分为独立缓存 chunk）。
- `npm run play:lan`：前台启动 `0.0.0.0:4173` 局域网预览服务。

```text
game/
├─ index.html
├─ vite.config.ts                # hmr:false + three 独立拆包
├─ scripts/
│  └─ start-lan-server.ps1       # 脱离终端/AI会话的独立常驻服务启动脚本
├─ public/
│  ├─ version.json               # 热更新信号（5173 读 public/，4173 读构建后的 dist/）
│  ├─ fonts/zpix.ttf
│  └─ art/                       # CC0 3D 模型(KayKit/Quaternius GLB/GLTF)、角色/宠物头像(.webp)、UI边框与许可证
└─ src/
   ├─ main.ts                    # 启动、帧循环、自动存档、WebGL 上下文恢复、/version.json 轮询横幅
   ├─ types.ts                   # 全局类型定义
   ├─ style.css / pixel-ui.css / foundry.css / sanctuary.css / refinement.css / chronicle.css / citadel.css
   ├─ data/
   │  ├─ classes.ts              # 3 职业基础数值与 4 主动技能
   │  ├─ specializations.ts      # 12 级职业流派专精（破阵重锤 / 雷链导体 / 伏击猎手）
   │  ├─ talents.ts              # 三阶天赋树（核心天赋互斥 + 法师星灵契约召唤流）
   │  ├─ difficulty.ts           # 4 档世界难度与各副本怪物血量/攻击成长公式
   │  ├─ items.ts                # 装备生成、普通/远古/太古/彩虹、强化/神圣熔铸/升华/秘血洗练、成长套与属性汇总
   │  ├─ sets.ts                 # 绿装 4 件套、噬魂成长 6 件套、虹冕彩虹 6 件套
   │  ├─ mastery.ts              # 巅峰加点、5 只灵宠属性与专属技能描述、六槽铭文、升华倾向
   │  ├─ runes.ts                # 海克斯定义（含 31 张 LOL 机制改编海克斯 archive_lol_*）
   │  └─ gameNumber.ts           # 大数字单位格式化（百万 / 亿 / 兆 / 京）
   ├─ engine/
   │  ├─ dioramaRenderer.ts      # 正交等距相机、阴影、像素化后处理、沙盘棋盘生成
   │  ├─ artwork.ts              # GLB/GLTF 异步加载、共享几何体缓存、躯干中心对齐、chest/head/hand 骨骼挂点与动画混合器
   │  ├─ models.ts               # 角色/传送门/营地 NPC/翅膀/套装徽饰/彩虹魔羊组装
   │  ├─ forgedModels.ts         # 低多边形怪物与灵宠程序化模型
   │  ├─ sceneArt.ts             # 营地水池喷泉/植被/庭灯与七大主题地下城布景
   │  ├─ pixelTextures.ts        # 程序化像素地砖贴图与场景配色
   │  ├─ vfx.ts                  # 粒子、震波、刀光、闪电链、伤害跳字池
   │  ├─ disposeOwned.ts         # 安全释放非共享(userData.shared!==true) GPU 资源
   │  └─ audio.ts                # Web Audio 合成音效
   ├─ game/combatWorld.ts        # 核心世界状态机、战斗、宠物独立跟随 AI、副本与掉落逻辑
   ├─ state/saveState.ts         # 存档加载/迁移、1.2s 防抖自动存档、JSON 备份导出/导入
   └─ ui/hud.ts                  # 常驻 HUD 与全部功能弹窗
```

---

## 2. 核心开发约束（通用规则）

1. **业务规则豁免**：全局 `pc-recycle-rules-router` 仅针对电脑回收项目；本项目直接跳过，无需读取 `BUSINESS_RULES.md`。
2. **服务器必须常驻、绝不断线**：
   - 玩家随时在本机（`5173`）或局域网其他电脑（`http://192.168.31.58:4173/`）游玩，**禁止杀掉 4173/5173 进程，禁止开启自动强刷页面的 HMR**。
   - 每次交付流程：`npx tsc --noEmit` 校验 → 更新 `public/version.json` 的 `v` (+1) → 执行 `npm run build`（自动把新 `version.json` 同步进 `dist/`）→ 确保 `npm run server:always` 存活。玩家端每 5 秒轮询到新版本号后弹出绿色横幅，点击后自动存档刷新。
3. **开源优先，不重复造轮子**：美术、3D 模型、骨骼动作、特效、图标优先复用 GitHub / 社区 **CC0 / MIT / CC BY** 安全开源资产（并写入 `public/art/CREDITS.txt`）；没有现成资产时使用内置 `image-generator` 生成并压缩为 `.webp`。
4. **举一反三全局核查**：修复任一职业/NPC/宠物的建模、骨骼挂点、弹道或数值问题时，必须同步检查其余所有职业、NPC、宠物和数据表是否存在同类隐患。
5. **存档向后兼容**：`types.ts` 新增字段必须可选，并在 `saveState.ts` `loadSaveData()` 中补齐默认值与旧数据平滑迁移。
6. **GPU 与主线程性能红线**：
   - 共享几何体与缓存材质必须标记 `userData.shared = true`，严禁每次生成克隆 GLB 顶点 Buffer，严禁给单个掉落物挂 `PointLight`。
   - 高频状态变更走 `scheduleSaveData`（防抖），仅在卸载/切后台/手动保存/刷新前调同步 `persistSaveData`。
7. **Windows PowerShell 5.1 环境**：命令拼接用 `;` + `$LASTEXITCODE`（禁用 `&&` / `||`）；写 JSON 用 `Set-Content -Encoding Ascii` 避免 UTF-8 BOM。

---

## 3. 已完成功能概览（截至 v16）

- **v1 ~ v6**：2.5D 像素沙盘、三职业四技能、三阶天赋、4 档难度、装备并排对比、铁匠强化(+5)、Lv.50 神圣熔铸(+10/重铸/第6词条)、翡翠圣殿绿装、爬塔记层、满属性溢出转化、无限背包扩容、自动出售与品质保护、BOSS 讨伐副本、噬魂成长套装。
- **v7 ~ v15**：
  - 局域网 `4173` 联机、双子护法差异化机制与双十段血条、缺资源回退普攻、核心天赋互斥与法师碎冰/星灵召唤流、12 级三职业专精（重锤/雷链/地雷）。
  - Lv.50 巅峰加点（支持输数字 + 腐化削双抗）、宠物系统（灵狐/幼龙/奇美拉）、秘血宝石锁定词条洗练、+10 升华、六槽铭文抽卡与翅膀槽、魂龛（额外供奉远古+太古两套）。
  - 彩虹秘境（彩虹魔羊 + 虹冕 6 件套）、10 层海克斯秘闻（3/6/9 层三选一 + 单卡刷新 + 10 层核心绑定装备带出最多 7 个，含 31 张 LOL 机制海克斯）。
  - 大数字单位（百万/亿/兆/京）、KayKit/Quaternius 3D 角色与营地建筑水池绿化、新版四区常驻 HUD。
- **v16（本轮刚完成）**：
  - **常驻服务脚本**：`scripts/start-lan-server.ps1` + `npm run server:always`，脱离 AI/终端独立后台保活 `4173` 与 `5173`。
  - **显存与存档止血**：修复 `artwork.ts` 每次生成克隆 GLB Geometry 导致显存持续膨胀的隐患；`disposeOwned.ts` 保护所有 `userData.shared` 几何体与材质；`saveState.ts` 增加 1.2s 防抖自动存档及设置页 `.json` 存档一键导出/导入；`vite.config.ts` 拆分 `three` 独立 chunk；清理 `main.ts` 重复样式引入并在 WebGL 恢复时重置渲染尺寸。
  - **三职业 + 全营地 NPC 骨骼中心与挂点根治**：修复隐藏武器前测算包围盒导致角色被大斧/长杖/十字弩拽偏中心的问题；补齐 `Knight.glb` 缺失的 4 面盾牌与副手剑节点过滤（修复骑士 NPC 四盾叠穿）；移除三层叠穿的 `trailblazer-armor`；将翅膀（`archive-wings`）、套装肩饰（`set-regalia`）与头顶光环（`set-regalia-head`）精确挂载到 GLB `chest` / `head` 骨骼；弹道默认从右手武器骨骼 `handslot.r` 世界坐标发射。
  - **五只灵宠独立实体真跟随 + 专属协同技能**：宠物脱离 `heroRig.root` 成为独立场景实体（自然滞后跟随、远距瞬步追随、独立转向、实装 `Fox.glb` 奔跑/待机/扑击骨骼动画），并实装 5 种主动协同技能（烬羽火球灼烧易伤、月影回血护盾、星冠幸运与三星芒弹、幼龙破甲龙息、奇美拉聚怪减速与护主减伤）。

---

## 4. 重要技术决策、已排除方案与踩过的坑

- **已排除「深渊腐化赌局（有概率毁装备/锁死）」**：用户明确不需要赌博毁装，改为在 `v18` 做 **彩色（彩虹）装备专属【装备腐化】系统**（定向赋予腐化套装/属性、削弱怪物双抗、给怪物挂专属腐化 Debuff）。
- **已排除「首领连战计时榜（Boss Rush）」**：用户明确打营地木桩测伤即可，不做 Boss Rush；新玩法锁定为 **① 无限波次·守卫圣火**、**③ 自选诅咒风险词缀**、**④ 地牢随机奇遇（哥布林/血祭坛/黑市）**，且这三类玩法**必须掉落全新的终局稀有道具**（不能只掉已沦为过渡品的太古装）。
- **已确定「旧 26 种原创海克斯全部移除」**：在 `v17` 中将普通副本与海克斯秘闻统一为 **LOL 海克斯大乱斗 / 斗魂竞技场** 机制池（老存档旧 ID 在 `saveState.ts` 中平滑折算迁移）。
- **踩坑记录**：
  - `KayKit` GLB 的 `Rig/hips` 原生就在 `(0,0)`，一旦对含武器的整树做 `Box3.getCenter()` 反向平移，反而会把人物躯干拽偏；且必须先 `selectAccessories` 再算身高（并排除高耸法杖/巫师帽尖），三职业身高才会一致。
  - `4173`（`vite preview`）读取的是 `dist/version.json`，必须先改 `public/version.json` 再执行 `npm run build`，局域网机器才会收到热更新横幅。

---

## 5. 已拍板的下一步路线图（v17 → v19）

1. **v17 · LOL 海克斯全面统一与大扩充**
   - 彻底移除旧 26 种原创海克斯（全副本统一走 LOL 银/金/彩海克斯池，老存档平滑转换不丢战力）。
   - 新建模块化 `src/data/lolAugments/`，将 LOL 海克斯从 31 张大幅扩充至 **~90+ 张**经典机制（如剑舞、战争交响、二元法则、全能龙魂、拔剑、神秘重拳、炼狱导管、魔法飞弹、超凡邪力、瞄准镜等），并补齐海克斯分类图鉴页。
2. **v18 · 1~100+ 阶数值重平衡 + 彩虹装备腐化 + 新终局强化体系**
   - 写离线模拟脚本校准 1~100+ 阶讨伐曲线：在平滑彩虹装纯白字碾压与成长套双重复利的同时，压平后期怪物陡坡并通过多维系统补足玩家上限，确保 100+ 阶推进顺畅有深度。
   - 实装 **彩色（彩虹）装备腐化系统**：消耗新稀有道具进行腐化觉醒，激活**腐化共鸣套装效果、大幅削弱怪物双抗、施加专属腐化 Debuff（蚀骨破抗 / 凋零减攻速抑疗 / 虚空满层溃烂爆破）**。
   - 实装 **威能法典（萃取升级橙/红装威能）**、**套装残片保底定向合成**、**魂龛按品质折算（普通/远古/太古）**、**换装总属性联动预览**、**六槽铭文 2/4/6 共鸣**。
3. **v19 · 新玩法与新稀有道具掉落 + GitHub 开源美术全面换装**
   - 实装新玩法 **① 无限波次·守卫圣火**、**③ 自选诅咒风险词缀**、**④ 地牢随机奇遇（宝藏哥布林 / 鲜血祭坛 / 深渊黑市）**，产出全新终局稀有掉落（如**深渊腐化源核、唯一古神圣物遗物、神羽觉醒石**），解决后期掉太古无用的痛点。
   - 接入 GitHub CC0/MIT 资产：`KayKit Skeletons`（骨骼动画怪物）、`KayKit Dungeon Remastered`（模块化地牢场景）、`Quaternius Monsters`（BOSS/神话宠）、`game-icons`（矢量暗黑图标）、`three.quarks`（GPU 粒子技能特效），压缩大图为 `.webp`，并用 `image-generator` 补齐专属插画。
