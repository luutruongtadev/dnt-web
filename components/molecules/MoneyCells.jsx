"use client";
import React from "react";
import PropTypes from "prop-types";
import NumberInput from "../atoms/NumberInput";
import { EXPORT_CURRENCY, currencyLabel, formatMoney } from "../../utils/currency";

export const cellCls = "border-r border-b border-gray-300";

// Ô nhập số tiền theo đồng tiền của dòng hàng hóa (DNT-261: đã bỏ đồng D, dùng nội tệ hoặc USD khi xuất khẩu)
export function MoneyCell({ value, onChange, currency, children }) {
  return (
    <div className={`${cellCls} p-2 flex flex-col justify-center gap-1`}>
      <div className="flex items-center gap-1">
        <NumberInput name="money" value={value} onChange={onChange} className="flex-1 min-w-0 border border-gray-300 p-1 text-right" placeholder="(nhập)" />
        <span className="font-bold">{currencyLabel(currency)}</span>
      </div>
      {children}
    </div>
  );
}

MoneyCell.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  currency: PropTypes.string.isRequired,
  children: PropTypes.node,
};

export function ComputedMoneyCell({ value, currency }) {
  return (
    <div className={`${cellCls} p-2 flex flex-col justify-center items-end gap-1 bg-gray-50`}>
      <div className="font-bold">
        {formatMoney(value, currency)} {currencyLabel(currency)}
      </div>
    </div>
  );
}

ComputedMoneyCell.propTypes = { value: PropTypes.number, currency: PropTypes.string.isRequired };

// Chọn đồng tiền cho ĐƠN GIÁ MONG MUỐN khi bài đăng có hơn 1 đồng tiền (XUẤT KHẨU: USD ở trên, nội tệ ở dưới)
export function CurrencyChoice({ name, currencies, value, onChange }) {
  if (currencies.length < 2) return null;
  return (
    <div className="flex flex-col items-end gap-1 text-xs">
      {currencies.map((cur) => (
        <label key={cur} className="flex items-center gap-1 cursor-pointer">
          <input type="radio" name={name} checked={value === cur} onChange={() => onChange(cur)} />
          {currencyLabel(cur)}
          {cur === EXPORT_CURRENCY && <span className="italic text-gray-600">(khuyên dùng)</span>}
        </label>
      ))}
    </div>
  );
}

CurrencyChoice.propTypes = {
  name: PropTypes.string.isRequired,
  currencies: PropTypes.arrayOf(PropTypes.string).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};
