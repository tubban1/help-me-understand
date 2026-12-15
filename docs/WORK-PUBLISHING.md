# Work publishing and independent rendering — proposed contract

Status: policy prototype, not an exposed service. Existing client-encrypted private works remain unchanged. No migration or deployment.

## Three independent lifecycles

- Work: owned, versioned, private by default. A new create call does not persist or publish. Explicit save can remain recovery-key-based until account identity is implemented.
- Render: reproducible portable document plus engine build, output format, viewport, time/scenario and content digest. A render is a derived artifact, not the authoritative work. Browser GPU by default, bounded server render only on demand.
- Share: separately revocable authorization over a pinned version (default) or explicitly published latest version. Never shares the owner's recovery key or edit capability. Multiple grants per work.

## Initial product choices (proposed, not enacted)

| Dimension | Initial choices |
|---|---|
| Work retention | Local only; explicit temporary 24h/7d; saved 30/90d; retained account plan subject to quota |
| Access | Private (no grant), unlisted link, password-protected link, public non-indexed, named recipients after account identity |
| Availability | Now or scheduled start; 1h/24h/7d (default)/30d/custom expiry, optional no expiry for retained work |
| Rights | View, interact with local state, export, duplicate as independent work; all mutation rights separate |
| Version | Pinned by default; latest explicitly selected only from versions approved for sharing |
| Discoverability | Search engine indexing separately opt-in for unconditional public publications |
| Revocation | Per-share, all shares on a work, deletion cascades; never promise to recall already downloaded data |

A password is not a substitute for named-account authorization. Use independent share credentials, salted adaptive hash and bounded verification attempts, short-lived HttpOnly/Secure session scoped to grant and revision. Use generic denial responses for missing/unauthorized grants. Share credentials are never returned in analytics, logs, referer or ordinary URL query strings; bootstrap opaque capability in fragment then exchange via POST. Reject unknown inputs. Cross-tenant work ownership, version rights and all secret proofs must be checked server-side. Policy timestamps are Unix milliseconds. The policy module only consumes trusted context; caller booleans are not authentication.

## Encryption and artifacts

Private existing AES-GCM client-encrypted works cannot be decrypted by a headless worker without explicit owner authorization. For a share, owner creates an explicitly authorized share snapshot with separately scoped encryption/access; do not silently upload the original decryption key. A server-renderable publication necessarily permits a trusted renderer to see the published content; state this before publication. Never imply end-to-end encryption for server-readable snapshots. Latest means latest **published** version for that grant (trusted server context provides only approved version IDs), not unpublished edits. Rendered preview and portable editable document are distinct delivery products.

Use private R2 object keys and an authorization gateway; do not make the bucket public. Authenticated HTML/API/file requests recheck expiry/revocation. Short-lived signed download URLs only where the user permits export; an issued URL is a bearer capability and may remain usable until expiry. Disable public caching for protected responses. Viewer download toggle cannot prevent screenshots, browser inspection or copies of already delivered content. Embed disabled by default for protected works; scoped origins if enabled. No sensitive preview title/content in public metadata for private/password shares.

## Storage and operations

Existing Vercel MCP/Studio + Cloudflare Worker/D1 remains the initial deployment. Add D1 work ownership, immutable version manifest, share grants, published-version mapping, hashed credentials, membership and expiry indexes. Store large portable snapshots and artifacts in private R2. Separate usage quotas, render job idempotency, per-account and per-share throttles, storage lifecycle and expiry cleanup. Do not add Neon until measured relational workload/scale warrants it; no account database changes in this PR.

## Release phases

P0: explicit save/publish, immutable snapshot, viewer, unlisted link, password, time limits, revoke, export/interaction flags; private storage and bounded headless rendering. P1: named users/teams, duplicate/fork, published latest, history, access management, accessibility, embeds and privacy-conscious aggregate analytics. P2: comments/collaboration, enterprise policy, longer retention, custom domains, public discovery/moderation. No forced login for stateless create.

Required integration tests: authorization on every artifact and range request; IDOR across owners; expired/revoked link and old password sessions; unpublished draft leakage; cache and referrer leakage; version pinning; export/fork permissions; cleanup and quota; no UI MCP host and standard browser delivery. Current policy tests do not establish any of these network/storage guarantees.
