# Vendor onboarding framework implementation

## Business requirements and architecture

- Distinguish new vendor, existing-request update, company extension, tax
  and bank updates. The directory contains opaque party and company IDs only.
- Route restricted cases and incomplete submissions to explicit states.
  The optional evidence checklist contains only fictional document categories
  and verification states. It prevails over the legacy document flag when
  supplied. Keep documents, attachments and content out of the local fixture,
  event history and exported CSV.
  Require verified local accounts for updates and an existing party outside
  the destination company for extensions. A new vendor with a matching party
  must be reviewed and may need a corrected request.
- Verify tax evidence for tax changes, and require distinct verification
  and approval actors for bank changes. Data from bank accounts and identity
  documents belongs in separately controlled stores.
- Transition through a revisioned workflow. Normalize identifiers, refuse
  stale revisions and conflicting action IDs, and recheck the directory
  on integration. Retried simulated writes only change the in-memory directory.

## Implementation steps and limits

1. Import the fictional directory and open sample requests. Index `RequestKey`
   and use a reviewed evidence schema for the SharePoint mock.
2. In a real system, derive authorization and evidence flags from trusted
   identities and review records. Never trust request-supplied flags. Enforce
   key uniqueness and optimistic concurrency in durable storage.
3. Use company-scoped reads to verify the destination vendor in a sandbox.
   Vendors V2 (`VendVendorV2Entity`) is a documented entity reference.
   Check the actual entity set and keys in metadata. No custom workflow
   or vendor creation API is exposed by this repository.
4. Inspect queue totals and use the CSV for non-sensitive operations reporting.

[Set up vendor accounts](https://learn.microsoft.com/en-us/dynamics365/supply-chain/procurement/set-up-vendor-accounts) ·
[Dual-write mapping reference](https://learn.microsoft.com/en-us/dynamics365/fin-ops-core/dev-itpro/data-entities/dual-write/mapping-reference)
