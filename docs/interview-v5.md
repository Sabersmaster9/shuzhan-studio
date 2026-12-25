# 舒展 Studio · 技术面演示

## 三分钟现场演示

1. 打开[虚构示例](https://shuzhan-studio.onrender.com/sample)，展示 84 cm 腰围如何得到 0.509 腰高比，90 分钟中等强度和 15 分钟高强度怎样折合为 120 分钟。6.5 小时睡眠会让报告把稳定作息放在首位。这里的打卡只在本页生效。
2. 打开「体重趋势」，把滑块拖到第 278 天。相同起点下，两条曲线此时分别约为 65 和 67.5 kg。切换「调整减半」，到第 730 天约为 65.42 kg，没有达标日期。绿色实线是当前选项，虚线是对照，比较值在相邻采样点之间线性插值，到达目标后停止。
3. 在新浏览器上下文打开[首页](https://shuzhan-studio.onrender.com/)。用虚构信息填写，半途关闭再继续。演示一次有氧活动填 0，另一项跳过。检查免费结果的 HTTP 响应没有 details。模拟解锁后，有氧一栏显示记录不全。点一次打卡、刷新、撤销，查看请求中的 expectedVersion 和返回版本。

## 面试官追问时可以现场核算的部分

**为什么改模型？** 旧版已按体重更新消耗，但短程曲率小，读者看不出变化。新版按 [Hall 等人的研究](<https://doi.org/10.1016/S0140-6736(11)60812-X>) 与[数学附录](https://www.niddk.nih.gov/-/media/Files/BWP/Hall_Lancet_Web_Appendix.pdf#page=5) 做一阶近似。用超重成人群体的约 100 kJ/天（约 24 kcal/天）对应长期 1 kg 变化、约一年达到一半，换取可复算性。没有复现 NIH 完整生理模型，也没有对个人达标日做临床验证。短期水分、行为改变和平台期不会由这条平滑趋势真实重现。图上只给两种固定假设，不把它们说成置信区间。

**怎么算出 278 天？** 示例为 30 岁女性参数，165 cm，70 → 65 kg，轻度活动。保留代谢计算中间值 1420.25，乘 1.375 后四舍五入得 1953。模拟摄入 1660，调整量 −293 kcal/天。用 `ceil(−365 × log2(1 − 5 × 24 / 293))` 独立核对程序按日找到的跨越日期。首 30 天约变化 0.68 kg，终点前的完整 30 天约 0.42 kg。调整量减半，两年仅完成长期变化的 75%，所以终点是 `70 − 146.5 / 32`。见[计算](../src/domain/trajectory.ts)和[独立测试](../tests/unit/response.test.ts)。

**为什么这六项值得问？** 腰围按 [NICE](https://www.nice.org.uk/guidance/ng246/resources/overweight-and-obesity-management-pdf-66143959958725#page=37) 结合身高解读，BMI ≥ 35 或比值低于引用区间只显示比值。活动总量和力量频率参照 [WHO](https://www.who.int/europe/news-room/fact-sheets/item/physical-activity/)，睡眠按 [CDC](https://www.cdc.gov/sleep/about/index.html) 分年龄段比较。久坐只给时长和中断提醒。行动优先级是可测试的产品规则，不是诊断分数。选填活动不重复计入活动系数。首周练习是由运动频率、目标、时间上限确定的起步方案，不能直接算作完成有氧指南目标。

**为什么有三个版本号？** schemaVersion 区分八题、十四题。version 保护草稿并发修改。algorithmVersion 冻结报告算法。旧草稿不会突然加题，旧报告不随新算法改变。练习打卡另有行版本，可独立重试。见[关系图](schema.md)与[协议](api.md)。

**如何证明数据正确？** 缺键、显式 null、数值 0 有独立含义。前端反馈、服务端解析和 PostgreSQL CHECK 都参与校验。写入在行锁内合并，提交时将答案、报告和练习状态写入同一事务。重复提交复用结果。当前用户和订阅由服务端核验，免费摘要采用字段白名单。历史列表只取必要元数据。可展示[集成测试](../tests/integration/api.test.ts)、[桌面与移动端路径](../tests/e2e/funnel.spec.ts)及[脱敏验证记录](evidence/local-v5.json)。

## 发布验收

本地执行 `docker compose up -d --wait`、`npm run db:migrate` 与 `npm test`。使用独立测试库。线上先增量迁移，再由 CI 和 Render 发布。下列命令会创建虚构测评、模拟订阅和打卡记录，只用于获授权的演示环境。

```sh
node scripts/verify-live.mjs --base-url https://shuzhan-studio.onrender.com --create-demo-records --out .local/online-v5
```

验收目录中含私密会话凭据，不能提交。对外展示前只摘录检查名和状态。项目仍采用匿名会话与模拟支付。上线商业产品前需要完成隐私与数据生命周期设计、真实支付回调验证及专业健康内容复核。
