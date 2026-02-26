import { MedusaService } from "@medusajs/framework/utils"
import FiscalIssuer from "./models/fiscal-issuer"
import FiscalContract from "./models/fiscal-contract"
import ProductFiscalProfile from "./models/product-fiscal-profile"
import CustomerFiscalProfile from "./models/customer-fiscal-profile"
import FiscalDocument from "./models/fiscal-document"
import FiscalSequence from "./models/fiscal-sequence"
import FiscalEvent from "./models/fiscal-event"

class FiscalModuleService extends MedusaService({
  FiscalIssuer,
  FiscalContract,
  ProductFiscalProfile,
  CustomerFiscalProfile,
  FiscalDocument,
  FiscalSequence,
  FiscalEvent,
}) {}

export default FiscalModuleService
