# Optional Microsoft integrations

The example loads checked-in JSON. To integrate in a licensed sandbox:

1. Use a service principal with the smallest D365 security role and company scope
   required for reading the approved entity. For SharePoint, use a separately
   granted Microsoft Graph identity with site-restricted **read** access.
2. Confirm entity sets, names, keys and field types in `/data/$metadata`.
   The mock names containing `Demo` are local contracts. No corresponding
   standard D365 endpoint is assumed. Map tenant data explicitly to the local
   decimal or identifier model. JSON number values may already have lost
   precision before mapping. Use an exact-decimal reader or an agreed string
   export for values that require exact source precision.
3. Inject a token provider and configure the read adapter for a single HTTPS
   collection via [the optional Node example](../examples/read-only.mjs). Use separate clients and audiences for Finance and Graph.
   Provide a privileged configuration allowlist in production. The adapter
   does not automatically retry HTTP failures or fetch outside its collection.
4. In Power Automate, use an approved read connector or HTTP action to fetch
   a filtered projection, then run the Node example as a separate service
   if your environment permits it. For review, use an approvals step and a
   dedicated synthetic list. Validate mapped payloads before using the core.
5. Verify pagination, company filters, throttling, credentials and output
   mappings in the sandbox. No Microsoft service or tenant was used in testing.
   Journal previews and workflow outputs require separate approval and a
   separately designed posting process.

[Finance and Operations OData](https://learn.microsoft.com/en-us/dynamics365/fin-ops-core/dev-itpro/data-entities/odata) ·
[Microsoft Graph list items](https://learn.microsoft.com/en-us/graph/api/listitem-list?view=graph-rest-1.0) ·
[Power Automate approvals](https://learn.microsoft.com/en-us/power-automate/get-started-approvals)
