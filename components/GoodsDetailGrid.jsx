"use client";
import React from "react";
import PropTypes from "prop-types";
import NumberInput from "./atoms/NumberInput";
import { cellCls } from "./molecules/MoneyCells";
import { getMediaUrl } from "../services/videoService";
import { convertD, currencyLabel, formatMoney, getUserCurrency } from "../utils/currency";
import { INVOICE_LABEL } from "../utils/scrapSalePost";

// Bảng mục 2 ở trang 6 - CHI TIẾT HÀNG HÓA: hiển thị các thông số của bài đăng (đúng số thứ tự cột như lúc đăng),
// chèn cột "ĐẶT ĐƠN GIÁ" (người mua nhập) ngay sau ĐƠN GIÁ MONG MUỐN; các cột tự tính (thành tiền, còn lại)
// tính theo đơn giá đặt. Hai cột giá tự động duyệt / từ chối là cài đặt riêng của người đăng nên không hiển thị.

const HIDDEN_KEYS = new Set(["autoAcceptPrice", "autoRejectPrice"]);
const textCls = `${cellCls} p-2 flex items-center justify-center text-center text-sm break-words`;

function MoneyView({ value, align = "end", emphasize = false }) {
  const code = getUserCurrency().code;
  if (value === "" || value === null || value === undefined) return <div className={`${cellCls} p-2`} />;
  return (
    <div className={`${cellCls} p-2 flex flex-col justify-center gap-1 ${align === "end" ? "items-end" : "items-center"}`}>
      <div className="font-bold">{formatMoney(value)} D</div>
      <div className={`text-xs ${emphasize ? "text-red-600 font-bold" : "text-gray-600"}`}>
        {currencyLabel(code)} {formatMoney(convertD(value, code), code)}
      </div>
    </div>
  );
}

MoneyView.propTypes = { value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), align: PropTypes.string, emphasize: PropTypes.bool };

function FileLink({ file, label = "(mở xem)" }) {
  const url = getMediaUrl(file);
  if (!url) return <span className="text-gray-400 text-xs">—</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="bg-gray-200 hover:bg-gray-300 text-black px-2 py-1 rounded text-xs">
      {label}
    </a>
  );
}

FileLink.propTypes = { file: PropTypes.any, label: PropTypes.string };

export default function GoodsDetailGrid({ template, items, bids, onBidChange }) {
  // Các cột hiển thị, giữ số thứ tự gốc; chèn cột ĐẶT ĐƠN GIÁ sau cột ĐƠN GIÁ MONG MUỐN
  const columns = [];
  template.columns.forEach((col, idx) => {
    if (HIDDEN_KEYS.has(col.key)) return;
    columns.push({ ...col, number: idx + 1 });
    if (col.type === "asking") columns.push({ header: "ĐẶT ĐƠN GIÁ ĐÃ BAO GỒM TIỀN THUẾ", type: "bid", key: "bid", required: true });
  });

  const withBid = (item) => {
    const bid = bids[item.id];
    return bid === undefined || bid === "" ? item : { ...item, unitAskingPrice: bid };
  };

  const renderCell = (col, item) => {
    const value = item[col.key];
    switch (col.type) {
      case "bid":
        return (
          <div className={`${cellCls} p-2 flex flex-col justify-center gap-1`}>
            <div className="flex items-center gap-1">
              <NumberInput name={`bid-${item.id}`} value={bids[item.id]} onChange={(e) => onBidChange(item.id, e.target.value)} className="flex-1 min-w-0 border border-red-400 p-1 text-right" placeholder="(nhập)" />
              <span className="font-bold">D</span>
            </div>
            <div className="text-xs text-gray-600 text-right">
              {currencyLabel(getUserCurrency().code)} {formatMoney(convertD(bids[item.id])) || "………"}
            </div>
          </div>
        );
      case "money":
      case "asking":
        return <MoneyView value={value} />;
      case "computed":
        // Thành tiền / còn lại tính theo đơn giá đặt (chưa đặt thì theo đơn giá mong muốn)
        return <MoneyView value={col.compute(withBid(item))} emphasize={col.key === "remainingPayment"} />;
      case "photo": {
        const url = getMediaUrl(value);
        return (
          <div className={`${cellCls} p-2 flex items-center justify-center`}>
            {url ? (
              <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={item.name || ""} className="max-h-24 object-contain" /></a>
            ) : (
              <span className="text-gray-400 text-xs">—</span>
            )}
          </div>
        );
      }
      case "video": {
        const url = getMediaUrl(value);
        return (
          <div className={`${cellCls} p-2 flex items-center justify-center`}>
            {url ? <video src={url} controls className="max-h-24" /> : <span className="text-gray-400 text-xs">—</span>}
          </div>
        );
      }
      case "textUpload":
        return (
          <div className={`${cellCls} p-2 flex flex-col items-center justify-center gap-1 text-sm text-center`}>
            {value && <div className="whitespace-pre-line break-words">{value}</div>}
            {item[col.fileKey] && <FileLink file={item[col.fileKey]} />}
            {!value && !item[col.fileKey] && <span className="text-gray-400 text-xs">—</span>}
          </div>
        );
      case "upload":
        return (
          <div className={`${cellCls} p-2 flex items-center justify-center`}>
            <FileLink file={value} />
          </div>
        );
      case "days":
        return <div className={textCls}>{value !== "" && value !== null && value !== undefined ? `${value} NGÀY` : ""}</div>;
      case "number":
        return <div className={`${cellCls} p-2 flex items-center justify-end text-sm`}>{value ?? ""}</div>;
      case "invoice":
        return <div className={`${textCls} font-bold`}>{col.vatOnly ? INVOICE_LABEL.vat : INVOICE_LABEL[value] || value || ""}</div>;
      case "fixed":
        return <div className={`${textCls} font-bold`}>{col.format ? col.format(value) : value || template.fixedItemValues?.[col.key] || ""}</div>;
      default:
        return <div className={`${textCls} whitespace-pre-line`}>{value ?? ""}</div>;
    }
  };

  const gridStyle = { gridTemplateColumns: `50px repeat(${columns.length}, 220px)` };

  return (
    <div className="overflow-x-scroll border-l border-t border-gray-300" style={{ scrollbarWidth: "thin", scrollbarColor: "#cbd5e0 transparent" }}>
      <div className="grid items-stretch" style={gridStyle}>
        <div className={`${cellCls} p-2 text-center flex items-center justify-center font-bold text-sm`}>STT</div>
        {columns.map((col, idx) => (
          <div key={`${col.key}-${idx}`} className={`${cellCls} p-2 text-center flex items-center justify-center font-bold text-sm ${col.type === "bid" ? "text-red-600" : ""}`}>
            <div>
              {col.number ? `(${col.number}) ` : ""}
              {col.header} {col.required && <span className="text-red-500">*</span>}
            </div>
          </div>
        ))}
      </div>
      {items.map((item, rowIdx) => (
        <div key={item.id ?? rowIdx} className="grid items-stretch" style={gridStyle}>
          <div className={`${cellCls} flex items-center justify-center`}>{rowIdx + 1}</div>
          {columns.map((col, idx) => (
            <React.Fragment key={`${col.key}-${idx}`}>{renderCell(col, item)}</React.Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}

GoodsDetailGrid.propTypes = {
  template: PropTypes.object.isRequired,
  items: PropTypes.array.isRequired,
  bids: PropTypes.object.isRequired,
  onBidChange: PropTypes.func.isRequired,
};
