import { model } from "@medusajs/framework/utils"

const ProductFiscalProfile = model.define("product_fiscal_profile", {
  id: model.id().primaryKey(),
  variant_id: model.text(),
  ncm: model.text(),
  cest: model.text().nullable(),
  gtin: model.text().default("SEM GTIN"),
  origem: model.number().default(0),
  csosn: model.text().default("102"),
  pis_cst: model.text().default("07"),
  cofins_cst: model.text().default("07"),
  cfop_override: model.text().nullable(),
  unidade_medida: model.text().default("UN"),
  aliquota_icms: model.float().default(0),
  aliquota_pis: model.float().default(0),
  aliquota_cofins: model.float().default(0),
})

export default ProductFiscalProfile
