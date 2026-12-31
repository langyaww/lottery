import type { AlgorithmId } from '../data/types';
import type { ScoringParams } from './stats';

export interface AlgorithmConfig {
  id: AlgorithmId;
  label: string;
  badge: string;
  tagline: string;
  description: string;
  usesHistory: boolean;
  params: ScoringParams | null;
  paramNotes: string[];
  resultNote: string;
}

export const DEFAULT_ALGORITHM_ID: AlgorithmId = 'balanced';

export const ALGORITHMS: AlgorithmConfig[] = [
  {
    id: 'balanced',
    label: '综合加权',
    badge: '推荐',
    tagline: '长期为主，兼顾近期',
    description:
      '先以理论位置分布做平滑，再融合长期位置频率与近期位置频率：长期占 75%，近期占 25%，近期权重按 30 期半衰期递减。',
    usesHistory: true,
    params: { alpha: 10, halfLife: 30, beta: 0.25, topCount: 3 },
    paramNotes: ['平滑 α = 10', '半衰期 30 期', '近期占比 25%'],
    resultNote: '由综合加权算法按位置权重抽样生成；模型权重不是中奖概率。',
  },
  {
    id: 'long_term',
    label: '长期频率',
    badge: '稳健',
    tagline: '只看全窗口平均',
    description:
      '只使用所选窗口内的长期位置频率，并以理论位置分布做平滑；不额外放大近期走势，号码分布相对更平稳。',
    usesHistory: true,
    params: { alpha: 10, halfLife: 30, beta: 0, topCount: 3 },
    paramNotes: ['平滑 α = 10', '近期占比 0%', '只看所选窗口'],
    resultNote: '由长期频率算法生成；全窗口内的历史频率不代表下一期某些号码更可能出现。',
  },
  {
    id: 'recent_hot',
    label: '近期热度',
    badge: '偏近期',
    tagline: '更重视最近走势',
    description:
      '把近期加权比例提高到 70%，半衰期缩短为 15 期，并降低平滑强度，让最近的位置分布更明显地影响号码权重。',
    usesHistory: true,
    params: { alpha: 8, halfLife: 15, beta: 0.7, topCount: 3 },
    paramNotes: ['平滑 α = 8', '半衰期 15 期', '近期占比 70%'],
    resultNote: '由近期热度算法生成；近期走势不会改变下一期各号码的真实概率。',
  },
  {
    id: 'random',
    label: '纯随机',
    badge: '等概率',
    tagline: '不看历史，等概率抽取',
    description:
      '不读取历史数据，也不计算位置权重，在所选号码规模对应的全部合法组合中等概率抽取。',
    usesHistory: false,
    params: null,
    paramNotes: ['等概率', '不读取历史窗口'],
    resultNote: '由本机加密随机数等概率抽取生成，客观中奖概率与其他算法完全相同。',
  },
];

export const ALGORITHM_MAP = Object.fromEntries(
  ALGORITHMS.map((algorithm) => [algorithm.id, algorithm]),
) as Record<AlgorithmId, AlgorithmConfig>;

export function getAlgorithm(id: AlgorithmId): AlgorithmConfig {
  const algorithm = ALGORITHM_MAP[id];
  if (!algorithm) throw new Error(`未知算法: ${id}`);
  return algorithm;
}
