"use client";
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from '@/lib/router-compat';
import { useTranslation } from "react-i18next";
import "../styles/Login.css";
import { useParams } from '@/lib/router-compat';
import { getProductById, updateProductPriceInfo } from "../services/productService";
import { getMediaUrl } from "../services/videoService";
import {
  Home as HomeIcon,
  KeyboardIcon as KeyboardIcon,
  Bell as BellIcon,
  BellOff as BellOffIcon,
  QrCode as QrCodeIcon,
  ShoppingBasket as BasketIcon,
  Forward as ShareIcon,
  ThumbsUp as ThumbsUpIcon,
  ThumbsDown as ThumbsDownIcon,
} from "lucide-react";
import ProductGrid from "../components/ProductGrid";
import GoodsDetailGrid from "../components/GoodsDetailGrid";
import OtpModal from "../components/molecules/OtpModal";
import { findCategoryLabel, findSubCategoryLabel, findConditionLabel, getCategory, getSubCategory, getCondition } from "../constants/filterConstants";
import { getDetailTemplate } from "../utils/salePostTemplates";
import { SALE_MODES } from "../utils/scrapSalePost";
import { toNumber } from "../utils/currency";

// Trang 6 - CHI TIẾT HÀNG HÓA (theo file "6. 01_10_2026.pdf"):
// AVT - tên thành viên + chuông theo dõi, bộ lọc, ID + giỏ hàng + % tiếp thị liên kết, bảng thông số bài đăng
// với cột ĐẶT ĐƠN GIÁ, thời gian duyệt giá / địa chỉ / phạm vi / kết thúc (đếm ngược), NỀN TẢNG LÀM - NGƯỜI ĐĂNG BÀI,
// thích / không thích, các nhận xét và GỬI YÊU CẦU (nhập OTP).

// API mới (Next) trả cột snake_case, API cũ (Strapi) trả camelCase -> chuẩn hóa về camelCase
const camel = (key) => key.replace(/_([a-z0-9])/g, (_m, c) => c.toUpperCase());
const camelize = (obj) => {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj;
  const flat = { id: obj.id, documentId: obj.documentId, ...(obj.attributes || obj) };
  return Object.fromEntries(Object.entries(flat).map(([k, v]) => [camel(k), v]));
};

const normalizeItems = (product) => {
  const raw = product.productItems;
  if (Array.isArray(raw)) return raw.map(camelize);
  if (Array.isArray(raw?.data)) return raw.data.map(camelize);
  return [];
};

const readList = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
};
const writeList = (key, list) => {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    /* bộ nhớ trình duyệt không khả dụng */
  }
};

const pad = (n) => String(n).padStart(2, "0");
const formatDateTime = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

// Đếm ngược tới thời gian kết thúc bài đăng
function useCountdown(endValue) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endValue) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endValue]);
  if (!endValue) return null;
  const end = new Date(endValue).getTime();
  if (Number.isNaN(end)) return null;
  const left = Math.max(0, Math.floor((end - now) / 1000));
  return { days: Math.floor(left / 86400), hours: Math.floor((left % 86400) / 3600), minutes: Math.floor((left % 3600) / 60), seconds: left % 60, ended: left === 0 };
}

