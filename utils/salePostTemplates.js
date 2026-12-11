import { toD, toNumber } from "./currency"

// Các mẫu ĐĂNG BÀI MỚI của danh mục HÀNG BÁN (file "19_10_2026 - ĐĂNG BÀI MỚI tiếp.xlsx").
// Tên sheet = số mẫu ở cột "ĐĂNG BÀI MỚI" của sheet "Bộ lọc":
//   2           HÀNG HÓA - MỚI
//   3, 4        HÀNG HÓA - CŨ / CHƯA SỬ DỤNG
//   5 … 10      ĐỒ ĂN / ĐỒ UỐNG - NÓNG / LẠNH / KHÁC
//   11 … 17     ĐẤT / NHÀ
//   18          PHƯƠNG TIỆN - PHẾ LIỆU
//   19          PHƯƠNG TIỆN - MỚI
//   20, 21      PHƯƠNG TIỆN - CŨ / CHƯA SỬ DỤNG
// (HÀNG HÓA - PHẾ LIỆU, mẫu 1, dùng ScrapSaleProductGrid riêng.)
//
// Mỗi mẫu mô tả các cột của bảng mục 2 (theo đúng thứ tự trong sheet) và vài khác biệt nhỏ ở các mục 3 → 12.

// ---------- Thời lượng dd/hh/mm/ss ----------
export const DURATION_PARTS = [
  { key: "d", label: "dd", max: 999 },
  { key: "h", label: "hh", max: 23 },
  { key: "m", label: "mm", max: 59 },
  { key: "s", label: "ss", max: 59 },
]

export const parseDuration = (value) => {
  const [d = "", h = "", m = "", s = ""] = String(value || "").split("/")
  return { d, h, m, s }
}

export const formatDuration = ({ d, h, m, s }) => {
  if (![d, h, m, s].some((v) => v !== "" && v !== undefined)) return ""
  return [d, h, m, s].map((v) => String(toNumber(v)).padStart(2, "0")).join("/")
}

export const durationSeconds = (value) => {
  const { d, h, m, s } = parseDuration(value)
  return ((toNumber(d) * 24 + toNumber(h)) * 60 + toNumber(m)) * 60 + toNumber(s)
}

// ---------- Lựa chọn dùng chung ----------
const opts = (...labels) => labels.map((label) => ({ value: label, label }))

const WAREHOUSE_OPTIONS = opts("KHO NGƯỜI BÁN", "KHO NGƯỜI MUA")
const WAREHOUSE_PARTY_OPTIONS = opts("KHO BÊN BÁN", "KHO BÊN MUA")
const GOODS_PAYMENT_TIMING = opts("TRƯỚC KHI HÀNG HÓA ĐƯỢC VẬN CHUYỂN", "NGAY KHI NGƯỜI MUA NHẬN ĐƯỢC HÀNG")
const LAND_PAYMENT_TIMING = opts("TRƯỚC KHI KÝ HỢP ĐỒNG CÔNG CHỨNG CHỨNG THỰC", "NGAY KHI KÝ HỢP ĐỒNG CÔNG CHỨNG CHỨNG THỰC")
const VEHICLE_PAYMENT_TIMING = opts("NGAY KHI HAI BÊN XÁC NHẬN GIAO DỊCH", "NGAY KHI BÊN BÁN THÔNG BÁO SẴN SÀNG BÀN GIAO PHƯƠNG TIỆN CHO BÊN MUA")

// ---------- Công thức ----------
// Thành tiền = số lượng (cột quantityKey) x đơn giá mong muốn
const lineTotal = (quantityKey) => (item) => toNumber(item[quantityKey]) * toNumber(item.unitAskingPrice)
const remaining = (totalFn) => (item) => totalFn(item) - toNumber(item.depositRequirement)

// ---------- Cột dùng chung ----------
// type: text | textarea | number | days | money | asking | computed | photo | video | textUpload | upload | duration | select | fixed | invoice
const col = (header, type, extra = {}) => ({ header, type, ...extra })

