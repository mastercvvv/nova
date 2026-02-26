import { defineLink } from "@medusajs/framework/utils"
import FiscalModule from "../modules/fiscal"
import CustomerModule from "@medusajs/medusa/customer"

export default defineLink(
  CustomerModule.linkable.customer,
  FiscalModule.linkable.customerFiscalProfile
)
