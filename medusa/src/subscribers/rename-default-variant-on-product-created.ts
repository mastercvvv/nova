import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"

type ProductCreatedEventData = {
  id?: string
}

function isDefaultVariantTitle(title?: string | null) {
  return (title ?? "").trim().toLowerCase() === "default variant"
}

export default async function renameDefaultVariantOnProductCreated({
  event: { data },
  container,
}: SubscriberArgs<ProductCreatedEventData>) {
  const logger = container.resolve("logger")

  if (!data?.id) {
    logger.warn("product.created event received without product id.")
    return
  }

  const query = container.resolve("query")

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "title", "variants.id", "variants.title"],
    filters: { id: data.id },
  })

  const product = (products as Array<{
    id: string
    title?: string | null
    variants?: Array<{ id: string; title?: string | null }>
  }>)[0]

  if (!product) {
    return
  }

  const productTitle = (product.title ?? "").trim()
  const variants = product.variants ?? []

  // Only auto-rename simple products with a single default variant.
  if (!productTitle || variants.length !== 1) {
    return
  }

  const variant = variants[0]

  if (!variant?.id || !isDefaultVariantTitle(variant.title)) {
    return
  }

  try {
    await updateProductVariantsWorkflow(container).run({
      input: {
        product_variants: [
          {
            id: variant.id,
            title: productTitle,
          },
        ],
      },
    })

    logger.info(
      `Variant ${variant.id} renamed from default title to product title for product ${product.id}.`
    )
  } catch (error) {
    logger.error(
      `Failed to rename default variant for product ${product.id}: ${
        error instanceof Error ? error.message : `${error}`
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: "product.created",
}

