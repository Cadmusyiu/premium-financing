"use client";

import { createContext, createElement, useContext, useState, ReactNode } from "react";

export type Lang = "en" | "zh";

type Dict = Record<string, string>;

// English is the source of truth; zh is Simplified Chinese for mainland clients.
const en: Dict = {
  // header / footer
  app_title: "Premium Financing Illustration",
  app_subtitle: "Legend Power Supreme · USD · leveraged accumulation return analysis",
  tab_single: "Single",
  tab_compare: "Compare",
  footer:
    "Surrender value per illustration · figures for illustration only, not a lending offer or guaranteed return.",
  footer_powered: "Powered by",

  // inputs
  inputs_title: "Scenario Inputs",
  total_premium: "Total Premium (USD)",
  max_ltv: "Max Loan LTV (%)",
  max_ltv_hint: "Max loan = this % of the day-1 cash value.",
  day1_cv: "Day-1 Cash Value (USD)",
  day1_cv_hint: "Loan collateral basis — usually the Year-1 guaranteed value.",
  loan_term: "Loan Term (years)",
  loan_term_hint: "Amortization term of the bank loan.",
  flat_rate: "Loan Rate (annual %)",
  flat_rate_hint: "Flat rate — interest on full loan amount.",
  flat_rate_hint_balloon: "Reducing-balance annual rate charged on the outstanding loan.",
  loan_structure: "Loan Structure",
  structure_amortizing: "Flat-rate amortizing",
  structure_balloon: "Partial + Balloon",
  capital_amort: "Capital Amortization (%/yr)",
  capital_amort_hint:
    "Each year repay this % of the original loan as principal; the balance is settled as a lump sum (balloon) at term end.",
  discount: "Premium Discount (%)",
  discount_hint: "Discount on the single premium — you pay less, policy value unchanged.",
  cv_table: "Total Cash Value Table ({n} yrs)",
  cv_table_hint: "Total surrender value at end of each policy year (year 1 first). One value per line.",
  reset_table: "Reset to Legend Power Supreme",
  guaranteed_table: "Guaranteed Cash Value Table ({n} yrs)",
  guaranteed_table_hint:
    "Guaranteed surrender value per policy year (year 1 first). Non-guaranteed = total − guaranteed. Leave equal to the total table until you have the guaranteed figures.",
  reset_guaranteed: "Reset to total table",
  reset_guaranteed_legend: "Reset to Legend guaranteed",

  // exit selector
  exit_at: "Surrender / exit at end of year",
  year_n: "Year {n}",

  g_ng: "G {g} · NG {ng}",

  // summary cards
  client_irr_exit: "Client IRR · exit Y{n}",
  annualized_mw: "annualized return (money-weighted)",
  net_profit: "Net Profit",
  roi_invested: "Total Return {roi} · {ann} p.a. · invested {inv}",
  ins_irr_unlev: "Insurance IRR (unleveraged)",
  policy_return_nofin: "policy return without financing",
  breakeven_year: "Break-even Year",
  net_profit_positive: "net profit turns positive",
  never: "Never",
  leveraged_return: "Leveraged Return",
  leveraged_sub: "annualized on initial down payment (equity)",
  worst_case_title: "Worst case · guaranteed values only",
  worst_case_note:
    "Guaranteed figures equal the total table — enter the real guaranteed values to see the downside.",
  worst_sub_irr: "Client IRR",
  worst_sub_profit: "Net Profit",
  worst_sub_leveraged: "Leveraged",
  worst_sub_breakeven: "Break-even",
  notional_premium: "Notional Premium",
  max_loan: "Max Loan",
  ltv_of_cv: "{p} × {v} day-1 CV",
  premium_discount: "Premium Discount",
  net_premium_cash: "Net Premium (client cash)",
  notional_minus: "notional − loan − discount",
  total_interest: "Total Interest",
  monthly_installment: "Monthly Installment",
  yy_flat_r: "{y}y · flat {r}",
  annual_amort: "Annual Capital Amort.",
  amort_sub: "{p} × loan / yr",
  balloon_at: "Balloon @ Yr {t}",
  reducing_bal_sub: "reducing-balance interest",
  policy_value_exit: "Policy Value @ Exit",

  // warnings (keys emitted by the engine)
  warn_no_equity:
    "The loan covers the entire discounted premium — no client equity required. Verify the LTV / day-1 cash value with the lending manager.",
  warn_never_positive: "Client never reaches a positive net profit within the illustrated years.",
  warn_high_ltv: "Loan LTV exceeds 90% of the day-1 cash value — verify with lending manager.",
  warn_interest_free: "Loan flat rate is 0% — interest-free scenario.",
  warn_negative_carry:
    "Leverage is dragging returns down — the loan cost exceeds the policy IRR at this exit year (negative carry).",

  // exit-analysis table
  return_by_exit: "Return by Exit Year",
  click_row_exit: "click a row to set the exit year",
  th_exit_yr: "Exit Yr",
  th_policy_value: "Total Value",
  th_guaranteed: "Guaranteed",
  th_nonguar: "Non-Guar.",
  th_ins_irr: "Ins. IRR",
  th_loan_balance: "Loan Balance",
  th_cum_interest: "Cum. Interest",
  th_net_equity: "Net Equity",
  th_net_profit: "Net Profit",
  th_client_irr: "Client IRR",
  th_roi: "Total Return",
  th_annualized: "Ann. Return",
  th_leveraged: "Leveraged",

  // charts
  chart_value_title: "Policy Value · Total vs Guaranteed (USD)",
  chart_irr_title: "Client (Leveraged) IRR vs Insurance IRR",
  legend_policy_value: "Policy Value",
  legend_guaranteed: "Guaranteed Value",
  legend_client_irr: "Client IRR",
  legend_ins_irr: "Insurance IRR",
  tt_exit_year: "Exit Year {y}",

  // comparison
  cmp_title: "Loan-Term Comparison",
  scenario_a: "Scenario A",
  scenario_b: "Scenario B",
  evaluated_exit: "evaluated at exit Year {n}",
  th_metric: "Metric",
  col_a_loan: "A · {t}y loan",
  col_b_loan: "B · {t}y loan",
  row_loan_amount: "Loan Amount",
  row_roi_growth: "Total Return (growth on capital)",
  row_leveraged: "Leveraged Return (on down payment)",
  cmp_same_irr: "Both terms produce the same client IRR.",
  cmp_better: "✓ Scenario {s} gives the higher client IRR: {hi} vs {lo}.",
  scenario_label_a: "A ({t}y loan)",
  scenario_label_b: "B ({t}y loan)",

  // language switch labels
  lang_en: "EN",
  lang_zh: "中文",
};

