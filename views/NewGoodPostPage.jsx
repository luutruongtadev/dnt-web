"use client";
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import "../styles/Login.css"
import { useNavigate } from '@/lib/router-compat'
import { createProduct } from "../services/productService"
import PostTypeMenu from "../components/PostTypeMenu"
import PageHeaderWithOutColorPicker from "../components/PageHeaderWithOutColorPicker.jsx"
import AppPageLayout from "../components/layouts/AppPageLayout.jsx"
import GoodsFormRows from "../components/organisms/GoodsFormRows.jsx"
import SalePostFormRows from "../components/organisms/SalePostFormRows.jsx"
import ScrapSaleProductGrid from "../components/ScrapSaleProductGrid.jsx"
import SaleTemplateProductGrid from "../components/SaleTemplateProductGrid.jsx"
import { SCRAP_DURATION, emptyScrapItem, estimatedTotal, invoiceTypeForAccount, minTrustDeposit, remainingPayment } from "../utils/scrapSalePost.js"
import { TRUST_DEPOSIT_CAP, emptyTemplateItem, getSalePostTemplate, missingTemplateFields, templateItemPayload, templateMinTrustDeposit } from "../utils/salePostTemplates.js"
import { getConditionList, getSubCategoryList, isSaleExport, isSaleGoodsScrap } from "../constants/filterConstants.js"
import { POST_FEE_MONEY_FIELDS, ceilMoney, convertD, currencyLabel, formatMoney, getPostCurrencies, getPostLocalCurrency, resolveItemCurrency, toD, toNumber } from "../utils/currency.js"
import usePersistentColor from "../hooks/usePersistentColor.js"
import useLocationSelection from "../hooks/useLocationSelection.js"
import useGoodsForm from "../hooks/useGoodsForm.js"
import { buildGoodsDraft, deleteGoodsDraft, loadGoodsDraft, saveGoodsDraft } from "../utils/goodsDraft.js"

