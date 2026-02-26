import {
  validateAndTransformBody,
  defineMiddlewares,
} from "@medusajs/framework/http"
import { CreateCustomerFiscalProfileSchema, UpdateCustomerFiscalProfileSchema } from "./admin/customers-fiscal/validators"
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
  ],
})
