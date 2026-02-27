import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { updateInventoryItemsWorkflow } from "@medusajs/medusa/core-flows"

type ProductVariantChangedEventData = {
  id?: string
}

export default async function syncInventoryItemTitleOnVariantChange({
  event: { data },
  container,
}: SubscriberArgs<ProductVariantChangedEventData>) {
  const logger = container.resolve("logger")

  if (!data?.id) {
    return
  }

  const query = container.resolve("query")

  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "title", "inventory_items.inventory_item_id"],
    filters: { id: data.id },
  })

  const variant = (variants as Array<{
    id: string
    title?: string | null
    inventory_items?: Array<{ inventory_item_id?: string | null }>
  }>)[0]

  const variantTitle = (variant?.title ?? "").trim()
  if (!variant?.id || !variantTitle) {
    return
  }

  const inventoryItemIds = Array.from(
    new Set(
      (variant.inventory_items ?? [])
        .map((item) => item.inventory_item_id ?? "")
        .filter(Boolean)
    )
  )

  if (inventoryItemIds.length === 0) {
    return
  }

  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id", "title", "description"],
    filters: { id: inventoryItemIds },
  })

  const updates = (inventoryItems as Array<{
    id: string
    title?: string | null
    description?: string | null
  }>)
    .filter((item) => {
      return (
        (item.title ?? "").trim() !== variantTitle ||
        (item.description ?? "").trim() !== variantTitle
      )
    })
    .map((item) => ({
      id: item.id,
      title: variantTitle,
      description: variantTitle,
    }))

  if (updates.length === 0) {
    return
  }

  try {
    await updateInventoryItemsWorkflow(container).run({
      input: { updates },
    })
  } catch (error) {
    logger.error(
      `Failed to sync inventory item title for variant ${variant.id}: ${
        error instanceof Error ? error.message : `${error}`
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: ["product-variant.created", "product-variant.updated"],
}