const nameCol = (header) => col(header, "text", { key: "name", required: true })
const basicInfoCols = [
  col("MÃ SỐ", "text", { key: "model" }),
  col("HÌNH DẠNG", "text", { key: "shape" }),
  col("KÍCH THƯỚC", "text", { key: "size" }),
  col("MÀU SẮC", "text", { key: "color" }),
]
const photoCol = col("HÌNH ẢNH", "photo", { key: "image", required: true, note: "Chụp hình trực tiếp" })
const videoCol = col("QUAY PHIM", "video", { key: "videoFile", required: true, note: "Quay phim trực tiếp" })
const qualityCol = (header = "CHẤT LƯỢNG, THÔNG TIN HÀNG HÓA") => col(header, "textUpload", { key: "qualityInfoText", fileKey: "qualityInfoFile", required: true })
const invoiceCol = (vatOnly = false) =>
  col("XUẤT HÓA ĐƠN", "invoice", {
    key: "invoiceType",
    required: true,
    vatOnly,
    note: vatOnly ? "chỉ cho TÀI KHOẢN DOANH NGHIỆP đăng bài" : "tự động theo loại tài khoản",
  })
const marketPriceCol = (header = "ĐƠN GIÁ THỊ TRƯỜNG ĐÃ BAO GỒM TIỀN THUẾ") => col(header, "money", { key: "unitMarketPrice" })
const askingPriceCol = (header = "ĐƠN GIÁ MONG MUỐN ĐÃ BAO GỒM TIỀN THUẾ") => col(header, "asking", { key: "unitAskingPrice", required: true })
const autoPriceCols = [
  col("TỪ ĐƠN GIÁ NÀY TRỞ LÊN SẼ TỰ ĐỘNG DUYỆT ĐỒNG Ý", "money", { key: "autoAcceptPrice" }),
  col("TỪ ĐƠN GIÁ NÀY TRỞ XUỐNG SẼ TỰ ĐỘNG TỪ CHỐI", "money", { key: "autoRejectPrice" }),
]
const noteCol = (header = "GHI CHÚ VỀ HÀNG HÓA, GIAO NHẬN, PHƯƠNG TIỆN VẬN CHUYỂN, VÀ KHÁC") => col(header, "textarea", { key: "note" })

// Bộ cột giá cho mẫu có "SỐ LƯỢNG BÁN ÍT NHẤT" (thành tiền, đặt cọc, còn lại tính theo số lượng bán ít nhất)
const minQtyTotal = lineTotal("quantityMinimum")
const minQtyPriceCols = ({ marketHeader, askingHeader, partyWord = "NGƯỜI", paymentTiming = GOODS_PAYMENT_TIMING, payRequestHeader, payRequestNote } = {}) => [
  marketPriceCol(marketHeader),
  askingPriceCol(askingHeader),
  col("SỐ LƯỢNG BÁN ÍT NHẤT", "number", { key: "quantityMinimum", required: true }),
  col("THÀNH TIỀN CHO SỐ LƯỢNG BÁN ÍT NHẤT", "computed", { key: "totalEstimated", compute: minQtyTotal }),
  col("YÊU CẦU ĐẶT CỌC, KÝ QUỸ CHO SỐ LƯỢNG BÁN ÍT NHẤT", "money", { key: "depositRequirement", required: true }),
  col("SỐ TIỀN THANH TOÁN CÒN LẠI CHO SỐ LƯỢNG BÁN ÍT NHẤT", "computed", { key: "remainingPayment", compute: remaining(minQtyTotal) }),
  col(`${partyWord} MUA GỬI SỐ TIỀN CẦN THANH TOÁN CÒN LẠI CHO NỀN TẢNG`, "select", { key: "paymentViaPlatform", required: true, options: paymentTiming }),
  col(payRequestHeader || `THỜI GIAN NHIỀU NHẤT ĐỂ ${partyWord} MUA YÊU CẦU NỀN TẢNG THANH TOÁN CHÍNH THỨC CHO ${partyWord} BÁN SAU KHI NHẬN ĐƯỢC HÀNG`, "duration", {
    key: "buyerPaymentRequestDuration",
    required: true,
    note: payRequestNote,
  }),
]