function OpenButton({ url, onClick }) {
  const cls = "bg-gray-200 text-black px-3 py-1 rounded text-sm whitespace-nowrap";
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} hover:bg-gray-300`}>(mở xem)</button>;
  if (url) return <a href={url} target="_blank" rel="noreferrer" className={`${cls} hover:bg-gray-300`}>(mở xem)</a>;
  return <button type="button" disabled className={`${cls} opacity-50 cursor-not-allowed`} title="Chưa có nội dung">(mở xem)</button>;
}

export default function DetailOfGoodsPage() {
  const { t, i18n } = useTranslation();
  const isVi = (i18n.language || "vi").toLowerCase().startsWith("vi");
  const [color, setColor] = useState(localStorage.getItem("selectedColor"));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const navigate = useNavigate();
  const { id } = useParams();
  const [product, setProduct] = useState({});
  const [bids, setBids] = useState({});
  const [otpOpen, setOtpOpen] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [showComments, setShowComments] = useState(false);
  const [reaction, setReaction] = useState(null); // "like" | "dislike" | null
  // Thay đổi danh sách lưu trên thiết bị (theo dõi / đăng ký khảo sát) -> đọc lại
  const [, setStoreVersion] = useState(0);

  const handleChangeColor = (e) => {
    const newColor = e.target.value;
    setColor(newColor);
    localStorage.setItem("selectedColor", newColor);
  };

  useEffect(() => {
    document.getElementById("root").style.backgroundColor = color;
    setUser(localStorage.getItem("authToken"));
  }, [color]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getProductById(id);
        if (active) setProduct(camelize(response.data?.data || {}) || {});
      } catch (err) {
        console.error("Error fetching product details:", err);
        if (active) setError(err.message || "Error fetching product details");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const items = useMemo(() => normalizeItems(product), [product]);
  const template = useMemo(() => getDetailTemplate(product, items), [product, items]);
  const poster = product.poster || null;
  const posterKey = poster?.documentId || poster?.id;
  const productKey = product.documentId || product.id || id;

  // Trạng thái theo dõi người đăng / đăng ký khảo sát (lưu trên thiết bị)
  const followed = Boolean(posterKey) && readList("followedPosters").includes(posterKey);
  const surveyRegistered = Boolean(productKey) && readList("surveyRegistrations").includes(productKey);

  const countdown = useCountdown(product.endPostDate || product.endPostTime);

  // ---------- ID: năm - quốc gia - mã danh mục - mã phân loại - mã tình trạng - số thứ tự - tên ----------
  const listing = String(product.listingType || "").toUpperCase();
  const sub = String(product.categoryType || "").toUpperCase();
  const cond = String(product.conditionType || "").toUpperCase();
  const firstItem = items[0] || {};
  const isYearly = firstItem.contractDurationMultiplicity === "one-year";
  const displayId = (() => {
    if (product.customId) return product.customId;
    const codes = [getCategory(listing)?.code, getSubCategory(listing, sub)?.code, getCondition(listing, sub, cond)?.code].filter(Boolean);
    if (!codes.length || !product.id) return product.documentId || product.id || "";
    const year = product.createdAt ? new Date(product.createdAt).getFullYear() : "";
    const seq = `${isYearly ? 2 : 1}${String(product.id).padStart(3, "0")}`;
    return [year, product.nation || "", ...codes, seq].filter((p) => p !== "").join("-");
  })();
  const displayName = firstItem.name || "";

  const labelOf = (finder, value) => {
    const found = finder(value);
    return found ? (isVi ? found.vi : found.en) : value;
  };

  const productAddress = product.goodsAddress || product.address || product.province || "";
  const goodsLat = product.goodsLat ?? product.lat ?? product.latitude;
  const goodsLng = product.goodsLng ?? product.lng ?? product.longitude;
  const hasGoodsCoordinates = goodsLat !== undefined && goodsLat !== null && goodsLat !== "" && goodsLng !== undefined && goodsLng !== null && goodsLng !== "";
  const saleModeLabel = SALE_MODES.find((m) => m.value === product.saleMode)?.label;
  const scopeLabel = !product.geographicScope || product.geographicScope === "ALL" ? "Tất cả" : product.geographicScope;
  const affiliatePercent = product.affiliateFeePercent;

  const toggleFollow = () => {
    if (!posterKey) return;
    const list = readList("followedPosters");
    const next = list.includes(posterKey) ? list.filter((k) => k !== posterKey) : [...list, posterKey];
    writeList("followedPosters", next);
    setStoreVersion((v) => v + 1);
  };

  const addToBasket = () => {
    const list = readList("goodsBasket");
    if (!list.includes(productKey)) writeList("goodsBasket", [...list, productKey]);
    setMessage({ type: "ok", text: "Đã thêm bài đăng vào giỏ hàng." });
  };

  const shareLink = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: displayName || displayId, url });
      else await navigator.clipboard.writeText(url);
      setMessage({ type: "ok", text: "Đã sao chép liên kết chia sẻ." });
    } catch {
      /* người dùng hủy chia sẻ */
    }
  };

  // KHẢO SÁT THỰC TẾ: đăng ký tham gia (trừ 50.000 D từ VÍ, hoàn lại khi bên đăng bài xác nhận có đến khảo sát)
  const registerSurvey = () => {
    if (surveyRegistered) return;
    if (!user) {
      navigate("/login");
      return;
    }
    if (!window.confirm("Đăng ký tham gia KHẢO SÁT THỰC TẾ hàng hóa của bài đăng này?\nTrừ 50.000 D từ tài khoản VÍ và được trả lại nếu bên đăng bài xác nhận bạn có đến khảo sát.")) return;
    writeList("surveyRegistrations", [...readList("surveyRegistrations"), productKey]);
    setStoreVersion((v) => v + 1);
  };

  // ---------- GỬI YÊU CẦU: kiểm tra đơn giá đặt rồi nhập OTP ----------
  const handleSendRequest = () => {
    setMessage({ type: "", text: "" });
    if (!user) {
      navigate("/login");
      return;
    }
    if (template && !items.some((it) => toNumber(bids[it.id]) > 0)) {
      setMessage({ type: "error", text: "Vui lòng nhập ĐẶT ĐƠN GIÁ cho ít nhất một mục." });
      return;
    }
    setOtpOpen(true);
  };

  const submitRequest = async () => {
    setOtpOpen(false);
    try {
      const bidItems = items.filter((it) => toNumber(bids[it.id]) > 0);
      for (const item of bidItems) {
        await updateProductPriceInfo(productKey, user, {
          itemId: item.id,
          setPrice: bids[item.id],
          depositRequirement: item.depositRequirement || "0",
        });
      }
      setMessage({ type: "ok", text: "Đã gửi yêu cầu đặt đơn giá." });
    } catch (err) {
      setMessage({ type: "error", text: err.message || "Gửi yêu cầu thất bại" });
    }
  };

  const likeCount = toNumber(product.likeCount ?? product.likes) + (reaction === "like" ? 1 : 0);
  const dislikeCount = toNumber(product.dislikeCount ?? product.dislikes) + (reaction === "dislike" ? 1 : 0);
  const comments = Array.isArray(product.comments) ? product.comments : [];

  const platformRows = [
    {
      label: "KHẢO SÁT THỰC TẾ",
      extra: (
        <button type="button" onClick={registerSurvey} className={`border-2 border-red-600 px-2 py-0.5 font-bold text-sm ${surveyRegistered ? "bg-red-600 text-white" : "text-red-600 hover:bg-red-50"}`}>
          {surveyRegistered ? "ĐÃ ĐĂNG KÝ" : "ĐĂNG KÝ"}
        </button>
      ),
      url: getMediaUrl(product.surveyReportFile),
      time: formatDateTime(product.onsiteSurveyTime),
    },
    { label: "LIVESTREAM", onClick: () => navigate(`/ai-live/video-goods/${productKey}`) },
    { label: "QUẢNG CÁO", url: getMediaUrl(product.regProductAdCompanyProfile) },
    { label: "THƯƠNG HIỆU NGƯỜI ĐĂNG BÀI", url: getMediaUrl(product.regPersonalBrandProductProfile) },
  ];
  const posterRows = [
    { label: "XÁC MINH TRỰC TUYẾN", url: getMediaUrl(product.verificationVideoFile), time: formatDateTime(product.onlineVerificationTime) },
    { label: "LIVESTREAM", url: getMediaUrl(product.livestreamVideoFile) },
    { label: "QUẢNG CÁO", url: getMediaUrl(product.advertisingVideoFile) },
    { label: "THƯƠNG HIỆU BẢN THÂN", url: getMediaUrl(product.regPersonalBrandCertFile) },
  ];

  const serviceColumn = (title, rows) => (
    <div className="p-3">
      <div className="text-red-600 font-medium mb-1">{title}</div>
      <div className="space-y-2 pl-4 sm:pl-10">
        {rows.map((row) => (
          <div key={row.label} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <div className="flex items-center gap-2 text-red-600">
              <span>{row.label}</span>
              {row.extra}
            </div>
            <OpenButton url={row.url} onClick={row.onClick} />
            <div className="text-sm">{row.time || ""}</div>
          </div>
        ))}
      </div>
    </div>
  );

  const posterName = poster?.fullName || poster?.full_name || poster?.username || "";

  return (
    <div className="min-h-screen w-full">
      <div className="bg-transparent p-4 w-full">
        {/* Header with Navigation */}
        <div className="flex items-center justify-between relative mb-2">
          <button className="text-red-600 hover:text-red-800 relative" onClick={() => navigate("/")}>
            <HomeIcon size={28} />
          </button>
          <div className="text-center relative flex-1 flex items-center justify-center gap-2">
            <input type="color" value={color} onChange={handleChangeColor} className="w-10 h-8 cursor-pointer" />
            <h1 className="text-3xl font-bold text-black relative inline-block">6 - {t('detailOfGoods.title')}</h1>
          </div>
          <button className="text-red-600 hover:text-red-800" onClick={() => navigate("/admin-control")}>
            <KeyboardIcon size={28} />
          </button>
        </div>

        {/* AVT - TÊN THÀNH VIÊN (chủ bài đăng): ấn AVT vào Ai LIVE của họ, ấn chuông để nhận / tắt thông báo bài đăng mới */}
        <div className="flex items-center gap-2 mb-2">
          <button
            type="button"
            onClick={() => posterKey && navigate(`/ai-live?poster=${encodeURIComponent(posterKey)}`)}
            className="flex items-center gap-2 text-red-600 font-bold hover:underline"
            title="Vào Ai LIVE của người đăng bài"
          >
            {getMediaUrl(poster?.avt) ? (
              <img src={getMediaUrl(poster.avt)} alt={posterName} className="w-8 h-8 rounded-full object-cover border border-red-600" />
            ) : (
              <span className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center text-sm">{(posterName || "?").charAt(0).toUpperCase()}</span>
            )}
            <span>{posterName || "THÀNH VIÊN"}</span>
          </button>
          <button
            type="button"
            onClick={toggleFollow}
            disabled={!posterKey}
            aria-pressed={followed}
            title={followed ? "Bỏ nhận thông báo khi người này đăng bài mới" : "Nhận thông báo khi người này đăng bài mới"}
            className={followed ? "text-black" : "text-gray-400 hover:text-black"}
          >
            {followed ? <BellIcon size={20} fill="currentColor" /> : <BellOffIcon size={20} />}
          </button>
        </div>

        {/* Bộ lọc của bài đăng */}
        <div className="grid grid-cols-5 gap-2">
          {[
            [product.listingType, findCategoryLabel],
            [product.categoryType, findSubCategoryLabel],
            [product.conditionType, findConditionLabel],
          ].map(([value, finder], idx) => (
            <select key={idx} className="w-full p-2 border border-gray-300" value={value || ""} disabled>
              <option value="">{t('detailOfGoods.selectType')}</option>
              {value && <option value={value}>{labelOf(finder, value)}</option>}
            </select>
          ))}
          <select className="w-full p-2 border border-gray-300" disabled value={product.nation || ""}>
            <option value="">{t('detailOfGoods.selectCountry')}</option>
            {product.nation && <option value={product.nation}>{product.nation}</option>}
          </select>
          <select className="w-full p-2 border border-gray-300" disabled value={product.province || ""}>
            <option value="">{t('detailOfGoods.all', 'TẤT CẢ')}</option>
            {product.province && <option value={product.province}>{product.province}</option>}
          </select>
        </div>

        {/* ID + giỏ hàng + chia sẻ (% phí tiếp thị liên kết) */}
        <div className="flex items-center gap-2 py-2">
          <QrCodeIcon size={20} className="text-blue-600 shrink-0" />
          <span className="font-bold">ID:</span>
          <span className="flex-1 font-bold text-red-600 break-all">
            {displayId}
            {displayName ? ` - ${displayName}` : ""}
          </span>
          <button type="button" onClick={addToBasket} className="text-blue-700 hover:text-blue-900" title="Thêm vào giỏ hàng">
            <BasketIcon size={26} />
          </button>
          <button type="button" onClick={shareLink} className="flex items-center gap-1 text-red-600 text-sm hover:underline" title="Chia sẻ (phí tiếp thị liên kết)">
            <ShareIcon size={18} />
            {affiliatePercent !== undefined && affiliatePercent !== null && affiliatePercent !== "" ? `${affiliatePercent}%` : ""}
          </button>
        </div>

        {loading && <div className="p-2 text-center text-sm">{t("common.loading", "Đang tải...")}</div>}
        {error && <div className="p-2 text-center text-sm text-red-600">{error}</div>}

        {/* Bảng thông số bài đăng */}
        {!loading && (template && items.length ? (
          <GoodsDetailGrid template={template} items={items} bids={bids} onBidChange={(itemId, value) => setBids((prev) => ({ ...prev, [itemId]: value }))} />
        ) : (
          <ProductGrid products={items.length ? items : [product]} readOnly={true} />
        ))}

        {/* BÁN RIÊNG TỪNG MỤC / BÁN TOÀN BỘ BÀI ĐĂNG */}
        {saleModeLabel && <div className="font-bold py-2">{saleModeLabel}</div>}

        {/* Thời gian duyệt giá, địa chỉ, phạm vi, kết thúc */}
        <div className="w-full border border-gray-300 mt-2 divide-y divide-gray-300 bg-white/40">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)]">
            <div className="p-2 font-bold border-r border-gray-300">{t('detailOfGoods.timeReviewPrice')}:</div>
            <div className="p-2 text-center italic">{product.priceReviewTime || ""}</div>
            <div />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)]">
            <div className="p-2 font-bold border-r border-gray-300">{t('detailOfGoods.goodsAddress')}:</div>
            <div className="p-2 text-center">{productAddress}</div>
            <div className="p-2 text-center border-l border-gray-300">
              {hasGoodsCoordinates ? (
                <div className="flex flex-col items-center gap-1">
                  <iframe title="Google Maps" width="100%" height="120" loading="lazy" style={{ border: 0 }} src={`https://maps.google.com/maps?q=${goodsLat},${goodsLng}&z=16&output=embed`} />
                  <a href={`https://www.google.com/maps/search/?api=1&query=${goodsLat},${goodsLng}`} target="_blank" rel="noreferrer" className="text-blue-600 text-xs underline">Mở Google Maps</a>
                </div>
              ) : (
                "#Map#"
              )}
            </div>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)]">
            <div className="p-2 font-bold border-r border-gray-300">PHẠM VI ĐỊA LÝ ÁP DỤNG</div>
            <div className="p-2 flex flex-wrap items-center justify-center gap-2 col-span-2 sm:col-span-1">
              <span className="border-2 border-black px-4 py-0.5 min-w-28 text-center">{product.nation || "—"}</span>
              <span className="border-2 border-black px-4 py-0.5 min-w-28 text-center font-bold">{scopeLabel}</span>
            </div>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)]">
            <div className="p-2 font-bold border-r border-gray-300">{t('detailOfGoods.endTime')}:</div>
            <div className="p-2 text-center">{formatDateTime(product.endPostDate || product.endPostTime)}</div>
            <div className="p-2 text-center text-red-600 border-l border-gray-300">
              {countdown
                ? countdown.ended
                  ? "Đã kết thúc"
                  : `Còn lại ${countdown.days} ngày ${countdown.hours} giờ ${countdown.minutes} phút ${countdown.seconds} giây`
                : ""}
            </div>
          </div>
        </div>

        {/* NỀN TẢNG LÀM / NGƯỜI ĐĂNG BÀI (cuối bài đăng chi tiết) */}
        <div className="w-full border border-gray-300 mt-4 grid grid-cols-1 md:grid-cols-2 md:divide-x divide-gray-300 bg-white/40">
          {serviceColumn("NỀN TẢNG LÀM:", platformRows)}
          {serviceColumn("NGƯỜI ĐĂNG BÀI:", posterRows)}
        </div>

        {/* Thích / không thích + CÁC NHẬN XÉT */}
        <div className="mt-4">
          <div className="flex items-start gap-6">
            <button type="button" onClick={() => setReaction((r) => (r === "like" ? null : "like"))} aria-pressed={reaction === "like"} className={`relative ${reaction === "like" ? "text-blue-600" : ""}`}>
              <ThumbsUpIcon size={28} />
              <span className="absolute -top-3 left-7 text-red-600 font-bold text-sm">{likeCount}</span>
            </button>
            <button type="button" onClick={() => setReaction((r) => (r === "dislike" ? null : "dislike"))} aria-pressed={reaction === "dislike"} className={`relative ${reaction === "dislike" ? "text-blue-600" : ""}`}>
              <ThumbsDownIcon size={28} />
              <span className="absolute top-5 left-7 text-red-600 font-bold text-sm">{dislikeCount}</span>
            </button>
          </div>
          <button type="button" onClick={() => setShowComments((v) => !v)} className="mt-3 font-bold text-left" aria-expanded={showComments}>
            CÁC NHẬN XÉT {showComments ? "▲" : "▼"}
          </button>
          {showComments && (
            <div className="mt-1 space-y-1 text-sm">
              {comments.length === 0 && <div className="text-gray-500 italic">Chưa có nhận xét.</div>}
              {comments.map((c, idx) => {
                const evidence = getMediaUrl(c.evidence || c.file);
                return (
                  <div key={c.id ?? idx} className="flex items-start gap-2">
                    <span className="w-6 h-6 rounded-full bg-gray-300 flex items-center justify-center text-xs shrink-0">{(c.userName || c.author || "?").charAt(0).toUpperCase()}</span>
                    <div>
                      <span className="font-bold">{c.userName || c.author || "Thành viên"}</span> - {c.content || c.text || ""}
                      {evidence && (
                        <a href={evidence} target="_blank" rel="noreferrer" className="ml-2 text-blue-600 underline">Bằng chứng</a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {message.text && <div className={`mt-3 text-center text-sm ${message.type === "error" ? "text-red-600" : "text-green-700"}`}>{message.text}</div>}

        {/* GỬI YÊU CẦU -> nhập mật mã OTP */}
        <div className="flex justify-center mt-4 mb-8">
          <button type="button" onClick={handleSendRequest} className="border-2 border-red-600 text-red-600 font-bold text-xl px-6 py-2 hover:bg-red-50">
            GỬI YÊU CẦU
          </button>
        </div>
      </div>

      <OtpModal open={otpOpen} onClose={() => setOtpOpen(false)} onConfirm={submitRequest} title="NHẬP MẬT MÃ OTP" />
    </div>
  );
}
