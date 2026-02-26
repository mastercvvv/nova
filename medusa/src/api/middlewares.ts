import {
  validateAndTransformBody,
  defineMiddlewares,
} from "@medusajs/framework/http"
import { CreateCustomerFiscalProfileSchema, UpdateCustomerFiscalProfileSchema } from "./admin/customers-fiscal/validators"
import { CreateFiscalContractSchema, UpdateFiscalContractSchema } from "./admin/fiscal-contract/validators"
import { CreateFiscalIssuerSchema, UpdateFiscalIssuerSchema } from "./admin/fiscal-issuer/validators"
import { CreateProductFiscalProfileSchema, UpdateProductFiscalProfileSchema } from "./admin/products-fiscal/validators"
import { EmitFiscalDocumentSchema } from "./admin/orders/fiscal/validators"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/admin/customers-fiscal",
      method: "POST",
      middlewares: [validateAndTransformBody(CreateCustomerFiscalProfileSchema)],
    },
    {
      matcher: "/admin/customers-fiscal/:id",
      method: "PUT",
      middlewares: [validateAndTransformBody(UpdateCustomerFiscalProfileSchema)],
    },
    {
      matcher: "/admin/products-fiscal",
      method: "POST",
      middlewares: [validateAndTransformBody(CreateProductFiscalProfileSchema)],
    },
    {
      matcher: "/admin/products-fiscal/:id",
      method: "PUT",
      middlewares: [validateAndTransformBody(UpdateProductFiscalProfileSchema)],
    },
    {
      matcher: "/admin/orders/:id/fiscal/emit",
      method: "POST",
      middlewares: [validateAndTransformBody(EmitFiscalDocumentSchema)],
    },
    {
      matcher: "/admin/fiscal-issuer",
      method: "POST",
      middlewares: [validateAndTransformBody(CreateFiscalIssuerSchema)],
    },
    {
      matcher: "/admin/fiscal-issuer/:id",
      method: "PUT",
      middlewares: [validateAndTransformBody(UpdateFiscalIssuerSchema)],
    },
    {
      matcher: "/admin/fiscal-contract",
      method: "POST",
      middlewares: [validateAndTransformBody(CreateFiscalContractSchema)],
    },
    {
      matcher: "/admin/fiscal-contract/:id",
      method: "PUT",
      middlewares: [validateAndTransformBody(UpdateFiscalContractSchema)],
    },
  ],
})
