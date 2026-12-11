import { COUNTRY_CURRENCY_RATES, CURRENCY_LABELS, COUNTRY_ALIASES } from "../constants/currencyRates"
import { getUserCountry } from "./user"

// Số D cho 1 đơn vị tiền tệ, tra theo mã (VD: VND = 1, USD = 25.000)
export const D_PER_CURRENCY = COUNTRY_CURRENCY_RATES.reduce((acc, [, code, rate]) => {
  if (!(code in acc)) acc[code] = rate
  return acc
}, {})

const RATE_BY_COUNTRY = new Map(COUNTRY_CURRENCY_RATES.map(([country, code, rate]) => [country.toLowerCase(), { country, code, rate }]))

export const DEFAULT_CURRENCY = { country: "Vietnam", code: "VND", rate: 1 }

// Đơn vị tiền tệ của một quốc gia; không có trong bảng thì dùng VNĐ
export const getCurrencyByCountry = (country) => {
  const key = String(country || "").trim().toLowerCase()
  if (!key) return DEFAULT_CURRENCY
  const alias = COUNTRY_ALIASES[key]
  return RATE_BY_COUNTRY.get(alias ? alias.toLowerCase() : key) || DEFAULT_CURRENCY
}

// Đơn vị tiền tệ theo quốc gia người dùng đăng ký
export const getUserCurrency = () => getCurrencyByCountry(getUserCountry())

export const currencyLabel = (code) => CURRENCY_LABELS[code] || code

// ---------- Đồng tiền của bài đăng HÀNG BÁN (DNT-261, 11/12/2026) ----------
// Tạm bỏ đồng D trong bảng hàng hóa: mua bán trong nước dùng nội tệ của quốc gia đặt hàng hóa (mục 1).
// XUẤT KHẨU: tài khoản DOANH NGHIỆP tự xuất khẩu dùng USD (ở trên, khuyên dùng) hoặc nội tệ (ở dưới);
// tài khoản CÁ NHÂN / HỘ KINH DOANH, hoặc DOANH NGHIỆP tick ỦY THÁC cho Nền tảng bán, chỉ dùng nội tệ.
export const EXPORT_CURRENCY = "USD"

// Nội tệ của bài đăng: theo quốc gia đặt hàng hóa ở mục 1, chưa chọn thì theo quốc gia đăng ký tài khoản
export const getLocalCurrencyCode = (goodsCountry) =>
  (String(goodsCountry || "").trim() ? getCurrencyByCountry(goodsCountry) : getUserCurrency()).code

// Các đồng tiền được chọn cho đơn giá của bài đăng; phần tử đầu là mặc định, phần tử cuối là nội tệ.
// XUẤT KHẨU: nội tệ là "đơn vị tiền tệ của quốc gia đăng ký tài khoản thành viên" (sheet 24 → 27 của file xlsx).
export const getPostCurrencies = ({ goodsCountry, isExport = false, accountType = "ca_nhan", trustPlatform = false } = {}) => {
  const local = isExport ? getUserCurrency().code : getLocalCurrencyCode(goodsCountry)
  if (isExport && accountType === "doanh_nghiep" && !trustPlatform && local !== EXPORT_CURRENCY) return [EXPORT_CURRENCY, local]
  return [local]
}

// Nội tệ của bài đăng: dùng cho phí Nền tảng, phí hiển thị và ký quỹ ủy thác ở mục 9 → 12
export const getPostLocalCurrency = (currencies) => currencies[currencies.length - 1]

// Các ô tiền ở mục 9 → 12 + ký quỹ ủy thác: nhập theo nội tệ của bài đăng, gửi lên server bằng D (trừ từ VÍ)
export const POST_FEE_MONEY_FIELDS = ["postDisplayFee", "eventFee", "mainPageViewCount", "livestreamFee", "advertisingFee", "advertisingAmount", "trustDepositAmount"]

// Đổi một số tiền giữa hai đồng tiền qua D; "D" (hoặc không rõ) tính 1 D = 1 đơn vị
export const convertCurrency = (amount, from, to) => {
  if (amount === "" || amount === null || amount === undefined) return amount
  const value = toD(amount, from) / (D_PER_CURRENCY[to] || 1)
  return String(Math.round(value * 10000) / 10000)
}

// Làm tròn lên một số tiền theo đồng tiền (đồng có giá trị lớn hơn D giữ 2 chữ số thập phân)
export const ceilMoney = (value, currency) => {
  const factor = (D_PER_CURRENCY[currency] || 1) > 1 ? 100 : 1
  return Math.ceil(toNumber(value) * factor - 1e-9) / factor
}

// Đồng tiền của một dòng hàng hóa: đồng đã chọn nếu vẫn được phép, không thì đồng mặc định
export const resolveItemCurrency = (item, currencies) =>
  currencies.includes(item?.askingCurrency) ? item.askingCurrency : currencies[0]

export const toNumber = (v) => {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : 0
}

// Đổi số D sang đơn vị tiền tệ (mặc định: tiền tệ của người dùng); "" khi chưa nhập để ô quy đổi để trống
export const convertD = (amountD, currency = getUserCurrency().code) => {
  if (amountD === "" || amountD === null || amountD === undefined) return ""
  return toNumber(amountD) / (D_PER_CURRENCY[currency] || 1)
}

// Đổi số tiền theo một đồng tiền sang D (VD: ký quỹ ủy thác trừ từ VÍ tính bằng D)
export const toD = (amount, currency) => toNumber(amount) * (D_PER_CURRENCY[currency] || 1)

export const formatMoney = (value, currency = getUserCurrency().code) => {
  if (value === "" || value === null || value === undefined) return ""
  // Tiền tệ có giá trị lớn hơn D (VD: USD, EURO) cần hiện phần lẻ
  const decimals = (D_PER_CURRENCY[currency] || 1) > 1 ? 2 : 0
  return Number(value).toLocaleString("vi-VN", { maximumFractionDigits: decimals })
}
