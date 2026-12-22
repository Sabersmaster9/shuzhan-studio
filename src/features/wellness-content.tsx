export const healthSources = {
  activity: "https://www.who.int/publications/i/item/9789240015128",
  weight:
    "https://www.niddk.nih.gov/health-information/weight-management/body-weight-planner",
  model:
    "https://www.niddk.nih.gov/research-funding/at-niddk/labs-branches/laboratory-biological-modeling/integrative-physiology-section/research/body-weight-planner",
};

export function KnowledgeCards() {
  return (
    <section className="knowledge-section" aria-labelledby="knowledge-title">
      <span className="card-kicker">SMALL THINGS WORTH KNOWING</span>
      <h2 id="knowledge-title">比一个数字，多了解一点。</h2>
      <div className="knowledge-grid">
        <article>
          <span>01 / 日常活动</span>
          <h3>起步节奏，与长期目标不同</h3>
          <p>
            报告中的分钟数只是入门安排，不代表已达到健康指南要求。可以从少量开始，逐步增加；步行、通勤和家务中的活动也算。
          </p>
          <a href={healthSources.activity} target="_blank" rel="noreferrer">
            阅读 WHO 身体活动指南 ↗
          </a>
        </article>
        <article>
          <span>02 / 理解趋势</span>
          <h3>体重变化，并非匀速前进</h3>
          <p>
            体重变化时，身体的能量需求也会改变。新报告展示固定摄入与活动水平下的简化情景，不包含个人水分波动，也不能预测每天的秤上数字。
          </p>
          <a href={healthSources.model} target="_blank" rel="noreferrer">
            了解 NIH 动态模型研究 ↗
          </a>
        </article>
        <article>
          <span>03 / 尊重差异</span>
          <h3>先看适用条件，再看估算</h3>
          <p>
            摄入量和日期来自有限输入，不是个人处方。本演示不适用于孕哺期或需要疾病、饮食障碍管理的人群；这些情况应由专业人士评估。
          </p>
          <a href={healthSources.weight} target="_blank" rel="noreferrer">
            了解体重规划的适用范围 ↗
          </a>
        </article>
      </div>
    </section>
  );
}