// ---------- Các mẫu ----------
const GOODS_NEW = {
  id: "goods-new",
  sheet: "2",
  title: "HÀNG BÁN - HÀNG HÓA - MỚI",
  trustExtraPercent: 5,
  columns: [
    nameCol("TÊN HÀNG HÓA"),
    ...basicInfoCols,
    photoCol,
    videoCol,
    qualityCol(),
    col("BẢO HÀNH ĐỔI TRẢ", "duration", { key: "warrantyChangeDuration", required: true }),
    col("CHÍNH SÁCH BẢO HÀNH", "upload", { key: "warrantyPolicyFile", required: true }),
    col("BẢO HÀNH SỬA CHỮA", "days", { key: "warrantyRepairDays", required: true }),
    col("SỐ TIỀN GIỮ LẠI ĐỂ BẢO HÀNH SỬA CHỮA", "money", { key: "repairWarrantyRetentionAmount" }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ GIAO NHẬN HÀNG SAU KHI CHẤP NHẬN", "days", { key: "maxDeliveryDaysAfterAcceptance", required: true }),
    col("ĐỊA ĐIỂM GIAO HÀNG", "select", { key: "handoverLocation", required: true, options: WAREHOUSE_OPTIONS }),
    invoiceCol(),
    col("SỐ LƯỢNG CÓ", "number", { key: "quantityStock", required: true }),
    col("ĐƠN VỊ TÍNH", "text", { key: "unit", required: true }),
    ...minQtyPriceCols({ payRequestNote: "phải lớn hơn thời gian BẢO HÀNH ĐỔI TRẢ" }),
    noteCol(),
    ...autoPriceCols,
  ],
  // (25) cài đặt > số ngày bảo hành đổi trả (9)
  validateItem: (item) =>
    item.buyerPaymentRequestDuration && item.warrantyChangeDuration && durationSeconds(item.buyerPaymentRequestDuration) <= durationSeconds(item.warrantyChangeDuration)
      ? "Thời gian yêu cầu Nền tảng thanh toán phải lớn hơn thời gian BẢO HÀNH ĐỔI TRẢ"
      : "",
}

const GOODS_USED = {
  id: "goods-used",
  sheet: "3, 4",
  title: "HÀNG BÁN - HÀNG HÓA - CŨ / CHƯA SỬ DỤNG",
  trustExtraPercent: 5,
  columns: [
    nameCol("TÊN HÀNG HÓA"),
    ...basicInfoCols,
    photoCol,
    videoCol,
    qualityCol(),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ GIAO NHẬN HÀNG SAU KHI CHẤP NHẬN", "duration", { key: "deliveryDuration", required: true }),
    col("ĐỊA ĐIỂM GIAO HÀNG", "select", { key: "handoverLocation", required: true, options: WAREHOUSE_OPTIONS }),
    invoiceCol(),
    col("SỐ LƯỢNG CÓ", "number", { key: "quantityStock", required: true }),
    col("ĐƠN VỊ TÍNH", "text", { key: "unit", required: true }),
    ...minQtyPriceCols(),
    noteCol(),
    ...autoPriceCols,
  ],
}

const FOOD_DRINK = {
  id: "food-drink",
  sheet: "5, 6, 7, 8, 9, 10",
  title: "HÀNG BÁN - ĐỒ ĂN / ĐỒ UỐNG",
  trustExtraPercent: 5,
  // Mục 2: chọn ĐỒ ĂN / ĐỒ UỐNG + tải GIẤY CHỨNG NHẬN AN TOÀN VỆ SINH THỰC PHẨM (cạnh ô BÁN RIÊNG / BÁN TOÀN BỘ)
  postKindOptions: opts("ĐỒ ĂN", "ĐỒ UỐNG"),
  postFile: { key: "foodSafetyCertFile", label: "GIẤY CHỨNG NHẬN AN TOÀN VỆ SINH THỰC PHẨM", required: true },
  columns: [
    nameCol("TÊN ĐỒ ĂN / ĐỒ UỐNG"),
    ...basicInfoCols,
    photoCol,
    videoCol,
    qualityCol(),
    col("CHÍNH SÁCH ĐỔI, TRẢ", "textUpload", { key: "returnPolicyText", fileKey: "returnPolicyFile", required: true }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ GIAO NHẬN HÀNG SAU KHI CHẤP NHẬN", "duration", { key: "deliveryDuration", required: true }),
    col("ĐỊA ĐIỂM GIAO HÀNG", "select", { key: "handoverLocation", required: true, options: WAREHOUSE_OPTIONS }),
    invoiceCol(),
    col("SỐ LƯỢNG CÓ", "number", { key: "quantityStock", required: true }),
    col("ĐƠN VỊ TÍNH", "text", { key: "unit", required: true }),
    ...minQtyPriceCols({ payRequestHeader: "THỜI GIAN NHIỀU NHẤT ĐỂ NGƯỜI MUA YÊU CẦU NỀN TẢNG THANH TOÁN CHÍNH THỨC CHO NGƯỜI BÁN" }),
    noteCol(),
    ...autoPriceCols,
  ],
}

const landTotal = lineTotal("quantityStock")
const LAND_HOUSE = {
  id: "land-house",
  sheet: "11 … 17",
  title: "HÀNG BÁN - ĐẤT / NHÀ",
  trustExtraPercent: 2,
  addressLabel: "ĐỊA CHỈ ĐẤT / NHÀ",
  pitNote: "Nhà nước thu trực tiếp khi sang tên đổi chủ",
  fixedItemValues: { unit: "m2", procedureBy: "NGƯỜI BÁN", registrationFeeBy: "NGƯỜI MUA" },
  columns: [
    col("TÊN ĐẤT / TÊN NHÀ", "text", { key: "name", required: true }),
    col("MÃ SỐ", "text", { key: "model" }),
    col("HÌNH DẠNG", "text", { key: "shape" }),
    col("KÍCH THƯỚC", "text", { key: "size", required: true }),
    col("MÀU SẮC", "text", { key: "color" }),
    photoCol,
    videoCol,
    col("BẢN GỐC SỔ ĐỎ, THÔNG TIN QUY HOẠCH, VÀ CÁC GIẤY TỜ KHÁC LIÊN QUAN", "upload", { key: "qualityInfoFile", required: true }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ HAI BÊN KÝ HỢP ĐỒNG CÔNG CHỨNG CHỨNG THỰC SAU KHI CHẤP NHẬN", "duration", { key: "notarizeDuration", required: true }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ BÊN BÁN SANG TÊN ĐỔI CHỦ CHO BÊN MUA SAU KHI KÝ HỢP ĐỒNG CÔNG CHỨNG CHỨNG THỰC", "duration", { key: "transferDuration", required: true }),
    col("NGƯỜI THỰC HIỆN TẤT CẢ THỦ TỤC VÀ TRẢ CHI PHÍ", "fixed", { key: "procedureBy", required: true }),
    col("NGƯỜI TRẢ PHÍ TRƯỚC BẠ", "fixed", { key: "registrationFeeBy", required: true }),
    col("DIỆN TÍCH", "number", { key: "quantityStock", required: true, step: "any" }),
    col("ĐƠN VỊ TÍNH", "fixed", { key: "unit", required: true }),
    marketPriceCol(),
    askingPriceCol(),
    col("THÀNH TIỀN", "computed", { key: "totalEstimated", required: true, compute: landTotal }),
    col("YÊU CẦU ĐẶT CỌC, KÝ QUỸ TRƯỚC KHI KÝ HỢP ĐỒNG CÔNG CHỨNG CHỨNG THỰC", "money", { key: "depositRequirement", required: true }),
    col("SỐ TIỀN THANH TOÁN CÒN LẠI SAU KHI SANG TÊN ĐỔI CHỦ", "computed", { key: "remainingPayment", required: true, compute: remaining(landTotal) }),
    col("NGƯỜI MUA GỬI SỐ TIỀN CẦN THANH TOÁN CÒN LẠI CHO NỀN TẢNG", "select", { key: "paymentViaPlatform", required: true, options: LAND_PAYMENT_TIMING }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ NGƯỜI MUA YÊU CẦU NỀN TẢNG THANH TOÁN CHÍNH THỨC CHO NGƯỜI BÁN SAU KHI SANG TÊN ĐỔI CHỦ", "duration", { key: "buyerPaymentRequestDuration", required: true }),
    noteCol("GHI CHÚ VỀ ĐẤT (NHÀ) VÀ KHÁC"),
    ...autoPriceCols,
  ],
}

const vehicleIdentityCols = ({ plate = true, chassisRequired = true, sizeRequired = false } = {}) => [
  col("KIỂU, MẪU", "text", { key: "model", required: true }),
  ...(plate ? [col("BIỂN SỐ ĐĂNG KÝ", "text", { key: "plateNumber" })] : []),
  col("SỐ KHUNG", "text", { key: "chassisNumber", required: chassisRequired }),
  col("SỐ MÁY", "text", { key: "engineNumber", required: chassisRequired }),
  col("KÍCH THƯỚC", "text", { key: "size", required: sizeRequired }),
  col("MÀU SẮC", "text", { key: "color", required: true }),
]

const vehicleQtyTotal = lineTotal("quantityStock")
const VEHICLE_SCRAP = {
  id: "vehicle-scrap",
  sheet: "18",
  title: "HÀNG BÁN - PHƯƠNG TIỆN - PHẾ LIỆU",
  trustExtraPercent: 2,
  showSurveyHold: true,
  fixedItemValues: { handoverLocation: "KHO BÊN BÁN" },
  columns: [
    nameCol("TÊN PHƯƠNG TIỆN PHẾ LIỆU"),
    ...vehicleIdentityCols(),
    photoCol,
    videoCol,
    col("HỒ SƠ PHƯƠNG TIỆN", "upload", { key: "qualityInfoFile", required: true }),
    col("GIẤY CHỨNG NHẬN THU HỒI ĐĂNG KÝ VÀ BIỂN SỐ PHƯƠNG TIỆN", "upload", { key: "plateRevocationFile" }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ GIAO NHẬN HÀNG SAU KHI CHẤP NHẬN", "duration", { key: "deliveryDuration", required: true }),
    col("ĐỊA ĐIỂM GIAO HÀNG", "fixed", { key: "handoverLocation", required: true }),
    invoiceCol(),
    col("SỐ LƯỢNG", "number", { key: "quantityStock", required: true }),
    col("ĐƠN VỊ TÍNH", "text", { key: "unit", required: true }),
    marketPriceCol(),
    askingPriceCol(),
    col("THÀNH TIỀN", "computed", { key: "totalEstimated", compute: vehicleQtyTotal }),
    col("YÊU CẦU ĐẶT CỌC, KÝ QUỸ", "money", { key: "depositRequirement", required: true }),
    col("SỐ TIỀN CÒN LẠI CẦN THANH TOÁN", "computed", { key: "remainingPayment", required: true, compute: remaining(vehicleQtyTotal) }),
    noteCol(),
    ...autoPriceCols,
  ],
}

const VEHICLE_NEW = {
  id: "vehicle-new",
  sheet: "19",
  title: "HÀNG BÁN - PHƯƠNG TIỆN - MỚI",
  trustExtraPercent: 2,
  enterpriseOnly: true,
  tax: { vatPercent: 0, pitPercent: 0 },
  columns: [
    nameCol("TÊN PHƯƠNG TIỆN"),
    ...vehicleIdentityCols({ plate: false, chassisRequired: false }),
    photoCol,
    videoCol,
    col("CHẤT LƯỢNG, XUẤT XỨ HÀNG HÓA", "upload", { key: "qualityInfoFile", required: true }),
    col("BẢO HÀNH ĐỔI TRẢ", "duration", { key: "warrantyChangeDuration", required: true }),
    col("CHÍNH SÁCH BẢO HÀNH", "upload", { key: "warrantyPolicyFile", required: true }),
    col("BẢO HÀNH SỬA CHỮA", "days", { key: "warrantyRepairDays", required: true }),
    col("SỐ TIỀN GIỮ LẠI ĐỂ BẢO HÀNH SỬA CHỮA", "money", { key: "repairWarrantyRetentionAmount" }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ BÊN BÁN THÔNG BÁO SẴN SÀNG BÀN GIAO PHƯƠNG TIỆN CHO BÊN MUA SAU KHI XÁC NHẬN", "duration", { key: "readyNoticeDuration", required: true }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ BÊN BÁN BÀN GIAO PHƯƠNG TIỆN SAU KHI BÊN MUA GỬI TOÀN BỘ TIỀN HÀNG CHO NỀN TẢNG", "duration", { key: "handoverDuration", required: true }),
    col("ĐỊA ĐIỂM GIAO HÀNG", "select", { key: "handoverLocation", required: true, options: WAREHOUSE_PARTY_OPTIONS }),
    invoiceCol(true),
    col("SỐ LƯỢNG", "number", { key: "quantityStock", required: true }),
    col("ĐƠN VỊ TÍNH", "text", { key: "unit", required: true }),
    ...minQtyPriceCols({
      marketHeader: "ĐƠN GIÁ LĂN BÁNH THỊ TRƯỜNG ĐÃ BAO GỒM TIỀN THUẾ",
      askingHeader: "ĐƠN GIÁ LĂN BÁNH MONG MUỐN ĐÃ BAO GỒM TIỀN THUẾ",
      partyWord: "BÊN",
      paymentTiming: VEHICLE_PAYMENT_TIMING,
      payRequestHeader: "THỜI GIAN NHIỀU NHẤT ĐỂ BÊN MUA YÊU CẦU NỀN TẢNG THANH TOÁN TOÀN BỘ CHÍNH THỨC CHO BÊN BÁN SAU KHI NHẬN ĐƯỢC PHƯƠNG TIỆN",
    }),
    noteCol(),
    ...autoPriceCols,
  ],
}

const VEHICLE_USED = {
  id: "vehicle-used",
  sheet: "20, 21",
  title: "HÀNG BÁN - PHƯƠNG TIỆN - CŨ / CHƯA SỬ DỤNG",
  trustExtraPercent: 2,
  tax: { vatPercent: 0, pitPercent: 0 },
  columns: [
    nameCol("TÊN PHƯƠNG TIỆN"),
    ...vehicleIdentityCols({ sizeRequired: true }),
    photoCol,
    videoCol,
    col("CHẤT LƯỢNG, HỒ SƠ PHƯƠNG TIỆN, THU HỒI BIỂN SỐ", "upload", { key: "qualityInfoFile", required: true }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ BÊN BÁN THÔNG BÁO SẴN SÀNG BÀN GIAO PHƯƠNG TIỆN CHO BÊN MUA SAU KHI XÁC NHẬN", "duration", { key: "readyNoticeDuration", required: true }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ BÊN BÁN BÀN GIAO PHƯƠNG TIỆN SAU KHI BÊN MUA GỬI TOÀN BỘ TIỀN HÀNG CHO NỀN TẢNG", "duration", { key: "handoverDuration", required: true }),
    col("ĐỊA ĐIỂM GIAO HÀNG", "select", { key: "handoverLocation", required: true, options: WAREHOUSE_PARTY_OPTIONS }),
    invoiceCol(),
    col("SỐ LƯỢNG", "number", { key: "quantityStock", required: true }),
    col("ĐƠN VỊ TÍNH", "text", { key: "unit", required: true }),
    marketPriceCol(),
    askingPriceCol(),
    col("YÊU CẦU ĐẶT CỌC, KÝ QUỸ", "money", { key: "depositRequirement", required: true }),
    col("SỐ TIỀN THANH TOÁN CÒN LẠI", "computed", { key: "remainingPayment", required: true, compute: remaining(vehicleQtyTotal) }),
    col("BÊN MUA GỬI SỐ TIỀN CẦN THANH TOÁN CÒN LẠI CHO NỀN TẢNG", "select", { key: "paymentViaPlatform", required: true, options: VEHICLE_PAYMENT_TIMING }),
    col("THỜI GIAN NHIỀU NHẤT ĐỂ BÊN MUA YÊU CẦU NỀN TẢNG THANH TOÁN TOÀN BỘ CHÍNH THỨC CHO BÊN BÁN SAU KHI NHẬN ĐƯỢC PHƯƠNG TIỆN", "duration", { key: "buyerPaymentRequestDuration", required: true }),
    noteCol(),
    ...autoPriceCols,
  ],
  // Không có cột THÀNH TIỀN trong sheet nhưng vẫn cần tổng giá trị để tính ký quỹ ủy thác
  itemTotal: vehicleQtyTotal,
}

export const SALE_POST_TEMPLATES = { GOODS_NEW, GOODS_USED, FOOD_DRINK, LAND_HOUSE, VEHICLE_SCRAP, VEHICLE_NEW, VEHICLE_USED }

// Chọn mẫu theo bộ lọc mục 1 (DANH MỤC / PHÂN LOẠI / TÌNH TRẠNG). null = không có mẫu riêng.
export const getSalePostTemplate = (categoryEn, subEn, conditionEn) => {
  if (categoryEn !== "SALE" || !subEn || !conditionEn) return null
  switch (subEn) {
    // XUẤT KHẨU dùng chung mẫu HÀNG HÓA (cùng tình trạng); đồng tiền theo quy tắc xuất khẩu (DNT-261)
    case "GOODS":
    case "EXPORT":
      if (conditionEn === "NEW") return GOODS_NEW
      if (conditionEn === "OLD" || conditionEn === "UNUSED") return GOODS_USED
      return null // PHẾ LIỆU -> mẫu riêng (ScrapSaleProductGrid)
    case "FOOD_DRINK":
      return FOOD_DRINK
    case "LAND":
    case "HOUSE":
      return LAND_HOUSE
    case "VEHICLE":
      if (conditionEn === "SCRAP") return VEHICLE_SCRAP
      if (conditionEn === "NEW") return VEHICLE_NEW
      if (conditionEn === "OLD" || conditionEn === "UNUSED") return VEHICLE_USED
      return null
    default:
      return null
  }
}

// ---------- Dòng hàng hóa ----------
const FILE_TYPES = new Set(["photo", "video", "upload"])

export const emptyTemplateItem = (template, id) => {
  // askingCurrency để trống: lấy đồng tiền mặc định của bài đăng (DNT-261)
  const item = { id, templateId: template.id, askingCurrency: "" }
  template.columns.forEach((c) => {
    if (c.type === "computed" || c.type === "invoice") return
    item[c.key] = FILE_TYPES.has(c.type) ? null : c.type === "select" ? c.options[0].value : ""
    if (c.type === "textUpload") item[c.fileKey] = null
  })
  return { ...item, ...(template.fixedItemValues || {}) }
}

// Tổng giá trị một dòng (dùng cho ký quỹ ủy thác)
export const templateItemTotal = (template, item) => {
  if (template.itemTotal) return template.itemTotal(item)
  const totalCol = template.columns.find((c) => c.key === "totalEstimated")
  return totalCol ? totalCol.compute(item) : 0
}

// Giá trị gửi lên API: điền cột tính toán + giá trị cố định
export const templateItemPayload = (template, item, invoiceType) => {
  const out = { ...item, ...(template.fixedItemValues || {}) }
  template.columns.forEach((c) => {
    if (c.type === "computed") out[c.key] = c.compute(item)
  })
  if (template.columns.some((c) => c.type === "invoice")) out.invoiceType = invoiceType
  if (!("totalEstimated" in out)) out.totalEstimated = templateItemTotal(template, item)
  return out
}

const isEmpty = (v) => v === "" || v === null || v === undefined

// Danh sách cột bắt buộc còn thiếu của một dòng (bỏ qua cột tự tính / cố định)
export const missingTemplateFields = (template, item) =>
  template.columns
    .map((c, idx) => ({ c, idx }))
    .filter(({ c }) => c.required && !["computed", "fixed", "invoice"].includes(c.type))
    .filter(({ c }) => (c.type === "textUpload" ? isEmpty(item[c.key]) && !item[c.fileKey] : isEmpty(item[c.key])))
    .map(({ c, idx }) => `(${idx + 1}) ${c.header}`)

// KÝ QUỸ ủy thác: lớn hơn 10% tổng giá trị bài đăng, hoặc bằng tổng yêu cầu đặt cọc nếu nó lớn hơn 10% (và < 100 triệu)
// Ký quỹ trừ từ VÍ nên tính bằng D: quy đổi từng dòng từ đồng tiền của dòng (askingCurrency) sang D
export const TRUST_DEPOSIT_CAP = 100000000
export const templateMinTrustDeposit = (template, items) => {
  const total = items.reduce((sum, it) => sum + toD(templateItemTotal(template, it), it.askingCurrency), 0)
  const totalDeposit = items.reduce((sum, it) => sum + toD(it.depositRequirement, it.askingCurrency), 0)
  return Math.min(Math.max(total * 0.1, totalDeposit), TRUST_DEPOSIT_CAP)
}


// ---------- Mẫu PHẾ LIỆU (mẫu 1) — chỉ dùng để HIỂN THỊ ở trang 6 - CHI TIẾT HÀNG HÓA ----------
// Bố cục giống ScrapSaleProductGrid: 1 LẦN (sheet "...PHẾ LIỆU 1") và 1 NĂM (sheet "...PHẾ LI (2)").
const scrapTotal = lineTotal("quantityEstimated")
const scrapHead = (yearly) => [
  nameCol("TÊN PHẾ LIỆU"),
  ...basicInfoCols,
  photoCol,
  videoCol,
  qualityCol(),
  col("THỜI LƯỢNG THỰC HIỆN", "fixed", { key: "contractDurationMultiplicity", required: true, format: (v) => (v === "one-year" ? "1 NĂM" : "1 LẦN") }),
  col(yearly ? "THỜI GIAN NHIỀU NHẤT ĐỂ GIAO NHẬN HÀNG LẦN ĐẦU SAU KHI CHẤP NHẬN" : "THỜI GIAN NHIỀU NHẤT ĐỂ GIAO NHẬN HÀNG SAU KHI CHẤP NHẬN", "days", { key: "maxDeliveryDaysAfterAcceptance", required: true }),
  col("ĐỊA ĐIỂM GIAO HÀNG", "fixed", { key: "handoverLocation", required: true }),
  invoiceCol(),
]

export const SCRAP_DETAIL_TEMPLATES = {
  ONE_TIME: {
    id: "scrap-one-time",
    columns: [
      ...scrapHead(false),
      col("SỐ LƯỢNG ƯỚC LƯỢNG", "number", { key: "quantityEstimated", required: true }),
      col("ĐƠN VỊ TÍNH", "text", { key: "unit", required: true }),
      marketPriceCol(),
      askingPriceCol(),
      col("TỔNG THÀNH TIỀN ƯỚC TÍNH", "computed", { key: "totalEstimated", compute: scrapTotal }),
      col("YÊU CẦU ĐẶT CỌC, KÝ QUỸ", "money", { key: "depositRequirement", required: true }),
      col("TỔNG THÀNH TIỀN ƯỚC TÍNH CÒN LẠI CẦN THANH TOÁN", "computed", { key: "remainingPayment", required: true, compute: remaining(scrapTotal) }),
      noteCol(),
      ...autoPriceCols,
    ],
  },
  ONE_YEAR: {
    id: "scrap-one-year",
    columns: [
      ...scrapHead(true),
      col("SỐ LƯỢNG TỒN KHO", "number", { key: "quantityStock", required: true }),
      col("SỐ LƯỢNG HÀNG THÁNG", "number", { key: "quantityMonthly", required: true }),
      col("ĐƠN VỊ TÍNH", "text", { key: "unit", required: true }),
      marketPriceCol(),
      askingPriceCol(),
      col("YÊU CẦU ĐẶT CỌC, KÝ QUỸ CHO HỢP ĐỒNG", "money", { key: "depositRequirement", required: true }),
      noteCol(),
      ...autoPriceCols,
    ],
  },
}

// Mẫu để hiển thị một bài đăng đã lưu (null = bài đăng cũ, dùng bảng mặc định)
export const getDetailTemplate = (product, items = []) => {
  const listing = String(product.listingType || "").toUpperCase()
  const sub = String(product.categoryType || "").toUpperCase()
  const cond = String(product.conditionType || "").toUpperCase()
  if (listing === "SALE" && sub === "GOODS" && cond === "SCRAP") {
    return items[0]?.contractDurationMultiplicity === "one-year" ? SCRAP_DETAIL_TEMPLATES.ONE_YEAR : SCRAP_DETAIL_TEMPLATES.ONE_TIME
  }
  // Trang chi tiết chưa cập nhật cho bài XUẤT KHẨU theo mẫu (DNT-261): giữ bảng mặc định như trước
  if (sub === "EXPORT") return null
  return getSalePostTemplate(listing, sub, cond)
}
