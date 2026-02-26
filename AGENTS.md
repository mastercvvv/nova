## Agent Workflow Rules

- Use local skills from `.agents/skills` only when needed for the task (new area, uncertainty, or architecture decision).
- Consult MedusaDocs MCP only when needed (framework/API uncertainty or validation of non-obvious behavior).
- If a skill or MCP is unavailable, report it briefly before proceeding.

## Product Context Rules

- Before implementing any new feature, read `CONTEXTO.md` and align the solution to the target flow.
- Do not implement isolated CRUD that breaks the main business flow.
- Always propose the next logical step needed to reach the final objective, not only the isolated task asked.
- If user asks for a UI/CRUD step, map where data must go next in Medusa native entities.
- If implementation choice can fork the architecture, stop and confirm with user before coding.

## Project Decisions (Nova)

- Implement the mini ERP as a Medusa Admin UI Route (**Vendas**) that creates/edits `draft_order` and converts to `order`.
- Fiscal documents are linked to `order_id` and must be tracked end-to-end in the Admin.
- NF-e provider is Nuvem Fiscal (schema `NfePedidoEmissao`), and issuance is async: persist `nuvem_fiscal_id` + status history.
- NF-e numbering (`ide.serie` + `ide.nNF`) is controlled internally (sequence per environment/serie) and must remain consistent (support inutilização if needed).
- Never "extend" core entities in Medusa v2; use custom module data models + module links.
- Editing rules: `draft_order` is editable; `order` is cancel/archive (hard delete only in safe scenarios); NF-e is editable only pre-emission, otherwise cancel.
- Customer fiscal registration UI must be implemented inside the native Medusa **Customer** screen (widget/extension), not as the primary standalone page.
- To remain safe across Medusa updates, fiscal customer data must stay in custom module tables linked by `customer_id` (module links), never by altering core customer schema.
