"use client";
import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import NumberInput from "./atoms/NumberInput";
import { MoneyCell, ComputedMoneyCell, CurrencyChoice, cellCls } from "./molecules/MoneyCells";
import LiveCaptureModal from "./molecules/LiveCaptureModal";
import { convertD, currencyLabel, formatMoney, getLocalCurrencyCode, getPostLocalCurrency, resolveItemCurrency, toD } from "../utils/currency";
import { INVOICE_LABEL, invoiceTypeForAccount } from "../utils/scrapSalePost";
import { DURATION_PARTS, emptyTemplateItem, formatDuration, parseDuration } from "../utils/salePostTemplates";

// Bảng mục 2 cho các mẫu ĐĂNG BÀI MỚI của HÀNG BÁN (xem utils/salePostTemplates.js).
// Cột được dựng từ cấu hình `template.columns`, đánh số (1), (2)… theo đúng thứ tự trong sheet.

const inputCls = `w-full ${cellCls} p-2`;
const uploadBtnCls = "bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600 cursor-pointer text-sm whitespace-nowrap";

function UploadButton({ id, file, onChange }) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <input type="file" id={id} className="sr-only" onChange={(e) => onChange(e.target.files?.[0] || null)} />
      <label htmlFor={id} className={uploadBtnCls}>Tải lên</label>
      {file && <span className="text-xs truncate" title={file.name}>{file.name}</span>}
    </div>
  );
}

UploadButton.propTypes = { id: PropTypes.string.isRequired, file: PropTypes.object, onChange: PropTypes.func.isRequired };

// Thời lượng dd/hh/mm/ss
function DurationInput({ value, onChange }) {
  const parts = parseDuration(value);
  const setPart = (key, max) => (e) => {
    const raw = e.target.value;
    const v = raw === "" ? "" : String(Math.max(0, Math.min(max, parseInt(raw, 10) || 0)));
    onChange(formatDuration({ ...parts, [key]: v }));
  };
  return (
    <div className="flex items-center gap-1">
      {DURATION_PARTS.map(({ key, label, max }, idx) => (
        <React.Fragment key={key}>
          {idx > 0 && <span>/</span>}
          <input
            type="number"
            min="0"
            max={max}
            value={parts[key] === "" ? "" : Number(parts[key])}
            onChange={setPart(key, max)}
            className={`${key === "d" ? "w-14" : "w-11"} border border-gray-300 p-1 text-center`}
            placeholder={label}
            title={label}
          />
        </React.Fragment>
      ))}
    </div>
  );
}

DurationInput.propTypes = { value: PropTypes.string, onChange: PropTypes.func.isRequired };

