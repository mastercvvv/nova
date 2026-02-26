import { defineLink } from "@medusajs/framework/utils"
import FiscalModule from "../modules/fiscal"
import ProductModule from "@medusajs/medusa/product"

export default defineLink(
  ProductModule.linkable.productVariant,
  FiscalModule.linkable.productFiscalProfile
)