const zh: Dict = {
  app_title: "保费融资收益演示",
  app_subtitle: "Legend Power Supreme · 美元 · 杠杆式累积收益分析",
  tab_single: "单一方案",
  tab_compare: "方案比较",
  footer:
    "退保价值以计划书为准 · 数字仅供演示，并非贷款要约或保证收益。",
  footer_powered: "技术提供",

  inputs_title: "方案参数",
  total_premium: "总保费 (USD)",
  max_ltv: "最高贷款成数 (%)",
  max_ltv_hint: "最高贷款 = 首日现金价值的此百分比。",
  day1_cv: "首日现金价值 (USD)",
  day1_cv_hint: "贷款抵押基础——通常为第一年保证价值。",
  loan_term: "贷款年期 (年)",
  loan_term_hint: "银行贷款的摊还年期。",
  flat_rate: "贷款利率 (年 %)",
  flat_rate_hint: "平息——按全额贷款计息。",
  flat_rate_hint_balloon: "按未偿还余额计算的年利率。",
  loan_structure: "贷款结构",
  structure_amortizing: "平息摊还",
  structure_balloon: "分期 + 期末整付",
  capital_amort: "每年还本比例 (%)",
  capital_amort_hint:
    "每年偿还原始贷款的此百分比作为本金；余额于期末一次整付（balloon）。",
  discount: "保费折扣 (%)",
  discount_hint: "趸缴保费折扣——实付较少，保单价值不变。",
  cv_table: "总现金价值表 ({n} 年)",
  cv_table_hint: "每个保单年度末的总退保价值（第 1 年在前），每行一个数值。",
  reset_table: "重设为 Legend Power Supreme",
  guaranteed_table: "保证现金价值表 ({n} 年)",
  guaranteed_table_hint:
    "每个保单年度的保证退保价值（第 1 年在前）。非保证 = 总额 − 保证。在取得保证数据前可保持与总表相同。",
  reset_guaranteed: "重设为总表",
  reset_guaranteed_legend: "重设为 Legend 保证",

  exit_at: "于年末退保／退出",
  year_n: "第 {n} 年",
  g_ng: "保证 {g} · 非保证 {ng}",

  client_irr_exit: "客户 IRR · 第 {n} 年退出",
  annualized_mw: "年化收益（资金加权）",
  net_profit: "净利润",
  roi_invested: "总回报 {roi} · {ann} 年化 · 投入 {inv}",
  ins_irr_unlev: "保险 IRR（无杠杆）",
  policy_return_nofin: "不含融资的保单收益",
  breakeven_year: "回本年度",
  net_profit_positive: "净利润转正",
  never: "从未",
  leveraged_return: "杠杆回报",
  leveraged_sub: "按初始自付（权益）年化",
  worst_case_title: "最差情况 · 仅按保证价值",
  worst_case_note: "保证数据与总表相同——输入真实保证数据以查看下行风险。",
  worst_sub_irr: "客户 IRR",
  worst_sub_profit: "净利润",
  worst_sub_leveraged: "杠杆回报",
  worst_sub_breakeven: "回本年度",
  notional_premium: "名义保费",
  max_loan: "最高贷款",
  ltv_of_cv: "{p} × {v} 首日现金价值",
  premium_discount: "保费折扣",
  net_premium_cash: "净保费（客户现金）",
  notional_minus: "名义 − 贷款 − 折扣",
  total_interest: "总利息",
  monthly_installment: "每月供款",
  yy_flat_r: "{y}年 · 平息 {r}",
  annual_amort: "每年还本",
  amort_sub: "{p} × 贷款 / 年",
  balloon_at: "期末整付 @ 第 {t} 年",
  reducing_bal_sub: "按余额计息",
  policy_value_exit: "退出时保单价值",

  warn_no_equity:
    "贷款已覆盖全部折后保费——无需客户自付。请向贷款经理核实贷款成数／首日现金价值。",
  warn_never_positive: "在演示年期内客户始终未能实现正净利润。",
  warn_high_ltv: "贷款成数超过首日现金价值的 90%——请向贷款经理核实。",
  warn_interest_free: "贷款平息为 0%——免息情形。",
  warn_negative_carry:
    "杠杆正在拉低收益——在此退出年度贷款成本高于保单 IRR（负利差）。",

  return_by_exit: "各退出年度收益",
  click_row_exit: "点击任一行以设定退出年度",
  th_exit_yr: "退出年",
  th_policy_value: "总价值",
  th_guaranteed: "保证",
  th_nonguar: "非保证",
  th_ins_irr: "保险IRR",
  th_loan_balance: "贷款余额",
  th_cum_interest: "累计利息",
  th_net_equity: "净权益",
  th_net_profit: "净利润",
  th_client_irr: "客户IRR",
  th_roi: "总回报",
  th_annualized: "年化回报",
  th_leveraged: "杠杆",

  chart_value_title: "保单价值 · 总额 vs 保证 (USD)",
  chart_irr_title: "客户（杠杆）IRR vs 保险 IRR",
  legend_policy_value: "保单价值",
  legend_guaranteed: "保证价值",
  legend_client_irr: "客户 IRR",
  legend_ins_irr: "保险 IRR",
  tt_exit_year: "退出第 {y} 年",

  cmp_title: "贷款年期比较",
  scenario_a: "方案 A",
  scenario_b: "方案 B",
  evaluated_exit: "于第 {n} 年退出评估",
  th_metric: "指标",
  col_a_loan: "方案A · {t}年贷款",
  col_b_loan: "方案B · {t}年贷款",
  row_loan_amount: "贷款金额",
  row_roi_growth: "总回报（本金增长）",
  row_leveraged: "杠杆回报（按自付）",
  cmp_same_irr: "两个年期的客户 IRR 相同。",
  cmp_better: "✓ {s} 提供较高客户 IRR：{hi} vs {lo}。",
  scenario_label_a: "方案A（{t}年贷款）",
  scenario_label_b: "方案B（{t}年贷款）",

  lang_en: "EN",
  lang_zh: "中文",
};

const DICTS: Record<Lang, Dict> = { en, zh };

export type TFunc = (key: string, params?: Record<string, string | number>) => string;

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFunc;
}

const LangContext = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (k) => k });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const t: TFunc = (key, params) => {
    let s = DICTS[lang][key] ?? en[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        s = s.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
      }
    }
    return s;
  };
  return createElement(LangContext.Provider, { value: { lang, setLang, t } }, children);
}

export const useLang = () => useContext(LangContext);
