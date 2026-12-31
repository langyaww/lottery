import { IconExternal } from './icons';
import { APP_VERSION } from '../version';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <strong>彩数笔记</strong>
          <p>把开奖数据看得更清楚，也把随机性看得更清楚。</p>
        </div>
        <div className="footer-disclaimer">
          <strong>理性购彩，量力而行。</strong>
          本工具仅供数据统计与随机模拟，仅供参考，不构成投注建议或中奖承诺。开奖结果相互独立，历史数据无法预测未来，任何选号方法都不会提高单注中奖概率。未成年人不得购买彩票或兑奖。本项目为非官方独立项目，与中国福利彩票发行管理中心、国家体育总局体育彩票管理中心无关。
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} 彩数笔记 · v{APP_VERSION}</span>
          <span className="footer-sources">
            数据来源：
            <a
              href="https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/"
              target="_blank"
              rel="noreferrer"
            >
              中国福彩网 <IconExternal />
            </a>
            <a
              href="https://www.lottery.gov.cn/kj/kjlb.html?dlt"
              target="_blank"
              rel="noreferrer"
            >
              中国体彩网 <IconExternal />
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
