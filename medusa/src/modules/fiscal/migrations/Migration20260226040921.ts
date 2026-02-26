import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260226040921 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "customer_fiscal_profile" ("id" text not null, "customer_id" text not null, "tipo_pessoa" text check ("tipo_pessoa" in ('PF', 'PJ')) not null default 'PF', "cpf_cnpj" text not null, "nome_razao_social" text not null, "inscricao_estadual" text null, "ind_ie_dest" integer not null default 9, "cep" text not null, "rua" text not null, "numero" text not null, "complemento" text null, "bairro" text not null, "cidade" text not null, "codigo_ibge_municipio" text not null, "estado" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "customer_fiscal_profile_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_fiscal_profile_deleted_at" ON "customer_fiscal_profile" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "fiscal_contract" ("id" text not null, "natureza_operacao" text not null default 'Venda de Mercadorias', "cfop_dentro_estado" text not null default '5102', "cfop_fora_estado" text not null default '6102', "cfop_exterior" text not null default '7102', "crt_emitente" integer not null default 4, "modalidade_base_icms" integer not null default 3, "ind_pres" integer not null default 1, "fin_nfe" integer not null default 1, "ambiente" text check ("ambiente" in ('homologacao', 'producao')) not null default 'homologacao', "serie" text not null default '1', "ativo" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "fiscal_contract_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_fiscal_contract_deleted_at" ON "fiscal_contract" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "fiscal_document" ("id" text not null, "order_id" text not null, "serie" text not null, "numero_nf" text not null, "status" text check ("status" in ('rascunho', 'pendente', 'autorizado', 'rejeitado', 'denegado', 'cancelado', 'erro')) not null default 'rascunho', "ambiente" text check ("ambiente" in ('homologacao', 'producao')) not null default 'homologacao', "chave_acesso" text null, "protocolo" text null, "nuvem_fiscal_id" text null, "referencia" text null, "payload_enviado" jsonb null, "raw_response" jsonb null, "mensagem_erro" text null, "url_danfe" text null, "url_xml" text null, "snapshot_emitente" jsonb null, "snapshot_destinatario" jsonb null, "snapshot_itens" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "fiscal_document_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_fiscal_document_deleted_at" ON "fiscal_document" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "fiscal_event" ("id" text not null, "status" text not null, "mensagem" text null, "raw" jsonb null, "fiscal_document_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "fiscal_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_fiscal_event_fiscal_document_id" ON "fiscal_event" ("fiscal_document_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_fiscal_event_deleted_at" ON "fiscal_event" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "fiscal_issuer" ("id" text not null, "razao_social" text not null, "cnpj" text not null, "inscricao_estadual" text not null, "crt" integer not null default 4, "endereco" text not null, "numero" text not null, "complemento" text null, "bairro" text not null, "cidade" text not null, "codigo_ibge_municipio" text not null, "uf" text not null, "cep" text not null, "telefone" text null, "email" text null, "codigo_ibge_uf" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "fiscal_issuer_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_fiscal_issuer_deleted_at" ON "fiscal_issuer" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "fiscal_sequence" ("id" text not null, "ambiente" text check ("ambiente" in ('homologacao', 'producao')) not null, "serie" text not null default '1', "proximo_numero" integer not null default 1, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "fiscal_sequence_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_fiscal_sequence_deleted_at" ON "fiscal_sequence" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "product_fiscal_profile" ("id" text not null, "variant_id" text not null, "ncm" text not null, "cest" text null, "gtin" text not null default 'SEM GTIN', "origem" integer not null default 0, "csosn" text not null default '102', "pis_cst" text not null default '07', "cofins_cst" text not null default '07', "cfop_override" text null, "unidade_medida" text not null default 'UN', "aliquota_icms" real not null default 0, "aliquota_pis" real not null default 0, "aliquota_cofins" real not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_fiscal_profile_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_fiscal_profile_deleted_at" ON "product_fiscal_profile" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "fiscal_event" add constraint "fiscal_event_fiscal_document_id_foreign" foreign key ("fiscal_document_id") references "fiscal_document" ("id") on update cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "fiscal_event" drop constraint if exists "fiscal_event_fiscal_document_id_foreign";`);

    this.addSql(`drop table if exists "customer_fiscal_profile" cascade;`);

    this.addSql(`drop table if exists "fiscal_contract" cascade;`);

    this.addSql(`drop table if exists "fiscal_document" cascade;`);

    this.addSql(`drop table if exists "fiscal_event" cascade;`);

    this.addSql(`drop table if exists "fiscal_issuer" cascade;`);

    this.addSql(`drop table if exists "fiscal_sequence" cascade;`);

    this.addSql(`drop table if exists "product_fiscal_profile" cascade;`);
  }

}
