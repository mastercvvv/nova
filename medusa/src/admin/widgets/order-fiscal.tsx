import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../lib/sdk"

type FiscalEvent = {
  id: string
  status: string
  mensagem?: string | null
  created_at?: string | null
}

type FiscalDocument = {
  id: string
  status: string
  ambiente?: string | null
  serie?: string | null
  numero_nf?: string | null
  nuvem_fiscal_id?: string | null
  chave_acesso?: string | null
  protocolo?: string | null
  mensagem_erro?: string | null
  url_danfe?: string | null
  url_xml?: string | null
  created_at?: string | null
  events?: FiscalEvent[]
}

type OrderFiscalResponse = {
  order_id: string
  fiscal_document: FiscalDocument | null
  fiscal_events: FiscalEvent[]
  fiscal_documents: FiscalDocument[]
}

type SyncFiscalStatusResponse = {
  order_id: string
  status: string
  changed: boolean
  skipped: boolean
}

const toDateTimeLabel = (value?: string | null) => {
  if (!value) {
    return "-"
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }

  return parsed.toLocaleString("pt-BR")
}

const formatStatus = (status?: string | null) => {
  const normalized = `${status ?? ""}`.trim().toLowerCase()
  if (!normalized) {
    return "sem_status"
  }

  return normalized
}

const statusLabel = (status?: string | null) => {
  const normalized = formatStatus(status)
  switch (normalized) {
    case "rascunho":
      return "Rascunho"
    case "pendente":
      return "Pendente"
    case "autorizado":
      return "Autorizado"
    case "rejeitado":
      return "Rejeitado"
    case "denegado":
      return "Denegado"
    case "cancelado":
      return "Cancelado"
    case "erro":
      return "Erro"
    default:
      return normalized
  }
}

const statusColor = (
  status?: string | null
): "green" | "orange" | "red" | "grey" => {
  const normalized = formatStatus(status)

  if (normalized === "autorizado") {
    return "green"
  }

  if (normalized === "pendente") {
    return "orange"
  }

  if (normalized === "erro" || normalized === "rejeitado" || normalized === "denegado") {
    return "red"
  }

  return "grey"
}

const OrderFiscalWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const queryClient = useQueryClient()

  const { data, isLoading, isError } = useQuery({
    queryKey: ["order-fiscal", order.id],
    queryFn: () => sdk.client.fetch<OrderFiscalResponse>(`/admin/orders/${order.id}/fiscal`),
  })

  const invalidateFiscalQuery = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["order-fiscal", order.id],
    })
  }

  const prepareMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/orders/${order.id}/fiscal/prepare`, {
        method: "POST",
      }),
    onSuccess: async () => {
      await invalidateFiscalQuery()
      toast.success("Documento fiscal preparado.")
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel preparar o documento fiscal."
      toast.error(message)
    },
  })

  const emitMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/orders/${order.id}/fiscal/emit`, {
        method: "POST",
        body: {},
      }),
    onSuccess: async () => {
      await invalidateFiscalQuery()
      toast.success("Solicitacao de emissao criada.")
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel iniciar a emissao fiscal."
      toast.error(message)
    },
  })

  const syncMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<SyncFiscalStatusResponse>(`/admin/orders/${order.id}/fiscal/sync`, {
        method: "POST",
      }),
    onSuccess: async (result) => {
      await invalidateFiscalQuery()
      if (result.changed) {
        toast.success("Status fiscal sincronizado com sucesso.")
      } else {
        toast.success("Sem alteracoes no status fiscal.")
      }
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel sincronizar o status fiscal."
      toast.error(message)
    },
  })

  const fiscalDocument = data?.fiscal_document ?? null
  const fiscalEvents = data?.fiscal_events ?? []
  const isBusy =
    prepareMutation.isPending || emitMutation.isPending || syncMutation.isPending

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h2">Fiscal</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Prepare, emita e acompanhe o status da NF-e deste pedido.
          </Text>
        </div>
        <Badge
          size="2xsmall"
          color={statusColor(fiscalDocument?.status)}
          rounded="full"
        >
          {fiscalDocument ? statusLabel(fiscalDocument.status) : "Sem NF-e"}
        </Badge>
      </div>

      <div className="flex flex-col gap-4 px-6 py-4">
        {isLoading ? (
          <Text size="small" className="text-ui-fg-subtle">
            Carregando dados fiscais...
          </Text>
        ) : isError ? (
          <Text size="small" className="text-ui-fg-subtle">
            Nao foi possivel carregar os dados fiscais do pedido.
          </Text>
        ) : !fiscalDocument ? (
          <Text size="small" className="text-ui-fg-subtle">
            Nenhum documento fiscal criado para este pedido.
          </Text>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Numero
              </Text>
              <Text size="small" className="text-ui-fg-subtle">
                {fiscalDocument.serie ?? "-"} / {fiscalDocument.numero_nf ?? "-"}
              </Text>
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Ambiente
              </Text>
              <Text size="small" className="text-ui-fg-subtle">
                {fiscalDocument.ambiente ?? "-"}
              </Text>
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Nuvem Fiscal ID
              </Text>
              <Text size="small" className="text-ui-fg-subtle break-all">
                {fiscalDocument.nuvem_fiscal_id ?? "-"}
              </Text>
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Chave de acesso
              </Text>
              <Text size="small" className="text-ui-fg-subtle break-all">
                {fiscalDocument.chave_acesso ?? "-"}
              </Text>
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Protocolo
              </Text>
              <Text size="small" className="text-ui-fg-subtle break-all">
                {fiscalDocument.protocolo ?? "-"}
              </Text>
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Criado em
              </Text>
              <Text size="small" className="text-ui-fg-subtle">
                {toDateTimeLabel(fiscalDocument.created_at)}
              </Text>
            </div>
            {fiscalDocument.mensagem_erro ? (
              <div className="md:col-span-2 flex flex-col gap-y-1">
                <Text size="small" leading="compact" weight="plus">
                  Mensagem de erro
                </Text>
                <Text size="small" className="text-ui-fg-subtle">
                  {fiscalDocument.mensagem_erro}
                </Text>
              </div>
            ) : null}
            {(fiscalDocument.url_danfe || fiscalDocument.url_xml) && (
              <div className="md:col-span-2 flex flex-col gap-y-1">
                <Text size="small" leading="compact" weight="plus">
                  Arquivos
                </Text>
                <div className="flex flex-col gap-y-1">
                  {fiscalDocument.url_danfe ? (
                    <a
                      href={fiscalDocument.url_danfe}
                      target="_blank"
                      rel="noreferrer"
                      className="text-ui-fg-interactive text-sm"
                    >
                      DANFE
                    </a>
                  ) : null}
                  {fiscalDocument.url_xml ? (
                    <a
                      href={fiscalDocument.url_xml}
                      target="_blank"
                      rel="noreferrer"
                      className="text-ui-fg-interactive text-sm"
                    >
                      XML
                    </a>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2">
          <Button
            size="small"
            variant="secondary"
            disabled={isBusy}
            isLoading={syncMutation.isPending}
            onClick={() => syncMutation.mutate()}
          >
            Sincronizar status
          </Button>
          <Button
            size="small"
            variant="secondary"
            disabled={isBusy}
            isLoading={prepareMutation.isPending}
            onClick={() => prepareMutation.mutate()}
          >
            Preparar NF-e
          </Button>
          <Button
            size="small"
            disabled={isBusy}
            isLoading={emitMutation.isPending}
            onClick={() => emitMutation.mutate()}
          >
            Emitir NF-e
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          <Text size="small" leading="compact" weight="plus">
            Historico fiscal
          </Text>
          {fiscalEvents.length === 0 ? (
            <Text size="small" className="text-ui-fg-subtle">
              Sem eventos registrados para este pedido.
            </Text>
          ) : (
            fiscalEvents.map((event) => (
              <div
                key={event.id}
                className="border border-ui-border-base rounded-md px-3 py-2 flex flex-col gap-y-1"
              >
                <div className="flex items-center justify-between gap-3">
                  <Badge
                    size="2xsmall"
                    color={statusColor(event.status)}
                    rounded="full"
                  >
                    {statusLabel(event.status)}
                  </Badge>
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {toDateTimeLabel(event.created_at)}
                  </Text>
                </div>
                <Text size="small" className="text-ui-fg-subtle">
                  {event.mensagem ?? "-"}
                </Text>
              </div>
            ))
          )}
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side.before",
})

export default OrderFiscalWidget
