-- DNT-261: cột lưu các ô của bảng HÀNG BÁN - XUẤT KHẨU (sheet 24 → 27) trên product_items.
-- DB này dùng chung với app khác: KHÔNG chạy `prisma migrate` / `prisma db push` (xem MIGRATION.md).
-- Chạy file này bằng tay (psql qua DIRECT_DATABASE_URL) TRƯỚC khi deploy code của PR,
-- vì Prisma client mới đọc các cột này ở mọi truy vấn product_items.
-- Chạy lại nhiều lần vẫn an toàn (IF NOT EXISTS), chỉ thêm cột, không đụng dữ liệu cũ.

BEGIN;

ALTER TABLE public.product_items
  ADD COLUMN IF NOT EXISTS hs_code                    varchar(20),
  ADD COLUMN IF NOT EXISTS contract_sign_days         integer,
  ADD COLUMN IF NOT EXISTS shipment_days              integer,
  ADD COLUMN IF NOT EXISTS export_port                varchar(255),
  ADD COLUMN IF NOT EXISTS incoterm                   varchar(16),
  ADD COLUMN IF NOT EXISTS payment_method             varchar(255),
  ADD COLUMN IF NOT EXISTS payment_conditions         text,
  ADD COLUMN IF NOT EXISTS buyer_payment_request_days integer,
  ADD COLUMN IF NOT EXISTS inspection_agency          varchar(255),
  ADD COLUMN IF NOT EXISTS inspection_cost_by         varchar(255),
  ADD COLUMN IF NOT EXISTS cargo_insurance            varchar(16),
  ADD COLUMN IF NOT EXISTS insurance_cost_by          varchar(255),
  ADD COLUMN IF NOT EXISTS deposit_percent            numeric(10, 2);

COMMIT;

-- Hoàn tác (chỉ khi chưa có bài đăng xuất khẩu nào lưu dữ liệu vào các cột này):
-- ALTER TABLE public.product_items
--   DROP COLUMN IF EXISTS hs_code, DROP COLUMN IF EXISTS contract_sign_days, DROP COLUMN IF EXISTS shipment_days,
--   DROP COLUMN IF EXISTS export_port, DROP COLUMN IF EXISTS incoterm, DROP COLUMN IF EXISTS payment_method,
--   DROP COLUMN IF EXISTS payment_conditions, DROP COLUMN IF EXISTS buyer_payment_request_days,
--   DROP COLUMN IF EXISTS inspection_agency, DROP COLUMN IF EXISTS inspection_cost_by,
--   DROP COLUMN IF EXISTS cargo_insurance, DROP COLUMN IF EXISTS insurance_cost_by, DROP COLUMN IF EXISTS deposit_percent;
