import FiscalModuleService from "./service"
import { Module } from "@medusajs/framework/utils"

export const FISCAL_MODULE = "fiscalModuleService"

export default Module(FISCAL_MODULE, {
  service: FiscalModuleService,
})
