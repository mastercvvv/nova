import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"

type ProductVariantCreatedEventData = {
  id?: string
}

function isDefaultVariantTitle(title?: string | null) {
  return (title ?? "").trim().toLowerCase() === "default variant"
}

export default async function renameDefaultVariantOnVariantCreated({
  event: { data },
  container,
}: SubscriberArgs<ProductVariantCreatedEventData>) {
  const logger = container.resolve("logger")

  if (!data?.id) {
    logger.warn("product-variant.created event received without variant id.")
    return
  }

  const query = container.resolve("query")

  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: [
      "id",
      "title",
      "product.id",
      "product.title",
      "product.variants.id",
    ],
    filters: { id: data.id },
  })

  const variant = (variants as Array<{
    id: string
    title?: string | null
    product?: {
      id: string
      title?: string | null
      variants?: Array<{ id: string }>
    } | null
  }>)[0]

  if (!variant?.id || !isDefaultVariantTitle(variant.title)) {
    return
  }

  const product = variant.product
  const productTitle = (product?.title ?? "").trim()
  const variantCount = product?.variants?.length ?? 0

  // Only auto-rename simple products with one variant.
  if (!productTitle || variantCount !== 1) {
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
      `Variant ${variant.id} renamed from default title to product title for product ${product?.id}.`
    )
  } catch (error) {
    logger.error(
      `Failed to rename default variant ${variant.id}: ${
        error instanceof Error ? error.message : `${error}`
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: "product-variant.created",
}

