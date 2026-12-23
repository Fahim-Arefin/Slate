# Living Product Specification Rule (Google Doc Auto-Sync)

Whenever any feature, user role, permission, or major UX behavior is added, modified, or removed in **Slate**:

1. Update the living specification file at `docs/SLATE_PRODUCT_SPEC.md` (including a new entry in the **Changelog** section with the date).
2. Sync the updated specification to the project's live Google Doc (ID: `1a-eCpPqirpWw8iSoCoRP7s89bts84VlRkS5GSOWfQ0k`) using the `gdocs` CLI:
   ```bash
   gdocs mutate import-md docs/SLATE_PRODUCT_SPEC.md --update 1a-eCpPqirpWw8iSoCoRP7s89bts84VlRkS5GSOWfQ0k --auto-fit-tables
   ```
   *(Check for unresolved comments first per the `gdocs` skill protocol before full replacement.)*
3. Include the clickable Google Doc link (`https://docs.google.com/document/d/1a-eCpPqirpWw8iSoCoRP7s89bts84VlRkS5GSOWfQ0k/edit`) in the summary to the user.
