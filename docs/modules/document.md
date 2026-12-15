# Documents

**RBAC module:** `document` · **Feature flag:** `documents` · **UI:** Resources → Documents (`/documents`)

## Purpose
The company document repository: shared files in folders, documents that need an **e-signature**, documents **generated from templates** (offer letters, experience letters…), and each employee's personal **document dossier** (contract, ID, tax forms).

## Actors
| Actor | What they do |
|---|---|
| **Employee** | Signs or declines documents sent to them. Uploads private files of their own (`document:view/create` at `own`), and nothing more: folder, visibility, sharing, tags and signature requests belong to HR. Sees documents shared at team, workspace or organisation level. |
| **People Manager** | Sees their team's documents. |
| **HR Manager** | Manages everything: folders, visibility and sharing, templates, generation, signature requests, reminders, employee dossiers. |
| **Super Admin** | Everything, including delete. |

## Key concepts
- **Document** — name, folder, owner, uploader, **visibility** (`PRIVATE`, `TEAM`, `WORKSPACE`, `ORGANIZATION`), file type and size, stored file, tags, upload date. If it needs a signature: signer, sent-at, expires-at, signed-at, and **signature status** (`NONE`, `AWAITING`, `SIGNED`, `DECLINED`, `EXPIRED`).
- **Folder** — a named grouping; names are unique.
- **Template** — name, category, a body with placeholders, usage count, active flag.
- **Employee document** — the per-employee dossier: category, title, file, expiry date, verified flag, uploader.

## Workflows

### Upload
Files are uploaded first with `POST /api/uploads` (category-specific allowed file types, **10 MB** limit, content sniffed to match the declared type). The returned `objectKey` is then attached to the document. Using another workspace's key is refused (`objectKey does not belong to this workspace`).

### Who can see a document
- Row scope uses the **owner**: own / team / department / all.
- Documents shared beyond `PRIVATE` are visible to **anyone** with `document:view`, whatever their scope.

### E-signature
1. HR marks a document as requiring a signature and names the signer. Status becomes `AWAITING`.
2. Documents waiting on the signer are listed with **Sign** and **Decline** at the top of the E-Signatures tab, so they can be reached on a phone. The signer (and only the signer) calls `POST /:id/sign` → `SIGNED` with timestamp, or `POST /:id/decline` → `DECLINED`. Anyone else gets `You are not the assigned signer`. Only `AWAITING` documents can be signed (`Document is not awaiting signature`).
3. `POST /:id/remind` (`document:edit`) sends the pending signer an in-app reminder (`Document has no pending signer to remind` otherwise). On a **declined** document it asks the same signer again. Both are buttons on the row.
4. The signature request can also be added, moved to another signer or called off by **editing** the document; the new signer is told and the old signer's notice is cleared. A signed document's request can't be changed.

### Archive and restore
Archiving moves a document to the reserved **Archived** folder: it leaves every other list and the totals, and any pending signature notice is cleared. HR opens the Archived folder to **Restore** it, which puts it in General.

### Generate from a template
`POST /api/document-templates/:id/generate` fills the template for an employee (name and other fields) and produces a PDF document. The template's usage count goes up. `{{salary}}` is the yearly pay with its currency code. An unknown placeholder is refused when the template is saved, so it can't print as a blank. `GET /:id/preview` shows the filled result first.

### Employee dossier
`/api/employee-documents`: an employee sees their own files, a manager their team's, HR everyone's (`You can only view your own documents`). Only HR/Admin can upload for someone else, or update or verify an entry.

