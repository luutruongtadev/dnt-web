"use client";
import React from "react";
import PropTypes from "prop-types";
import NumberInput from "../atoms/NumberInput";
import { convertD, currencyLabel, formatMoney, getUserCurrency } from "../../utils/currency";

export const cellCls = "border-r border-b border-gray-300";

// Ô nhập số D + dòng quy đổi tự động
export function MoneyCell({ value, onChange, currency, children }) {
  const code = currency || getUserCurrency().code;
  return (
    <div className={`${cellCls} p-2 flex flex-col justify-center gap-1`}>
      <div className="flex items-center gap-1">
        <NumberInput name="money" value={value} onChange={onChange} className="flex-1 min-w-0 border border-gray-300 p-1 text-right" placeholder="(nhập)" />
        <span className="font-bold">D</span>
      </div>
      {children}
      <div className="text-xs text-gray-600 text-right">
        {currencyLabel(code)} {formatMoney(convertD(value, code), code) || "………"} <span className="italic">(tự động quy đổi)</span>
      </div>
    </div>
  );
}

MoneyCell.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  currency: PropTypes.string,
  children: PropTypes.node,
};

export function ComputedMoneyCell({ value }) {
  return (
    <div className={`${cellCls} p-2 flex flex-col justify-center items-end gap-1 bg-gray-50`}>
      <div className="font-bold">{formatMoney(value)} D</div>
      <div className="text-xs text-gray-600">{currencyLabel(getUserCurrency().code)} {formatMoney(convertD(value))}</div>
    </div>
  );
}

ComputedMoneyCell.propTypes = { value: PropTypes.number };