export default function NewGoodPostPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { color, onColorChange } = usePersistentColor()
  const [selectedType, setSelectedType] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("")
  const [selectedCondition, setSelectedCondition] = useState("")
  const { countries, provinces, districts, selectedCountry, selectedProvince, selectedDistrict, handleCountryChange, handleProvinceChange, handleDistrictChange, setLocationSelection } = useLocationSelection()
  const { goodsItems, goodsInfo, setGoodsInfo, handleInputChange, formatPriceReviewTime, handleItemsChange } = useGoodsForm()
  const [errorMessage, setErrorMessage] = useState("")
  const [draftMessage, setDraftMessage] = useState("")
  const isScrapSale = isSaleGoodsScrap(selectedType, selectedCategory, selectedCondition)
  // Mẫu ĐĂNG BÀI MỚI theo bộ lọc (HÀNG BÁN: hàng hóa, đồ ăn/uống, đất/nhà, phương tiện)
  const accountType = (() => {
    try {
      return localStorage.getItem("account_type") || JSON.parse(localStorage.getItem("user") || "{}")?.account_type || "ca_nhan"
    } catch {
      return "ca_nhan"
    }
  })()
  const isExport = isSaleExport(selectedType, selectedCategory)
  // XUẤT KHẨU: mẫu "(DN)" khi doanh nghiệp tự xuất, mẫu "(CN-HKD-ỦY THAC)" khi cá nhân / hộ kinh doanh / tick ủy thác
  const saleTemplate = getSalePostTemplate(selectedType, selectedCategory, selectedCondition, { accountType, trustPlatform: Boolean(goodsInfo.trustPlatform) })
  const usesSaleForm = isScrapSale || Boolean(saleTemplate)
  // Cá nhân / hộ kinh doanh xuất khẩu qua Nền tảng: ô ủy thác tự động tick và không bỏ tick được
  const trustLocked = isExport && accountType !== "doanh_nghiep"
  useEffect(() => {
    if (trustLocked && !goodsInfo.trustPlatform) setGoodsInfo((prev) => ({ ...prev, trustPlatform: true }))
  }, [trustLocked, goodsInfo.trustPlatform, setGoodsInfo])

  // Đồng tiền của bài đăng (DNT-261, 11/12/2026): bỏ đồng D, dùng nội tệ của quốc gia đặt hàng hóa ở mục 1;
  // XUẤT KHẨU của tài khoản doanh nghiệp tự xuất (không tick ủy thác) được chọn USD (khuyên dùng) hoặc nội tệ
  const postCurrencies = getPostCurrencies({
    goodsCountry: selectedCountry,
    isExport,
    accountType,
    trustPlatform: Boolean(goodsInfo.trustPlatform),
  })
  const postLocalCurrency = getPostLocalCurrency(postCurrencies)
  // Đồng tiền của các ô phí đang hiển thị (SalePostFormRows đổi các ô này khi nội tệ thay đổi)
  const feeCurrency = goodsInfo.feeCurrency || postLocalCurrency
  const pricedItems = goodsItems.map((item) => ({ ...item, askingCurrency: resolveItemCurrency(item, postCurrencies) }))

  // Bộ lọc phụ thuộc: đổi danh mục/phân loại thì bỏ chọn cấp dưới nếu không còn hợp lệ
  const handleTypeChange = (e) => {
    const type = e.target.value
    setSelectedType(type)
    if (!getSubCategoryList(type).some((sc) => sc.en === selectedCategory)) {
      setSelectedCategory("")
      setSelectedCondition("")
    } else if (!getConditionList(type, selectedCategory).some((cd) => cd.en === selectedCondition)) {
      setSelectedCondition("")
    }
  }

  const handleCategoryChange = (e) => {
    const category = e.target.value
    setSelectedCategory(category)
    if (!getConditionList(selectedType, category).some((cd) => cd.en === selectedCondition)) {
      setSelectedCondition("")
    }
  }

  // Mỗi mẫu có bảng hàng hóa riêng: đổi mẫu thì chuyển các dòng sang cột của mẫu mới,
  // giữ lại các ô trùng tên (tên, mã số, kích thước, hình ảnh, đơn giá…)
  const isScrapItem = (item) => "quantityEstimated" in item
  const itemMatchesForm = (item) => (saleTemplate ? item.templateId === saleTemplate.id : isScrapItem(item) && !item.templateId)
  useEffect(() => {
    if (!usesSaleForm || goodsItems.every(itemMatchesForm)) return
    const invoiceType = invoiceTypeForAccount(accountType)
    handleItemsChange(
      goodsItems.map((old, idx) => {
        const fresh = { ...(saleTemplate ? emptyTemplateItem(saleTemplate, idx + 1) : emptyScrapItem(idx + 1)), invoiceType }
        Object.keys(fresh).forEach((k) => {
          const fixed = saleTemplate?.fixedItemValues && k in saleTemplate.fixedItemValues
          const selectCol = saleTemplate?.columns.find((c) => c.key === k && c.type === "select")
          if (selectCol && !selectCol.options.some((o) => o.value === old[k])) return
          if (!fixed && !["id", "templateId", "invoiceType", "contractDurationMultiplicity"].includes(k) && old[k] !== undefined && old[k] !== null && old[k] !== "") fresh[k] = old[k]
        })
        return fresh
      })
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isScrapSale, saleTemplate?.id])

  const minDeposit = saleTemplate ? templateMinTrustDeposit(saleTemplate, pricedItems) : minTrustDeposit(pricedItems)

  const scrapItemsPayload = () =>
    pricedItems.map((item) => ({
      ...item,
      contractDurationMultiplicity: item.contractDurationMultiplicity || SCRAP_DURATION.ONE_TIME,
      handoverLocation: "Kho người bán",
      invoiceType: invoiceTypeForAccount(accountType),
      totalEstimated: item.contractDurationMultiplicity === SCRAP_DURATION.ONE_YEAR ? "" : estimatedTotal(item),
      remainingPayment: item.contractDurationMultiplicity === SCRAP_DURATION.ONE_YEAR ? "" : remainingPayment(item),
    }))

  // Kiểm tra các trường bắt buộc (*) chung của mục 3 → 12
  const missingPostFields = () => {
    const missing = []
    if (!goodsInfo.priceReviewTimeHour && !goodsInfo.priceReviewTimeMinute && !goodsInfo.priceReviewTimeSecond) missing.push("(3) Thời lượng duyệt giá")
    if (!goodsInfo.onlineVerificationTime) missing.push("(4) Thời gian xác minh trực tuyến")
    if (!goodsInfo.onsiteSurveyTime) missing.push("(5) Thời gian khảo sát thực tế")
    if (!goodsInfo.goodsAddress) missing.push(`(6) ${saleTemplate?.addressLabel ? "Địa chỉ đất / nhà" : "Địa chỉ hàng hóa"}`)
    if (!goodsInfo.endPostDate) missing.push("(8) Thời gian kết thúc bài đăng")
    if (!goodsInfo.postDisplayFee || !goodsInfo.postDisplayDays) missing.push("(9) Phí hiển thị bài đăng")
    if (goodsInfo.affiliateFeePercent === undefined || goodsInfo.affiliateFeePercent === "") missing.push("(10) Phí tiếp thị liên kết")
    if (goodsInfo.successFee === undefined || goodsInfo.successFee === "") missing.push("(12) Phí thành công")
    return missing
  }

  const validateTrustAndTerms = () => {
    if (goodsInfo.trustPlatform && toD(goodsInfo.trustDepositAmount, feeCurrency) < minDeposit) {
      const minLocal = ceilMoney(convertD(minDeposit, postLocalCurrency), postLocalCurrency)
      return `Số tiền ký quỹ ủy thác tối thiểu là ${formatMoney(minLocal, postLocalCurrency)} ${currencyLabel(postLocalCurrency)}`
    }
    if (!goodsInfo.agreeTerms) return "Vui lòng tick cam kết thông tin đăng tải."
    return ""
  }

  // Kiểm tra các trường bắt buộc (*) của mẫu đang chọn (theo sheet Excel)
  const validateTemplatePost = () => {
    if (saleTemplate.enterpriseOnly && accountType !== "doanh_nghiep") {
      return "Mẫu đăng bài này chỉ dành cho TÀI KHOẢN DOANH NGHIỆP (xuất hóa đơn GIÁ TRỊ GIA TĂNG)."
    }
    const missing = []
    const errors = []
    goodsItems.forEach((item, idx) => {
      missingTemplateFields(saleTemplate, item).forEach((field) => missing.push(`${field} - dòng ${idx + 1}`))
      const err = saleTemplate.validateItem?.(item)
      if (err) errors.push(`${err} (dòng ${idx + 1})`)
      if (item.quantityMinimum && item.quantityStock && toNumber(item.quantityMinimum) > toNumber(item.quantityStock)) {
        errors.push(`Số lượng bán ít nhất không được lớn hơn số lượng có (dòng ${idx + 1})`)
      }
    })
    if (saleTemplate.postFile?.required && !goodsInfo[saleTemplate.postFile.key]) missing.push(`(2) ${saleTemplate.postFile.label}`)
    missing.push(...missingPostFields())
    if (missing.length) return `Vui lòng nhập: ${missing.join(", ")}`
    if (errors.length) return errors.join(". ")
    return validateTrustAndTerms()
  }

  // Kiểm tra các trường bắt buộc (*) của mẫu HÀNG BÁN - HÀNG HÓA - PHẾ LIỆU
  const validateScrapPost = () => {
    const missing = []
    goodsItems.forEach((item, idx) => {
      const yearly = item.contractDurationMultiplicity === SCRAP_DURATION.ONE_YEAR
      const row = `dòng ${idx + 1}`
      if (!item.name) missing.push(`(1) Tên phế liệu - ${row}`)
      if (!item.image) missing.push(`(6) Hình ảnh - ${row}`)
      if (!item.videoFile) missing.push(`(7) Quay phim - ${row}`)
      if (!item.qualityInfoText && !item.qualityInfoFile) missing.push(`(8) Chất lượng, thông tin hàng hóa - ${row}`)
      if (!item.maxDeliveryDaysAfterAcceptance) missing.push(`Thời gian giao nhận hàng - ${row}`)
      if (yearly ? !item.quantityStock || !item.quantityMonthly : !item.quantityEstimated) missing.push(`Số lượng - ${row}`)
      if (!item.unit) missing.push(`Đơn vị tính - ${row}`)
      if (!item.unitAskingPrice) missing.push(`Đơn giá mong muốn - ${row}`)
      if (item.depositRequirement === "" || item.depositRequirement === undefined) missing.push(`Yêu cầu đặt cọc, ký quỹ - ${row}`)
    })
    missing.push(...missingPostFields())
    if (missing.length) return `Vui lòng nhập: ${missing.join(", ")}`
    return validateTrustAndTerms()
  }

  useEffect(() => {
    let mounted = true
    const loadDraft = async () => {
      try {
        const draft = await loadGoodsDraft()
        if (!draft || !mounted) return
        setSelectedType(draft.selectedType || "")
        setSelectedCategory(draft.selectedCategory || "")
        setSelectedCondition(draft.selectedCondition || "")
        setGoodsInfo(draft.goodsInfo || {})
        handleItemsChange(draft.goodsItems?.length ? draft.goodsItems : goodsItems)
        await setLocationSelection({
          country: draft.selectedCountry || "",
          province: draft.selectedProvince || "",
          district: draft.selectedDistrict || "",
        })
        if (mounted) {
          setDraftMessage("Đã tải bản nháp vào form.")
        }
      } catch (err) {
        console.error("Cannot load goods draft:", err)
        deleteGoodsDraft().catch((deleteErr) => console.error("Cannot delete invalid goods draft:", deleteErr))
      }
    }

    loadDraft()
    return () => {
      mounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onGoodsInfoChange = (e) => {
    handleInputChange(e)
  }

  // Phí mục 9 → 12 và ký quỹ ủy thác nhập theo nội tệ, server và VÍ vẫn tính bằng D
  const feesInD = () =>
    usesSaleForm
      ? Object.fromEntries(
          POST_FEE_MONEY_FIELDS.filter((f) => goodsInfo[f] !== undefined && goodsInfo[f] !== "").map((f) => [f, toD(goodsInfo[f], feeCurrency)]),
        )
      : {}

  const buildPayload = (status) => ({
    ...goodsInfo,
    ...feesInD(),
    status,
    listingType: selectedType,
    categoryType: selectedCategory,
    conditionType: selectedCondition,
    nation: selectedCountry,
    province: selectedProvince,
    address: selectedDistrict,
    priceReviewTime: formatPriceReviewTime(),
    ...(saleTemplate ? { postTemplate: saleTemplate.id } : {}),
    items: saleTemplate
      ? pricedItems.map((item) => templateItemPayload(saleTemplate, item, invoiceTypeForAccount(accountType)))
      : isScrapSale
        ? scrapItemsPayload()
        : goodsItems,
  })

  const submitForm = async (status) => {
    const token = localStorage.getItem("authToken")
    if (!token) {
      setErrorMessage("Bạn cần đăng nhập để đăng hàng hóa.")
      return
    }
    if (usesSaleForm) {
      const error = saleTemplate ? validateTemplatePost() : validateScrapPost()
      if (error) {
        setErrorMessage(error)
        return
      }
    }
    try {
      const res = await createProduct(token, buildPayload(status))
      console.log("Created product:", res.data)
      await deleteGoodsDraft()
      navigate("/")
    } catch (err) {
      console.error(err)
      setErrorMessage(err.message || "Tạo hàng hóa thất bại")
    }
  }

  const handleSaveDraft = (e) => {
    e.preventDefault()
    setErrorMessage("")
    setDraftMessage("")
    buildGoodsDraft({
      selectedType,
      selectedCategory,
      selectedCondition,
      selectedCountry,
      selectedProvince,
      selectedDistrict,
      goodsInfo,
      goodsItems,
    })
      .then((draft) => {
        return saveGoodsDraft(draft)
      })
      .then(() => {
        setDraftMessage("Đã lưu bản nháp trên thiết bị này.")
      })
      .catch((err) => {
        console.error("Cannot save goods draft:", err)
        setErrorMessage("Lưu bản nháp thất bại. Vui lòng thử lại.")
      })
  }

  const handleSendRequest = (e) => {
    e.preventDefault()
    submitForm("pending")
  }

  return (
    <AppPageLayout>
      <PageHeaderWithOutColorPicker
        color={color}
        onColorChange={onColorChange}
        titlePrefix="4"
        title={t("goods.newPost")}
      />
      <div className="mt-1">
        <form className="border-gray-300">
          <PostTypeMenu activeType="goods" />
          {usesSaleForm ? (
            <SalePostFormRows
              selectedType={selectedType}
              selectedCategory={selectedCategory}
              selectedCondition={selectedCondition}
              onTypeChange={handleTypeChange}
              onCategoryChange={handleCategoryChange}
              onConditionChange={(e) => setSelectedCondition(e.target.value)}
              countries={countries}
              provinces={provinces}
              selectedCountry={selectedCountry}
              selectedProvince={selectedProvince}
              onCountryChange={handleCountryChange}
              onProvinceChange={(e) => {
                handleProvinceChange(e)
                setGoodsInfo((prev) => ({ ...prev, province: e.target.value }))
              }}
              goodsInfo={goodsInfo}
              onGoodsInfoChange={onGoodsInfoChange}
              accountType={accountType}
              minDeposit={minDeposit}
              currency={postLocalCurrency}
              options={saleTemplate ? { ...saleTemplate, trustDepositCap: TRUST_DEPOSIT_CAP, trustLocked } : { showSurveyHold: true }}
              grid={
                saleTemplate ? (
                  <SaleTemplateProductGrid key={saleTemplate.id} template={saleTemplate} products={goodsItems.every(itemMatchesForm) ? goodsItems : []} onItemsChange={handleItemsChange} accountType={accountType} currencies={postCurrencies} />
                ) : (
                  <ScrapSaleProductGrid products={goodsItems} onItemsChange={handleItemsChange} accountType={accountType} currencies={postCurrencies} />
                )
              }
            />
          ) : (
            <GoodsFormRows
              selectedType={selectedType}
              selectedCategory={selectedCategory}
              selectedCondition={selectedCondition}
              onTypeChange={handleTypeChange}
              onCategoryChange={handleCategoryChange}
              onConditionChange={(e) => setSelectedCondition(e.target.value)}
              countries={countries}
              provinces={provinces}
              districts={districts}
              selectedCountry={selectedCountry}
              selectedProvince={selectedProvince}
              selectedDistrict={selectedDistrict}
              onCountryChange={handleCountryChange}
              onProvinceChange={(e) => {
                handleProvinceChange(e)
                setGoodsInfo((prev) => ({ ...prev, province: e.target.value }))
              }}
              onDistrictChange={(e) => {
                handleDistrictChange(e)
                setGoodsInfo((prev) => ({ ...prev, address: e.target.value }))
              }}
              goodsInfo={goodsInfo}
              onGoodsInfoChange={onGoodsInfoChange}
              goodsItems={goodsItems}
              onItemsChange={handleItemsChange}
            />
          )}
          {/* <AdvertisingSection goodsInfo={goodsInfo} onGoodsInfoChange={onGoodsInfoChange} /> */}
          <div className="border-t border-gray-300 p-4">
            <div className="flex items-start gap-3">
              <input type="checkbox" name="agreeTerms" checked={goodsInfo.agreeTerms || false} onChange={onGoodsInfoChange} className="w-4 h-4 mt-1 flex-shrink-0" required />
              <div className="text-justify text-sm">
                <div className="mb-2 whitespace-pre-line">{t("goods.termsAgreement")}</div>
              </div>
            </div>
          </div>
          {draftMessage && <div className="text-green-600 text-sm text-center px-4 pb-2">{draftMessage}</div>}
          {errorMessage && <div className="text-red-500 text-sm text-center px-4 pb-2">{errorMessage}</div>}
          <div className="flex justify-center gap-4 p-4 border-t border-gray-300">
            <button type="button" onClick={handleSaveDraft} className="bg-gray-300 hover:bg-gray-100 text-black font-bold py-2 px-6 border border-gray-200">{t("goods.saveDraff")}</button>
            <button type="button" onClick={handleSendRequest} className="bg-gray-300 hover:bg-gray-100 text-black font-bold py-2 px-6 border border-gray-200">{t("goods.sendRequirement")}</button>
          </div>
        </form>
      </div>
    </AppPageLayout>
  )
}
