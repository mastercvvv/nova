import { defineLink } from "@medusajs/framework/utils"
import FiscalModule from "../modules/fiscal"
import OrderModule from "@medusajs/medusa/order"

export default defineLink(
  OrderModule.linkable.order,
  {
    linkable: FiscalModule.linkable.fiscalDocument,
    isList: true,
  }
)