export default function SaleTemplateProductGrid({ template, products = [], onItemsChange, accountType = "ca_nhan", currencies }) {
  const items = products.length ? products : [emptyTemplateItem(template, 1)];
  const invoiceType = invoiceTypeForAccount(accountType);
  // Đồng tiền của bài đăng (DNT-261): nội tệ, hoặc USD / nội tệ khi doanh nghiệp tự xuất khẩu. Mọi ô tiền của một dòng dùng chung đồng tiền chọn ở ĐƠN GIÁ MONG MUỐN.
  const postCurrencies = currencies?.length ? currencies : [getLocalCurrencyCode()];
  const localCurrency = getPostLocalCurrency(postCurrencies);
  const [cameraModal, setCameraModal] = useState({ open: false, mode: null, itemId: null, field: null });

  // Hóa đơn luôn đồng bộ theo loại tài khoản
  useEffect(() => {
    if (template.columns.some((c) => c.type === "invoice") && items.some((it) => it.invoiceType !== invoiceType)) {
      onItemsChange(items.map((it) => ({ ...it, invoiceType })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceType, items.length, template.id]);

  // deriveItem: giá trị tự động theo ô khác (VD: XUẤT KHẨU chọn CIF, CIP thì tự chọn CÓ bảo hiểm)
  const derive = (item) => (template.deriveItem ? template.deriveItem(item) : item);
  const updateItem = (id, field, value) => {
    onItemsChange(items.map((it) => (it.id === id ? derive({ ...it, [field]: value }) : it)));
  };

  const addItem = () => {
    onItemsChange([...items, { ...emptyTemplateItem(template, items.length + 1), invoiceType }]);
  };

  const removeItem = (id) => {
    if (items.length <= 1) return;
    onItemsChange(items.filter((it) => it.id !== id).map((it, idx) => ({ ...it, id: idx + 1 })));
  };

  const renderCell = (column, item) => {
    const { type, key } = column;
    const value = item[key];
    const set = (v) => updateItem(item.id, key, v);
    const currency = resolveItemCurrency(item, postCurrencies);
    switch (type) {
      case "text":
        return <input type="text" value={value || ""} onChange={(e) => set(e.target.value)} className={inputCls} placeholder="(nhập)" />;
      case "textarea":
        return <textarea value={value || ""} onChange={(e) => set(e.target.value)} className={`${inputCls} text-sm`} placeholder="(nhập)" />;
      case "number":
        return (
          <div className={`${cellCls} flex items-center`}>
            <NumberInput name={key} value={value} onChange={(e) => set(e.target.value)} step={column.step || 1} className="w-full p-2 text-right" placeholder="(nhập số)" />
          </div>
        );
      case "days":
        return (
          <div className={`${cellCls} flex items-center`}>
            <NumberInput name={key} value={value} onChange={(e) => set(e.target.value)} className="w-full p-2 text-right" placeholder="(nhập số)" />
            <span className="px-2 font-bold">NGÀY</span>
          </div>
        );
      case "duration":
        return (
          <div className={`${cellCls} p-2 flex flex-col justify-center gap-1`}>
            <DurationInput value={value} onChange={set} />
            <small className="text-[10px] text-gray-500">(dd/hh/mm/ss)</small>
          </div>
        );
      case "money":
        return <MoneyCell value={value} onChange={(e) => set(e.target.value)} currency={currency} />;
      case "asking":
        return (
          <MoneyCell value={value} onChange={(e) => set(e.target.value)} currency={currency}>
            <CurrencyChoice name={`askingCurrency-${template.id}-${item.id}`} currencies={postCurrencies} value={currency} onChange={(cur) => updateItem(item.id, "askingCurrency", cur)} />
          </MoneyCell>
        );
      case "computed":
        return <ComputedMoneyCell value={column.compute(item)} currency={currency} />;
      case "photo":
      case "video":
        return (
          <div className={`${cellCls} p-2 flex flex-col items-center justify-center gap-1`}>
            <button type="button" onClick={() => setCameraModal({ open: true, mode: type, itemId: item.id, field: key })} className="bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600 text-sm whitespace-nowrap">
              {type === "photo" ? "Chụp hình" : "Quay phim"}
            </button>
            {value && <div className="text-xs truncate max-w-[240px]" title={value.name}>{value.name}</div>}
          </div>
        );
      case "textUpload":
        return (
          <div className={`${cellCls} p-2 flex flex-col gap-1`}>
            <textarea value={value || ""} onChange={(e) => set(e.target.value)} rows={2} className="w-full border border-gray-300 p-1 text-sm" placeholder="(nhập)" />
            <UploadButton id={`${template.id}-${column.fileKey}-${item.id}`} file={item[column.fileKey]} onChange={(file) => updateItem(item.id, column.fileKey, file)} />
          </div>
        );
      case "upload":
        return (
          <div className={`${cellCls} p-2 flex items-center justify-center`}>
            <UploadButton id={`${template.id}-${key}-${item.id}`} file={value} onChange={set} />
          </div>
        );
      case "select":
        return (
          <select value={value || (column.placeholder ? "" : column.options[0].value)} onChange={(e) => set(e.target.value)} className={`${inputCls} text-center font-bold text-sm whitespace-normal`}>
            {column.placeholder && <option value="" disabled>(Chọn)</option>}
            {column.options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        );
      case "fixed":
        // Giá trị cố định của mẫu được ưu tiên (đổi biến thể XUẤT KHẨU thì dòng cũ có thể còn giá trị của biến thể kia)
        return <div className={`${cellCls} p-2 flex items-center justify-center font-bold text-center whitespace-pre-line text-sm`}>{template.fixedItemValues?.[key] ?? value ?? ""}</div>;
      case "depositPercent": {
        const amountLocal = convertD(toD(column.compute(item), currency), localCurrency);
        return (
          <div className={`${cellCls} p-2 flex flex-col justify-center gap-1`}>
            <div className="flex items-center gap-1">
              <NumberInput name={key} value={value} onChange={(e) => set(e.target.value)} step="any" className="w-full border border-gray-300 p-1 text-right" placeholder={`(nhập số < ${column.max})`} />
              <span className="font-bold">%</span>
            </div>
            <div className="text-right text-sm font-bold">{formatMoney(amountLocal, localCurrency) || "………"} {currencyLabel(localCurrency)}</div>
          </div>
        );
      }
      case "invoice":
        return (
          <div className={`${cellCls} p-2 flex flex-col items-center justify-center font-bold text-center`}>
            <div>{column.vatOnly ? INVOICE_LABEL.vat : INVOICE_LABEL[invoiceType]}</div>
            {column.vatOnly && invoiceType !== "vat" && <div className="text-[10px] font-normal text-red-600">(chỉ TÀI KHOẢN DOANH NGHIỆP được đăng bài này)</div>}
          </div>
        );
      default:
        return <div className={cellCls} />;
    }
  };

  const columns = template.columns;
  const gridStyle = { gridTemplateColumns: `50px repeat(${columns.length}, 260px)` };

  return (
    <>
      <div className="overflow-x-scroll" style={{ scrollbarWidth: "thin", scrollbarColor: "#cbd5e0 transparent" }}>
        <div className="grid items-stretch" style={gridStyle}>
          <div className={`${cellCls} p-2 text-center flex items-center justify-center font-bold`}>STT</div>
          {columns.map((col, idx) => (
            <div key={`${col.key}-${idx}`} className={`${cellCls} p-2 text-center flex flex-col items-center justify-center font-bold text-sm`}>
              <div>
                ({idx + 1}) {col.header} {col.required && <span className="text-red-500">*</span>}
              </div>
              {col.note && <div className="text-[10px] font-normal text-gray-600 mt-1">({col.note})</div>}
            </div>
          ))}
        </div>

        {items.map((item) => (
          <div key={item.id} className="grid items-stretch" style={gridStyle}>
            <div className={`${cellCls} flex flex-col items-center justify-center gap-1`}>
              <span>{item.id}</span>
              {items.length > 1 && (
                <button type="button" onClick={() => removeItem(item.id)} className="text-red-500 hover:text-red-700 text-xs" title="Xóa dòng">✕</button>
              )}
            </div>
            {columns.map((col, idx) => (
              <React.Fragment key={`${col.key}-${idx}`}>{renderCell(col, item)}</React.Fragment>
            ))}
          </div>
        ))}

        <div className="grid" style={gridStyle}>
          <button type="button" onClick={addItem} className={`${cellCls} p-2 font-bold text-blue-500 hover:text-blue-700`}>+</button>
        </div>
      </div>

      {cameraModal.open && (
        <LiveCaptureModal
          mode={cameraModal.mode}
          name={items.find((it) => it.id === cameraModal.itemId)?.name || ""}
          onCapture={(file) => updateItem(cameraModal.itemId, cameraModal.field, file)}
          onClose={() => setCameraModal({ open: false, mode: null, itemId: null, field: null })}
        />
      )}
    </>
  );
}

SaleTemplateProductGrid.propTypes = {
  template: PropTypes.object.isRequired,
  products: PropTypes.array,
  onItemsChange: PropTypes.func.isRequired,
  accountType: PropTypes.string,
  currencies: PropTypes.arrayOf(PropTypes.string),
};
