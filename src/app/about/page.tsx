import Link from "next/link";
import { Shell, Eyebrow } from "@/features/ui";
import { StepIllustration } from "@/features/step-illustration";
import { healthSources } from "@/features/wellness-content";
export default function Page() {
  return (
    <Shell>
      <article className="about-wrap">
        <StepIllustration scene="office" />
        <Eyebrow>关于舒展</Eyebrow>
        <h1>课表是怎么排的？</h1>
        <p className="lead">
          每节 5、10 或 15 分钟。先热身，再练你想活动的部位，最后放松。
        </p>
        <section>
          <h2>为什么先从工作间隙开始？</h2>
          <p>
            开会、写代码、处理消息，很容易一直坐着。
            <a href="https://www.who.int/publications/i/item/9789240015128">
              世界卫生组织指南
            </a>
            建议减少久坐，用身体活动替代一部分静坐时间，轻强度活动也有益。能离座时可以走几步，暂时不方便时可以试试坐姿活动。
          </p>
          <p>
            用 18
            步了解工作环境、体感变化、身体测量、睡眠和运动习惯。排课时会跳过你不想做的动作。坐姿和站姿动作参考{" "}
            <a href="https://www.nhs.uk/live-well/exercise/strength-exercises/">
              NHS 力量练习
            </a>
            、
            <a href="https://www.nhs.uk/live-well/exercise/flexibility-exercises/">
              柔韧练习
            </a>
            及{" "}
            <a href="https://www.nhs.uk/live-well/exercise/sitting-exercises/">
              NHS 坐姿练习
            </a>
            。分段时间含休息，按工作空档设计。短练习不能替代有氧与力量活动。
          </p>
          <p>
            <a href="https://www.cochrane.org/evidence/CD012886_work-break-interventions-preventing-musculoskeletal-symptoms-and-disorders-healthy-workers">
              Cochrane 综述
            </a>
            对哪种休息安排有助于预防肌肉骨骼不适的结论仍不确定。请选择稳固无轮椅子，在舒适范围内活动。如有疼痛或头晕立即停止，症状持续请就医。
          </p>
        </section>
        <section>
          <h2 id="reference">怎样读工作日身体报告？</h2>
          <p>
            四个时段的 0–10
            分来自你对同一部位的回忆。曲线只连接相邻时段的回答，空缺处断开。复测图按提交顺序排列，体重和腰围也展示独立身体测评的记录。自评不能确定症状成因，也无法单独证明跟练效果。
          </p>
          <p>
            按
            <a href="https://www.who.int/europe/news-room/fact-sheets/item/physical-activity/">
              世界卫生组织成人活动建议
            </a>
            ，每周有氧参考量为中等强度 150–300 分钟或高强度 75–150
            分钟，或等效组合。我们将高强度分钟数乘 2
            后与中等强度相加。力量训练另计，参考每周至少 2
            天。轻运动课时单列。睡眠按
            <a href="https://www.cdc.gov/sleep/about/index.html">
              美国 CDC 年龄分组
            </a>
            展示，进度条只对照建议下限。
          </p>
          <p>
            BMI 用体重（千克）除以身高（米）的平方。按
            <a href="https://www.nhc.gov.cn/wjw/c100378/202412/f3f58b54fbeb4c87b14164fac898bf08/files/1736390749000_59785.pdf#page=16">
              中国成人体重判定标准
            </a>
            ，18.5、24、28 是分界值。按
            <a href="https://www.nice.org.uk/guidance/ng246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity">
              NICE 腰高比建议
            </a>
            ，当 BMI 小于 35 时再用腰围除以同单位身高，观察是否达到
            0.5。分组使用未舍入数值。孕期请跳过身体测量，肌肉量较大或高龄时需结合实际情况解读。
          </p>
          <p>
            连续坐满一小时、每周有氧不足 150
            分钟等，会影响腿脚练习的顺序。睡眠短于 7
            小时、很少运动、紧绷经常干扰工作或只想放松时，采用每分钟动 35
            秒、休息 25 秒。这些是产品编排规则，未经临床验证。若突然出现持续
            <a href="https://www.nhs.uk/symptoms/chest-pain/">胸痛</a>或严重
            <a href="https://www.nhs.uk/symptoms/shortness-of-breath/">
              呼吸困难
            </a>
            ，请立即联系当地急救服务。
          </p>
        </section>
        <section>
          <h2>还可以了解什么？</h2>
          <p>
            舒展 Studio
            另设身体测评，帮助成年人了解身体数据和运动习惯。它不是医疗服务，不提供专业运动处方。若你有疾病、处于孕哺期、存在饮食障碍风险或需要专业健康管理，请咨询合适的专业人士。
          </p>
        </section>
        <section>
          <h2>数据如何保存？</h2>
          <p>
            点击下一步，当前答案会保存。跟练进度留在当前标签页，关闭标签页后会清除。我们用浏览器中的
            HttpOnly 会话 Cookie 识别你的测评，会话有效期为创建后的 30
            天。游客可在同一浏览器继续。注册后，换设备登录也能打开已保存的报告和草稿。
          </p>
          <p>
            首页与免费试练只计次数。我们按课表和日期记录查看、计时开始与结束、结算页访问，帮助改进课程。在账户页可以关闭此设备的使用统计。计时在当前页面运行，不调用摄像头。打卡时会保存时间、课程版本和你自愿选择的感受。日历文件由浏览器生成，导入后由你的日历服务管理。我们不要求姓名或邮箱，不使用广告追踪工具。匿名不代表数据没有隐私风险，体验时可以填写虚构资料。数据保存在项目使用的
            PostgreSQL 服务中，由后端验证归属后读取。
          </p>
        </section>
        <section>
          <h2>身体测评怎样计算？</h2>
          <p>
            BMI 使用体重（kg）除以身高（m）的平方。基础代谢使用 Mifflin–St Jeor
            公式：10 × 体重 + 6.25 × 身高 − 5 × 年龄，再根据所选生理参数加 5
            或减 161。
          </p>
          <p>
            估算维持摄入量采用活动系数
            1.2、1.375、1.55、1.725；运动频率不重复增加消耗。体重变化目标的每日调整取维持摄入的
            15%，最多 400 kcal；减重摄入演示下限为女性参数 1200、男性参数 1500
            kcal/天。这些是模型配置，不代表适合每个人的摄入建议。
          </p>
          <p>
            当前模型 hall-response-demo-v3 参考{" "}
            <a
              href="https://doi.org/10.1016/S0140-6736(11)60812-X"
              target="_blank"
              rel="noreferrer"
            >
              Hall 等（2011）
            </a>{" "}
            提出的超重成年人群体经验规律。设 d 为天数，ΔI
            是相对估计维持量每天改变的千卡数，变化量近似为 ΔI ÷ 24 × (1 −
            2^(-d/365))
            kg。这个单指数近似由本站实现，不能预测某个人的真实减重速度，也没有完整模拟代谢适应。若两年内未达到目标，只展示期间趋势。达到目标即停止推演。
          </p>
          <p>
            已有 v1 和 v2 报告保留原估算。支持年龄 18–80 岁、身高 120–230
            cm、体重 35–250 kg；这些是软件支持范围。
          </p>
        </section>
        <section>
          <h2>健康知识与参考来源</h2>
          <p>
            身体活动可以从少量开始，逐步增加。报告中的每周分钟数是演示用的入门安排，不等于长期健康目标，也不是针对个人的运动处方。
          </p>
          <p>
            参考{" "}
            <a href={healthSources.activity} target="_blank" rel="noreferrer">
              WHO 身体活动与久坐行为指南
            </a>
            、
            <a href={healthSources.model} target="_blank" rel="noreferrer">
              NIH/NIDDK 体重动态模型研究
            </a>
            。这些来源帮助解释模型的边界，不代表本项目得到其认证或采用了完整研究模型。
          </p>
        </section>
        <section>
          <h2>这周的练习怎么安排？</h2>
          <p>
            八个问题之外，可在确认页选择每次最多 10、20 或 30
            分钟。不选时，按运动频率从低到高分别安排每周 3 次 10 分钟、3 次 20
            分钟、3 次 30 分钟或 4 次 30
            分钟。时间上限只会缩短练习，时段包含热身和休息。第 1
            天由你自己决定，打卡记录不用于推算热量。
          </p>
          <p>
            动作参考英国 NHS 的{" "}
            <a href="https://www.nhs.uk/live-well/exercise/sitting-exercises/">
              坐姿练习
            </a>{" "}
            和{" "}
            <a href="https://www.nhs.uk/live-well/exercise/strength-exercises/">
              力量练习
            </a>
            。时间分配与动作组合是本站示例，未做医疗筛查。
          </p>
        </section>
        <section>
          <h2>免费与解锁有什么区别？</h2>
          <p>
            综合测评免费提供工作日体感曲线、身体指标、排课说明和第一节课。解锁后可查看五日课表、复测对比、适用的替代课程和练习记录。独立身体测评的免费摘要包括
            BMI
            和你已填写的目标、运动习惯。新报告额外展示第一天的一个动作。解锁后可查看完整练习安排、保存或撤销打卡、了解能量估算并在适用时查看体重趋势。老报告沿用当时的内容。付费权限由服务端检查，免费响应不包含这些受保护字段。
          </p>
          <p>
            “模拟支付”只用于演示。无需付款资料，不产生真实扣费，也不自动续费。演示权益为
            30 天；有效期内重复支付不会增加时长。
          </p>
        </section>
        <section>
          <h2>希望清除演示记录？</h2>
          <p>
            当前演示版本尚未提供自助删除。清除 Cookie
            仅移除浏览器访问凭证，不删除服务端记录；可联系项目提交者按会话标识清除记录，切勿发送
            Cookie 或令牌。正式服务应补充自助删除与明确的数据保留期限。
          </p>
        </section>
        <Link className="button" href="/">
          回到舒展，开始了解自己
        </Link>
      </article>
    </Shell>
  );
}