## Access rules
- A document's **visibility** decides who sees it: private (the owner, plus anyone whose `document:view` scope covers the owner — by default their manager at `team` and HR at `all`), **team** (the owner's department and direct reports), **workspace/organisation** (everyone). The person asked to sign always sees it.
- **Only people with `document:edit` manage the library.** Anyone else's upload must be private, in the General folder, with no signature request; the API answers 403 otherwise, and the upload form doesn't show those fields.
- Folder counts only include documents the caller can see.
- Someone who can open a shared document isn't told who still has to sign it. Signature details show only to the signer, the uploader, the owner, and people whose `document:view` scope covers the signer or the owner.
- Only the **assigned signer** can sign or decline. A manager can record the signature of a signer who has no login (name only). A document needing a signature must name a signer. Once signed, its file can't be replaced. The uploader is notified when it's signed or declined.
- **Duplicate** needs sight of the original and makes a private copy. Bulk actions only apply to documents in the caller's scope.
- File links (presign and proxy) apply the same checks as the document. Payslip files need `payroll:view` at `all`, résumés need `job:view`.
- Filling a **letter template** for a real employee needs `document:edit` over that person, so nobody can preview a colleague's salary through a letter.
- **Folders and letter templates are company-wide**, so creating one needs `document:edit`; the self-service `document:create` every employee holds only covers uploading their own files.
- Employee documents: HR verifies within their scope, and nobody can verify their own.

## Permissions
<!-- BEGIN:defaults document -->
| Module | Super Admin | HR Manager | People Manager | Employee |
|---|---|---|---|---|
| `document` | view, create, edit, delete, approve, export, import (all) | view, create, edit, approve, export (all) | view, approve (team); create (own) | view, create (own) |

_Super Admin additionally bypasses every permission check on the API, except where a page deliberately checks for an explicit grant (see the Time Clock module)._
<!-- END:defaults -->

**Sensitive fields:** Content (file access), Category, Expiry Date, Verification Status. Other catalog fields: Name, Folder, Owner, Visibility, Tags, Uploaded Date, Signature Status.

Signing and declining need only `document:view`, because the signer check is what protects them.

## Endpoints
<!-- BEGIN:endpoints documents,documentFolders,documentTemplates,employeeDocuments -->
| Method | Path | Required permission |
|---|---|---|
| GET | `/api/documents` | `document:view` |
| GET | `/api/documents/stats` | `document:view` |
| GET | `/api/documents/:id` | `document:view` |
| POST | `/api/documents` | `document:create` |
| PATCH | `/api/documents/:id` | `document:edit` |
| PUT | `/api/documents/:id` | `document:edit` |
| POST | `/api/documents/:id/duplicate` | `document:create` |
| POST | `/api/documents/:id/sign` | `document:view` |
| POST | `/api/documents/:id/decline` | `document:view` |
| POST | `/api/documents/:id/remind` | `document:edit` |
| POST | `/api/documents/bulk` | `document:delete` |
| DELETE | `/api/documents/:id` | `document:delete` |
| GET | `/api/document-folders` | `document:view` |
| POST | `/api/document-folders` | `document:edit` |
| PATCH | `/api/document-folders/:id` | `document:edit` |
| DELETE | `/api/document-folders/:id` | `document:delete` |
| GET | `/api/document-templates` | `document:view` |
| GET | `/api/document-templates/:id` | `document:view` |
| POST | `/api/document-templates` | `document:edit` |
| PATCH | `/api/document-templates/:id` | `document:edit` |
| DELETE | `/api/document-templates/:id` | `document:delete` |
| GET | `/api/document-templates/:id/preview` | `document:view` |
| POST | `/api/document-templates/:id/generate` | `document:create` |
| GET | `/api/employee-documents` | `document:view` |
| GET | `/api/employee-documents/stats` | `document:view` |
| POST | `/api/employee-documents` | `document:create` |
| PATCH | `/api/employee-documents/:id` | `document:edit` |
| DELETE | `/api/employee-documents/:id` | `document:delete` |
<!-- END:endpoints -->

## Known gaps
- Signature `expiresAt` is stored, but nothing moves overdue requests to `EXPIRED`.
- The signature is a recorded click (who and when), not a cryptographic or drawn signature.
